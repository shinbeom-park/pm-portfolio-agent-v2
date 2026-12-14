const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {compose} = require('../.claude/skills/pm-portfolio/scripts/compose.cjs');

function setup(t) {
  const plan = JSON.parse(JSON.stringify(require('../examples/showcase/story.json')));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'story-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'media'));
  for (const file of JSON.stringify(plan).match(/media\/\w+\.png/g))
    fs.writeFileSync(path.join(root,file),'');
  return {plan,p:plan.projects[0],run:()=>compose(plan,root)};
}

test('한 사례의 회고와 전체 쪽 번호를 별개로 표시한다',t=>{
  const {run,p} = setup(t);
  p.pages.unshift(...Array(7).fill(p.pages[0]));
  const html=run();
  assert.match(html,/12\/12/);
  assert.match(html,/<b>13<\/b>/);
  assert.match(html,/83\.3%/);
  assert.ok(html.indexOf('채택')<html.indexOf('검토</b>'));
  assert.doesNotMatch(html,/private.json|data-fill|href="#index/);
});

test('여러 사례의 목차와 돌아가기 대상이 모두 존재한다',t=>{
  const {run,plan,p} = setup(t);
  Object.assign(plan.cover,{title:'테스트 모음',focus:'테스트'});
  plan.projects=Array(5).fill(p);
  const html=run();
  assert.match(html,/href="#part-4-0".*23쪽/);
  assert.match(html,/href="#toc-4"/);
  assert.equal(html.match(/1\/5</g).length,5);
  for(const [,id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="'+id+'"'));
});

test('표지·본문 제외 근거와 잘못된 분모를 거부한다',t=>{
  const {run,p} = setup(t);
  for (const id of ['F1','F4']) {
    p.excluded=[id];
    assert.throws(run,/제외 근거/);
  }
  p.excluded=[];
  p.pages[3].rows[0][2]=0;
  assert.throws(run,/분모/);
});

test('검증 기록만으로 화면 없는 프로젝트를 구성하고 HTML을 이스케이프한다',t=>{
  const {run,plan,p}=setup(t);
  delete p.screens;
  p.pages=p.pages.slice(-1);
  p.name='<script>';
  delete plan.demo;
  const html=run();
  assert.match(html,/&lt;script&gt;/);
  assert.doesNotMatch(html,/<img|<script>|가상 사례/);
});

test('다른 버전과 원격 이미지 및 알 수 없는 장표를 거부한다',t=>{
  const {run,plan,p}=setup(t);
  plan.version='2';
  assert.throws(run,/버전/);
  plan.version=2;
  p.pages[0].frames[0].src='https://example.org/screen.png';
  assert.throws(run,/media/);
  p.pages[0].type='html';
  assert.throws(run,/유형/);
});
