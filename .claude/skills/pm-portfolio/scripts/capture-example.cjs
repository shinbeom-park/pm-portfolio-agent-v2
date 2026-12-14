// 사용: node capture-example.cjs <승인된 서비스 URL> <작업 폴더> [--guest-session <세션-조회-경로>]...
// --guest-session: 동일 출처의 지정된 GET 경로에 브라우저 안에서 HTTP 401 비로그인 응답을 반환한다.
// 경로가 여러 개면 옵션을 반복한다. 분석 서비스와 /api/events 기록 요청은 계속 차단한다.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

const ANALYTICS_HOSTS = ['google-analytics.com', 'googletagmanager.com', 'doubleclick.net'];

function isAnalyticsRequest({ hostname, pathname }) {
  return ANALYTICS_HOSTS.some(domain => hostname === domain || hostname.endsWith(`.${domain}`))
    || /\/api\/events(?:\/|$)/.test(pathname);
}

async function capture(args) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { 'guest-session': { type: 'string', multiple: true } },
  });
  const [url, directory] = positionals;
  if (positionals.length !== 2 || !directory || !/^https?:\/\//.test(url)) {
    throw new Error('서비스 URL과 작업 폴더가 필요합니다.');
  }
  const target = new URL(url);
  const guestPaths = new Set(values['guest-session']);
  for (const endpoint of guestPaths) {
    if (!/^\/api\/[^?#\\\s]+$/.test(endpoint) || new URL(endpoint, target).pathname !== endpoint) {
      throw new Error('--guest-session에는 쿼리나 프래그먼트가 없는 /api/ 경로를 지정합니다.');
    }
  }

  fs.mkdirSync(directory, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 }, deviceScaleFactor: 3,
      isMobile: true, hasTouch: true, locale: 'ko-KR', serviceWorkers: 'block'
    });
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (isAnalyticsRequest(url)) return route.abort();
      if (url.origin === target.origin && route.request().method() === 'GET' && guestPaths.has(url.pathname)) {
        return route.fulfill({ status: 401, json: { error: 'unauthenticated' } });
      }
      return route.continue();
    });
    await page.goto(target.href, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(directory, 'service.png') });
  } finally {
    await browser.close();
  }
}

capture(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
