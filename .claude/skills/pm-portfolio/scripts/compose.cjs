// 승인한 근거만으로 만든 기획안을 정적인 HTML 한 파일로 조판한다.
const fs = require('node:fs');
const path = require('node:path');

function check(ok, message) {
  if (!ok) throw new Error(message);
}
function text(value) {
  check(typeof value === 'string' && value.trim(), '비어 있는 필수 문구');
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll('\n', '<br>');
}
function list(items, min, max, label) {
  check(Array.isArray(items) && items.length >= min && items.length <= max,
    label + ' 항목 수를 확인하세요 (' + min + '~' + max + ')');
  return items;
}
function heading(page) {
  const {title, focus} = page;
  check(typeof title === 'string' && typeof focus === 'string' && title.includes(focus),
    '강조할 구절을 제목에서 찾지 못했습니다.');
  const start = title.indexOf(focus);
  const part = value => value.trim() ? text(value) : value;
  return '<h2>' + part(title.slice(0, start)) + '<em>' + text(focus) + '</em>' +
    part(title.slice(start + focus.length)) + '</h2>';
}
function image(root, item) {
  const src = item.src;
  check(typeof src === 'string' && /^media\/[\p{L}\p{N} _.-]+\.(png|jpe?g|webp)$/iu.test(src),
    'media 폴더의 PNG, JPEG, WebP만 사용할 수 있습니다.');
  check(!fs.lstatSync(path.join(root, "media")).isSymbolicLink(), "media 링크 금지");
  const file = fs.realpathSync(path.join(root, src));
  check(path.dirname(file) === path.join(fs.realpathSync(root), 'media') && fs.statSync(file).isFile(),
    '이미지 경로를 확인하세요.');
  return '<img' + (item.wide ? ' class="wide"' : '') + ' src="' + encodeURI(src) + '" alt="' + text(item.alt) + '">';
}
function chart(page) {
  const rows = list(page.rows, 2, 5, '차트');
  check(Number.isInteger(page.highlight) && rows[page.highlight], '강조 행이 없습니다.');
  return '<figure class="bars"><figcaption>' + text(page.measure) + '</figcaption>' +
    rows.map(([label, n, total], i) => {
      check(Number.isSafeInteger(n) && Number.isSafeInteger(total) && n >= 0 && total > 0 && n <= total,
        '비율의 분자와 분모를 확인하세요.');
      const pct = +(100 * n / total).toFixed(1);
      return `<div class="bar ${i === page.highlight ? 'marked' : ''}">
        <b>${text(label)}</b><div><span style="width:${pct}%"></span></div>
        <strong>${pct}%</strong><small>${n} / ${total}</small></div>`;
    }).join('') + '</figure>';
}
function detail(page, img) {
  const title = heading(page);
  const decision = `<div class="choice"><b>${text(page.action)}</b><p>${text(page.reason)}</p></div>`;
  if (page.type === 'sequence') {
    if (page.split) check(page.split === 2 && page.steps.length === 4, '전후 비교는 두 화면씩 배치하세요.');
    const steps = list(page.steps, 2, 5, '화면').map((step, i) =>
      `<figure>${page.split ? '<strong>'+(i < 2 ? '기존' : '변경')+'</strong>' : ''}${img(step)}<figcaption><b>${page.split ? i%2+1 : i+1}</b>${text(step.label)}</figcaption></figure>`).join('');
    return `${title}<div class="sequence${page.split ? ' paired' : ''}">${steps}</div>${decision}`;
  }
  let visual;
  switch (page.type) {
    case 'chart': visual = chart(page); break;
    case 'document':
      visual = `<figure class="document"><figcaption>${text(page.source)}</figcaption>` +
        list(page.lines, 1, 4, '발췌').map(([label, body]) =>
          `<div><b>${text(label)}</b><p>${text(body)}</p></div>`).join('') + '</figure>';
      break;
    case 'screen':
      visual = `<figure class="screen">${img(page)}<figcaption>${text(page.source)}</figcaption></figure>`;
      break;
    default: throw new Error('알 수 없는 장표 유형');
  }
  return `${title}<div class="evidence">${visual}<aside><div><b>${text(page.observation)}</b>
    <p>${text(page.context)}</p></div>${decision}</aside></div>`;
}
function intro(project, img) {
  const frames = list(project.screens, 1, 3, '대표 화면');
  const facts = list(project.facts, 1, 4, '개요').map(([k, v]) =>
    `<dt>${text(k)}</dt><dd>${text(v)}</dd>`).join('');
  const metrics = list(project.metrics || [], 0, 3, '핵심 수치').map(([v, k]) =>
    `<div><strong>${text(v)}</strong><p>${text(k)}</p></div>`).join('');
  return `<div class="opening"><div><b>${text(project.name)}</b><h2>${text(project.summary)}</h2>
    <dl>${facts}</dl>${metrics ? '<div class="metrics">'+metrics+'</div>' : ''}</div>
    <figure><div>${frames.map(img).join('')}</div><figcaption>${text(project.caption)}</figcaption></figure></div>`;
}
function cover(person, projects, img, demo, offset, count, first) {
  const cards = projects.map((p, i) => {
    const start = first;
    first += p.pages.length + 1;
    return `<a class="case-entry" href="#case-${offset+i}-0" data-tone="${p.tone}">
      ${img(p.screens[0])}<div><h3>${text(p.name)}<small>${start} – ${first-1}쪽</small></h3>
      <p>${text(p.product)}</p><b>${text(p.hook)}</b></div></a>`;
  }).join('');
  return `<section class="slide book front" id="index-${offset}"><div class="identity">
    <b>PM 포트폴리오${demo ? '　/　가상 사례집' : ''}</b><h1>${text(person.name)}</h1>
    ${heading(person)}<p>${projects.map(p => text(p.skill)).join('　·　')}</p>
    ${demo ? '' : `<dl><dt>연락처</dt><dd><a data-fill="email" data-href="mailto:{}"></a></dd>
    <dt>전화</dt><dd><span data-fill="phone"></span></dd></dl>`}
    ${count > 1 ? '<nav class="indices">'+Array.from({length:count}, (_,k) =>
      '<a href="#index-'+4*k+'">목차 '+(k+1)+'</a>').join('　')+'</nav>' : ''}</div>
    <nav class="catalog">${cards}</nav></section>`;
}

function compose(plan, root) {
  if (plan.version === 2) {
    return require('./story.cjs')(plan, {check, text, list, heading, image: item => image(root, item)});
  }
  check(plan.version === undefined || plan.version === 1, '지원하지 않는 기획안 버전');
  const projects = list(plan.projects, 1, 12, '프로젝트');
  const img = item => image(root, item);
  const demo = plan.demo === true;
  const sections = [];
  const covers = plan.cover ? Math.ceil(projects.length / 4) : 0;
  for (const [i, p] of projects.entries()) {
    check(['orange','berry','blue','green','violet'].includes(p.tone), '강조색을 확인하세요.');
    const pages = [p, ...list(p.pages, 1, 9, '본문')];
    const labels = ['개요', ...p.pages.map(page => text(page.tab))];
    check(new Set(labels).size === labels.length, '프로젝트 내 메뉴 이름이 겹칩니다.');
    const allowed = new Set(list(p.approved, 1, 1000, '허용 근거'));
    for (const [j, page] of pages.entries()) {
      for (const id of list(page.refs, 1, 1000, '장별 근거')) {
        check(typeof id === 'string' && id.trim() && allowed.has(id) && !(p.excluded || []).includes(id),
          `프로젝트 ${i+1}의 ${j+1}장에 사용할 수 없는 근거가 있습니다.`);
      }
      const nav = labels.map((l, n) => `<i${n === j ? ' class="on"' : ''}><a href="#case-${i}-${n}">${l}</a></i>`).join('');
      sections.push(`<section id="case-${i}-${j}" class="slide book ${j && page.type === 'sequence' ? 'strip' : ''}" data-tone="${p.tone}" data-deck="case-${i}">
        <header class="top"><div class="who">${plan.cover ? `<a href="#index-${i-i%4}">목차</a>　` : ''}${text(p.name)}
        <span>${demo ? '가상 사례　·　' : ''}${labels[j]}</span></div><nav class="trail">${nav}</nav></header>
        <main>${j ? detail(page, img) : intro(p, img)}</main>
        ${page.note ? '<div class="src">'+text(page.note)+'</div>' : ''}
        <div class="pg">${sections.length + covers + 1}</div></section>`);
    }
  }
  const index = [];
  let first = covers + 1;
  for (let i = 0; i < covers; i++) {
    const group = projects.slice(4*i, 4*i+4);
    index.push(cover(plan.cover, group, img, demo, 4*i, covers, first));
    for (const project of group) first += project.pages.length + 1;
  }
  sections.unshift(...index);
  const css = ['deck.css','casebook.css'].map(f => fs.readFileSync(path.join(__dirname, '../assets', f), 'utf8')).join('\n');
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><title>PM 포트폴리오</title>
    <style>${css}</style><body>${sections.join('\n')}</body></html>`;
}
module.exports = { compose };
if (require.main === module) {
  check(process.argv[2], '사용법: node compose.cjs <plan.json>');
  const input = path.resolve(process.argv[2]);
  const dir = path.dirname(input);
  const html = compose(JSON.parse(fs.readFileSync(input, 'utf8')), dir);
  const output = path.join(dir, 'casebook.html');
  fs.writeFileSync(output, html);
  console.log(output);
}
