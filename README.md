# PM 포트폴리오 에이전트 v2

[가상 사례 PDF 미리보기](examples/showcase/story.pdf) · [제작 기준](.claude/skills/pm-portfolio/references/casebook.md)

Claude Code와 Codex에서 같은 조판기를 사용합니다. 원본에서 확인한 문제와 대안, 선택 이유, 본인 역할, 검증과 다음 결정을 시간순으로 보여줍니다. 한 프로젝트를 깊게 다루거나 여러 프로젝트를 한 권으로 묶을 수 있습니다.

## 빠른 시작

```text
https://github.com/shinbeom-park/pm-portfolio-agent-v2/tree/main
이 저장소의 에이전트로 내 PM 포트폴리오 만들어 줘
```

Claude Code나 Codex 입력창에 위 두 줄을 붙여 넣으세요. 시작에 필요한 연결은 노션(필수)과 GitHub(선택)뿐입니다. 에이전트가 사용자 권한으로 볼 수 있는 노션 페이지를 읽기만 합니다. 관련 저장소와 서비스 화면도 직접 찾습니다. 프로젝트 목록을 확인하면 바로 PM 공통 역량을 보여 주는 구성 세 가지를 추천합니다.

### 다른 폴더에서 시작할 때

아래는 이 요청을 받은 Claude Code와 Codex가 따르는 절차입니다.

1. 링크가 가리키는 브랜치의 README를 읽는다. 기본 브랜치는 `main`이다. 이미 해당 저장소와 브랜치에서 작업 중이면 바로 3단계로 간다.
2. 다른 폴더라면 “현재 폴더 아래 pm-portfolio-agent-v2에 main 브랜치를 내려받아 시작할까요?”라고 묻는다. 승인 후에만 아래 명령을 실행한다. 같은 경로가 있으면 원격 주소와 브랜치를 확인해 일치할 때만 재사용한다. 다른 파일이나 작업을 덮어쓰지 말고 빈 하위 경로를 제시한다.
3. 내려받은 폴더를 작업 루트로 삼아 [시작 스킬](.claude/skills/pm-portfolio-agent/SKILL.md)을 직접 읽고 같은 대화에서 실행한다. 플러그인 설치나 슬래시 명령을 기다리지 않는다. 자료 링크를 묻지 말고 연결 확인과 검색을 시작한다.

```sh
git clone --single-branch --branch main https://github.com/shinbeom-park/pm-portfolio-agent-v2.git pm-portfolio-agent-v2
```

### Codex 앱·CLI

직접 준비하려면 위 명령으로 내려받고 `cd pm-portfolio-agent-v2`를 실행하세요. 이미 내려받았다면 해당 폴더에서 `git fetch origin`, `git switch main`, `git pull --ff-only origin main` 순서로 최신 작업을 받으세요.

- 앱: 내려받은 `pm-portfolio-agent-v2` 폴더를 프로젝트로 열고 로컬 작업을 시작하세요. 설정의 MCP 서버에서 노션이 이미 연결돼 있는지 확인하세요. 연결이 없으면 HTTP 서버 주소로 `https://mcp.notion.com/mcp`를 등록하고 로그인하세요. 메뉴가 보이지 않으면 아래 CLI 방법을 사용하세요.
- CLI: 같은 폴더에서 `codex mcp list`로 기존 연결을 확인하세요. 노션이 없으면 `codex mcp add notion --url https://mcp.notion.com/mcp`를 실행하세요. 인증이 남았다면 `codex mcp login notion`을 실행하세요. 기존 연결의 이름이 다르면 `notion` 자리에 그 이름을 넣습니다. 브라우저에서 대상 페이지를 열 수 있는 계정으로 승인한 뒤 `codex`를 실행하세요.

앱과 CLI 모두 새 대화에 다음 요청을 붙여 넣으세요.

```text
이 저장소의 에이전트로 내 PM 포트폴리오 만들어 줘
```

목록 확인 후 질문 창이나 번호 목록에서 추천안 세 개 중 하나를 고르거나 직접 순서를 적으세요. 중간에 멈췄다면 같은 폴더에서 “포트폴리오 에이전트, 이어서 해 줘”라고 입력하세요.

Codex는 [AGENTS.md](AGENTS.md)의 안내에 따라 [시작 스킬](.claude/skills/pm-portfolio-agent/SKILL.md)을 읽습니다. `.agents/skills`는 기존 `.claude/skills`를 가리키는 상대 심볼릭 링크입니다. 링크를 지원하지 않는 환경에서도 원본 경로로 시작할 수 있습니다. Codex에서는 원본 보호 원칙을 지시문으로 적용하며 Claude Code의 훅 실행에 의존하지 않습니다.

### Claude Code 플러그인으로 설치하기

아래 설치 명령은 저장소 기본 브랜치를 사용합니다. 플러그인 설치는 개인 작업 폴더에서 터미널을 열고 실행하세요. 첫 줄은 이 저장소를 마켓플레이스로 추가하고 플러그인을 현재 프로젝트에만 설치합니다.

```sh
claude plugin install pm-portfolio-agent --marketplace shinbeom-park/pm-portfolio-agent-v2 --scope local
claude
```

Claude Code 입력창에서 다음과 같이 시작합니다. 설치 전부터 열어 둔 세션에서는 `/reload-plugins`를 입력하세요. 목록에 보이지 않으면 `/exit` 후 같은 폴더에서 `claude`로 다시 엽니다.

```text
/pm-portfolio-agent:pm-portfolio-agent 내 PM 포트폴리오 만들어 줘
```

### 내려받은 폴더에서 Claude Code로 시작하기

해당 폴더에서 `claude`를 실행하세요. [CLAUDE.md](CLAUDE.md)가 공통 지침을 불러옵니다. 입력창에서 `/pm-portfolio-agent`를 실행하거나 아래 요청을 붙여 넣으세요.

```text
내 PM 포트폴리오 만들어 줘
```

## 필요한 연결

- 노션 필수: 읽기 도구가 없으면 현재 환경의 연결 방법을 안내하고 기다립니다. Codex는 위의 [앱·CLI 연결 방법](#codex-앱cli)을 따르세요. Claude 앱에서는 설정 → 커넥터에서 Notion을 연결하세요. Claude Code 터미널에서는 아래 두 줄을 실행하고 입력창에 `/mcp`를 입력해 notion을 선택하고 로그인하세요. 기존 연결이 있으면 그대로 사용합니다.
- GitHub 선택: 연결돼 있으면 사용자 계정의 저장소 목록과 관련 README를 조회합니다. 연결이 없으면 저장소를 붙일 수 없다고 알리고 노션만으로 진행합니다. 노션과 GitHub는 읽기 전용입니다.
- 화면 확보: 노션과 README에서 운영 서비스와 Figma 링크를 찾아 프로젝트에 연결합니다. 공개 가능한 화면이 없으면 승인한 문서나 측정 자료를 먼저 사용합니다. [3][7]

```sh
claude mcp add --transport http notion https://mcp.notion.com/mcp
claude
```

## 진행 순서

![노션과 GitHub에서 프로젝트 찾기, 목록 확인, 구성 선택, 인터뷰, 장표 제작, 공용본 확정과 공고 맞춤](docs/flow.png)

1. 프로젝트 찾기와 확인: 노션에서 프로젝트, 기획서, 회고, 결과 보고서, PRD, 회의록과 데이터베이스를 검색합니다. 같은 프로젝트의 문서를 묶고 이름·기간·한 줄 설명·대표 노션 페이지·공간과 관련 저장소·서비스·Figma를 표로 보여 줍니다. 팀 워크스페이스·팀스페이스와 공간을 구분할 수 없는 페이지는 목록에 먼저 표시하고 허용한 항목만 본문을 읽습니다. 빠진 이름을 말하면 노션과 연결된 GitHub를 다시 검색하고, 목록이 맞다고 확인할 때까지 표를 갱신합니다. 자료 링크는 원할 때만 직접 보내세요.
2. 구성 선택: 문제 정의, 우선순위 결정, 검증과 지표, 협업과 실행을 기준으로 세 안을 만듭니다. 각 안에 프로젝트 순서와 어떤 사례가 어떤 역량을 보여 주는지 한 줄로 적습니다. 가장 권하는 안이 첫 번째입니다. 직접 입력도 가능합니다. 처음부터 직무를 알려 주셨다면 추천 이유에만 참고합니다. [11]
3. 시작 전 인터뷰: 선택한 프로젝트를 읽고 [사실 기록](.claude/skills/pm-portfolio/references/facts.md)을 만듭니다. 역할, 결정 이유, 수치의 출처 중 본인만 아는 내용에 원문 위치를 붙여 한 번에 하나씩 묻습니다. 답에는 ‘본인 확인(날짜)’을 표시합니다. [2][4][5]
4. 장표 제작: [pm-portfolio](.claude/skills/pm-portfolio/SKILL.md)가 원본 읽기, 실물 모으기, 구성, 제작, 리뷰, 사실 대조, 윤문과 내보내기를 진행합니다. 조사·검토·사실 대조는 각각 다른 작업자가 맡습니다. 하위 작업자를 쓸 수 없으면 같은 지시문을 순서대로 수행합니다. 확인된 내용만 싣고 인용은 작은 각주에 둡니다. [ko-polish](.claude/skills/ko-polish/SKILL.md)로 다듬은 문장은 다시 대조합니다. [1][4][5][12]
5. 공용 포트폴리오 확정: PM 공통 역량을 중심으로 만든 PDF를 보고 수정 의견을 주세요. 수정본을 다시 확인하고 확정하면 공용본으로 보관합니다.
6. 공용 이력서 확정: 포트폴리오와 같은 PM 공통 기준으로 작성합니다. 기존 이력서 파일을 받습니다. 없으면 학력·경력·교육·자격을 짧게 묻습니다. [pm-resume](.claude/skills/pm-resume/SKILL.md)이 공용 포트폴리오와 수치·이름·표현을 맞춘 PDF를 만듭니다. 검토와 수정을 거쳐 확정합니다. [4][11]
7. 공고 맞춤: 공고를 확인합니다. 내용을 읽을 수 없으면 캡처나 공고 전문을 받습니다. 이 단계에서 공고의 주요 업무·자격 요건·우대 사항을 근거로 직무별 차이를 반영합니다. 두 공용본의 프로젝트 선택·순서·강조만 바꿔 맞춤 PDF 두 개를 따로 만듭니다. [5][11]

### 이어서 하기

같은 작업 폴더에서 새 세션을 열고 “포트폴리오 에이전트, 이어서 해 줘”라고 입력하세요. 진행 파일은 `workspace/progress.md`입니다. 완료 단계, 선택한 순서, 대기 중인 질문과 확정본 위치를 읽고 노션 접근을 확인한 뒤 이어갑니다.

원본은 읽기 전용입니다. 노션에 작성·댓글·수정 제안을 하지 않습니다. 사실과 미확인 질문은 각각 `workspace/<프로젝트>/notes/facts.md`, `notes/interview-questions.md`에 보관합니다. 공용본은 `workspace/common/`, 맞춤본은 `workspace/jobs/<공고>/`에 둡니다. 읽은 자료와 결과물은 Git에서 제외한 `workspace/` 안에만 저장합니다.

## 실행 도구

훅과 윤문에는 Python 3.9 이상, PDF 제작에는 Node.js와 Playwright, Chromium이 필요합니다. 이력서 검사는 Poppler의 `pdfinfo`, `pdftotext`, `pdftoppm`을 사용합니다. 제작 전에 작업 폴더에서 필요한 도구를 준비하세요.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
```

플러그인 설치 폴더에서도 작업 폴더의 Playwright를 찾도록 macOS·Linux에서는 `export NODE_PATH="$(npm root)"`를 실행한 터미널에서 `claude`를 시작하세요. 시스템 Chromium을 쓴다면 `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`를 실행 파일 경로로 지정하세요.

- 로그인 전 화면: 승인받은 공개 주소를 `node .claude/skills/pm-portfolio/scripts/capture-example.cjs <서비스-URL> <작업-폴더>`에 넣습니다. 필요한 경우에만 해당 서비스에서 확인한 세션 조회용 GET 경로를 `--guest-session`으로 지정합니다.
- 원본 보호: Claude Code에서는 읽기 전용 저장소의 절대 경로를 한 줄씩 적은 파일을 `GUARD_READONLY_FILE`로 지정하면 훅이 해당 경로의 커밋과 푸시를 검사합니다. Git 이력 조회에는 `git --no-pager shortlog -sn HEAD </dev/null`처럼 HEAD 또는 범위를 지정합니다.
- 로컬 파일 열기가 차단된 경우: 저장소 루트에서 `python3 -m http.server 17343 --bind 127.0.0.1`을 실행하세요. 같은 폴더의 다른 터미널에서 `export PM_RENDER_ORIGIN=http://127.0.0.1:17343`을 실행한 뒤 아래 명령을 사용합니다. 작업 후 서버는 Ctrl+C로 종료하고 `unset PM_RENDER_ORIGIN`으로 기본 방식으로 돌아갑니다.

## 공식 문서 확인 범위

<details>
<summary>확인한 도구 버전과 [확인 필요] 항목 펼쳐 보기</summary>

- [확인 필요] 두 줄만 받은 외부 세션이 브랜치 README를 자동으로 읽는지, 연결된 노션 검색 결과에서 개인·팀 공간을 구분할 수 있는지, GitHub 계정에서 어느 저장소까지 조회되는지는 실제 연결 환경에서 확인해야 합니다. 공간을 구분하지 못하면 사용자 확인 전까지 본문을 열지 않습니다.

Codex CLI 0.177.3의 패키지 README, `codex mcp` 하위 명령 도움말, `skills/list`와 `codex debug prompt-input`으로 실행 방법, MCP 등록·로그인 명령 형식, 저장소 스킬 네 개와 공통 지침 로드를 확인했습니다.

- [확인 필요] [Codex 앱](https://developers.openai.com/codex/app/)의 [MCP](https://developers.openai.com/codex/mcp/) 메뉴 위치, CLI 연결 공유와 노션 OAuth 승인 후 실제 페이지 열람은 로컬에서 확인해야 합니다.
- [확인 필요] 앱에서 [저장소 스킬](https://developers.openai.com/codex/skills/)·[AGENTS.md](https://developers.openai.com/codex/guides/agents-md/)을 인식하는 방식과 세션별 질문 창·[하위 작업자](https://developers.openai.com/codex/subagents/) 사용 여부는 버전과 설정에 따라 확인해야 합니다.

Claude Code CLI 2.1.346에서 로컬 마켓플레이스 설치와 구성 요소를 확인했습니다. 같은 버전의 공식 도구 명세(`sdk-tools.d.ts`)에 따라 `AskUserQuestion`에 세 안을 주면 직접 입력 항목이 자동으로 붙습니다. 도구가 없으면 번호 목록으로 묻습니다.

- [확인 필요] [스킬](https://code.claude.com/docs/en/skills) 자동 선택과 [플러그인](https://code.claude.com/docs/en/plugins) 재로딩, 링크만 전달한 세션에서의 README 열람·전환은 설치 버전과 권한에 따라 실제 대화에서 확인해야 합니다.
- [확인 필요] [작업자](https://code.claude.com/docs/en/sub-agents)의 연결별 도구 상속과 [권한](https://code.claude.com/docs/en/permissions)·[훅](https://code.claude.com/docs/en/hooks)의 실제 적용 범위, [노션 연결](https://developers.notion.com/docs/get-started-with-mcp)과 [MCP](https://code.claude.com/docs/en/mcp) 로그인 화면은 연결한 세션에서 확인해야 합니다.

</details>

## 출처

<details>
<summary>출처 12개 펼쳐 보기</summary>

번호는 저장소의 모든 문서(README, 스킬, 기준 문서)에서 같은 번호를 씁니다.

- [1] Government Digital Service, [Sharing user research findings](https://www.gov.uk/service-manual/user-research/sharing-user-research-findings)
- [2] Government Digital Service, [Analyse a research session](https://www.gov.uk/service-manual/user-research/analyse-a-research-session)
- [3] Government Digital Service, [Getting informed consent for user research](https://www.gov.uk/service-manual/user-research/getting-users-consent-for-research)
- [4] W3C, [PROV-Overview](https://www.w3.org/TR/prov-overview/)
- [5] Reuters, [Reuters Journalistic Standards](https://reutersagency.com/about/standards-values/)
- [6] Microsoft, [Top 10 tips for Microsoft style and voice](https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice)
- [7] W3C Web Accessibility Initiative, [Complex Images](https://www.w3.org/WAI/tutorials/images/complex/)
- [8] W3C Web Accessibility Initiative, [Understanding SC 1.4.1: Use of Color](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- [9] W3C Web Accessibility Initiative, [Headings](https://www.w3.org/WAI/tutorials/page-structure/headings/)
- [10] 원티드, [인사담당자가 직접 말하는, 서류 통과가 잘 되는 이력서](https://www.wanted.co.kr/events/article_23_01_06)
- [11] 원티드, [채용 담당자를 사로잡는 경력직 이력서 쓰는 법](https://www.wanted.co.kr/events/article_23_01_09)
- [12] im-not-ai 프로젝트, [im-not-ai · Humanize Korean](https://github.com/epoko77-ai/im-not-ai/tree/06e8c3d)

</details>

## 포트폴리오 완성 예시

[가상의 단일 사례](examples/showcase/story.pdf)와 [v2 입력](examples/showcase/story.json)을 비교해 보세요. 개인 문서를 연결하지 않고 아래 명령으로 테스트할 수 있습니다. 실행 도구를 먼저 설치하세요.

```sh
node examples/showcase/build.cjs --v2
node .claude/skills/pm-portfolio/scripts/render.cjs workspace/story-demo/casebook.html --pdf --no-private
node --test tests/*.test.cjs
```

실제 제작은 별도 workspace/ 하위 폴더에 새 plan.json을 작성하고 compose.cjs로 조판합니다. 사용자 자료, 승인 기록, 결과물은 커밋하지 마세요. 자동 검사는 수치의 출처와 이미지 속 개인정보를 판별하지 못합니다.

### 이전 형식 호환 예시

<details>
<summary>가상 프로젝트 세 편을 묶은 9쪽 예시 펼쳐 보기</summary>

[가상 프로젝트 세 편을 묶은 9쪽 PDF](examples/showcase/sample.pdf)에서 표지의 사례를 누르면 해당 프로젝트로 이동합니다. 장비 대여는 두 예약 흐름과 과업 완료율, 독서 모임은 공개 조건과 예외 화면, 제과점은 작업 순서에 따른 시간 차이를 보여 줍니다. 화면과 수치는 예시용입니다.

에이전트는 [가상 근거](examples/showcase/evidence.md)와 [기획안](examples/showcase/plan.json)이 어떻게 연결되는지 먼저 확인합니다. 실제 제작에는 사용이 허용된 자료로 새 기획안을 씁니다. [사례집 제작 절차](.claude/skills/pm-portfolio/references/casebook.md)에 따라 장마다 판단을 설명할 근거를 고르고 렌더링한 결과를 검토합니다.

</details>

## 예시 명령

저장소 루트에서 다음 명령으로 가상 화면과 사례집을 다시 만들 수 있습니다. 결과는 `workspace/showcase-demo/out/deck.pdf`입니다. 이 폴더는 예시 전용입니다.

```sh
node examples/showcase/build.cjs
node .claude/skills/pm-portfolio/scripts/render.cjs workspace/showcase-demo/casebook.html --pdf --no-private
node --test tests/compose.test.cjs
```

기존 예시는 아래 명령을 사용합니다.

1. 포트폴리오 예시: 가상 서비스 「비품나루」의 [장표](examples/sample-project/deck.html) 2쪽을 PDF와 쪽별 PNG로 내보낸다. 장표 아래의 「근거 F1 · F2」 같은 표시를 [사실 기록](examples/sample-project/notes/facts.md)의 같은 번호 줄과 맞춰 보면, 장표의 문장과 수치가 어느 근거에서 왔는지 확인할 수 있다.

```sh
node .claude/skills/pm-portfolio/scripts/render.cjs examples/sample-project/deck.html --pdf
```

2. 이력서 빈 틀: 이력서 템플릿(이름, 프로젝트, 경력, 학력 자리에 작성 안내가 들어간 A4 한 장)을 PDF와 PNG로 만든다. `--no-private`를 붙이면 이메일과 연락처 칸이 「비공개」로 표시된다. 실제 이력서는 이 틀을 복사해 채운다.

```sh
node .claude/skills/pm-resume/scripts/build.cjs .claude/skills/pm-resume/assets/template.html --png --no-private
```
