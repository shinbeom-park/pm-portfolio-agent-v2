// 이력서 HTML을 A4 PDF로 낸다. 연락처는 private.json(git 제외)에서 읽어 채운다.
// 사용: node .claude/skills/pm-resume/scripts/build.cjs <resume.html> [--png] [--no-private]
//   입력 HTML의 이름으로 같은 폴더의 out/에 PDF를 저장한다.
//   --png: 쪽마다 그림으로도 낸다(직접 보고 확인하는 용도).
//   --no-private: 검토본의 연락처 자리에 「비공개」를 넣는다.
// private.json은 html 폴더에서 찾고, 없으면 위 폴더로 올라가며 찾는다(맞춤본은 workspace/resume/<공고>/에 있고 연락처는 workspace/resume/private.json 하나).
// 글꼴: pm-portfolio 스킬의 assets/fonts를 같이 쓴다. 플러그인 폴더는 HTTP 서버 밖에 있을 수 있다.
// 검사: 쪽 수(두 장 이내), 글자가 뽑히는지, 연락처가 채워졌는지, 글꼴, 마지막 쪽의 글 양, 끝줄에 낱말 하나만 넘어간 문단.
const { openLocalPage } = require('../../pm-portfolio/scripts/local-page.cjs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// 굵기마다 따로 뽑은 정적 글꼴을 쓴다. 가변 글꼴은 Chrome이 PDF에 Type 3으로 넣어 글자 사이 띄어쓰기가 사라지고(복사·검색·채용 시스템이 낱말을 붙여 읽음), 미리보기가 주소 뒤 글까지 한 링크로 잡는다.
const FONT_DIR = path.resolve(__dirname, '../../pm-portfolio/assets/fonts');
const WEIGHTS = [400, 500, 600, 700, 800];

function findPrivate(dir) {
  let d = dir;
  for (let i = 0; i < 4; i++) {
    const p = path.join(d, 'private.json');
    if (fs.existsSync(p)) return p;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return null;
}

(async () => {
  const args = process.argv.slice(2);
  const html = args.find(a => a.endsWith('.html'));
  if (!html) { console.log('사용: node .claude/skills/pm-resume/scripts/build.cjs <resume.html> [--png] [--no-private]'); process.exit(2); }
  const src = path.resolve(html);
  const name = path.basename(src).replace(/\.html$/, '.pdf');
  const outDir = path.join(path.dirname(src), 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const dst = path.join(outDir, name);

  const noPrivate = args.includes('--no-private');
  const privPath = noPrivate ? null : findPrivate(path.dirname(src));
  const priv = privPath ? JSON.parse(fs.readFileSync(privPath, 'utf8')) : {};
  const warn = [];

  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
  await openLocalPage(page, src);
  const faces = WEIGHTS.map(w => [w, path.join(FONT_DIR, `WantedSans-${w}.woff2`)]);
  const missingFonts = faces.filter(([, f]) => !fs.existsSync(f)).map(([, f]) => f);
  if (missingFonts.length) warn.push("글꼴 파일이 없음: " + missingFonts.join(', '));
  const styles = faces.filter(([, file]) => fs.existsSync(file)).map(([weight, file]) => {
    const url = process.env.PM_RENDER_ORIGIN
      ? 'data:font/woff2;base64,' + fs.readFileSync(file, 'base64')
      : pathToFileURL(file).href;
    return `@font-face{font-family:"Wanted Sans";src:url("${url}") format("woff2");font-weight:${weight};font-display:block}`;
  });
  await page.addStyleTag({ content: styles.join('\n') });
  await page.evaluate(() => document.fonts.ready);

  const missing = await page.evaluate(({ priv, noPrivate }) => {
    const miss = [];
    document.querySelectorAll('[data-private]').forEach(el => {
      const k = el.getAttribute('data-private');
      if (noPrivate) { el.textContent = '비공개'; return; }
      if (priv[k]) {
        el.textContent = priv[k];
        if (k === 'email') { const a = document.createElement('a'); a.href = 'mailto:' + priv[k]; a.textContent = priv[k]; el.textContent = ''; el.appendChild(a); }
      } else miss.push(k);
    });
    return miss;
  }, { priv, noPrivate });
  if (missing.length) warn.push('연락처가 비어 있음: ' + missing.join(', ') + ' (private.json을 채운다)');

  const fontOk = await page.evaluate(async () => { await document.fonts.load('10pt "Wanted Sans"'); return document.fonts.check('10pt "Wanted Sans"'); });
  if (!fontOk) warn.push('글꼴(Wanted Sans)을 읽지 못함');

  // 줄바꿈을 PDF와 같게 재려면 화면 폭을 인쇄 폭(A4 너비 - @page 좌우 여백)에 맞춘다.
  const printWidth = await page.evaluate(() => {
    const mm = v => { const m = /([\d.]+)mm/.exec(v || ''); return m ? +m[1] : null; };
    let left = 17, right = 17;
    for (const sh of document.styleSheets) {
      let rules; try { rules = sh.cssRules; } catch (e) { continue; }
      for (const r of rules) if (r.type === CSSRule.PAGE_RULE) {
        const s = r.style; const l = mm(s.marginLeft), rt = mm(s.marginRight);
        if (l != null) left = l; if (rt != null) right = rt;
      }
    }
    return Math.round((210 - left - right) / 25.4 * 96);
  });
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: printWidth, height: 1123 });

  // 끝줄에 낱말 하나만 넘어간 문단: 숫자와 단위나 짧은 꼬리가 다음 줄로 떨어지면 읽는 흐름이 끊긴다.
  // 고치는 법: 함께 있어야 할 말을 <span class="nw">로 묶거나 문장을 줄인다.
  const orphans = await page.evaluate(() => {
    const out = [];
    const sel = '.intro p, .rows .v, .bul .v, .item .meta, .lines small, .tools > div';
    document.querySelectorAll(sel).forEach(el => {
      const r = document.createRange(); r.selectNodeContents(el);
      const rects = [...r.getClientRects()].filter(x => x.width > 0.5);
      if (!rects.length) return;
      const lines = [];
      rects.forEach(x => { const l = lines.find(y => Math.abs(y.top - x.top) < 3); if (l) { l.w += x.width; } else lines.push({ top: x.top, w: x.width }); });
      if (lines.length < 2) return;
      lines.sort((a, b) => a.top - b.top);
      const last = lines[lines.length - 1];
      const em = parseFloat(getComputedStyle(el).fontSize);
      if (last.w < em * 7) out.push(el.textContent.trim().replace(/\s+/g, ' ').slice(-24));
    });
    return out;
  });
  orphans.forEach(t => warn.push('끝줄에 낱말 하나만 넘어감: 「…' + t + '」'));

  const expectedChars = (await page.locator('body').innerText()).replace(/\s/g, '').length;
  await page.pdf({ path: dst, preferCSSPageSize: true, printBackground: true });
  if (args.includes('--png')) {
    try { execFileSync('pdftoppm', ['-r', '110', '-png', dst, dst.replace(/\.pdf$/, '')]); } catch (e) { warn.push('그림으로 바꾸지 못함: ' + e.message); }
  }
  await browser.close();

  try {
    const info = execFileSync('pdfinfo', [dst]).toString();
    const pages = +(/Pages:\s+(\d+)/.exec(info) || [])[1];
    console.log('쪽 수:', pages);
    if (pages > 2) warn.push('두 장을 넘음: ' + pages + '쪽');
    const text = execFileSync('pdftotext', ['-layout', dst, '-']).toString();
    const chars = text.replace(/\s/g, '').length;
    console.log('뽑힌 글자 수(공백 제외):', chars);
    if (!expectedChars || chars < expectedChars * 0.9) {
      warn.push(`PDF에서 추출한 글이 부족함: 화면 ${expectedChars}자, PDF ${chars}자`);
    }
    fs.writeFileSync(dst.replace(/\.pdf$/, '.txt'), text);
    const last = execFileSync('pdftotext', ['-f', String(pages), '-l', String(pages), dst, '-']).toString().replace(/\s/g, '').length;
    console.log('마지막 쪽 글자 수:', last);
    if (pages > 1 && last < 120) warn.push('마지막 쪽에 글이 몇 줄뿐임(' + last + '자). 앞쪽으로 당기거나 내용을 더한다');
  } catch (e) { warn.push('PDF 검사 도구(pdfinfo, pdftotext)를 돌리지 못함: ' + e.message); }

  console.log('PDF:', dst, '(글: 같은 이름의 .txt, 사실 대조에 준다)');
  if (warn.length) { console.log('경고 ' + warn.length + '건'); warn.forEach(w => console.log('  ' + w)); process.exitCode = 1; }
  else console.log('경고 없음');
})();
