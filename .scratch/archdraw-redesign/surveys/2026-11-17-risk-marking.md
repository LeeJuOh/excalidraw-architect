# 위험한 곳 표시 조사

대상: "틀리면 피해가 큰 곳"(사람이 먼저 깊게 봐야 할 곳)을 독자에게 알리는 장치. 그림 위에 두는지, 그림 밖(본문·목록·별도 절)에 두는지, 누가 판단하는지, 기준이 있는지.
조사: 2026-11-17. 서브에이전트 셋이 읽었다. 에이전트는 인용 줄을 다시 열어 보지 않았다. [img]는 서브에이전트의 이미지 확인, [doc]은 문서, [code]는 코드, [inf]는 추론.
상태: 17곳 모두 행이 있다. 서브에이전트 보고를 옮겨 적었고, 에이전트가 원문 줄을 다시 열어 확인하지 않았다. 질문에 쓰는 인용은 묻기 전에 직접 연다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | 없음. 작성 지침의 절은 what/why → requirements → design → implementation이고 Risks 절이 없다. 가까운 것: 테두리 색 `accent`가 "the part under discussion"을 뜻한다(그림 위, 에이전트가 고름). design 절에 "main decisions and tradeoffs"를 본문으로 쓴다. Decision log는 에이전트가 혼자 내린 결정을 그림 밖에 둔다. lens를 "in the order a reader should take them"으로 나눈다(읽을 순서). 출처가 불확실하면 알린다 | [doc] `packages/review/instructions/authoring.md:26-38`, `whiteboard.d.ts:15-16,38-47`, `README.md:76-78`, `file-lenses.md:11-12`, `trace-archaeology.md:113` |
| archify | `e3784882` | 없음. 금지 규칙이 있다. 상류·하류 하이라이트는 "never says blast radius or breakage". 별도 코드 분석 근거 없이 그래프 도달 범위를 영향·위험이라고 부르지 않는다. Architecture Delta도 "infers no impact, risk, or merge safety". 가까운 것: 보안 민감 경로를 그림 위에 종류로 표시한다(화살표 variant `security`, 부품 종류 `security`, Boundary Rose `#FB7185`, "only when the source supports that meaning", 범례에 이름). 그림 밖 콜아웃 `@callout level=note\|warning\|open-question`. 불확실한 점은 그 주장 옆에 "unknown" | [doc] `DESIGN.md:218,244,15,115`, `README.md:291`, `archify/references/viewer-runtime.md:48`, `authoring-defaults.md:49`, `explainer-authoring.md:71,74,220,233`, `repository-authoring.md:57-61`, [code] `archify/explainer/reader.css:119-122,141-142` |
| humanlayer-skills | `4d69d20f` | show-me: 없음. visual-pr: 그림 밖, PR 본문의 "Special things to note" 절에 1~3개 항목. "reviewer warnings, migrations, compatibility constraints, deliberate omissions, or surprising decisions"를 우선 적고 없으면 `- None.`. 에이전트가 판단한다. Why 절 다음, 그림보다 먼저 온다 | [doc] `plugins/visual-pr/skills/visual-pr/SKILL.md:30`, `references/pr_description_template.md:3-9` |
| visual-explainer | `9d5f880b` | 있음. diff-review 페이지의 별도 "Risks" 절에 심각도 칩 표(correctness, tests, API, security, performance). 이어지는 "Fixes" 절은 위험마다 Fix / Leave as is 질문을 단다. 페이지 순서는 verdict → evidence figures → risks → next steps. 그림 위에는 빨간 SVG 라벨 `ve-tag risk`와 `data-st="ok\|warn\|risk"`가 부품으로 있으나 언제 쓰라는 규칙이 없다. plan-review는 "most serious first" 최대 5개, 미확인은 `evidence="guess"`. 에이전트가 판단하고 심각도 단계 정의는 없다 | [doc] `plugins/visual-explainer/commands/diff-review.md:19-23,25`, `SKILL.md:44`, `references/kit.md:48,52,53`, `commands/plan-review.md:16`, [code] `kit/kit.css:18,29,169,284-288` |
| answer-me-with-html | `edccab07` | 없음(전용 장치). 가까운 것: 그림 밖 콜아웃 `callout warn`(예: "Back up before the migration."). 표의 상태 배지 ok/no/warn. 사람이 다는 표시가 있다. 독자가 블록에 `concern` 태그를 달면 에이전트가 "concern = check the risk"로 읽는다 | [doc] `skills/answer-me-with-html/SKILL.md:132,149,161-163,188`, `site/presets/components/callout.md:9-11`, [code] `src/runtime/remark.js:1,8` |
| effective-html | `5ce160a3` | 없음. 가까운 것: html-plan이 계획에 "dependencies and risks"를 담을지 정하게 하고 "Separate accepted decisions from assumptions and open questions"를 요구한다(본문). 와이어프레임 주석은 가정·열린 질문일 때만 단다 | [doc] `skills/html-plan/SKILL.md:21-35`, `skills/html-diagram/SKILL.md:36-48`, `skills/html-wireframe/SKILL.md:56` |
| diagram-design | `f6db0dec` | 있음. 그림 위, 강조 1~2개로 제한. 강조색(accent `#bf4520`)은 "깃발이 아니라 편집자의 초점"이고 important 노드마다 강조하는 것을 금지한다. Story map은 가장 위험한 카드 1장에 옅은 강조 채움, 점선 테두리, 작은 `RISK` 태그를 주고 범례에 "highest-risk treatment" 견본을 둔다. Steps는 `focal: true` 단계 하나가 "강조하려는 결정·변환·위험"이다. IT current-state는 `kind: focal` 최대 2개가 pain-point·bottleneck이고, 중심이 아닌 문제는 녹슨 빨강 `#b85450`으로 3개까지 칠한다. 에이전트가 판단한다. focal 개수가 규칙과 다르면 멈추고 사용자에게 묻는다. 무엇이 위험인지의 분류 기준은 없다 | [doc] `skills/diagram-design/SKILL.md:43,167,191-194`, `references/style-guide.md:27,205,211`, `type-story-map.md:19,23,28`, `type-steps.md:40`, `type-it-state.md:57-59,318,328-333,390`, `type-dp-security-matrix.md:229-236,281` |
| excalidraw-diagram-skill | `8646fcc9` | 없음. 가까운 것: 중요도를 크기와 여백으로 나타낸다(Hero 300×150, 주변 여백 200px+). 팔레트에 `Warning/Reset`·`Error` 색이 있으나 용도 정의가 없다 | [doc] `references/color-palette.md:11-22`, `SKILL.md:376,393-399,536` |
| Understand-Anything | `b861852d` | 그림 밖 본문 절, 규칙 기반. `/understand-diff`가 "Risk Assessment" 절을 글로 낸다. 코드 기준은 변경 노드에 `complex` 1개 이상이면 "High complexity", 건드린 레이어 2개 이상이면 "Cross-layer impact", 영향 노드 5개 초과면 "Wide blast radius", 그래프에 없는 파일이면 "New/unmapped files"다. 그림에는 위험 표시가 없다. 가까운 것: 변경 노드 빨간 링과 1-hop 영향 노드 주황 링(변경 범위), 노드별 복잡도 글자 배지 `simple`/`moderate`/`complex`, 온보딩의 "Complexity Hotspots" 절 | [code] `src/diff-analyzer.ts:158-195`, `packages/dashboard/src/index.css:49-52`, `components/CustomNode.tsx:68-72,127-131`, [doc] `skills/understand-diff/SKILL.md:3,69-84`, `skills/understand-onboard/SKILL.md:58,66` |
| pr-lens | `d94e0b07` | 그림 밖에만 둔다(의도적 분리). 그림 문서에 "findings lens가 없다"고 쓰고, 버그·위험·보안 메모 필드를 넣은 문서는 거부한다. 생성 프롬프트는 "너는 리뷰 봇이 아니다"라고 지시한다. 위험은 호스팅 앱의 별도 리뷰가 PR 댓글과 diff 줄에 심각도, 잘못될 수 있는 것, 고치는 법과 함께 낸다. 가까운 것: `unchanged` 이웃 노드로 blast radius를 보인다, 엣지 `emphasis: "hero"` 1~2개, 워크스루는 "핵심 변경이 1단계", 답할 수 없는 것은 `cannotTell` | [doc] `README.md:117-127`, `packages/agent-skill/manual.md:178,209-214,236`, `references/graph-document.md:40,92`, [code] `packages/cli/src/prompt.ts:15`, `packages/schema/src/graph.ts:104-107` |
| drawio-skill | `65504951` | 두 갈래. 그림 위: what-if 장애 분석은 사람이 고른 노드 하나를 실패로 두고 의존 방향 도달 범위를 칠한다(실패 노드 `#f8cecc`/`#b85450` 굵은 테두리, 영향 노드 `#ffe6cc`/`#d79b00`). 그림 밖: `diagramctl review`가 규칙 분류기로 `review.md`를 만든다(`**SEVERITY · rule · subject** — message`). 기준이 명시돼 있다. 인터넷→DB 직결, 순환, 소유자 없음, 관측성 없음, 외부 timeout 없음, 단일 장애점, 민감 데이터의 리전 넘김 등. 문서는 이것을 "사실이 아니라 리뷰 프롬프트"로 다루라고 한다 | [code] `skills/drawio-skill/scripts/diagram_ir.py:639-660,956-1060,1064-1095`, `scripts/diagramctl.py:387-405`, [doc] `references/semantic-workflows.md:38-65`, `references/cookbook.md:73-84` |
| open-design | `59e4f2ae` | 없음. 다이어그램 스킬에 위험 장치가 없다. 가까운 것: 결정 메모의 "What could be wrong"과 "Reversible next step"(글과 표), 의미색 `--warn`/`--danger`를 화면의 0~5%로 제한 | [doc] `skills/hand-drawn-diagrams/SKILL.md:1-42`, `skills/research-decision-room/SKILL.md:50-52,137-170`, `craft/color.md:14-27` |
| anatomy | `1482e846` | 없음. 가까운 것: 강조 하나 규칙. 독자가 지켜볼 부품 하나에만 `lit` 톤을 준다. 설명 글은 그림 밖(캡션·범례)으로 보낸다 | [doc] `SKILL.md:113,69,115`, `references/craft.md:25,34,37-38` |
| system-design-101 | `b28380a4` | 없음. 병목·단일 장애점·함정은 그림 아래 본문에 문제와 해결 쌍으로 적는다. 기준은 없다. 그림은 원격 주소라 보지 못했다 | [doc] `data/guides/how-can-cache-systems-go-wrong.md:14-44`, `8-common-system-design-problems-and-solutions.md:28-30`, `handling-hotspot-accounts.md:22` |
| system-design-primer | `ae9bbd7b` | 없음(그림 위). 그림 밖에 정해진 단계가 있다. "Step 4: Identify and address bottlenecks, given the constraints". 본문에 "The **Fanout Service** is a potential bottleneck"처럼 굵은 이름과 산문으로 적는다. 판단 절차는 Benchmark → Profile → 해결 → 반복. 주제 문서에 "Disadvantage(s)" 절 | [doc] `README.md:259-268,714-718`, `solutions/system_design/twitter/README.md:222-232,251`, [img] `solutions/system_design/twitter/twitter.png`, `scaling_aws/scaling_aws_3.png` |
| stack-diagram | `9175bde8` | 없음. 선은 주요 흐름·보조 연결·개발 배포 관계 세 종류뿐이다. 강조색 하나는 주요 흐름에만 쓴다 | [doc] `skills/stack-diagram/SKILL.md:34-37`, [code] `skills/stack-diagram/assets/template.html:20,149` |
| system-design-academy | `c6160c97` | 없음. README 색인뿐이다 | [doc] `README.md:96,269` |
| sketchy | `c246cd47` | 없음. 위험이나 주의를 뜻하는 표시가 없다. 가까운 것: 강조 톤 `accent`를 핵심 요소 1~2개에만 준다(그림 위, 에이전트가 고름, 뜻은 "key"이고 위험이 아니다). 설명 단계마다 관련 요소에 빨간 펜 동그라미를 치고 나머지를 흐리게 해 그림 부분과 단계 글을 잇는다(3~7단계). 그린 뒤의 겹침·이탈 경고는 모델에게만 가고 독자에게 보이지 않는다 | [code] `src/patterns.ts:23,24,115`, `viewer/src/steps.ts:9-10`, `viewer/src/styles.css:49-51`, `src/server.ts:137-143` |
| mellamopablo-skills | `72199a85` | summarize-pr: 없음. 위험한 곳을 가리키는 표시가 없다. 가까운 것: 결정 카드. PR 설명의 "Decisions" 절에서 가져와 그 결정이 닿는 절 맨 위에 둔다(그림 밖, 접힌 카드). 논의 없이 구현 중에 정한 결정에만 회색 알약 라벨 "Implicit"을 붙인다. 설명에 없는 결정은 에이전트가 더하지 않고 사용자에게 알린다. 카드에 이유, Trade-off, 가정(파선 테두리 상자)을 둔다. 안전·되돌리기 주장은 그것을 참으로 만드는 코드 옆에 둔다. 없앤 안전망(try/catch, fallback)은 옛 코드로 보인다. 사람이 연 열린 리뷰 스레드는 항상 보인다. 보이는 줄은 PR의 20%까지다 | [doc] `skills/summarize-pr/SKILL.md:85,116-126,137,172,293,323`, [code] `skills/summarize-pr/template.html:197-205` |

2026-11-29에 mellamopablo-skills 행을 더했다. 에이전트가 `SKILL.md` 전체를 직접 읽었고 실행하지 않았다. 아래 목록에는 더하지 않았다.

2026-11-19에 sketchy 행을 더했다. 에이전트가 직접 읽었고 실행하지 않았다. 아래 목록에는 10번에 sketchy를 더했다.

## 찾은 서로 다른 방식

1. 그림 밖 별도 절이나 표. visual-explainer "Risks" 표, visual-pr "Special things to note", Understand-Anything "Risk Assessment", system-design-primer "병목 찾기" 단계와 "Disadvantage(s)" 절.
2. 그림 위, 강조 하나에 위험을 싣기. diagram-design. 위험을 따로 분류하지 않고 "그림이 존재하는 이유인 하나"에 강조를 준다. 위험이 중심일 때만 `RISK` 태그를 붙이고 범례에 올린다. 1~2개 제한이 핵심이다.
3. 그림 위 위험 라벨. visual-explainer `ve-tag risk`. 부품만 있고 쓰는 규칙이 없다.
4. 그림 위 종류 표시. archify `security` 화살표와 부품. 위험도가 아니라 종류다.
5. 그림 위 도달 범위 색칠. drawio-skill what-if. 사람이 고른 가상 장애 노드에서 퍼지는 범위를 두 단계 색으로 칠한다.
6. 규칙 분류기가 그림 밖 목록을 만들기. drawio-skill `review`, Understand-Anything `diff-analyzer`. 그래프 구조에서 기계적으로 낸다.
7. 그림 밖 경고 콜아웃. archify `@callout warning`, answer-me-with-html `callout warn`.
8. 그림에서 위험을 막기. archify는 별도 코드 분석 근거 없이 그림이 영향 범위나 위험을 말하지 않는다. pr-lens는 그림에 위험 필드를 두지 않고 리뷰 댓글로 분리한다.
9. 사람이 다는 우려 표시. answer-me-with-html `concern`.
10. 위험 표시가 아닌 가까운 장치. 노드별 복잡도 배지(Understand-Anything), 변경 범위 링(Understand-Anything), 논의 중인 부분 강조 하나(whiteboard `accent`, anatomy `lit`), 핵심 요소 강조 1~2개와 단계별 동그라미(sketchy), 결정 기록(whiteboard Decision log), 불확실 표시(archify unknown, visual-explainer guess), 읽을 순서(whiteboard lens 순서, visual-explainer "most serious first").

## 위키에서 읽은 것

에이전트가 11-17에 grep으로 관련 줄만 읽었다.

- `wiki/concepts/risk-based-review-depth.md:13`. 깊게 볼 곳의 목록은 데이터 모델·스키마·마이그레이션, 외부 인터페이스, 인증, 영속 상태, 되돌릴 수 없는 동작, 결제·릴리스 경로다. 같은 글 45행은 위험 판정이 틀리면 얕게 본 곳에서 큰 실패가 통과한다고 반박한다. 위키 종합이다.
- `wiki/summaries/code-review-bottleneck-holmes.md:64-78`. Warp는 검증·정렬·영향·되돌리기 비용·오류 탐지 다섯 기준으로 병합 위험을 매기고 `/merge-risk` 스킬이 주의할 곳을 표시한다. 일부 기준은 PR 설명에 넣으라고 한다. 벤더 글이다.
- `wiki/summaries/what-my-prs-look-like-now-hugorcd.md:82`. 모든 것을 읽을 수 없을 때 리뷰는 주의를 어디에 쓸지 정하는 일이 된다고 쓴다. 의견이다.
- `wiki/summaries/how-i-work-with-agents-ball.md:36`. 중심 파일 5개 미만과 DB 마이그레이션만 리뷰한다. 경험이다.

## 읽지 못한 곳

- diagram-design은 유형 파일 약 50개 중 위험 관련 키워드로 찾은 것만 읽었다. pr-lens 호스팅 리뷰의 판단 주체와 기준은 공개 레포에 없다. Understand-Anything은 스킬이 `diff-analyzer.ts` 기준을 실제로 호출하는지 확인하지 않았다.
- whiteboard는 지침 문서 4개와 타입 정의만 읽었다. 앱 UI 코드와 `diffr/`는 읽지 않았다.
- visual-explainer의 Risks 표가 실제로 어떻게 보이는지는 확인하지 않았다. 이미지는 system-design-primer 두 장만 봤다.
- system-design-101은 가이드 400개 중 6개, primer는 풀이 9개 중 2개를 읽었다.
