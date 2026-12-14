// 사실 대조용으로 장표의 글만 장별로 뽑는다.
// 사용: node text.cjs <deck.html>   →  <덱 폴더>/out/deck-text.txt
const { openLocalPage } = require('./local-page.cjs');
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const file = process.argv.slice(2).find(a => a.endsWith('.html'));
  if (!file) { console.error('사용: node text.cjs <deck.html>'); process.exit(2); }
  const deck = path.resolve(file);
  const out = path.join(path.dirname(deck), 'out');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await openLocalPage(page, deck);
  const text = await page.evaluate(() => [...document.querySelectorAll('.slide')]
    .map((s, i) => `=== ${i + 1}장 ===\n` + s.innerText.replace(/\n{2,}/g, '\n')).join('\n\n'));
  const dst = path.join(out, 'deck-text.txt');
  fs.writeFileSync(dst, text);
  console.log(dst, text.length + '자');
  await browser.close();
})();
