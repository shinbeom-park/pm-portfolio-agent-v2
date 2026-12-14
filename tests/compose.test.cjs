const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {compose} = require('../.claude/skills/pm-portfolio/scripts/compose.cjs');
const demo = require('../examples/showcase/plan.json');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'casebook-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  fs.mkdirSync(path.join(root, 'media'));
  const plan = JSON.parse(JSON.stringify(demo));
  for (const src of JSON.stringify(plan).match(/media\/[a-z]+\.png/g)) {
    fs.writeFileSync(path.join(root, src), '');
  }
  return {root, plan, project:plan.projects[0]};
}

test('가상 사례는 연락처 없이 한 문서로 묶고 모든 이동 대상을 만든다', t => {
  const {plan, root} = fixture(t);
  const html = compose(plan, root);
  assert.equal(html.match(/<section /g).length, 9);
  assert.doesNotMatch(html, /data-fill|private.json/);
  assert.match(html, /83\.3%/);
  assert.match(html, /<small>8 – 9쪽<\/small>/);
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="'+id+'"'));
});

test('표지가 없으면 첫 사례가 1쪽이며 표지 링크가 없다', t => {
  const {plan, root} = fixture(t);
  delete plan.cover;
  const html = compose(plan, root);
  assert.doesNotMatch(html, /href="#index-/);
  assert.match(html, /class="pg">1</);
});

test('다섯 번째 사례는 두 번째 목차에서 연결된다', t => {
  const {plan, root, project} = fixture(t);
  plan.projects.push(project, project);
  const html = compose(plan, root);
  assert.match(html, /id="index-4"/);
  assert.match(html, /href="#case-4-0"/);
  assert.match(html, /<small>14 – 16쪽<\/small>/);
});

test('제외 근거가 승인 근거보다 우선하고 미승인 근거도 막는다', t => {
  const {plan, root, project} = fixture(t);
  project.excluded = ['F2'];
  assert.throws(()=>compose(plan,root), /사용할 수 없는 근거/);
  project.excluded = [];
  project.pages[0].refs.push('X');
  assert.throws(()=>compose(plan,root), /사용할 수 없는 근거/);
});

test('비율 범위와 필수 이미지 경로를 확인한다', t => {
  const {plan, root, project} = fixture(t);
  const row = project.pages[1].rows[0];
  for (const n of [-1, 25, 1.5]) {
    row[1] = n;
    assert.throws(()=>compose(plan,root), /분자와 분모/);
  }
  row[1] = 15;
  for (const src of ['media/../x.png', 'https://example.org/a.png', 'media/file.svg']) {
    project.screens[0].src = src;
    assert.throws(()=>compose(plan,root), /media/);
  }
});

test('새 기획안에는 예시나 근거 ID가 자동으로 들어가지 않는다', t => {
  const {root} = fixture(t);
  const plan = {projects:[{
    name:'테스트',tone:'green',summary:'검증',approved:['test-id'],refs:['test-id'],
    facts:[['역할','검토']],caption:'시안',screens:[{src:'media/time.png',alt:'시간'}],
    pages:[{type:'document',tab:'규칙',title:'조건 확인',focus:'조건',source:'기록',refs:['test-id'],
      lines:[['<script>', '자료']], observation:'관찰',context:'맥락',action:'판단',reason:'이유'}]
  }]};
  const html = compose(plan,root);
  assert.doesNotMatch(html, /비품나루|활자숲|빵시계|test-id|<script>/);
  assert.match(html, /&lt;script&gt;/);
});
