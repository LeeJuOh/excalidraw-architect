# 화살표에 붙이는 성질 낱말 조사

대상: 12-10에 사용자가 고른 표기다. 비동기 화살표의 전달 성질(멱등 같은 것)은 설명 문장 대신 낱말 하나로 라벨 둘째 줄에 적는다(`async · idempotent`). 이 표기를 참고 자료가 어떻게 다루는지 본다.

- S1. 화살표 라벨에 본문 말 외에 짧은 성질 낱말이나 꼬리표를 붙이나. 모양은 무엇인가.
- S2. 전달 보장(멱등, 재시도, at-least-once, 순서)을 어디에 보이나. 화살표, 받는 박스, 노트, 본문, 없음.
- S3. 정해 둔 낱말 목록이 있나.
- S4. 확인하지 못한 화살표를 어떻게 표시하나.

조사: 2026-12-10. 사용자가 표기를 고른 뒤에 했다(사용자의 말은 "참고레포들은 분석햇어야지"). 서브에이전트 넷이 읽었다(레포 셋 묶음, 위키와 표준 하나). 커밋은 `2026-12-09-contract-card-gaps.md`와 모두 같다(에이전트가 `git rev-parse`로 확인). [img]는 서브에이전트의 이미지 확인, [doc]은 문서, [code]는 코드와 예시 데이터다.
상태: 에이전트가 직접 다시 연 줄은 근거 칸에 `*`로 표시했다. 나머지는 서브에이전트 보고를 줄여 옮겼다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | S1 없음. 라벨은 약 12자 한 줄이고 비동기는 파선. S2 화살표에 없다. 재전달은 따로 둔 시나리오와 이벤트 행의 `redelivered` 칩. S3 시퀀스 단계 `call`·`return`·`async`, 흐름 선 `solid`·`dashed`. S4 없음 | [doc] `packages/review/instructions/whiteboard.d.ts:316,406`, `packages/review/instructions/animations/log-replay/README.md:11`; [code] `packages/whiteboard-document/src/blocks/sequence.ts:31,40`, `packages/whiteboard-document/src/blocks/flow_diagram.ts:47` |
| archify | `e3784882` | S1 있다. 데이터 흐름 화살표는 두 줄이다. 이름 아래에 작은 회색 글 `classification`. S2 예시 하나가 세 곳에 적는다. 화살표 둘째 줄 `idempotent`·`at-least-once`, 받는 노드의 꼬리표 `idempotent`·`ordered`, 그림 아래 카드의 문장. 문서는 `classification`을 민감도와 거버넌스용이라고 적었고, 전달 보장은 예시에만 있다. S3 `classification`과 `tag`는 자유 글. 선 `variant`는 `default`·`emphasis`·`security`·`dashed`. S4 없음 | [code] `archify/examples/event-stream.dataflow.json:26`\*, `:37`\*, `:38`\*, `:49`\*; [doc] `archify/renderers/dataflow/README.md:136`\*, `archify/references/authoring-defaults.md:9`; [code] `archify/schemas/common.schema.json:101`; [img] `docs/assets/archify-dataflow.png` |
| humanlayer-skills | `4d69d20f` | 없음. Mermaid 시퀀스 예시의 평문 라벨뿐이다 | [doc] `plugins/visual-pr/skills/visual-pr/references/show-me.md:55` |
| visual-explainer | `9d5f880b` | S1 낱말 없음. 비동기는 `async` 플래그로 파선. 예시 하나가 `·`로 잰 값을 붙인다(`miss · 9 ms`). S2 재시도는 `Retry` 상태 노드와 단계 목록. S3 플래그 `key`·`hot`·`async`·`new`·`gone`. S4 화살표에는 없다. 계획 문서의 주장에만 `evidence="guess"` | [doc] `plugins/visual-explainer/references/diagrams.md:31`, `plugins/visual-explainer/references/kit.md:81,88`, `plugins/visual-explainer/references/plans.md:101`; [code] `examples/replay-job-queue.html:68,129` |
| answer-me-with-html | `edccab07` | 없음. 라벨은 콜론 뒤 자유 글이고 화살표는 `->`와 `-->` 둘뿐이다 | [code] `src/components/flow.js:54,56`, `src/components/sequence.js:55` |
| effective-html | `5ce160a3` | S1 규칙 없음. 예시의 라벨이 `·` 뒤에 짧은 말을 붙인다(`checkpoint · 2–10s debounce`). S2·S3·S4 없음 | [code] `site/public/catalog/featured/workspaces-architecture.html:220,224`; [doc] `skills/html/references/diagrams.md:35` |
| diagram-design | `f6db0dec` | S1 있다. 예시의 시퀀스 메시지가 `·` 뒤에 대문자 낱말을 붙인다(`GET /RESOURCE · RETRY`, `AUDIT · ASYNC`). `·`를 정한 규칙 문장은 없다. 라벨은 대문자 14자 이하. S2 네 곳. 큐 노드의 둘째 줄(`durable · at-least-once`), 시퀀스 반복 구간의 조건(`[retry ≤ 3]`), 화살표의 `· RETRY`, 순서와 일관성은 따로 설명. S3 시퀀스 메시지 종류 넷. S4 화살표에는 없다. 이벤트 모델링만 모르는 연결의 빈자리에 라벨을 달라고 한다 | [code] `skills/diagram-design/assets/example-sequence-oauth.html:159`\*, `:171`\*, `skills/diagram-design/assets/example-architecture-delta.html:154`\*; [doc] `skills/diagram-design/SKILL.md:218,226`, `skills/diagram-design/references/type-sequence.md:21,62`, `skills/diagram-design/references/type-event-modeling.md:13` |
| excalidraw-diagram-skill | `8646fcc9` | 없음. 화살표 템플릿에 라벨 칸이 없다 | [doc] `references/element-templates.md:152` |
| Understand-Anything | `b861852d` | S1 화살표가 종류 값을 갖고 지식 그래프 화면만 그 값을 라벨로 쓴다. S2 없음. `publishes`·`subscribes`뿐이다. S3 `EdgeType` 38개. S4 없음 | [code] `understand-anything-plugin/packages/core/src/schema.ts:4`, `understand-anything-plugin/packages/dashboard/src/components/KnowledgeGraphView.tsx:333` |
| pr-lens | `d94e0b07` | S1 라벨 안에서 `·`로 계약과 수량을 가른다(`POST /email · 1 msg/call`). 시퀀스의 비동기는 낱말이 아니라 열린 화살촉. S2 화살표에 없다. `retry`는 문서 예시의 노드 배지. 문장 길이의 설명은 메시지 옆 `note`. S3 화살표 `kind` 아홉, 메시지 `kind` 넷(`sync`·`async`·`return`·`self`). S4 없음 | [code] `packages/agent-skill/references/example.graph.json:294`\*, `packages/schema/src/graph.ts:90,130,220`; [doc] `packages/agent-skill/references/graph-document.md:67` |
| drawio-skill | `65504951` | S1 라벨은 프로토콜 한 낱말. S2 `timeout`은 라벨이 아니라 보이지 않는 속성 칸에 두고 규칙으로 검사한다. 멱등, 재시도, 순서는 없다. S3 `kind`는 자유 글. S4 없음 | [code] `examples/architecture-studio/checkout.ir.json:15`, `skills/drawio-skill/scripts/diagram_ir.py:764`; [doc] `skills/drawio-skill/references/diagram-types.md:41,58` |
| open-design | `59e4f2ae` | S1 되돌아가는 화살표 위 알약에 대문자 꼬리표와 짧은 말(`FEEDBACK · wrong / miss`). S2·S3·S4 없음 | [code] `design-templates/html-ppt/templates/full-decks/knowledge-arch-blueprint/index.html:133`\*, `:138` |
| anatomy | `1482e846` | 없음. 그림 안의 화살표와 라벨을 금지한다 | [doc] `SKILL.md:29,115` |
| system-design-101 | `b28380a4` | S1 그림이 원격 URL이라 미확인. S2 전달 보장을 그림 옆 본문의 소제목과 문단으로 푼다. S3 본문의 말은 at-most once, at-least once, exactly once 셋. S4 없음 | [doc] `data/guides/delivery-semantics.md:16`, `data/guides/how-to-avoid-double-payment.md:23` |
| system-design-primer | `ae9bbd7b` | 없음. 화살표에 라벨이 없고 재시도와 비동기 큐는 본문에만 있다 | [img] `images/54GYsSx.png`; [doc] `README.md:1357`, `solutions/system_design/mint/README.md:149` |
| stack-diagram | `9175bde8` | S1 낱말 없음. 라벨은 1~2단어이고 종류는 색과 선 모양. S2 없음. S3 선 세 종류 고정. S4 없음 | [doc] `skills/stack-diagram/SKILL.md:34,37`, `skills/stack-diagram/references/geometry.md:53` |
| system-design-academy | `c6160c97` | 없음. README는 외부 글 링크 색인이다 | [doc] `README.md:189` |
| sketchy | `c246cd47` | S1 없음. 라벨은 1~4단어 하나. S2 없음. S3 선 `solid`·`dashed`, 톤 셋. S4 없음 | [doc] `skill/SKILL.md:56,118`; [code] `src/tools/schemas.ts:30` |
| mellamopablo-skills | `72199a85` | S1 라벨 둘째 줄에 괄호로 종류를 적는다(`Config type\n(type import only)`). S2 그리지 않는 것이 규칙이다. 재시도와 한도는 주 그림에서 빼고 조건과 상세는 본문에 둔다. S3·S4 없음 | [doc] `skills/summarize-pr/SKILL.md:213`\*, `:219`\*, `:227` |

## 조사 대상 밖에서 같이 본 곳

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| c4-model-skill | `5b24dda0` | S1 프로토콜을 라벨에 섞지 않고 `Rel`의 따로 둔 칸에 적는다. 비동기 낱말은 없다. S2 없음. S3 없음. S4 그림이 아니라 문서의 "Assumptions" 절 | [doc] `skills/c4-model/SKILL.md:137,172`; [code] `skills/c4-model/examples/02-container.example.md:36` |
| system-design-notes | `9d838872` | S1 꼬리표 없음. S2 세 곳. 멱등은 화살표의 요청 모양(`POST {idempotency-key: UUID}`)과 받는 박스 아래의 메모. 재시도는 시퀀스 왼쪽 여백의 "Retry"와 큐 도형. 전달 보장은 화살표 위 평문(`may have duplicate`). S3·S4 없음 | [img] `26. Payment System/images/idempotency-example.png`, `26. Payment System/images/retry-mechanism.png`, `19. Distributed Message Queue/images/at-least-once.png` |
| engineering-handbook | `730007f6` | S1 규칙은 `\|` 구분(`Kafka \| order.created`). 실제 그림은 라벨 속 낱말이나 끝 괄호다(`idempotent produce`, `exactly-once sink`, `produce click (exactly-once)`, `async`). S2 다섯 곳. 화살표의 낱말, 받는 박스의 둘째 줄(`at-least-once, 3-day retry`), 전용 저장소 노드(`Idempotency Store`), 시퀀스의 `alt first time`, 본문. S3·S4 없음 | [doc] `content/hld/part-11-interview-framework/02-diagramming-skills.md:123`\*; [code] `content/hld/part-8-case-studies/23-ad-click-aggregation.md:179`\*, `:181`\*, `:317`\*, `content/hld/part-8-case-studies/19-payment-system.md:183`\*, `:195`\*, `content/hld/part-8-case-studies/00-url-shortener.md:183` |

## 위키와 표준

서브에이전트 보고다. 에이전트가 원문을 다시 열지 않았다.

- 위키. 전달 보장 낱말을 화살표에 적는 것을 다룬 글은 없다. 화살표에 라벨과 예시 값을 붙이라는 줄은 있다(`raw-articles/explain-diff.md:128`, 저자 의견).
- UML(uml-diagrams.org. OMG 명세는 403으로 열지 못했다). 성질은 `«스테레오타입»`이나 중괄호 제약 `{...}`으로 요소의 이름 가까이에 붙인다. 멱등이나 전달 보장에 쓴 예는 찾지 못했다. `{ordered}`는 모음의 순서이고 전달 순서가 아니다.
- C4(c4model.com). 컨테이너 사이의 관계에는 기술과 프로토콜을 적으라고 한다. 동기와 비동기는 선 모양이나 색으로 가르되 정하지 않고 범례에 맡긴다. 그 밖의 성질은 말하지 않는다.
- Enterprise Integration Patterns. Idempotent Receiver는 받는 쪽(Messaging Endpoints)의 패턴이고, Guaranteed Delivery는 채널(Messaging Channels)의 패턴이다. 두 그림은 보지 못했고 분류는 목차와 본문에서 읽었다.
- 낱말의 출처. MQTT의 QoS 이름이 at most once, at least once, exactly once다(AsyncAPI MQTT 바인딩). AsyncAPI 본 명세와 Kafka 바인딩에는 전달 보장 낱말이 없다.
- Mermaid와 PlantUML. 화살표에 스테레오타입을 붙이는 문법은 없고 라벨 글에 적는다. PlantUML에는 선에 붙이는 노트(`note on link`)가 있다.

## 서로 다른 방식

- S1, 낱말의 모양. `·`로 잇는다(diagram-design, pr-lens, open-design, effective-html, visual-explainer). 둘째 줄에 따로 적는다(archify, mellamopablo-skills). `|`로 잇거나 괄호에 넣는다(engineering-handbook). 라벨 밖의 칸에 둔다(c4-model-skill의 프로토콜, drawio-skill의 숨은 속성). 낱말을 쓰지 않고 선 모양과 색으로만 가른다(whiteboard, stack-diagram, sketchy, answer-me-with-html).
- S2, 전달 보장의 자리. 화살표의 낱말(archify, diagram-design, engineering-handbook. 셋 다 예시에만 있고 규칙 문장은 없다). 받는 박스나 큐 박스(archify의 꼬리표, engineering-handbook의 둘째 줄과 전용 저장소, system-design-notes의 메모, diagram-design의 큐 둘째 줄, EIP의 Idempotent Receiver). 그림 밖의 글(system-design-101, system-design-primer, c4-model-skill, visual-explainer의 단계 목록). 주 그림에서 뺀다(mellamopablo-skills). 보이지 않는 속성(drawio-skill). 한 그림이 여러 곳에 같이 적기도 한다(archify, engineering-handbook).
- S3, 낱말 목록. 전달 보장의 낱말을 정해 둔 레포는 없다. 예시에 나온 낱말은 `idempotent`, `at-least-once`, `exactly-once`, `ordered`, `retry`다.
- S4, 확인하지 못한 화살표. 화살표에 표시하는 레포는 없다. 그림 밖에 적는다(c4-model-skill의 Assumptions, visual-explainer의 계획 주장). 빈자리에 라벨을 단다(diagram-design의 이벤트 모델링).

## 읽은 것(에이전트)

- 사용자가 고른 표기(화살표 둘째 줄의 낱말)와 같은 모양은 archify의 예시 하나다(`event-stream.dataflow.json:38`\*, 화살표 이름 아래에 `idempotent`). `·`로 낱말을 잇는 모양은 다섯 곳에 있다.
- 화살표에 낱말을 적는 셋 가운데 diagram-design의 것(`GET /RESOURCE · RETRY`)은 구조 그림이 아니라 시퀀스 그림의 메시지다. 같은 레포의 `durable · at-least-once`는 화살표가 아니라 큐 박스의 둘째 줄이다(`example-architecture-delta.html:150-154`\*).
- 다른 방향도 있다. 멱등은 받는 쪽의 성질이라서 받는 박스나 큐 박스에 적는 곳이 다섯이다(archify는 화살표와 박스에 같이 적는다). 사용자의 결정은 그대로 둔다(`research.md` "진행 방식"의 "사용자가 고른 결정은 조사 결과가 달라도 그대로 둔다").
- 낱말은 영어다. 한글 낱말을 쓰는 참고 자료는 조사 대상에 없다.
