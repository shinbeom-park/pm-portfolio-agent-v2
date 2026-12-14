// 가상 UI 시안을 로컬에서만 그린다. 실제 지원자 자료와 연결하지 않는다.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { compose } = require('../../.claude/skills/pm-portfolio/scripts/compose.cjs');
const v2 = process.argv.includes('--v2');
const plan = require(v2 ? './story.json' : './plan.json');
const output = path.resolve(v2 ? 'workspace/story-demo' : 'workspace/showcase-demo');
const media = path.join(output, 'media');
const fonts = [400,500,600,700,800].map(weight => {
  const font = fs.readFileSync(path.join(__dirname, '../../.claude/skills/pm-portfolio/assets/fonts/WantedSans-' + weight + '.woff2'));
  return `@font-face{font-family:Wanted;font-weight:${weight};src:url(data:font/woff2;base64,${font.toString('base64')})}`;
}).join('');
const css = `
*{box-sizing:border-box}
body{margin:0;color:#1c2026;font:500 16px/1.48 Wanted;background:#f7f7f8;letter-spacing:-.4px}
main{padding:26px;background:white;height:100vh;border:8px solid #1d2024;border-radius:44px;overflow:hidden;position:relative}
header,article,footer,nav{display:flex;align-items:center;justify-content:space-between}
header{font-weight:800;font-size:21px;margin-bottom:40px}
header span{font-size:17px;color:var(--accent)}
h1{font-size:31px;line-height:1.27;margin:0 0 12px;letter-spacing:-1px}
small{display:block;color:#69717e;font-size:16px;margin:8px 0}
article{padding:18px 0;border-top:1px solid #e6e8ea;gap:12px}
article>div{flex:1;font-size:19px;font-weight:700}
article small{font-size:14px;margin:4px 0;font-weight:500}
i{font-style:normal;color:var(--accent);font-weight:700}
button{position:absolute;bottom:28px;left:24px;right:24px;border:none;background:var(--accent);color:white;border-radius:16px;font:700 19px Wanted;height:58px}
nav{margin:30px 0 26px;background:var(--tint);padding:22px 17px;border-radius:16px;font-weight:700;font-size:18px}
ul{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:0;list-style:none}
li{border:1px solid #dadee4;padding:17px 0;text-align:center;border-radius:12px;font-weight:600;font-size:18px}
li.on{color:var(--accent);border:2px solid;background:var(--tint)}
li.off{background:#f1f2f5;color:#767d87;border:none}
.book{margin:30px auto;background:#673148;color:#ffdfca;padding:22px;width:170px;height:220px;border-left:8px solid #391727;font:800 26px/1.4 Wanted}
blockquote{margin:28px 0;padding:25px;background:var(--tint);border-radius:20px;font-size:21px;line-height:1.6;font-weight:700}
section{width:900px;height:540px;background:white;border-radius:28px;padding:48px;position:relative;font-size:22px}
section header{margin-bottom:34px;font-size:23px}
section h1{font-size:37px}
section small{font-size:21px}
section button{font-size:22px;bottom:42px;left:48px;right:48px;height:70px}
.track{display:grid;grid-template-columns:144px 240px 120px 40px 160px;align-items:center;margin-top:25px;font-weight:700}
.track div{grid-column:span 2;background:#3161db;color:white;border-radius:8px;padding:18px 8px;text-align:center;font-size:18px}
.track div.cool{background:#e6edff;color:#1548c8}
.schedule{padding:24px 28px;background:#f1f3f6;border-radius:20px;margin-top:22px;font-size:25px}
.schedule:last-child{background:#eaf0ff}
.schedule em{float:right;font-style:normal;color:#bd4417;font-weight:700}
.schedule:last-child em{color:#164bca}
.schedule div,.labels{display:grid;grid-template-columns:160px 280px 150px 1fr}
.schedule div{margin-top:18px;padding-top:16px;border-top:1px solid #dce1ea}
.labels{padding:0 28px;color:#616679}
.track time{font-size:16px;color:#67707e}
`;
function mobile(brand, title, sub, content, button) {
  return `<main><header>${brand}<span>●　☰</span></header><h1>${title}</h1><small>${sub}</small>${content}<button>${button}</button></main>`;
}
const rows = items => items.map(([name,desc,end])=>`<article><div>${name}<small>${desc}</small></div><i>${end}</i></article>`).join('');
const tools = [['전동 드릴','공구함 A · 18V','선택'],['레이저 수평계','공구함 B · 3축','선택'],['전동 샌더','공구함 C · 원형','선택']];
const times = blocked => '<ul>'+['10:00','11:00','13:00','14:00','15:00','16:00','17:00','18:00'].map(t=>
  t === '14:00' && blocked ? '<li class="off">14:00 마감</li>' : '<li class="'+(t==='14:00'?'on':'')+'">'+t+'</li>').join('')+'</ul>';
const schedule = (first, second, late) => `<div class="schedule">
  <b>${late ? '쿠키 먼저' : '식빵 먼저'}</b><em>${late ? '식빵 15분 지연' : '두 주문 모두 정시'}</em>
  ${[first, second].map(([name, bake, cool, end])=>`<div><strong>${name}</strong><span>${bake}</span><span>${cool}</span><strong>${end}</strong></div>`).join('')}</div>`;
const screens = {
  schedule:'<section style="height:680px"><header>작업 순서 비교<span>오븐 1호</span></header><div class="labels"><span>품목</span><span>오븐 사용</span><span>식힘·포장</span><span>준비 완료</span></div>'+
    schedule(['쿠키','09:50 – 10:05','5분','10:10'],['식빵','10:05 – 10:35','40분','11:15'],true)+
    schedule(['식빵','09:50 – 10:20','40분','11:00'],['쿠키','10:20 – 10:35','5분','10:40'],false)+'</section>',
  tools:mobile('비품나루','어떤 장비가<br>필요하세요?','공동 작업장　/　장비 대여','<nav>전체 장비　3<i>필터 ＋</i></nav>'+rows(tools),'수령 시간 선택'),
  busy:mobile('비품나루','전동 드릴','빌릴 시간을 선택하세요.','<nav>오늘　/　화요일<i>날짜 변경</i></nav>'+times(true)+'<small>14시에는 드릴이 모두 대여 중이에요.</small>','다른 장비 보기'),
  time:mobile('비품나루','언제 가지러<br>오실 건가요?','공동 작업장　/　장비 대여','<nav>오늘　/　화요일<i>날짜 변경</i></nav>'+times(false),'빌릴 수 있는 장비 보기'),
  free:mobile('비품나루','오후 2시에 빌릴 수<br>있는 장비예요','공동 작업장　/　장비 대여','<nav>오늘　14:00<i>시간 변경</i></nav>'+rows(tools.slice(1)),'예약 확인'),
  book:mobile('활자숲','어디까지 읽었나요?','목요일의 독서 모임','<div class="book">바람이<br>머문 숲<br>　<br>◒</div><nav>내 진도<i>−　4장　＋</i></nav>','4장까지 읽었어요'),
  feed:mobile('활자숲','모임의 감상','바람이 머문 숲　/　4장까지 읽음','<blockquote>4장　·　단비<br>첫 장의 편지가 여기서 다시 등장할 줄은 몰랐어요.</blockquote>'+rows([['5장　·　여울','아직 읽지 않은 장이에요.','열기'],['장 번호 없음　·　가람','내용을 가렸어요.','열기']]),'감상 쓰기'),
  warn:mobile('활자숲','다음 장 이야기예요','여울의 감상　/　5장','<blockquote>이 글만 열까요?<br><small>다른 글은 계속 가려 둘게요.</small></blockquote><nav>내 진도<i>4장 유지</i></nav>','이 글만 보기'),
  exception:'<section><header>활자숲　/　감상 열기<span>닫기　×</span></header><h1>5장 이야기가 담겨 있어요</h1><small>여울의 글 한 편만 열어 볼 수 있어요.</small><nav>내 독서 진도<i>4장 유지</i></nav><small>다른 글과 알림은 4장까지만 보여요.</small><button>이 글만 보기</button></section>',
  oven:'<section><header>빵시계　/　주방<span>오늘의 예약　2건</span></header><h1>09:50　우유식빵부터 구워요</h1><small>오븐 1호　·　작업 순서</small><div class="track"><b></b><time>09:50</time><time>10:20</time><time></time><time>10:40</time></div><div class="track"><b>우유식빵</b><div style="grid-column:2">굽기 30분</div><div class="cool" style="grid-column:3/6">식힘·포장 40분　→　11:00</div></div><div class="track"><b>버터쿠키</b><div style="grid-column:3">굽기 15분</div><div class="cool" style="grid-column:4;padding-inline:0">5분</div><time style="padding-left:10px">식힘·포장</time></div></section>'
};
(async () => {
  fs.mkdirSync(media, {recursive:true});
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
  try {
    const page = await browser.newPage({deviceScaleFactor:2});
    await page.setContent('<style>'+fonts+css+'</style>');
    for (const [key, html] of Object.entries(screens)) {
      const book = ['feed','warn','book','exception'].includes(key);
      const tone = book ? ['#b73065','#fff0f6'] : ['oven','schedule'].includes(key) ? ['#164bca','#eaf0ff'] : ['#ce4915','#fff0e7'];
      await page.setViewportSize(html.startsWith('<main>') ? {width:390,height:800} : {width:900,height:key==='schedule'?680:540});
      await page.evaluate(async ([markup,[accent,tint]])=>{
        document.body.style.cssText = '--accent:'+accent+';--tint:'+tint;
        document.body.innerHTML = markup;
        await document.fonts.ready;
      }, [html,tone]);
      await page.screenshot({path:path.join(media,key+'.png')});
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(output,'casebook.html'), compose(plan,output));
})();
