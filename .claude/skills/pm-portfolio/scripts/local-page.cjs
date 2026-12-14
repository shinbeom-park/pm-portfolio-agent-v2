const path = require('node:path');
const { pathToFileURL } = require('node:url');

// HTTP 모드에서는 명령을 실행한 폴더와 로컬 웹 서버의 루트가 같아야 한다.
function localURL(file) {
  if (!process.env.PM_RENDER_ORIGIN) return pathToFileURL(file).href;
  const origin = new URL(process.env.PM_RENDER_ORIGIN);
  if (origin.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) {
    throw new Error('PM_RENDER_ORIGIN에는 로컬 HTTP 서버 주소를 지정하세요.');
  }
  const relative = path.relative(process.cwd(), file);
  if (relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) {
    throw new Error('HTTP 서버의 작업 폴더 아래에 입력 파일을 두세요.');
  }
  return origin.origin + '/' + relative.split(path.sep).map(encodeURIComponent).join('/');
}

async function openLocalPage(page, file) {
  const response = await page.goto(localURL(file));
  if (response && !response.ok()) {
    throw new Error(`HTML 열기 실패 (HTTP ${response.status()}): ${file}`);
  }
}

module.exports = { openLocalPage };
