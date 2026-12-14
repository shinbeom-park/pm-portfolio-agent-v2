// v2: 화면·근거를 로컬에서만 조합한다. v1의 입력 검증과 이스케이프를 공유한다.
const fs = require('node:fs');
const path = require('node:path');

module.exports = function story(plan, {check, text, list, heading, image}) {
  const projects = list(plan.projects, 1, 12, '프로젝트');
  const demo = plan.demo === true ? '가상 사례　·　' : '';
  const sections = [];
  const index = [];
  const totalCovers = Math.ceil(projects.length / 4);
  const css = ['deck.css', 'story.css'].map(name =>
    fs.readFileSync(path.join(__dirname, '../assets', name), 'utf8')).join('\n');
  const tag = (title, body) => '<article><h3>'+text(title)+'</h3><p>'+text(body)+'</p></article>';
  const figure = item => '<figure>'+image(item)+'<figcaption>'+text(item.label)+'</figcaption></figure>';
  function proof(page) {
    switch (page.type) {
      case 'decision':
        return '<div class="options">'+list(page.options, 2, 4, '대안').map(([name, why], i) =>
          '<div><b>'+(i ? '검토' : '채택')+'</b>'+tag(name, why)+'</div>').join('')+'</div>';
      case 'chart': {
        const rows = list(page.rows, 2, 5, '측정값');
        const series = rows.map(([label, n, base]) => {
          check(Number.isSafeInteger(n) && Number.isSafeInteger(base) && n >= 0 && n <= base && base > 0, '분자와 분모 확인');
          const rate = +(100*n/base).toFixed(1);
          return '<div class="measure"><b>'+text(label)+'</b><small>'+n+' / '+base+'</small><strong>'+rate+'%</strong>'+
            '<div><i style="width:'+rate+'%"></i></div></div>';
        });
        return '<div class="plot"><h3>'+text(page.unit)+'</h3>'+series.join('')+'</div>';
      }
      case 'document':
        return '<div class="record"><h3>'+text(page.source)+'</h3>'+
          list(page.lines,1,4,'발췌').map(pair=>tag(...pair)).join('')+'</div>';
      case 'screen': case 'sequence':
        return '<div class="frames">'+list(page.frames,page.type==='screen'?1:2,page.type==='screen'?1:4,'화면').map(figure).join('')+'</div>';
      default: throw Error('장표 유형 확인');
    }
  }
  function content(page) {
    const visual = proof(page);
    if (page.type === 'decision' && page.frames) {
      return visual+'<div class="frames">'+list(page.frames,1,2,'결정 화면').map(figure).join('')+'</div>';
    }
    const analysis = tag(page.observation, page.context)+tag(page.action, page.reason);
    return visual+'<aside>'+analysis+'</aside>';
  }
  function cover(start) {
    const one = projects.length === 1;
    const p = projects[start];
    const identity = one ? '<p>'+text(p.product)+'</p><h1>'+text(p.name)+'</h1>'+heading(p)+
      '<div class="role">'+text(p.team)+'　·　'+text(p.role)+'</div>' :
      '<h1>'+text(plan.cover.name)+'</h1>'+heading(plan.cover);
    const right = one && p.screens?.length ?
      '<div class="hero">'+list(p.screens,1,2,'대표 화면').map(image).join('')+'</div>' :
      '<nav>'+index.slice(start,start+4).join('')+'</nav>';
    return '<section class="slide book story front2" id="toc-'+start+'"><header>'+demo+text(plan.cover.label)+
      '<span>'+text(one ? plan.cover.name : plan.cover.period)+'</span></header><main><div>'+identity+'</div>'+right+
      '</main><footer><span>'+text(one ? plan.cover.period : plan.cover.label)+'</span><span>'+
      (one ? text(p.scope) : (1+start/4)+' / '+totalCovers)+'</span></footer></section>';
  }
  projects.forEach((p,i)=>{
    const allowed = new Set(list(p.approved,1,1000,'승인 근거'));
    const blocked = new Set(p.excluded || []);
    const verify = item => {
      for (const key of list(item.refs,1,1000,'근거 ID')) {
        check(typeof key === 'string' && key.trim() && allowed.has(key) && !blocked.has(key),'미승인 또는 제외 근거');
      }
    };
    verify(p);
    const pages = list(p.pages,1,100,'본문');
    const start = totalCovers + sections.length + 1;
    index.push('<a href="#part-'+i+'-0"><b>'+text(p.name)+'　<small>'+text(p.team)+'</small></b><strong>'+start+
      '쪽</strong><p>'+text(p.title)+'</p></a>');
    const context = text(p.product)+'　·　'+text(p.role);
    pages.forEach((page,j)=>{
      verify(page);
      const num = String(start+j).padStart(2,'0');
      const last = page.closing === true;
      check(!last || j===pages.length-1,'마무리 위치 확인');
      const brand = '<a href="#toc-'+(i-i%4)+'">'+text(p.name)+'</a>';
      sections.push('<section id="part-'+i+'-'+j+'" class="slide book story '+(last?'closing':'')+'">'+
        '<header><div>'+demo+brand+'　·　'+text(page.stage)+'<small>'+(j+1)+'/'+pages.length+
        '</small></div><span>'+text(page.when)+'</span></header>'+heading(page)+'<p class="lead">'+text(page.lead)+
        '</p><main class="'+(page.type==='sequence'?'flow':'pair')+'">'+content(page)+'</main>'+
        '<footer><span>'+(!j && projects.length>1 ? context : page.note ? text(page.note) : '')+
        '</span><b>'+num+'</b></footer></section>');
    });
  });
  const covers = Array.from({length:totalCovers},(_,i)=>cover(i*4));
  return '<!doctype html><html lang="ko"><meta charset="utf-8"><title>PM 포트폴리오</title><style>'+
    css+'</style><body>'+covers.concat(sections).join('\n')+'</body></html>';
};
