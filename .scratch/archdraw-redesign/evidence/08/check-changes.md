# 바꾼 검사 단언 (PR 본문용)

스펙이 규칙을 바꿨기 때문에 바꾼 것이다. 통과시키려고 바꾼 것이 아니다. 근거 줄은 `.scratch/archdraw-redesign/spec.md`의 Testing Decisions("이 스펙이 바꾸는 지금의 검사", 검사 2)다.

## `scripts/check-skill-docs.mjs`

| | 전 | 뒤 | 근거 |
|---|---|---|---|
| 1 | `SKILL.md`에 `disable-model-invocation: true`가 있다("stays manual-only") | `SKILL.md`에 `disable-model-invocation: true`가 없다. `agents/openai.yaml`에 `allow_implicit_invocation: true`가 있다 | "사용자가 불러야만 동작한다는 '자동 호출을 허용한다'로 뒤집힌다", 검사 2 "진입점이 자동 호출을 허용한다" |
| 2 | `routing-table.md`가 상황 23개를 나열하고, 이름이 겹치지 않고, `situations/`에 상황마다 문서가 하나다 | `SKILL.md`의 종류 표가 그림 종류 12개를 나열하고, 이름이 겹치지 않고, `references/templates/`에 종류마다 템플릿이 하나다 | "상황 23개가 모두 있고 네 칸을 가진다는 '열두 템플릿'으로 바뀐다", 검사 2 "열두 템플릿이 모두 있고" |
| 3 | `SKILL.md`와 `routing-table.md`가 "twenty-three"라고 쓴다 | `SKILL.md`가 "twelve"라고 쓴다 | 같은 줄 |
| 4 | 상황 문서마다 제목과 네 칸(`**Question:**`, `**Diagram:**`, `**Required elements:**`, `**Routing exceptions:**`)이 있고, 색인의 질문이 문서의 질문과 같다 | 템플릿마다 제목(표의 종류 이름)과 다섯 칸(`## Question it answers`, `## Must draw`, `## Notation only this kind uses`, `## Limits`, `## Example drawing`)이 이 순서로 한 번씩 있고, `## Must draw`에 항목이 하나 이상 있고, 표의 질문이 템플릿의 질문과 같다 | 검사 2 "종류마다 '꼭 그릴 것' 칸이 있다". 칸의 목록은 스펙 Implementation Decisions "칸은 답하는 질문, 꼭 그릴 것, 그 종류만의 표기 규칙, 한도, 예시 그림이다" |
| 5 | `zoom-levels.md`가 줌 레벨 다섯 이름을 쓴다 | 없앴다 | "줌 레벨 다섯 이름이 있다는 없어진다" |
| 6 | "표기의 값이 없다" 검사(색, px, 크기, 고정 글자 다섯)를 읽는 파일: `SKILL.md`, `canvas-ops.md`, `routing-table.md`, `zoom-levels.md`, `saving.md`, 상황 문서 23개 | 같은 검사를 `SKILL.md`, `canvas-ops.md`, `saving.md`, 템플릿 12개에 건다. 규칙 자체는 그대로다 | 검사 2 "스킬에 표기의 값이 없다(지금 검사 그대로)". 지운 파일이 빠지고 새 파일이 들어갔을 뿐이다 |

바꾸지 않은 단언: 줄 수 한도, `allowed-tools`, `batch_create_elements`, CLI 폴백, `guide://canvas`와 `scripts/archdraw guide`, 저장 상태 줄과 `saving.md`, 캔버스 세션(`session_start`, `projectPath`, `session start --project`, `--session <key>`), 업스트림 서버 힌트, 업스트림 스킬과 `install-skill`.

## 지운 파일을 가리키던 다른 검사 둘

계획(plan.md 08)은 "`scripts/check-mcp-stdio.mjs`는 이 이름을 검사하지 않는다"고 적었지만 틀렸다. 둘 다 지운 파일의 이름을 직접 읽어서, 고치지 않으면 실패한다. 무엇을 보는지는 그대로 두고 대상만 옮겼다.

| 파일 | 전 | 뒤 |
|---|---|---|
| `scripts/check-mcp-stdio.mjs:370` (`npm test`) | 시험 준비 단언: `references/situations/` 아래 파일이 있다(하위 폴더의 resource도 서버가 내보내는지 보려는 것) | `references/templates/` 아래 파일이 있다. 하위 폴더를 보는 목적은 같다 |
| `scripts/check-pack-contents.mjs` (CI에서만) | npm 묶음에 `routing-table.md`, `zoom-levels.md`, 상황 문서 23개가 있다 | 셋을 빼고 템플릿 12개가 있다 |
