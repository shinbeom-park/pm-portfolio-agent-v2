// 장표를 그림과 PDF로 내보내고, 넘침, PDF에서 깨지는 스타일, 구분선 위치, 무대 안 여백을 검사한다.
// 사용: node render.cjs <deck.html> [--pdf] [--scale 1|2] [--name 파일이름.pdf] [--append <다른 deck.html>]...
//   --append: 다른 덱의 장을 뒤에 붙여 한 문서로 내보낸다(표지 + 프로젝트 여럿). 한 문서라서 장 사이 링크가 PDF에서 살아 있다.
//             붙이는 덱의 <style>은 그 덱의 장에만 걸리게 가져오고, 그 덱 폴더 deck.css의 색 변수를 그 덱의 장에 건다.
//             공통 틀은 앞 덱(표지)의 deck.css를 쓴다. 장의 id는 덱마다 겹치지 않게 적는다(project-a-1, project-b-1 …). 쪽 번호는 묶은 순서로 다시 매긴다.
//   그림은 <덱 폴더>/out/sNN.png, PDF는 <덱 폴더>/out/<이름>.pdf (기본 deck.pdf)
//   글꼴이 덱 폴더에 없으면 스킬의 assets/fonts에서 옮긴다.
//   길 표시(.trail)의 항목은 내보낼 때 그 장으로 가는 링크가 된다. 바깥 링크는 장표에 <a href>로 적는다.
//   덱 폴더에 private.json(git에 올리지 않음)이 있으면 data-fill="키" 자리를 그 값으로 채운다(표지의 연락처).
//   --no-private: private.json을 쓰지 않고, data-fill 자리가 든 항목(<dd>와 그 앞 <dt>)을 지운다. 연락처 없이 넘길 판(기관 제출 등).
const { openLocalPage } = require('./local-page.cjs');
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const args = process.argv.slice(2);
  const appends = args.map((a, i) => (a === '--append' ? args[i + 1] : null)).filter(Boolean).map(a => path.resolve(a));
  const file = args.find((a, i) => !a.startsWith('--') && a.endsWith('.html') && args[i - 1] !== '--append');
  if (!file) { console.error('사용: node render.cjs <deck.html> [--pdf] [--scale 2] [--name x.pdf]'); process.exit(2); }
  const opt = k => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
  const pdf = args.includes('--pdf');
  const scale = Number(opt('--scale') || 1);
  const pdfName = opt('--name') || 'deck.pdf';
  const noPrivate = args.includes('--no-private');
  const deck = path.resolve(file);
  const dir = path.dirname(deck);
  const out = path.join(dir, 'out');
  fs.mkdirSync(out, { recursive: true });

  // 글꼴: 덱 폴더의 fonts/에 없으면 스킬 것을 옮긴다(저장소에는 스킬 쪽 한 벌만 올린다)
  const fontSrc = path.resolve(__dirname, '../assets/fonts');
  const fontDst = path.join(dir, 'fonts');
  if (fs.existsSync(fontSrc)) {
    fs.mkdirSync(fontDst, { recursive: true });
    for (const f of fs.readdirSync(fontSrc)) if (!fs.existsSync(path.join(fontDst, f))) fs.copyFileSync(path.join(fontSrc, f), path.join(fontDst, f));
  }

  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
  await openLocalPage(page, deck);
  // 붙이는 덱의 <style>은 그 덱의 장에만 걸리게 범위를 좁혀 가져온다(덱마다 같은 클래스 이름을 다르게 쓸 수 있다).
  // .sl-로 시작하는 선택자는 장 자체를 가리키므로 첫 마디에 [data-deck]를 붙이고, 나머지는 장 안의 요소로 본다.
  const scopeCss = (css, key) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{/g, (m, sel) => {
    const out = sel.split(/,(?![^(]*\))/).map(s => {
      const t = s.trim();
      if (!t || t.startsWith('@')) return t;
      if (/^\.(sl-|slide)/.test(t)) { const k = t.search(/[\s>+~]/); return k < 0 ? `${t}[data-deck="${key}"]` : `${t.slice(0, k)}[data-deck="${key}"]${t.slice(k)}`; }
      return `[data-deck="${key}"] ${t}`;
    });
    return out.join(',') + '{';
  });
  for (const ap of appends) {
    const rel = path.relative(dir, path.dirname(ap)).split(path.sep).join('/') || '.';
    const key = path.basename(path.dirname(ap));
    const html = fs.readFileSync(ap, 'utf8');
    // 그 덱 폴더의 deck.css에 있는 색 변수(강조색 등)를 그 덱의 장에 건다. 프로젝트마다 강조색이 다르다.
    const cssFile = path.join(path.dirname(ap), 'deck.css');
    const root = fs.existsSync(cssFile) ? ((fs.readFileSync(cssFile, 'utf8').match(/:root\s*\{([^}]*)\}/) || [])[1] || '') : '';
    const vars = (root.match(/--[\w-]+\s*:\s*[^;]+/g) || []).map(v => v.trim()).join(';');
    const style = (html.match(/<style>([\s\S]*?)<\/style>/g) || []).map(s => s.replace(/<\/?style>/g, '')).join('\n');
    const secs = (html.replace(/<!--[\s\S]*?-->/g, '').match(/<section[^>]*class="slide[\s\S]*?<\/section>/g) || [])
      .map(sec => sec.replace(/(src|href)="(?!https?:|data:|file:|#|\/)([^"]+)"/g, (m, k, u) => `${k}="${rel}/${u}"`)
        .replace(/^<section/, `<section data-deck="${key}" style="${vars}"`));
    if (!secs.length) { console.error('붙일 장을 찾지 못함: ' + ap); process.exit(2); }
    await page.evaluate(([h, css]) => {
      if (css.trim()) { const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }
      document.body.insertAdjacentHTML('beforeend', h);
    }, [secs.join('\n'), scopeCss(style, key)]);
  }
  // 여러 덱을 묶으면 쪽 번호를 PDF의 쪽 순서로 다시 매긴다(표지 겸 목차에서 쪽 번호로 찾을 수 있게).
  if (appends.length) await page.evaluate(() => document.querySelectorAll('.slide').forEach((s, i) => { const pg = s.querySelector('.pg'); if (pg) pg.textContent = String(i + 1); }));
  await page.evaluate(() => Promise.all([...document.images].filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r; }))));
  // 저장소에 올리지 않는 값(연락처 등): 덱 폴더의 private.json이 있으면 data-fill="키" 자리를 채운다. 없으면 빈칸 표시(.todo)로 남는다.
  const priv = path.join(dir, 'private.json');
  if (noPrivate) {
    await page.evaluate(() => document.querySelectorAll('[data-fill]').forEach(e => {
      const dd = e.closest('dd');
      if (!dd) { e.remove(); return; }
      const dt = dd.previousElementSibling;
      if (dt && dt.tagName === 'DT') dt.remove();
      dd.remove();
    }));
  } else if (fs.existsSync(priv)) {
    await page.evaluate(vals => document.querySelectorAll('[data-fill]').forEach(e => {
      const v = vals[e.dataset.fill];
      if (!v) return;
      e.textContent = v;
      e.classList.remove('todo');
      if (e.dataset.href) e.setAttribute('href', e.dataset.href.replace('{}', v));
    }), JSON.parse(fs.readFileSync(priv, 'utf8')));
  }
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const n = await page.locator('.slide').count();

  // 길 표시(.trail)의 항목을 그 장으로 가는 문서 안 링크로 만든다. PDF에서 누르면 해당 장으로 간다.
  // 항목 이름은 그 장의 길 표시에서 .on이 붙은 글자와 맞춘다(표지처럼 길 표시가 없는 장은 건너뛴다).
  await page.evaluate(() => {
    const slides = [...document.querySelectorAll('.slide')];
    const idOf = {};
    // 덱마다 같은 이름(문제, 요약)이 있으므로 같은 덱 안에서만 찾는다
    const dk = s => s.dataset.deck || 'base';
    slides.forEach((s, i) => {
      if (!s.id) s.id = 'p' + (i + 1);
      const on = s.querySelector('.trail .on');
      if (on) idOf[dk(s) + '|' + on.textContent.trim()] = s.id;
    });
    slides.forEach(s => s.querySelectorAll('.trail i').forEach(it => {
      const id = idOf[dk(s) + '|' + it.textContent.trim()];
      if (!id || it.querySelector('a')) return;
      const a = document.createElement('a');
      a.href = '#' + id;
      a.textContent = it.textContent;
      a.style.cssText = 'color:inherit;text-decoration:none;display:inline-block;padding:14px 8px;margin:-14px -8px';
      it.textContent = '';
      it.appendChild(a);
    }));
  });

  const issues = await page.evaluate(() => {
    const r = [];
    const fam = getComputedStyle(document.body).fontFamily.split(',')[0].replace(/["']/g, '').trim();
    if (![...document.fonts].some(f => f.family.replace(/["']/g, '') === fam && f.status === 'loaded')) r.push(`글꼴을 불러오지 못함: ${fam}`); // 굵기별 글꼴은 쓴 굵기만 불러오므로 하나라도 불러왔는지 본다
    document.querySelectorAll('.slide').forEach((s, i) => {
      const sb = s.getBoundingClientRect();
      if (s.classList.contains('book')) {
        for (const img of s.querySelectorAll('img')) {
          if (!img.naturalWidth || !img.naturalHeight) r.push(`${i+1}장 이미지 누락`);
        }
        for (const a of s.querySelectorAll('a[href^="#"]')) {
          if (!document.getElementById(a.hash.slice(1))) r.push(`${i+1}장 이동 대상 누락`);
        }
        const title = s.querySelector('h2');
        if (title && title.offsetHeight > 2 * parseFloat(getComputedStyle(title).lineHeight) + 2)
          r.push(`${i+1}장 제목이 세 줄 이상입니다. 핵심 판단을 좁히세요.`);
        for (const el of s.querySelectorAll('main, .catalog, .case-entry, .evidence, .opening, .sequence, .identity, .top, .bar, .screen')) {
          if (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2)
            r.push(`${i+1}장 영역 넘침: ${el.className || el.tagName}`);
        }
        const contact = s.querySelector('.identity dl');
        const last = s.querySelector('.indices') || s.querySelector('.identity p');
        if (contact?.offsetHeight && last.getBoundingClientRect().bottom > contact.getBoundingClientRect().top - 12)
          r.push(`${i+1}장 표지 연락처 여백 부족`);
      }
      // 공백에서의 정상 줄바꿈과 한 낱말 안에서 갈라진 글줄을 구별한다.
      const walker = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let node;
      while ((node = walker.nextNode())) {
        for (const match of node.data.matchAll(/[가-힣]{2,}/g)) {
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const rects = [...range.getClientRects()].filter(rect => rect.width > 0);
          if (rects.some(rect => Math.abs(rect.top - rects[0].top) > rects[0].height / 2)) {
            r.push(`${i + 1}장 한국어 낱말 중간 줄바꿈: 「${match[0]}」`);
          }
        }
      }
      s.querySelectorAll('*').forEach(e => {
        const b = e.getBoundingClientRect();
        if (!b.width || !b.height) return;
        const cs = getComputedStyle(e);
        const label = `<${e.tagName.toLowerCase()} class="${e.className}">`;
        // PDF에서 깨지는 것: 흐림이 있는 그림자, filter (macOS 미리보기에서 회색 사각형이 된다)
        if (cs.boxShadow && cs.boxShadow !== 'none') {
          const blurred = cs.boxShadow.split(/,(?![^(]*\))/).some(sh => {
            const px = (sh.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []).map(parseFloat);
            return px.length >= 3 && px[2] > 0;
          });
          if (blurred) r.push(`${i + 1}장 흐림 그림자(PDF에서 깨짐): ${label}`);
        }
        if (cs.filter !== 'none' || (cs.backdropFilter && cs.backdropFilter !== 'none')) r.push(`${i + 1}장 filter(PDF에서 깨짐): ${label}`);
        if (e.closest('svg') && e.tagName !== 'svg') return;
        if (e.tagName === 'IMG' && e.closest('.phone, .win')) return;
        if (b.right > sb.right + 1 || b.bottom > sb.bottom + 1 || b.left < sb.left - 1 || b.top < sb.top - 1) r.push(`${i + 1}장 장 밖으로 나감: ${label} ${(e.innerText || '').slice(0, 24)}`);
        if (e.children.length === 0 && e.scrollWidth > e.clientWidth + 2 && cs.overflow !== 'visible') r.push(`${i + 1}장 글자 잘림: ${(e.innerText || '').slice(0, 24)}`);
      });
      // 세로 구분선이 반 픽셀 위치에 있으면 PDF에서 선마다 진하기가 달라 보인다(1fr 열처럼 나눠떨어지지 않는 너비)
      s.querySelectorAll('*').forEach(e => {
        const cs = getComputedStyle(e), b = e.getBoundingClientRect();
        if (!b.width || !b.height) return;
        if (parseFloat(cs.borderTopWidth) > 0 && parseFloat(cs.borderBottomWidth) > 0) return; // 네 변을 두른 상자 테두리는 구분선이 아니다
        for (const [side, x] of [['Left', b.left], ['Right', b.right]]) {
          const w = parseFloat(cs['border' + side + 'Width']);
          if (w > 0 && w < 2 && cs['border' + side + 'Style'] !== 'none' && Math.abs(x - Math.round(x)) > 0.05)
            r.push(`${i + 1}장 세로선이 반 픽셀 위치(선마다 진하기가 달라짐, 열 너비를 정수로): <${e.tagName.toLowerCase()} class="${e.className}">`);
        }
      });
      // 무대(.stage) 안에 놓인 화면과 캡션의 바깥 여백이 위아래끼리, 좌우끼리 같은지
      s.querySelectorAll('.stage').forEach(st => {
        const sr = st.getBoundingClientRect();
        const inside = [...s.querySelectorAll('.phone, .win, .cap')].map(e => e.getBoundingClientRect()).filter(b => {
          const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
          return b.width && cx > sr.left && cx < sr.right && cy > sr.top && cy < sr.bottom;
        });
        if (!inside.length) return;
        const m = { t: Math.min(...inside.map(b => b.top)) - sr.top, b: sr.bottom - Math.max(...inside.map(b => b.bottom)), l: Math.min(...inside.map(b => b.left)) - sr.left, r: sr.right - Math.max(...inside.map(b => b.right)) };
        if (Math.abs(m.t - m.b) > 6) r.push(`${i + 1}장 무대 안 위아래 여백이 다름: 위 ${Math.round(m.t)}px, 아래 ${Math.round(m.b)}px`);
        if (Math.abs(m.l - m.r) > 6) r.push(`${i + 1}장 무대 안 좌우 여백이 다름: 왼쪽 ${Math.round(m.l)}px, 오른쪽 ${Math.round(m.r)}px`);
      });
      // 아래 줄(출처, 역할 줄, 쪽 번호)과 본문이 겹치는지
      const foot = [...s.querySelectorAll('.src, .roles')].map(e => e.getBoundingClientRect()).filter(b => b.height);
      const top = Math.min(...foot.map(b => b.top), sb.bottom);
      s.querySelectorAll('.a, .col, .dec, .doc, .card, .phone, .cap, .grid, .nx').forEach(e => {
        const b = e.getBoundingClientRect();
        if (b.height && b.bottom > top - 6 && b.top < top) r.push(`${i + 1}장 아래 줄과 겹침: <${e.tagName.toLowerCase()} class="${e.className}">`);
      });

      const blocks = [...s.children].filter(e => e.classList.contains('a')).map(e => [e, e.getBoundingClientRect()]).filter(([, b]) => b.width && b.height);
      for (let x = 0; x < blocks.length; x++) for (let y = x + 1; y < blocks.length; y++) {
        const [ea, A] = blocks[x], [eb, B] = blocks[y];
        const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
        if (w > 2 && h > 2) r.push(`${i + 1}장 칸끼리 겹침: <div class="${ea.className}">와 <div class="${eb.className}"> (${Math.round(h)}px)`);

        const gap = Math.max(A.top, B.top) - Math.min(A.bottom, B.bottom);
        const painted = [ea, eb].some(e => getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)');
        if (w > 2 && painted && gap >= -2 && gap < 14) r.push(`${i + 1}장 칸 사이가 너무 좁음: <div class="${ea.className}">와 <div class="${eb.className}"> (${Math.round(gap)}px, 14px 이상 띄움)`);
      }

      s.querySelectorAll(':scope > .h').forEach(h => {
        const rg = document.createRange(); rg.selectNodeContents(h);
        const lines = [...rg.getClientRects()].filter(b => b.width > 1);
        blocks.forEach(([e, B]) => {
          if (getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)') return;
          if (lines.some(L => Math.min(L.right, B.right) - Math.max(L.left, B.left) > 2 && Math.min(L.bottom, B.bottom) - Math.max(L.top, B.top) > 2)) r.push(`${i + 1}장 헤드가 칸에 가려짐: <div class="${e.className}">`);
        });
      });

      s.querySelectorAll('.flow-arrow').forEach(ar => {
        const ab = ar.getBoundingClientRect(), cy = (ab.top + ab.bottom) / 2;
        let L = null, R = null;
        s.querySelectorAll('*').forEach(e => {
          if (e === ar || e.contains(ar) || ar.contains(e) || e.classList.contains('flow-arrow')) return;
          const b = e.getBoundingClientRect();
          if (b.width < 40 || b.height < 40 || b.top > cy || b.bottom < cy) return;
          if (b.right <= ab.left + 2 && (L === null || b.right > L)) L = b.right;
          if (b.left >= ab.right - 2 && (R === null || b.left < R)) R = b.left;
        });
        if (L !== null && R !== null) {
          const gl = ab.left - L, gr = R - ab.right;
          if (Math.abs(gl - gr) > 1.5) r.push(`${i + 1}장 흐름 화살표가 가운데가 아님: 왼쪽 칸과 ${Math.round(gl)}px, 오른쪽 칸과 ${Math.round(gr)}px`);
        }
      });

      const pg = s.querySelector('.pg');
      if (pg) {
        const pb = pg.getBoundingClientRect();
        const near = b => b.width && b.height && b.right > pb.left - 6 && b.left < pb.right + 6 && b.bottom > pb.top - 6 && b.top < pb.bottom + 6;
        [...s.children].forEach(e => {
          if (e === pg) return;
          // 바탕이 칠해진 칸은 상자 전체로, 바탕 없는 띠(가로 전체의 「배운 것」 줄 등)는 글자가 놓인 자리로 본다
          const painted = getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)' || e.tagName === 'IMG';
          let hit = painted && near(e.getBoundingClientRect());
          if (!painted) {
            const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
            let n;
            while (!hit && (n = w.nextNode())) {
              if (!n.textContent.trim()) continue;
              const rg = document.createRange(); rg.selectNodeContents(n);
              hit = [...rg.getClientRects()].some(near);
            }
            if (!hit) e.querySelectorAll('img, svg, .stage, .phone, .win, .paper').forEach(x => { if (near(x.getBoundingClientRect())) hit = true; });
          }
          if (hit) r.push(`${i + 1}장 쪽 번호와 겹침: <${e.tagName.toLowerCase()} class="${e.className}">`);
        });
      }
      // 칸 안에 떠 있는 꼬리표(position:absolute, 예: 카드 아래 도구 칩)와 같은 칸의 글자가 겹치는지.

      s.querySelectorAll('*').forEach(a => {
        const box = a.parentElement;
        if (!box || box === s || getComputedStyle(a).position !== 'absolute' || !(a.innerText || '').trim()) return;
        const ab = a.getBoundingClientRect();
        if (!ab.width || !ab.height) return;
        const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          if (!n.textContent.trim() || a.contains(n)) continue;
          let x = n.parentElement, floating = false;
          while (x && x !== box) { if (getComputedStyle(x).position === 'absolute') { floating = true; break; } x = x.parentElement; }
          if (floating) continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          const hit = [...rg.getClientRects()].some(rc => rc.width && rc.right > ab.left + 1 && rc.left < ab.right - 1 && rc.bottom > ab.top + 1 && rc.top < ab.bottom - 1);
          if (hit) { r.push(`${i + 1}장 떠 있는 꼬리표와 글이 겹침: 「${(a.innerText || '').trim().slice(0, 16)}」와 「${n.textContent.trim().slice(0, 16)}」`); return; }
        }
        // 같은 칸의 그림과 절대 위치 레이블이 겹치는지 확인한다.

        const aRects = [];
        const wa = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
        let m;
        while ((m = wa.nextNode())) {
          if (!m.textContent.trim()) continue;
          const rg = document.createRange(); rg.selectNodeContents(m);
          aRects.push(...[...rg.getClientRects()].filter(rc => rc.width));
        }
        for (const im of box.querySelectorAll('img')) {
          if (a.contains(im)) continue;
          const ib = im.getBoundingClientRect();

          // 잡으려는 것은 글줄이 든 큰 칸이 그림을 덮는 경우다
          const cx = (ab.left + ab.right) / 2, cy = (ab.top + ab.bottom) / 2;
          if (ab.width < 80 && ab.height < 80 && cx > ib.left - 40 && cx < ib.right + 40 && cy > ib.top - 40 && cy < ib.bottom + 40) continue;
          if (aRects.some(rc => rc.right > ib.left + 1 && rc.left < ib.right - 1 && rc.bottom > ib.top + 1 && rc.top < ib.bottom - 1)) {
            r.push(`${i + 1}장 떠 있는 꼬리표와 그림이 겹침: 「${(a.innerText || '').trim().slice(0, 16)}」와 <img src="${im.getAttribute('src')}">`); return;
          }
        }
      });

      let year = 0, prev = null;
      s.querySelectorAll('.cy').forEach(cy => {
        const name = (cy.querySelector('b') || {}).innerText || '';
        const ds = [...((cy.querySelector('span') || {}).innerText || '').matchAll(/(?:(\d{4})\.)?(\d{1,2})\.(\d{1,2})/g)].map(m => {
          if (m[1]) year = +m[1];
          return year * 10000 + (+m[2]) * 100 + (+m[3]);
        });
        if (ds.length < 2) { prev = null; return; }
        const md = x => String(Math.floor(x % 10000 / 100)).padStart(2, '0') + '.' + String(x % 100).padStart(2, '0');
        if (prev && ds[0] < prev.end) r.push(`${i + 1}장 기간 겹침: ${prev.name} 끝(${md(prev.end)})보다 ${name} 시작(${md(ds[0])})이 앞섬`);
        prev = { name, end: ds[1] };
      });
    });
    return [...new Set(r)];
  });

  for (let i = 0; i < n; i++) {
    await page.locator('.slide').nth(i).screenshot({ path: path.join(out, `s${String(i + 1).padStart(2, '0')}.png`) });
  }
  console.log(`${n}장`, issues.length ? '\n경고 ' + issues.length + '건\n' + issues.slice(0, 40).join('\n') : '경고 없음(낱말 줄바꿈, 넘침, 겹침, 그림자, 글꼴, 구분선, 무대 여백, 기간)');
  if (pdf) {
    await page.pdf({ path: path.join(out, pdfName), width: '1920px', height: '1080px', printBackground: true, preferCSSPageSize: true });
    console.log('PDF:', path.join(out, pdfName));
  }
  await browser.close();
  if (issues.length) process.exitCode = 1;
})();
