# 박스와 화살표의 둘째 줄 값이 무엇인지 알리는 법 조사

대상: 박스와 화살표에 적힌 값(코드 이름, 테이블 이름, 토픽 이름 등)이 무엇을 가리키는지 읽는 사람이 어떻게 아는가. 박스의 보조 글, 화살표 글, 저장소와 브로커를 그리는 단위, 테이블·토픽 이름이 놓이는 자리.
계기: `[사용자]` "그 값이 무얼 나타내는지 잘모르겟어 물론 디비인지 카프카인지 서버애플리케이션린지 레디스인지는 알겟지만"(12-09). 평가 2번 그림의 실제 글은 박스 `주문 서비스 / service · order-service`, `결제 토픽 / queue · Kafka`, 화살표 `orders · payment_outbox`, `async · payment-request`다(`evidence/11-runs-local/new/2/r1/scene.json`).
조사: 2026-12-09. 서브에이전트 셋이 읽었다. 커밋은 12-01 시스템 구조 조사와 모두 같다(`git rev-parse`로 확인). [img]는 서브에이전트의 이미지 확인, [doc]은 문서, [code]는 코드와 예시 데이터, [inf]는 추론.
상태: 19곳 모두 행이 있다. 에이전트가 직접 다시 연 줄은 근거 칸에 `*`로 표시했다. 나머지는 서브에이전트 보고를 줄여 옮겼다. 이미지는 에이전트가 직접 열지 않았다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | 박스는 `title`과 `note`. note에 역할(`worker pool`), 소유(`edge cache · third party`), 테이블 목록(`videos · renditions`), 함수 호출(`getUser(id)`)이 섞인다. 값이 무엇인지 알리는 표시는 없다. 범례는 모양과 색만 푼다. 화살표는 `POST /videos`, `transcode v1`, `job v1`로 종류 표시가 없다. DB 하나에 박스 하나, 큐 하나에 박스 하나 | [code] `packages/review/instructions/animations/video-platform-architecture/animation.html:18,21,25,26`\*, `:28-35,41-71`; [doc] `packages/review/instructions/whiteboard.d.ts:18-22,316,354,356` |
| archify | `e3784882` | 박스는 `label`, `sublabel`, `tag`. sublabel에 기술(`PostgreSQL`), 기술과 포트(`FastAPI :8000`), 역할과 포트(`cache :6379`), 역할(`job queue`)이 섞이고 표시가 없다. tag는 `key: order_id`처럼 이름과 값을 같이 적는다. 데이터 흐름 그림은 토픽 하나에 박스 하나이고 토픽 이름이 박스 이름이다(`orders.v1` / `12 partitions`). 화살표는 `HTTPS`, `SQL`, `enqueue` | [code] `archify/examples/web-app.architecture.json:13-18`\*, `:26-33`, `archify/examples/event-stream.dataflow.json:20-23`\*, `archify/schemas/architecture.schema.json:82-86`; [img] `docs/assets/archify-architecture.png`, `docs/assets/archify-dataflow.png` |
| humanlayer-skills | `4d69d20f` | 없음. "real labels"만 요구한다. 엔드포인트나 메시지의 모양과 스키마를 보이라고만 한다 | [doc] `plugins/rpi/skills/rpi/references/create-tdd/process.md:23-29`, `plugins/show-me/skills/show-me/SKILL.md:42,51-56` |
| visual-explainer | `9d5f880b` | 박스는 이름과 `sub`, 이름 위의 종류 낱말 `ve-kind`. sub에 코드 이름(`user-service`), 수치(`5 jobs at once`)가 섞이고 표시가 없다. 종류는 모양이 말한다. 화살표는 `get key`, `miss · 9 ms`. 스키마 그림은 테이블 하나에 박스 하나 | [doc] `plugins/visual-explainer/references/kit.md:45,77,80-81`, `plugins/visual-explainer/references/diagrams.md:25,29-30`; [code] `plugins/visual-explainer/examples/replay-job-queue.html:66-72,95-129` |
| answer-me-with-html | `edccab07` | 박스에 글자 하나뿐이고 둘째 줄 칸이 없다. 종류는 괄호 모양이 정한다. 트리 컴포넌트는 코드 경로(`bin/am.js`, mono) 아래에 설명(`CLI 入口`)을 둔다. 화살표는 `flow`, `draft` | [code] `src/components/flow.js:25-28,55`, `examples/architecture.md:10-15,35`; [img] `docs/images/architecture-dark.png` |
| effective-html | `5ce160a3` | 캔버스의 박스 둘째 줄은 mono 글이고 표시가 없다(D1 박스: `metadata source of truth` / `workspaces · documents · annotations`). 박스를 누르면 열리는 패널은 값 앞에 종류 낱말을 붙인다(`SQL · metadata source of truth`, `durable object · one per document`, `cache · reconstructible only`, `external · identity`). 파일 이름과 클래스는 코드 구조를 묻는 그림에만 넣으라고 한다. "Use legends only when notation is not self-explanatory" | [code] `site/public/catalog/featured/workspaces-architecture.html:326-327,376-391`\*; [doc] `skills/html/references/diagrams.md:38`, `skills/html-diagram/SKILL.md:33`; [img] `site/public/catalog/featured/workspaces-architecture-poster.jpg` |
| diagram-design | `f6db0dec` | 박스는 왼쪽 위 대문자 유형 태그(`API`, `BUN`), 이름, mono 보조 줄. 보조 줄에 제품(`Pages · cache`), 코드 경로(`src/content/*.mdx`), 내용물 목록(`assets · og images`)이 섞이고 범례가 풀지 않는다. 데이터 흐름 그림은 저장소 박스의 보조 줄에 테이블 이름을 나열한다(`Land Records` / `events · orders` / `Object storage`). 화살표는 대문자 14자 이하(`HTTPS`, `READ MDX`) | [code] `skills/diagram-design/assets/example-architecture.html:141-143`\*, `:97-126,149-151`, `skills/diagram-design/assets/example-data-flow.html:94`\*; [doc] `skills/diagram-design/references/primitives-core.md:89-98,114`, `skills/diagram-design/SKILL.md:312`; [img] `docs/screenshots/architecture.png` |
| excalidraw-diagram-skill | `8646fcc9` | 박스에 고정된 보조 칸이 없다. 실제 이벤트 이름, 코드 조각, JSON 예시를 그림 옆에 근거로 둔다. 화살표 글 규칙 없음 | [doc] `SKILL.md:76-83,136,147,333-343` |
| Understand-Anything | `b861852d` | 카드에 유형 낱말을 글로 적는다(`FILE` / `moderate` / `llm-analyzer.ts` / 설명 문장). 엣지 글은 관계 낱말 그대로다(`imports`, `publishes`, `writes_to`). 테이블마다 노드 하나(`table:migrations/001.sql:users`) | [code] `understand-anything-plugin/packages/dashboard/src/components/CustomNode.tsx:165-189`\*, `understand-anything-plugin/packages/core/src/types.ts:2-14`; [doc] `understand-anything-plugin/agents/architecture-analyzer.md:439`; [img] `assets/overview.png` |
| pr-lens | `d94e0b07` | 카드는 종류 아이콘, 굵은 `label`, mono `subtitle`. 코드 이름이 label이고 subtitle이 그것이 무엇인지 말한다(`broadcastQueue` / `Firestore collection`, `sendBroadcastBulk` / `onWrite trigger`, `broadcast-lib` / `packages/broadcast-lib`). 저장소는 테이블이나 컬렉션마다 카드 하나(`orders` / `Postgres`, `sessions` / `Redis`). 큐는 노드가 아니라 엣지다(`enqueue job`). 화살표는 `POST /email · 1 msg/call` | [code] `packages/agent-skill/references/example.graph.json:91,95,108,112,159,163`\*, `packages/renderer/test/fixtures/tier4-checkout.json:179-211`\*, `packages/schema/json-schema/graph-doc.schema.json:302`; [doc] `packages/agent-skill/references/graph-document.md:198-199` |
| drawio-skill | `65504951` | C4 프리셋의 박스는 `Name` / `[Type: Tech]` / description 세 줄이다. 대괄호 안에 종류 낱말과 기술을 같이 적는다(`[Container: PostgreSQL]`). 관계 글은 프로토콜이나 동작(`JSON/HTTPS`, `JDBC`). DB는 서비스마다 하나, 브로커는 박스 하나. 테이블과 토픽 이름은 그림에 없다 | [code] `skills/drawio-skill/scripts/c4.py:103`\*, `:28,39-44`; [doc] `skills/drawio-skill/references/diagram-types.md:59`\*; [img] `assets/microservices-example.png` |
| open-design | `59e4f2ae` | 박스는 이름과 회색 보조 줄(`Clean + Split` / `defuddle / chunker`)이고 표시가 없다. 화살표는 대문자 낱말을 값 앞에 붙인다(`FEEDBACK · wrong / miss`) | [code] `design-templates/html-ppt/templates/full-decks/knowledge-arch-blueprint/index.html:109-118`, `:133,138`\* |
| anatomy | `1482e846` | 없음. 박스와 글을 금지한다. 그림 안에는 새긴 글 하나만 허용하고 풀이는 카드 아래에 둔다 | [doc] `SKILL.md:29,69,115` |
| system-design-101 | `b28380a4` | 그림이 원격 URL이라 박스와 화살표의 글을 확인하지 못했다. 본문이 번호 단계로 푼다 | [doc] `data/guides/design-stock-exchange.md:14,30`, `data/guides/how-does-a-typical-push-notification-system-work.md:25-27` |
| system-design-primer | `ae9bbd7b` | 박스에 이름만 있다. 데이터 영역과 기술 낱말이 이름 하나에 같이 든다(`Customers A-M SQL`, `SQL Read Replicas`). 화살표에 글이 없다 | [img] `solutions/system_design/twitter/twitter.png`, `solutions/system_design/scaling_aws/scaling_aws.png`, `solutions/system_design/web_crawler/web_crawler.png` |
| stack-diagram | `9175bde8` | 박스는 로고, 이름, 소문자 역할 줄(`Amazon RDS` / `postgres`, `AWS Fargate` / `api containers`, `Hono` / `api routes`). 역할 줄에 엔진 이름, 역할, 약어가 섞이고 표시가 없다. 기술은 로고가 말한다. 화살표는 `HTTPS`, `/api/*`, `SQL`, `cache`로 경로와 프로토콜과 목적이 같은 모양이다. 테이블과 토픽은 다루지 않는다 | [doc] `skills/stack-diagram/SKILL.md:32`, `skills/stack-diagram/references/geometry.md:53`; [code] `skills/stack-diagram/assets/template.html:232,247-249`; [img] `docs/aws.png`, `docs/hero.png` |
| system-design-academy | `c6160c97` | 없음. README는 외부 글 링크 색인이다 | [doc] `README.md:1-60` |
| sketchy | `c246cd47` | 박스에 둘째 줄이 없다. 이름은 1~4단어이고 자세한 내용은 마우스를 올리면 보인다. 기술은 브랜드 아이콘으로만 보인다. 화살표는 `lookup`, `HTTPS`, `read`, `write`, `event`. 테이블과 토픽 이름은 어디에도 없다 | [doc] `skill/SKILL.md:55,118`; [code] `scripts/screenshot-scenes.ts:18-31`; [img] `docs/images/request.png` |
| mellamopablo-skills | `72199a85` | 박스와 화살표의 글을 일반 낱말로 쓴다. "No code shorthand", "No type notation". 코드 이름은 그 이름이 요점일 때만 쓴다. 보조 줄은 괄호 안의 설명 문장이다(`Session cache\n(checkout no longer uses it)`). 화살표 글은 문장의 동사이거나 움직이는 것의 이름이다 | [doc] `skills/summarize-pr/SKILL.md:214-218`\*, `:227,382-383` |

## 조사 대상 밖에서 같이 본 곳

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| c4-model-skill | `5b24dda0` | 박스는 이름, 기술, 책임을 말하는 문장 세 칸이다(`"Database", "Oracle Database Schema", "Stores user registration information, …"`). "Type is always explicit". 칸의 뜻은 자리로 고정되고 그림 옆 문서의 범례와 표가 푼다(`Element / Type / Technology / Responsibility`, `From / To / Intent / Protocol / Technology`). 화살표는 의도를 말하는 동사구와 프로토콜이다(`"Reads from and writes to", "JDBC"`). 이벤트 이름은 문장 안에 종류 낱말과 같이 적는다("Publishes OrderCreated events to"). DB는 스키마 하나에 박스 하나이고 테이블 이름은 그림에 없다. 렌더된 그림은 레포에 없다 | [doc] `skills/c4-model/examples/02-container.example.md:22,25,32,36,38`\*, `skills/c4-model/SKILL.md:86,90,96`\*, `skills/c4-model/level-template.md:28,35`\*, `skills/c4-model/mermaid-c4-syntax.md:46,96,183` |
| system-design-notes | `9d838872` | 박스에 이름만 있다(`SMS queue`, `Email queue`, `Payment Executor`). 종류는 아이콘이 말한다. 화살표는 번호와 짧은 글(`①Payment event`, `ws`)이고 본문이 번호를 푼다. 큐는 채널마다 하나 | [img] `10. Notification System/images/improved-design.png`, `26. Payment System/images/payin-flow-high-level.png`; [doc] `26. Payment System/Readme.md:64-68` |
| engineering-handbook | `730007f6` | 박스 글은 제품 이름 하나다(`Cache[(Redis)]`, `Queue[[Kafka]]`). "Name nodes with human labels, not variable names". 엣지 글은 스스로 드러나지 않을 때만(`GET /api`). 테이블 이름은 그림이 아니라 따로 둔 스키마 절에 쓴다 | [doc] `STYLE_GUIDE.md:361,363`, `writing-guides/case-study-template.md:155,176-187` |

## 서로 다른 방식

- 값이 무엇인지 알리지 않는다(읽는 사람이 짐작한다). whiteboard, archify의 sublabel, visual-explainer, diagram-design, stack-diagram, open-design의 박스, effective-html의 캔버스.
- 값 앞에 종류 낱말을 붙인다. drawio-skill의 `[Type: Tech]`(c4-model-skill은 대괄호가 아니라 매크로의 인자 자리와 문서의 표로 칸의 뜻을 고정한다), effective-html의 패널(`SQL · …`, `durable object · …`), open-design의 화살표(`FEEDBACK · …`), archify의 tag(`key: order_id`), Understand-Anything의 카드(`FILE`).
- 이름을 문장에 넣어 낱말이 종류를 말하게 한다. c4-model-skill("Publishes OrderCreated events to"), mellamopablo-skills(일반 낱말, 괄호 설명).
- 코드 이름을 박스의 이름으로 올리고 보조 줄이 그것이 무엇인지 말한다. pr-lens(`broadcastQueue` / `Firestore collection`, `orders` / `Postgres`), archify의 데이터 흐름(`orders.v1` / `12 partitions`).
- 코드 이름을 그림에 넣지 않는다. sketchy, engineering-handbook, system-design-primer, system-design-notes, anatomy.
- 테이블 이름의 자리. 저장소 박스의 보조 줄에 나열(whiteboard, effective-html, diagram-design), 테이블마다 박스(pr-lens, Understand-Anything, visual-explainer의 스키마 그림), 그림 밖(c4-model-skill, engineering-handbook, drawio-skill).
- 토픽 이름의 자리. 토픽마다 박스(archify의 데이터 흐름), 문장 안(c4-model-skill), 그림 밖(나머지).

## 우리 표기에서 `·`가 뜻하는 것

`·`의 왼쪽과 오른쪽이 자리마다 다른 것을 뜻한다(`docs/canvas-guide.md`와 평가 그림에서 확인).

| 자리 | 예 | `·` 왼쪽 | `·` 오른쪽 |
|---|---|---|---|
| 박스 둘째 줄 | `service · order-api`, `DB · PostgreSQL` (`:88-89`) | 종류 | 코드 이름 또는 제품 이름 |
| 화살표 둘째 줄 | `async · payment.paid` (`:92`), `return · 200 paymentId` (`:323`) | 호출 방식 | 계약 이름 |
| 배포 박스 | `pod ×3 · EKS` (`:371`) | 종류와 복제 수 | 기술 |
| 데이터 흐름 화살표 | `orders row · PII` (`:381`) | 데이터의 모양 | 민감도 |
| 작업 순서 박스 | `order-service · OrderService` (`:386`) | 서비스 | 클래스 |
| 평가 2번 그림의 화살표 | `orders · payment_outbox` | 테이블 | 테이블 |
| 평가 1번 그림의 박스 | `Excalidraw · App.tsx`, `memory · elements Map` | 종류가 아닌 낱말 | 파일, 변수 |

## 캔버스에 그려 본 것(12-09)

평가 2번 그림의 세 요소(주문 서비스, 주문 DB, 결제 토픽)와 화살표 둘을 세 표기로 그렸다. MCP 도구 `batch_create_elements`, 세션 `f85fa1`, 서버 0.3.0. 스냅샷은 `session32-label-value-v1`, 내보낸 PNG는 `evidence/12-runs-local/label-formats.png`다.

| 표기 | 도구의 겹침 검사 | 화면에서 본 것 |
|---|---|---|
| 가. 지금(`async · payment-request`, `orders · payment_outbox`) | `arrow_label_hides_line` 1건(가로 화살표) | 가로 화살표의 선이 양쪽에 조금만 보인다. 세로 화살표의 글이 `orders ·`에서 줄바꿈된다 |
| 나. 값 앞에 종류 낱말(`async · topic payment-request`, `table orders, payment_outbox`) | 0건 | 가로 화살표의 글이 `payment-` / `request`로 이름 가운데에서 줄바꿈되어 세 줄이 된다. 선은 양쪽에 조금만 보인다 |
| 다. 종류 낱말, 토픽 이름은 토픽 박스에(박스 `topic · payment-request`, 화살표 `async`) | 0건 | 가로 화살표가 깨끗하다. 토픽 박스의 글이 큐 부품의 세로 막대 위로 넘친다. 검사는 이것을 알리지 않았다 |

같은 날 계약 카드를 쓰는 안을 더 그렸다(스냅샷 `session33-label-choices-v1`, `session34-label-choice-ma-v1`, PNG `label-choices.png`, `label-choice-ma.png`).

| 표기 | 도구의 겹침 검사 | 화면에서 본 것 |
|---|---|---|
| 그림 아래 한 줄 카드, 화살표 `async · ② payment-request` | 0건 | 이름이 `payment-` / `request`로 끊긴다 |
| 그림 아래 한 줄 카드, 화살표에는 번호만(`async · ②`) | 0건 | 화살표 글이 가장 짧다. `notation.md` 4.7의 "번호와 이름"과 어긋난다 |
| 마. 그림 아래 카드(한 줄, 물으면 펼침), 화살표는 말, `async`, `② payment-request` 세 줄 | 0건 | 이름이 끊기지 않는다. 화살표의 선이 양쪽에 보인다 |

정한 것: 사용자가 "마"를 골랐다(`[사용자]` "오케이 마 로 가자", 12-09). 기록은 `research.md`의 "다음 행동" 가장 새 줄이다.

## 폭 측정(12-09)

`dist/core/text-layout.js`의 `measureLines`로 잰 한 줄의 폭이다(Nunito, 화살표 글 14px, 박스 글 16px). 캔버스에 그려 본 것이 아니다. 지침의 한도는 가로 한 칸 화살표의 글 약 140px(`docs/canvas-guide.md:216`), 200px 박스의 글 190px(`boundTextMaxSize`)다.

| 글 | 폭(px) |
|---|---|
| 화살표 `orders · payment_outbox` (지금) | 158 |
| 화살표 `table orders, payment_outbox` | 190 |
| 화살표 `table orders` | 77 |
| 화살표 `async · payment-request` (지금) | 156 |
| 화살표 `async · topic payment-request` | 191 |
| 화살표 `async` | 36 |
| 화살표 `tool batch_create_elements` | 175 |
| 박스 `service · order-service` (지금) | 158 |
| 박스 `service · order-service/` | 162 |
| 박스 `topic · payment-request` | 172 |
| 박스 `Kafka topic · payment-request` | 217 |
