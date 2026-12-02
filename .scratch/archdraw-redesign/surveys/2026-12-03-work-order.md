# 작업 순서 그림 조사

대상: 구현 계획의 작업이 어떤 순서로 가고 무엇이 무엇을 막는지 보이는 그림. 작업의 모양, 화살표의 뜻, 같이 할 수 있는 작업의 자리, 위험한 작업의 표시, 개수 한도.
조사: 2026-12-03. 에이전트가 직접 열었다. 서브에이전트는 쓰지 않았다. 레포마다 그림 지침이 든 폴더(`draw/gen-surveys.py`의 경로)를 아래 낱말로 한 번 grep하고, 일치한 파일을 열었다. 낱말은 `roadmap`, `gantt`, `milestone`, `critical path`, `task graph`, `dependency graph`, `blocked by`, `rollout`, `migration step`, `order of work`, `work breakdown`, `implementation plan`, `PERT`, `precedence`, `depends on`, `project plan`이다. "없음"은 이 범위 안의 결과다. [doc]은 문서, [grep]은 grep 결과나 파일 이름만 본 것이다.
상태: 19곳 모두 행이 있다. 커밋은 이 세션에 `git rev-parse`로 다시 읽었고 `2026-12-02-flow.md`와 같다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | 그림 종류는 없다. 보드의 관계로 나타낸다. 계획이 맨 위 보드이고 PR이나 변경마다 자식 보드 하나를 둔다. 자식의 `dependsOn`에는 실제로 딛고 선 보드만 적고, 읽기 편한 순서를 만들려고 적지 않는다. 계획의 독립인 조각에는 의존을 적지 않는다 | [doc] `packages/review/instructions/authoring.md:9-12` |
| archify | `e3784882` | 없음. `waterfall`은 실행 시간의 막대 그림이고 선후 관계 모델이 없어 critical path를 그리지 않는다고 적는다. 렌더러는 architecture, class, dataflow, erd, explainer, lifecycle, sequence, timeline, tree, waterfall, workflow다 | [doc] `archify/renderers/waterfall/README.md:64-65`; [grep] `archify/renderers/`의 폴더 이름 |
| humanlayer-skills | `4d69d20f` | 없음 | [grep] `plugins/show-me`의 md에서 낱말 0건 |
| visual-explainer | `9d5f880b` | 계획 페이지가 있다. 맨 위에 바뀌는 것을 시스템 그림으로 그리고 ①②③을 붙인다. 그 옆의 주장 트리는 동작으로 나누고 파일, 레이어, 작업 순서로 나누지 않는다. 읽는 사람이 결정을 페이지에서 답한다. 작업 순서의 그림은 없다 | [doc] `plugins/visual-explainer/references/plans.md:3,18-21,47`, `plugins/visual-explainer/commands/generate-visual-plan.md:3` |
| answer-me-with-html | `edccab07` | 없음. `timeline`은 역사와 단계(History / phases)를 적는 표다 | [doc] `skills/answer-me-with-html/SKILL.md:156` |
| effective-html | `5ce160a3` | `html-plan` 스킬이 계획 문서를 맡는다. 계획에 필요한 것만 고른다(단계나 순서, 상태와 결정 지점, 담당, 의존과 위험, 합격 검사, 열린 질문). 순서와 의존은 실제로 있는 곳에만 보인다. 흐름 그림이나 타임라인은 순서가 훨씬 쉽게 읽힐 때만 쓴다. 원문에 없는 타임라인, 진행률, 상태 배지를 더하지 않는다 | [doc] `skills/html-plan/SKILL.md:19-28,34,36`, `skills/html/SKILL.md:20` |
| diagram-design | `f6db0dec` | 셋이 있다. Gantt는 시작과 끝 날짜가 있는 작업을 단계로 묶어 가로 시간축에 막대로 그린다. 막대 하나만 강조한다(핵심 산출물이나 critical path). 작업 12개, 단계마다 같이 가는 줄 5개가 한도다. 작업 사이의 의존 화살표는 넣지 말라고 한다. Dependency Graph는 패키지·모듈·서비스의 의존을 그린다. 부모가 둘 이상인 노드나 순환이 있을 때만 쓰고 아니면 Tree를 쓴다. 깊이별로 줄을 세우고 노드마다 자기에게 기대는 수를 적는다. 노드 9개, 선 14개, 줄 4개가 한도다. Steps는 순서가 곧 주장인 3~7단계를 한 줄로 그리고 한 단계만 강조한다(결정, 변환, 위험). 갈림, 시간 눈금, 레인이 없다 | [doc] `skills/diagram-design/references/type-gantt.md:3,12,35-37`, `type-dependency.md:3,7,9,22-24`, `type-steps.md:3,5,39-40` |
| excalidraw-diagram-skill | `8646fcc9` | 없음 | [grep] `SKILL.md`에서 낱말 0건(일치한 `:411`은 "property" 안의 글자다) |
| Understand-Anything | `b861852d` | 없음. 일치한 줄은 코드의 의존 분석과 코드를 배우는 순서(tour)다. 작업의 순서가 아니다 | [grep] `understand-anything-plugin/agents/tour-builder.md:10,81`, `skills/understand-chat/SKILL.md:60` |
| pr-lens | `d94e0b07` | 없음. 일치한 두 줄은 "depends on"의 일반 용법이다 | [grep] `packages/agent-skill/manual.md:51,287` |
| drawio-skill | `65504951` | gantt는 Mermaid로 써서 변환한다고만 한다. 표기 규칙은 없다 | [doc] `skills/drawio-skill/SKILL.md:22` |
| open-design | `59e4f2ae` | 없음. 폴더 이름이 일치한 `plan-design-review`는 화면 디자인을 점수로 리뷰하는 스킬이다 | [doc] `skills/plan-design-review/SKILL.md:1-8` |
| anatomy | `1482e846` | 없음. 박스·화살표 그림을 금지한다 | [doc] `SKILL.md:29-39` (`2026-12-01-system-structure.md`에서 옮김) |
| system-design-101 | `b28380a4` | 없음. 글 한 편에 그림 한 장을 붙인 설명 글 모음이다. 표기 지침이 없다 | [grep] `data/guides`에서 낱말이 든 파일 이름만 봤다 |
| system-design-primer | `ae9bbd7b` | 없음. 일치한 줄은 일반 용법이다 | [grep] `README.md:192,559` |
| stack-diagram | `9175bde8` | 없음. 스택 구성 그림 전용이다 | [doc] `skills/stack-diagram/SKILL.md:35-37` (`2026-12-02-flow.md`에서 옮김) |
| system-design-academy | `c6160c97` | 없음. README는 외부 글 링크 색인이다 | [grep] `README.md` (`2026-12-02-sequence.md`에서 옮김) |
| sketchy | `c246cd47` | 없음 | [grep] `skill/SKILL.md`에서 낱말 0건 |
| mellamopablo-skills | `72199a85` | 그림은 없다. PR 요약의 머리에 이 PR이 필요로 하는 PR을 한 줄로 적는다(Stacked on, Depends on, Deploys with). 그 PR이 열려 있을 때만 적는다 | [doc] `skills/summarize-pr/SKILL.md:92` |

## 조사 대상 밖에서 같이 본 곳

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| pstack | `f905b88e` | 여러 PR로 가는 계획 파일의 틀이다. PR마다 절 하나를 두고 `Depends on` 줄을 적는다. 진행 목록에 의존 그래프를 글로 적는다(독립인 PR이 먼저이고, 의존하는 PR은 부모가 머지된 뒤다). 위험은 부록에 PR과 함께 적는다. 그림은 없다 | [doc] `skills/poteto-mode/playbooks/multi-phase-plan.md:8,48-49,80,146-148` |
| mattpocock-skills | `5beb35b0` | 계획을 티켓으로 나눈다. 티켓은 모든 레이어를 좁게 꿰는 수직 조각이고, 티켓마다 자기를 막는 티켓을 적는다. 그림은 없다 | [doc] `skills/engineering/to-tickets/SKILL.md:3,9,31-33` |
| Anthropic AI-Native SDLC 플레이북 | 해당 없음 | 구현 계획에 바뀌는 파일, 작업 순서, 위험, 증명을 적는다. 엔지니어가 코드 생성 전에 계획을 승인하고, 무엇이 깨질 수 있는지와 어느 단계가 가장 위험한지를 묻는다. 그림은 없다 | [doc] `raw-articles/The AI-Native SDLC playbook  Claude by Anthropic.md:247-249,259-272,278` |
| OpenAI AI-Native Engineering Team 가이드 | 해당 없음 | 계획 단계에서 우선순위, 장기 방향, 작업 순서, 트레이드오프는 사람이 맡는다 | [doc] `raw-articles/Building an AI-Native Engineering Team – Codex.md:54` |
| 선후 관계 그림(PERT, precedence diagram), Gantt | 해당 없음 | 선후 관계 그림은 노드가 작업이고 화살표가 "앞 작업이 끝나야 뒤 작업을 시작한다"다. Gantt는 가로가 날짜인 막대다 | 사전 지식. 이 세션에 원문을 열지 않았다 |

위키 색인을 낱말(구현 계획, 작업 순서, 작업 분해, 의존 그래프, 계획 리뷰, 수직 슬라이스, 티켓 분해)로 검색했고 이 그림의 표기를 말하는 글을 찾지 못했다.

## 서로 다른 방식

- 그림 없이 글로 적는다. 작업마다 "무엇에 의존하나" 한 줄(pstack, mattpocock-skills, mellamopablo-skills, whiteboard의 `dependsOn`).
- 날짜 막대(diagram-design의 Gantt). 의존 화살표는 넣지 않는다.
- 선후 관계의 그래프(diagram-design의 Dependency Graph는 패키지가 대상이다. 작업이 대상인 곳은 표준뿐이다).
- 한 줄로 늘어선 단계(diagram-design의 Steps). 갈림이 없다.
- 순서를 그리지 않고 바뀌는 것을 시스템 그림 위에 그린다(visual-explainer).
- 순서와 의존은 실제로 있는 곳에만 보인다(effective-html, whiteboard).
- 강조는 하나만. 가장 위험하거나 중요한 작업(diagram-design의 Gantt와 Steps).
- 개수 한도. 작업 12(Gantt), 노드 9(Dependency Graph), 단계 7(Steps).

## 에이전트의 판단

- 흐름·분기 그림과 다른 종류다. 흐름·분기에서 갈라진 화살표는 조건에 따라 하나만 간다. 작업 순서에서 갈라진 화살표는 둘 다 한다. 같은 모양으로 그리면 읽는 사람이 틀리게 읽는다. 화살표의 뜻도 다르다("다음 단계"와 "먼저 끝나야 한다").
- 시간축 그림과도 다르다. 에이전트의 계획에는 실제 날짜와 기간이 없다. 막대의 길이를 지어내면 "지어낸 값은 구조 그림에 넣지 않는다"와 부딪힌다. 그래서 Gantt를 쓰지 않는다.
- "무엇이 어디서 바뀌나"는 지금의 종류와 변경 표시가 이미 맡는다(visual-explainer의 방향). 작업 순서 그림은 순서, 의존, 위험만 맡고, 작업마다 고치는 곳의 이름을 적어 두 그림을 잇는다.
- 작업이 한 줄로만 이어지면 그림이 글 목록보다 나을 것이 없다. 갈라지거나 모이는 곳이 있을 때 그린다(effective-html, whiteboard, diagram-design의 Dependency Graph 조건).
