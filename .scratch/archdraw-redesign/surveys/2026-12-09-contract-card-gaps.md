# 한 줄 계약 카드 규칙이 남긴 다섯 질문 조사

대상: 12-09에 사용자가 고른 표기(화살표에 `① orders`, 그림 아래 한 줄 계약 카드에 종류 `table`·`topic`, 비동기 화살표는 `async`를 따로 한 줄)를 쓰면 생기는 빈 곳 다섯이다.

- Q1. 바뀌지 않은 API 계약(`POST /orders`)에도 한 줄 카드를 그리나.
- Q2. 비동기 화살표는 말, `async`, 이름으로 세 줄이 찬다. 그 단계의 설명 줄과 `unknown:` 표시를 어디에 두나.
- Q3. 시퀀스 그림의 `async · payment.paid`에도 같은 규칙을 쓰나.
- Q4. 한 줄 카드가 많을 때의 한도.
- Q5. 박스 둘째 줄의 코드 이름(`service · order-service`)이 무엇의 이름인지 알리는 법.

조사: 2026-12-09. 서브에이전트 넷이 읽었다(레포 셋 묶음, 위키와 표준 하나). 커밋은 같은 날의 `2026-12-09-label-value-meaning.md`와 모두 같다(서브에이전트가 `git rev-parse`로 확인). [img]는 서브에이전트의 이미지 확인, [doc]은 문서, [code]는 코드와 예시 데이터, [inf]는 추론.
상태: 에이전트가 직접 다시 연 줄은 근거 칸에 `*`로 표시했다. 나머지는 서브에이전트 보고를 줄여 옮겼다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | Q1 엔드포인트는 화살표 라벨에 둔다. 계약 코드는 주로 새 계약이나 바뀐 계약일 때 보인다. Q2 화살표 라벨 약 12자. 단계 설명은 화살표를 누르면 열리는 패널. Q3 시퀀스의 비동기는 실선과 열린 화살촉이고 응답만 파선. 구조 그림은 "Dashed means async". 두 그림의 표기가 다르다. Q4 범례 한도 없음. "Name only what the reader must decode". Q5 카드의 `code` 칸이 누르면 여는 코드다 | [doc] `packages/review/instructions/whiteboard.d.ts:302-305`\*, `:406`\*, `:316`, `:369-370`, `packages/review/instructions/authoring.md:34`; [code] `diagrams.tsx:493-503`, `sequence.ts:43-47` |
| archify | `e3784882` | Q1 계약 목록 없음. 테이블은 ERD에 그린다. Q2 데이터 흐름 라벨 약 17자. 넘으면 "move further detail into a card". 시퀀스는 메시지 아래 `note`. Q3 시퀀스의 파선이 비동기. 라벨은 `job.completed`, `POST /jobs`이고 `async` 낱말이 없다. 번호 칸 없음. Q4 개수는 목표도 상한도 아니다. 범례가 넘치면 줄이거나 숨긴다. Q5 폴더는 `archify/`처럼 슬래시로 끝낸다 | [doc] `archify/references/authoring-defaults.md:45`\*, `:11,43`, `archify/SKILL.md:38`, `renderers/sequence/README.md:118`; [code] `archify-repository.tree.json:21`, `async-job-roundtrip.sequence.json:27-36` |
| humanlayer-skills | `4d69d20f` | Q1 바뀐 테이블과 엔드포인트 계약만 보인다. 바뀌지 않은 범주는 뺀다. Q2 없음. Q3 Mermaid 예시뿐. Q4 없음. Q5 컴포넌트 이름 뒤 괄호에 경로(`<SessionPage> (apps/example/src/routes/session.tsx)`) | [doc] `plugins/visual-pr/skills/visual-pr/SKILL.md:39`\*, `plugins/visual-pr/skills/visual-pr/references/pr_description_template.md:18`\*, `plugins/show-me/skills/show-me/SKILL.md:32`\* |
| visual-explainer | `9d5f880b` | Q1 없음. Q2 화살표 라벨 최대 약 12자. 남는 설명은 번호 원 주석으로 보내 그림 아래 한 줄 메모로 나열한다(`③ the miss reads Postgres`). Q3 실선은 동기, 파선은 비동기나 선택. 시퀀스 전용 규칙 없음. Q4 번호 주석은 그림당 3~6개. 노드 12개를 넘으면 개요와 둘째 그림으로 나눈다. Q5 Sources 절에 `src/cache/user.ts:14` | [doc] `plugins/visual-explainer/references/diagrams.md:68`\*, `:24,25,31`, `plugins/visual-explainer/references/kit.md:88`\*, `:30` |
| answer-me-with-html | `edccab07` | Q1 엔드포인트는 `api` 패널, 테이블은 `er` 패널로 따로 둔다. 변경 표시는 `api`에 없다. Q2 메시지 라벨은 240px에서 줄바꿈, 줄 수 한도 없음. Q3 파선은 응답. 비동기 표기 없음. `num` 인자로 번호. Q4 패널 8개를 넘으면 페이지를 나눈다(페이지 단위). Q5 트리 라벨의 코드 부분이 회색 태그 | [doc] `SKILL.md:150-153,174,176`; [code] `src/components/sequence.js:14,52-61,78`, `src/components/tree.js:91-92` |
| effective-html | `5ce160a3` | Q1 엔드포인트는 경로별 단계 카드, 테이블 이름은 노드를 누르면 열리는 패널. 변경 여부로 나누지 않는다. Q2 한도 없음. "Keep a stable overview while exposing detail on demand". Q3 없음. Q4 없음. Q5 박스 제목을 코드 이름의 모양으로 쓴다(함수 `resolveAccess()`, 라우트 `/auth/*`). 파일 이름과 클래스는 코드 구조를 묻는 그림에만 | [doc] `skills/html/references/diagrams.md:37-38`\*; [code] `site/public/catalog/featured/workspaces-architecture.html:263,274,362-371,389,401` |
| diagram-design | `f6db0dec` | Q1 변경 장부에 바뀌지 않은 대상을 쓰지 않는다(대상은 컴포넌트와 관계). Q2 라벨 14자 이하. 여분은 여백 주석 최대 2개. Q3 시퀀스의 비동기는 파선과 열린 화살촉, 응답은 파선과 채운 화살촉. 라벨 `AUDIT · ASYNC`. 번호 없음. Q4 장부 8개까지. 넘으면 나누고 "never drop edges to fit". 테이블은 `+ N more columns`, "Never silently truncate". Q5 새것 없음 | [doc] `skills/diagram-design/references/type-architecture-delta.md:18,21`\*, `type-db-schema.md:13`\*, `type-sequence.md:20-21`\*, `primitives-core.md:114`, `primitive-annotation.md:21-22`; [code] `assets/example-sequence-oauth.html:169-171` |
| excalidraw-diagram-skill | `8646fcc9` | Q1 실제 JSON, 코드 조각, 이벤트 이름을 증거로 넣는다. 변경과 계약 종류를 가르지 않는다. Q2~Q5 없음 | [doc] `SKILL.md:49,59,72-83,335-345` |
| Understand-Anything | `b861852d` | Q1 엔드포인트, 테이블, 토픽이 각각 노드 종류다. 엔드포인트 이름은 "HTTP method + path". Q2 엣지 라벨은 관계 낱말 하나, 설명은 옆 패널. Q3 없음. Q4 바뀐 파일 목록은 8개까지 보이고 `+N more`(상단 알림 띠). Q5 요약 아래 mono 파일 경로 | [doc] `understand-anything-plugin/agents/file-analyzer.md:131,330-331`; [code] `packages/dashboard/src/components/GraphView.tsx:1269`, `StalenessBanner.tsx:171-172,218-220`, `StepNode.tsx:44-46` |
| pr-lens | `d94e0b07` | Q1 엔드포인트는 엣지 라벨이나 route 노드 이름. 테이블은 스키마를 건드린 변경에만 데이터 모델 렌즈로 둔다. 바뀐 키가 가리키는 안 바뀐 테이블은 넣는다. Q2 라벨 120자, 한 줄 알약. 설명은 메시지 옆 `note`, 워크스루 `detail`. Q3 종류는 `sync`·`async`·`return`·`self`. 비동기는 화살촉만 열리고 파선은 응답뿐. 번호 칸 없음. 라벨은 `enqueue job`, `POST /email/bulk`. Q4 참여자 12, 메시지 64, 워크스루 2~12. 넘으면 자르지 않고 거절. Q5 보조 줄은 시그니처나 라우트 경로, 종류는 아이콘 | [doc] `packages/agent-skill/references/graph-document.md:105-114`\*, `:153,204,341,371`; [code] `packages/schema/json-schema/graph-doc.schema.json:438,457-460`, `packages/renderer/src/svg/dataflow.ts:75-86` |
| drawio-skill | `65504951` | Q1 OpenAPI와 AsyncAPI 가져오기는 연산과 채널을 노드로 그린다. 변경을 가르지 않는다. Q2 선 위에는 `Yes`·`No` 같은 짧은 글만. Q3 비동기는 파선과 열린 화살촉. C4 관계에는 비동기 표기 없음. Q4 범례는 색을 3개 이상 쓸 때만, 쓴 것만. Q5 아이콘이 없으면 둘째 줄에 종류 낱말 | [doc] `skills/drawio-skill/references/xml-authoring.md:165,181,225`, `references/diagram-types.md:41-42,58`; [code] `scripts/asyncapiimports.py:199,228`, `scripts/tfimports.py:235-236` |
| open-design | `59e4f2ae` | Q1 없음. Q2 대문자 종류 낱말과 설명을 칩 하나에(`FEEDBACK · wrong / miss`). Q3·Q4 없음. Q5 파일 이름이 제목, 둘째 줄이 설명 | [code] `design-templates/html-ppt/templates/full-decks/knowledge-arch-blueprint/index.html:133`, `design-templates/html-ppt/templates/single-page/arch-diagram.html:32-39` |
| anatomy | `1482e846` | Q1·Q3·Q5 없음(박스와 화살표를 금지한다). Q2 그림 안 글은 새긴 라벨 하나. Q4 인쇄본은 번호 핀을 부품마다 한 줄씩 푼다. 넘치면 오류 | [doc] `SKILL.md:29,69,115`, `references/print.md:19,78,81` |
| system-design-101 | `b28380a4` | 그림이 원격 URL이라 Q1·Q3·Q5의 그림은 미확인. Q2·Q4 본문이 그림 번호를 범위로 묶어 푼다(1~14단계를 "Step 4 - 5", "Step 10 - 14") | [doc] `data/guides/design-stock-exchange.md:20-32`, `data/guides/how-does-a-typical-push-notification-system-work.md:25-30` |
| system-design-primer | `ae9bbd7b` | Q1 쓰임새마다 본문 단계, 테이블 구조 블록, curl 블록을 둔다. 그림과는 컴포넌트 이름으로만 잇는다. Q2 화살표에 라벨 없음. 설명은 본문. Q3 시퀀스 없음. 비동기는 Queue 박스로 보인다. Q4·Q5 없음 | [doc] `solutions/system_design/pastebin/README.md:96-117,149-189`; [img] `solutions/system_design/pastebin/pastebin.png`, `solutions/system_design/mint/mint.png` |
| stack-diagram | `9175bde8` | Q1 없음. Q2 라벨 1~2단어, 자세한 것은 노드 아래 역할 줄. Q3 파선은 개발과 배포 관계(비동기가 아니다). Q4 범례 고정 3개. Q5 묶음 상자가 실행 환경과 레포 단위를 알린다 | [doc] `skills/stack-diagram/references/geometry.md:53`, `skills/stack-diagram/SKILL.md:33,37,60`; [code] `skills/stack-diagram/assets/template.html:246-250` |
| system-design-academy | `c6160c97` | 없음. README는 외부 글 링크 색인이다 | [doc] `README.md` |
| sketchy | `c246cd47` | Q1 없음. Q2 라벨 1~4단어, 자세한 것은 호버(노드만). 화살표 설명은 단계로. Q3 파선의 뜻을 정하지 않는다. Q4 단계 3~7개, 노드 3~12개. Q5 폴더와 패키지는 묶음으로 그린다 | [doc] `skill/SKILL.md:55,56,58,118,133`; [code] `src/patterns.ts:26` |
| mellamopablo-skills | `72199a85` | Q1 Contract 절은 바뀐 타입과 시그니처를 diff로 보인다. "Unchanged rows are still not free". Q2 라벨은 몇 낱말. "Put the why, the conditions and the details in the text or the diffs, not on the arrow." Q3 없음. Q4 차트 보통 1개. Q5 일반 낱말 이름 뒤에 코드 이름을 한 번 붙인다(`the image resize Lambda (image-resize)`) | [doc] `skills/summarize-pr/SKILL.md:219`\*, `:240`\*, `:52,210,213,323` |

## 조사 대상 밖에서 같이 본 곳

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| c4-model-skill | `5b24dda0` | Q1 그림 옆 문서의 "Key relationships" 표가 관계를 모두 옮긴다. 변경을 가르지 않는다. 이벤트 이름은 관계 문장 안. Q2 라벨은 의도 동사구와 프로토콜. 이유는 문서의 절에. Q3 C4Dynamic은 번호를 자동으로 단다. 비동기 선 모양 없음. Q4 없음. Q5 새것 없음 | [doc] `skills/c4-model/examples/02-container.example.md:32-40,65-77`, `skills/c4-model/SKILL.md:96-97,137`, `skills/c4-model/mermaid-c4-syntax.md:222,237-238` |
| system-design-notes | `9d838872` | Q1 API 절과 data model 절이 그림 아래에 따로 있다. 번호로 잇지 않는다. Q2 화살표에 원 번호, 짧은 글은 일부에만. 본문은 번호 없는 글머리표다(앞 조사표의 "본문이 번호를 푼다"는 틀렸다). Q3 선 모양으로 비동기를 가르지 않는다. Q4 그림 번호 9개와 6개. Q5 새것 없음 | [doc] `26. Payment System/README.md:64-72,74-131,222-247`; [img] `26. Payment System/images/payin-flow-high-level.png` |
| engineering-handbook | `730007f6` | Q1 API Design 절과 Data Model 절을 따로 둔다. 테이블 이름은 스키마 절에만. Q2 "Label edges where the edge is not self-evident". 설명은 캡션과 문단. Q3 지침 없음. 예시마다 다르다(실선에 `async` 라벨, 점선, 시퀀스 노트 "Async from here", `-)`에 `(async)`). Q4 엔드포인트 3~6개, 노드 약 15. Q5 박스 둘째 줄에 기술, 역할, 기능이 표시 없이 섞인다(앞 조사표의 "제품 이름 하나"와 다르다) | [doc] `STYLE_GUIDE.md:363-364`\*, `writing-guides/case-study-template.md:126-151,191`; [code] `content/hld/part-8-case-studies/00-url-shortener.md:175-179,183,294` |

## 위키와 표준

- 위키. 다섯 질문에 직접 답하는 줄은 거의 없다. Q2에 `raw-articles/explain-diff.md:128` "Label arrows and include example values whenever the diagram describes data movement"(저자 의견, 줄 수 한도는 없다). Q3에 `raw-articles/OOD 7 - UML 다이어그램을…md:136`의 "동기(실선) / 비동기(점선)"(저자 서술, 아래 UML 원전과 반대다).
- UML(uml-diagrams.org, UML 2.4 기준 서술). 동기는 채운 화살촉, 비동기는 열린 화살촉, 응답은 파선과 열린 화살촉이다. 메시지 라벨 문법에 번호가 없다. OMG 2.5.1 명세는 열지 못했다.
- C4(c4model.com). 토픽을 그리는 방법은 둘이다. 컨테이너로 그리거나 관계선에 "via"로 적는다(`/abstractions/queues-and-topics`). 구조 그림의 비동기 선은 정하지 않고 선택지로만 둔다. "The type of every element should be explicitly specified". 실행 단위를 보이고 패키지와 폴더는 보이지 않는다(`/diagrams/component`). 큰 그림은 인지 부하가 커서 나누라고 한다. 숫자는 없다(`/faq`).
- arc42. 컨텍스트 그림에 표를 곁들이라고 한다(3장). 블록과 인터페이스를 한 표에 모두 적는다(5장). 웹 요약 모델이 돌려준 구절이다.
- Mermaid. `-)`는 실선과 열린 화살촉(비동기)이다.
- 시퀀스 그림과 구조 그림에 같은 비동기 표기를 쓰라는 출처는 없다. 그림 옆 목록의 개수 한도를 정한 표준도 없다.

## 서로 다른 방식

- Q1. 바뀐 계약만 그림 밖에 올린다(humanlayer-skills, diagram-design의 장부, mellamopablo-skills, pr-lens의 테이블). 바뀜과 관계없이 모두 올린다(c4-model-skill의 표, arc42, engineering-handbook과 system-design-notes와 system-design-primer의 API 절과 스키마 절, whiteboard의 `database_lens`). 엔드포인트는 화살표 라벨이나 노드 이름에만 둔다(whiteboard, pr-lens, Understand-Anything, engineering-handbook의 그림).
- Q2. 화살표 글을 짧게 두고 설명을 화살표 밖으로 보낸다(visual-explainer, diagram-design, archify, mellamopablo-skills, drawio-skill, sketchy, stack-diagram, pr-lens, whiteboard, Understand-Anything, c4-model-skill, engineering-handbook). 화살표 글에 예시 값까지 넣는다(위키의 explain-diff). 화살표에 설명 줄을 두는 곳은 찾지 못했다.
- Q3. 구조 그림과 시퀀스 그림의 비동기 표기가 다르다(whiteboard, diagram-design, drawio-skill). 같게 쓴다(archify는 둘 다 파선, visual-explainer는 규칙 하나). 시퀀스 메시지에 `async` 낱말을 적는다(diagram-design의 `AUDIT · ASYNC`, engineering-handbook의 `(async)`). 적지 않는다(pr-lens, archify, whiteboard).
- Q4. 숫자로 막는다(diagram-design 8, visual-explainer 3~6, pr-lens, sketchy 3~7). 접고 남은 수를 적는다(diagram-design `+ N more columns`, Understand-Anything `+N more`). 넘으면 그림을 나눈다(diagram-design, visual-explainer, engineering-handbook, C4). 한도 없음(archify, whiteboard).
- Q5. 코드 이름을 코드에 있는 모양으로 적는다(effective-html의 `resolveAccess()`와 `/auth/*`, archify의 `archify/`, humanlayer-skills의 경로). 종류 낱말을 붙인다(drawio-skill, C4). 일반 낱말 뒤에 코드 이름을 한 번 붙인다(mellamopablo-skills). 폴더와 패키지는 박스가 아니라 묶음으로 그린다(sketchy, stack-diagram, C4).

## 네 줄 라벨 측정(12-09)

`dist/core/layout-check.js`의 `findLayoutProblems`에 곧은 세로 화살표와 라벨을 넣어 쟀다. 행 간격은 260이고 도형 쌍은 `scripts/check-layout.mjs`의 `aColumnFitsAThreeLineLabel`과 같은 25개다. 서버가 그린 화살표가 아니라 근사다(화살표 끝과 도형 사이의 틈을 0과 8px로 가정). 스크립트는 세션 임시 폴더에 있어 남지 않는다.

| 라벨 | 틈 0 | 틈 8px |
|---|---|---|
| 세 줄(`결제 요청 발행` / `async` / `② payment-request`) | 0/25 | 0/25 |
| 네 줄(위 세 줄 + `멱등 키로 한 번만`) | 0/25 | 8/25 |

틈 8px에서 걸린 여덟 쌍은 모두 60px보다 높은 도형끼리다(저장소·사람·마름모·80px 박스 사이, 화살표 길이 144~154px). 박스가 한쪽에 있는 쌍은 걸리지 않았다.

같은 날 실제 캔버스 서버로 다시 쟀다(세션 `bd0ad9`, 서버는 이 레포의 `dist`, `POST /api/elements/batch`의 `layoutProblems`). 묶인 파선 화살표다.

| 라벨 | 세로, 도형 쌍 25개 | 가로 한 칸(박스에서 큐) |
|---|---|---|
| 세 줄 | 0건 | 0건 |
| 네 줄 | 8건(`arrow_label_hides_line`) | 0건 |

걸린 여덟 쌍은 근사와 같다(사람·마름모, 마름모·저장소, 마름모·사람, 마름모·마름모, 80px 박스·저장소, 80px 박스·사람, 80px 박스·마름모, 저장소·마름모). 60px 박스가 한쪽에 있는 열일곱 쌍은 네 줄이 들어간다.

그림은 `evidence/12-runs-local/explain-line-choices.png`다. "가"는 넷째 줄에 설명을 적은 것이고 "나"는 그림 아래 노트에 번호와 함께 적은 것이다. 둘 다 겹침 검사 0건이다. 스냅샷은 `session35-explain-line-v1`이다.

## 추천(에이전트, 사용자 결정 전)

1. Q1. HTTP API에는 한 줄 카드를 그리지 않는다. 한 줄 카드는 이름만으로 종류가 보이지 않는 계약에 그린다(테이블, 토픽, 설정, gRPC 메서드). 기준 문장은 에이전트 추론이다. 직접 근거는 엔드포인트를 화살표나 노드 이름에만 두는 네 곳이고, 반대는 바뀜과 관계없이 모두 목록에 올리는 다섯 곳이다.
2. Q2. 비동기 화살표에 설명이나 `unknown:` 표시가 있으면 넷째 줄에 적는다. 세 줄 한도(`[권장안]`)를 비동기 화살표에서만 네 줄로 늘린다. 12-08의 사용자 결정(설명은 그 화살표에 적고 노트에 적지 않는다)과 12-09의 결정(`async`를 따로 한 줄)을 둘 다 지킨다. 참고 자료는 반대다(설명을 화살표 밖에 두는 곳이 열둘, 화살표에 두는 곳은 찾지 못했다).
3. Q3. 시퀀스 그림은 `async · payment.paid` 한 줄을 그대로 둔다(12-08 사용자 결정). 카드가 있는 계약이면 이름 앞에 번호만 붙인다(`async · ② payment.paid`). 12-12에 아래 실험으로 긴 이름의 줄바꿈을 정했다.
4. Q4. 한 줄 카드의 개수 한도를 따로 두지 않는다. 카드는 가로로 나란히 놓고 넘치면 다음 줄로 넘긴다. 화살표의 번호가 가리키므로 카드를 빼거나 접지 않는다. 박스 약 12개의 한도(4.11)가 그림을 나눈다. 에이전트 추론이고 써 보며 고친다.
5. Q5. `·` 왼쪽은 항상 종류 낱말이다. 코드 이름은 코드에 있는 모양으로 적는다(폴더는 `order-service/`, 함수는 `resolveAccess()`, 파일은 `App.tsx`). 반대 근거는 C4다(실행 단위를 보이고 폴더는 보이지 않는다).

## 시퀀스 그림의 계약 번호와 줄바꿈 (12-12)

위 Q3의 후속 확인이다. [기존 결제 예시](../../../plugin/skills/archdraw/references/templates/sequence.md#L51)와 같은 결제 완료 발행 단계를 인접한 두 참여자 사이에 놓았다. 로컬에 보관한 `evidence/12-runs-local/applied/applied.excalidraw`의 `sq-m5` 화살표를 복사해 이웃한 두 세로선의 간격인 440px로 줄였다. 글꼴은 Nunito 16px로 두었다. 첫 줄은 `5. 결제 완료 발행`이고 아래는 그다음에 오는 글이다.

| 토픽 이름 | 가. 비동기 표시 뒤에 번호와 이름을 붙임 | 나. 비동기 표시 뒤에서 줄을 바꿈 |
|---|---|---|
| `payment.paid` | `async · ② payment.paid`가 한 줄에 들어갔다. | `async` 다음 줄에 `② payment.paid`가 들어갔다. |
| `payments.transaction.authorized.v2` | `async · ②` 뒤에서 자동으로 줄이 바뀌어 번호와 이름이 떨어졌다. | `async` 다음 줄에 번호와 이름이 함께 들어갔다. |

[라벨 배치 함수](../../../src/core/text-layout.ts#L214)는 이 간격에서 308px까지 한 줄로 배치한다. 가안의 둘째 줄은 각각 약 165px와 324px였다. 네 경우 모두 [겹침 검사](../../../src/core/layout-check.ts#L705)에서 문제가 나오지 않았다. 서버의 배치 계산을 실행했고, 비교용 HTML로 밝은 배경과 어두운 배경을 확인했다. 실제 캔버스 탭의 글자 폭을 측정한 결과는 아니다.

[diagram-design 예시](../../../references/diagram-design/skills/diagram-design/assets/example-sequence-oauth.html#L171)는 메시지 이름과 비동기 표시를 붙여 쓴다. 계약 번호는 없다. [12-12 사용자 결정](../research.md#정한-것)에 따라 한 줄에 들어가면 가안을 쓰고, 넘치면 나안으로 번호와 이름을 함께 다음 줄에 쓴다.
