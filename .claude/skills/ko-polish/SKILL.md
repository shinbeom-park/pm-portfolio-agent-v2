---
name: ko-polish
description: 한국어 포트폴리오와 이력서의 문장을 진단하고 사실을 보존한 윤문본과 변경 표시본을 작성한다.
---

# 한국어 윤문

독자가 필요한 정보를 앞에 두고 불필요한 표현을 줄인다. 원문의 수치, 주체, 고유명사, 인용, 주장 강도는 보존한다. [5][6][12]

Codex에서는 [시작 스킬의 실행 환경](../pm-portfolio-agent/SKILL.md#실행-환경)에 따라 이 파일의 원본 폴더를 기준으로 스크립트 경로를 해석한다.

1. [빠른 진단 규칙](references/im-not-ai/quick-rules.md)과 [진단 인덱스](references/im-not-ai/diagnosis-rules.md)에서 표현 후보를 확인한다. 진단은 문맥에 적용하며 전문 용어, 지표 정의와 제목의 역할을 유지한다. [12]
2. 이미지와 스타일의 상대 경로를 유지한 사본을 작업 폴더에 만든다. 장표는 `node ${CLAUDE_SKILL_DIR}/../pm-portfolio/scripts/text.cjs <deck.html>`로 글을 추출하고 `python3 ${CLAUDE_SKILL_DIR}/scripts/lexicon_hits.py <글 파일>`로 어휘 후보를 찾는다.
3. [편집 지침](references/im-not-ai/rewriting-playbook.md)과 [어휘 사전](references/im-not-ai/lexicon.json)의 문맥 조건을 확인한 뒤 수정한다. 윤문으로 인과나 주체가 달라질 수 있는 문장은 원문과 대조한다. [5][12]
4. `scripts/mark_diff.py <원본> <윤문본> <표시본>`으로 변경을 표시한다. 문서 구조가 바뀌면 `scripts/before_after.py`로 전후 표를 만든다. 장표는 포트폴리오의 `render.cjs`, 문서 표시본은 `scripts/html2pdf.cjs`로 PDF를 생성한다. [검증 항목](references/im-not-ai/quick-rules.md#윤문-검증)에 따라 사실 보존 여부와 변경 범위를 확인하고, 남은 항목은 결과와 함께 보고한다. 지원자가 제출본을 확정한다.

## 출처

- [5] Reuters, [Reuters Journalistic Standards](https://reutersagency.com/about/standards-values/)
- [6] Microsoft, [Top 10 tips for Microsoft style and voice](https://learn.microsoft.com/en-us/style-guide/top-10-tips-style-voice)
- [12] im-not-ai 프로젝트, [im-not-ai · Humanize Korean](https://github.com/epoko77-ai/im-not-ai/tree/06e8c3d)
