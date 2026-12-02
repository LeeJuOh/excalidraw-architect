# 대안 비교 조사

대상: 설계 대안 둘 이상을 사용자가 비교해 고르게 하는 그림. 대안을 어떻게 나란히 놓나, 차이를 어떻게 보이나, 얻는 것과 잃는 것을 어디에 적나. 조건(정상, 실패)에 따라 동작이 달라지는 것을 어떻게 보이나.
조사: 2026-12-02(열다섯째 세션). 에이전트가 직접 열었다. 서브에이전트는 쓰지 않았다. 19곳의 문서(`*.md`, `*.d.ts`)를 낱말(`side by side`, `trade-off`, `alternative`, `option A`, `two designs`)로 한 번 grep하고, 나온 줄 가운데 그림 규칙을 말하는 파일을 열었다. [doc]은 연 문서, [grep]은 grep 결과만 본 것이다. 주 참고 세 곳은 한 번 더 한도 없이 grep했다(whiteboard `packages/review/instructions/`, archify `archify/`, humanlayer-skills `plugins/show-me`·`plugins/visual-pr`). 나머지 레포는 레포마다 앞에서 9~12줄까지만 봤으므로 "없음"은 그 범위 안의 결과다.
상태: 19곳 모두 행이 있다. 커밋은 이 세션에 `git rev-parse`로 읽었다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | 대안 그림은 없다. 설계 구역에 주요 결정과 트레이드오프를 글로 쓰고, 검토한 대안은 근거(기록, PR 논의)가 있을 때만 적는다 | [doc] `packages/review/instructions/authoring.md:35` |
| archify | `e3784882` | 대안 전용 그림 종류는 없다. 비교나 트레이드오프는 설명 페이지로 만든다. 여러 기준으로 비교하는 선택지는 표로 쓴다(`@comparison`, 기준마다 한 줄, 선택지마다 한 칸, 칸에 good·caution·bad 표시) | [doc] `archify/references/explainer-authoring.md:71,223,233`; [grep] `archify/SKILL.md:22` |
| humanlayer-skills | `4d69d20f` | 그림이 아니라 글이다. 결정마다 질문, 선택지, 트레이드오프, 추천을 쓰고 한 번에 하나를 묻는다. 사용자가 정한 것은 "Resolved" 절로 옮긴다. show-me와 visual-pr에는 대안 비교 규칙이 없다(상태 비교는 HTML 파일 하나로 만들라는 줄뿐이다) | [doc] `plugins/rpi/skills/rpi/references/create-design-discussion/references/design_discussion_template.md:30-38`; [grep] `plugins/show-me/skills/show-me/SKILL.md:118` |
| visual-explainer | `9d5f880b` | 대안마다 그림 하나를 나란히 그리고, 대안이 더하거나 지우는 박스와 선을 표시한다. 중요한 경우마다 같은 작은 그림을 대안별로 한 번씩 같은 좌표로 그려 차이만 보이게 한다. 트레이드오프는 기준마다 한 줄인 표다. 추천을 적고 독자가 페이지에서 고른다 | [doc] `plugins/visual-explainer/commands/compare.md:16-20`, `plugins/visual-explainer/references/diagrams.md:76,80` |
| answer-me-with-html | `edccab07` | 지금 코드와 제안 코드를 패널 둘로 나란히 두고(`A Today`, `B Proposed`), 열린 결정은 선택지와 한 줄 대가로 묻는다 | [doc] `site/presets/decision.md:6,20,42-48` |
| effective-html | `5ce160a3` | "대안이 어떻게 다른가"에는 표나 줄을 맞춘 비교를 고르라고만 쓴다 | [doc] `skills/html/references/diagrams.md:16` |
| diagram-design | `f6db0dec` | 대안 전용 종류는 없다. 가까운 것은 전후 비교다. 두 그림을 같은 크기와 같은 좌표로 그리고, 남은 요소는 자리를 옮기지 않는다. 속성만 다르면 그림 둘이 아니라 표로 보인다 | [doc] `skills/diagram-design/references/type-architecture-delta.md:8,14-15,128` |
| excalidraw-diagram-skill | `8646fcc9` | 둘을 비교할 때는 나란한 두 구조에 대비를 준다(전후, 선택지, 트레이드오프). 세부 규칙은 없다 | [doc] `SKILL.md:191,303-304` |
| Understand-Anything | `b861852d` | 없음 | [grep] 그림 규칙에 해당하는 줄 없음 |
| pr-lens | `d94e0b07` | 없음 | [grep] 그림 규칙에 해당하는 줄 없음 |
| drawio-skill | `65504951` | 없음 | [grep] 그림 규칙에 해당하는 줄 없음 |
| open-design | `59e4f2ae` | 없음(화면 디자인의 좌우 배치만 나온다) | [grep] `design-systems/` 아래 줄만 나옴 |
| anatomy | `1482e846` | 없음 | [grep] 해당 줄 없음 |
| system-design-101 | `b28380a4` | 지침은 없다. 두 구조를 한 장에 나란히 그린 그림이 있다(12-01에 Orchestration vs Choreography 그림을 내려받아 봤다) | [grep] `data/guides/` 파일 이름, 12-01 세션 기록 |
| system-design-primer | `ae9bbd7b` | 없음(트레이드오프를 글로 논의하라고만 쓴다) | [grep] `solutions/system_design/query_cache/README.md:209,290` |
| stack-diagram | `9175bde8` | 없음 | [grep] 해당 줄 없음 |
| system-design-academy | `c6160c97` | 없음(링크 목록) | [grep] `README.md:360` |
| sketchy | `c246cd47` | 대안마다 묶음 하나를 두고 그 안에 같은 순서로 나란한 노드를 둔다. 같은 것은 흐린 색, 핵심 차이는 강조색이다 | [doc] `skill/SKILL.md:129`, `src/patterns.ts:16,58-63` |
| mellamopablo-skills | `72199a85` | 그림이 아니라 글이다. 버린 안은 그 안이 다루는 부분의 끝에 글로 적고, 결정 카드에는 이유 다음에 대가를 적는다 | [grep] `skills/summarize-pr/SKILL.md:108-125,289-296` |

## 대조 결과

대조한 권장안(열두째 세션 초안): 대안마다 프레임 하나로 나란히 그린다. 같은 요소는 같은 자리에 둔다. 요점 한 문장에 차이를 쓰고 그림 아래에 얻는 것과 잃는 것을 한 줄씩 적는다. 변경 3색은 대안의 차이에 쓰지 않는다.

- 맞는 것. 대안마다 그림 하나를 나란히 두는 것(visual-explainer, sketchy, excalidraw-diagram-skill, answer-me-with-html). 같은 요소를 같은 자리에 두는 것(visual-explainer의 같은 좌표, sketchy의 같은 순서, diagram-design의 좌표 유지). 얻는 것과 잃는 것을 그림 밖 글로 적는 것(visual-explainer의 표, archify의 표, humanlayer-skills, summarize-pr).
- 고친 것 하나. "변경 3색은 대안의 차이에 쓰지 않는다"를 풀어 썼다. 대안마다 지금 코드에 더하고 지우는 것은 변경 표시로 그린다(visual-explainer `compare.md:16`). 대안 A와 B의 차이를 가리키려고 색을 따로 쓰지 않는다. sketchy는 차이에 강조색을 쓴다. 우리는 색을 변경 표시와 배지에만 쓰기로 정했으므로 따르지 않는다.
- 더한 것 둘. 에이전트의 추천은 그림에 적지 않고 채팅으로 말한다(에이전트 판단. visual-explainer와 answer-me-with-html은 페이지에 추천을 표시한다. 우리 그림은 사용자가 고르기 전의 자료이고 PR에 붙을 때는 고른 안만 남는다). 조건에 따라 동작이 달라지는 것은 조건마다 같은 그림을 같은 자리로 한 장씩 그린다(visual-explainer `diagrams.md:80`).
