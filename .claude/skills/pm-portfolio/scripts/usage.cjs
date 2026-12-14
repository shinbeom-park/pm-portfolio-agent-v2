#!/usr/bin/env node
// 한 벌을 만드는 데 든 모델 호출, 토큰, API 정가 환산을 세션 기록으로 잰다.
// 비공개 작업 폴더에 보관할 표를 낸다. 실제 청구액이 아니라 정가로 환산한 값이다.
//
// 쓰는 법
//   node usage.cjs --since YYYY-MM-DDThh:mm [--until YYYY-MM-DDThh:mm] [--session <세션 id>]
//   --session을 주지 않으면 가장 최근에 고친 세션 기록을 쓴다.
//   주 대화(<세션 id>.jsonl)와 그 세션의 작업자 기록(<세션 id>/subagents/*.jsonl)을 함께 센다.
//   시각은 UTC다(세션 기록의 timestamp가 UTC). 한국 시각에서 9시간을 뺀다.
//
// 비용 추정에는 아래 단가표를 사용한다. 단위는 토큰 100만 개당 미국 달러다.
// 순서: 입력, 캐시 올리기 5분, 캐시 올리기 1시간, 캐시 읽기, 출력.
const fs = require('fs');
const path = require('path');
const os = require('os');

const PRICE = {
  fable: [8, 10, 16, 0.20, 40],
  opus: [4, 5, 8, 0.20, 20],
  sonnet: [2, 2.5, 4, 0.10, 10],
  haikuShort: [0.10, 0.125, 0.20, 0.01, 0.50], // 프롬프트(캐시 읽기·쓰기 포함) 10만 토큰 이하
  haikuLong: [0.50, 0.625, 1.00, 0.05, 2.50],  // 넘으면 요청 전체
};
const PRICE_TABLE_DATE = '2026-12-05';

function arg(name, def) {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : def;
}
const since = arg('--since', '');
const until = arg('--until', '9999');
if (!since) { console.error('--since <UTC 시각>을 주세요. 예: --since YYYY-MM-DDThh:mm'); process.exit(1); }

function findSession(id) {
  const root = path.join(os.homedir(), '.claude', 'projects');
  const files = [];
  for (const d of fs.readdirSync(root)) {
    const dir = path.join(root, d);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.jsonl')) files.push(path.join(dir, f));
  }
  if (id) { const hit = files.find(f => path.basename(f, '.jsonl') === id); if (hit) return hit; console.error('세션 기록을 찾지 못함: ' + id); process.exit(1); }
  files.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  return files[0];
}

function family(model) {
  const m = (model || '').toLowerCase();
  if (m.includes('fable')) return 'fable';
  if (m.includes('opus')) return 'opus';
  if (m.includes('sonnet')) return 'sonnet';
  if (m.includes('haiku')) return 'haiku';
  return 'opus';
}

// 세션 기록이 수백 MB가 되면 한 번에 문자열로 읽을 수 없어(ERR_STRING_TOO_LONG) 조각으로 나눠 읽는다.
function* lines(file) {
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(16 * 1024 * 1024);
  let rest = Buffer.alloc(0);
  try {
    for (;;) {
      const n = fs.readSync(fd, buf, 0, buf.length, null);
      if (!n) break;
      let chunk = Buffer.concat([rest, buf.subarray(0, n)]);
      let start = 0, i;
      while ((i = chunk.indexOf(10, start)) !== -1) { yield chunk.toString('utf8', start, i); start = i + 1; }
      rest = Buffer.from(chunk.subarray(start));
    }
    if (rest.length) yield rest.toString('utf8');
  } finally { fs.closeSync(fd); }
}

function scan(file) {
  const t = { calls: 0, input: 0, cw5: 0, cw1h: 0, read: 0, output: 0, usd: 0, models: new Set(), first: '', last: '' };
  const seen = new Set();
  for (const line of lines(file)) {
    if (!line) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    const ts = e.timestamp || '';
    if (!ts || ts < since || ts > until) continue;
    const m = e.message;
    if (!m || typeof m !== 'object' || !m.usage) continue;
    if (m.id && seen.has(m.id)) continue;
    if (m.id) seen.add(m.id);
    const u = m.usage;
    const cc = u.cache_creation || {};
    let c5 = cc.ephemeral_5m_input_tokens, c1 = cc.ephemeral_1h_input_tokens;
    if (c5 == null && c1 == null) { c5 = u.cache_creation_input_tokens || 0; c1 = 0; }
    c5 = c5 || 0; c1 = c1 || 0;
    const i = u.input_tokens || 0, r = u.cache_read_input_tokens || 0, o = u.output_tokens || 0;
    let fam = family(m.model);
    if (fam === 'haiku') fam = (i + c5 + c1 + r) <= 100000 ? 'haikuShort' : 'haikuLong';
    const p = PRICE[fam];
    t.calls++; t.input += i; t.cw5 += c5; t.cw1h += c1; t.read += r; t.output += o;
    t.usd += (i * p[0] + c5 * p[1] + c1 * p[2] + r * p[3] + o * p[4]) / 1e6;
    if (m.model) t.models.add(m.model);
    if (!t.first || ts < t.first) t.first = ts;
    if (!t.last || ts > t.last) t.last = ts;
  }
  return t;
}

const main = findSession(arg('--session', ''));
const sub = path.join(main.replace(/\.jsonl$/, ''), 'subagents');
const files = [main];
if (fs.existsSync(sub)) for (const f of fs.readdirSync(sub)) if (f.endsWith('.jsonl')) files.push(path.join(sub, f));

const rows = [];
for (const f of files) {
  const t = scan(f);
  if (!t.calls) continue;
  rows.push({ name: f === main ? '주 대화' : '작업자 ' + path.basename(f, '.jsonl').replace(/^agent-/, '').slice(0, 8), ...t });
}
const sum = rows.reduce((a, r) => { for (const k of ['calls', 'input', 'cw5', 'cw1h', 'read', 'output', 'usd']) a[k] += r[k]; a.first = !a.first || (r.first && r.first < a.first) ? r.first : a.first; a.last = r.last > a.last ? r.last : a.last; return a; }, { calls: 0, input: 0, cw5: 0, cw1h: 0, read: 0, output: 0, usd: 0, first: '', last: '' });

const man = n => (n / 1e4).toFixed(1) + '만';
const usd = n => n.toFixed(2) + '달러';
const kst = s => s ? new Date(new Date(s).getTime() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') : '';
console.log('| 항목 | 값 |\n| --- | --- |');
console.log(`| 기록 구간(한국 시각) | ${kst(sum.first)} ~ ${kst(sum.last)} |`);
console.log(`| 모델 호출 | ${sum.calls}회: ${rows.map(r => `${r.name} ${r.calls}회`).join(', ')} |`);
console.log(`| 읽은 토큰(입력) | 약 ${man(sum.input + sum.cw5 + sum.cw1h + sum.read)}: 캐시에서 읽은 것 ${man(sum.read)}, 캐시에 새로 올린 것 ${man(sum.cw5 + sum.cw1h)}, 나머지 ${sum.input} |`);
console.log(`| 쓴 토큰(출력) | 약 ${man(sum.output)} |`);
console.log(`| 비용(API 정가로 환산) | 약 ${usd(sum.usd)}: ${rows.map(r => `${r.name} ${usd(r.usd)}`).join(', ')} |`);
console.log(`\n모델: ${[...new Set(rows.flatMap(r => [...r.models]))].join(', ')}. 비용은 ${PRICE_TABLE_DATE} 기준 단가표로 계산한 추정액이다.`);
