// 표시본 HTML(이력서, 자기소개서, 노션 글, 메일)을 A4 PDF로 낸다. 장표 표시본은 pm-portfolio의 render.cjs를 쓴다.
// 사용: node html2pdf.cjs <표시본.html> [<결과.pdf>]
const { openLocalPage } = require('../../pm-portfolio/scripts/local-page.cjs');
const { chromium } = require('playwright');
const path = require('path');

(async () => {
  const src = process.argv[2];
  if (!src) { console.error('사용: node html2pdf.cjs <표시본.html> [<결과.pdf>]'); process.exit(2); }
  const dst = process.argv[3] || src.replace(/\.html$/, '.pdf');
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const page = await browser.newPage();
  await openLocalPage(page, path.resolve(src));
  await page.pdf({ path: dst, format: 'A4', printBackground: true, margin: { top: '16mm', bottom: '16mm' } });
  await browser.close();
  console.log('PDF:', dst);
})();
