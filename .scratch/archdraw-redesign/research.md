# archdraw 재개편 목표와 참고 자료

스킬을 전면 재개편할 때의 출발점이다. 세부 동작과 구현 순서는 기능별로 정한 뒤 `.scratch/<feature-slug>/`에 명세와 이슈로 작성한다. 재개편을 이어서 할 때는 "이어서 하기"부터 읽는다.

## 해결하려는 문제

**목적은 사용자의 말로 "이걸로 빠르게 이해하고 병목을 줄이고 싶은 것"이다(2026-11-13 일곱 번째 세션 사용자 정정).** 코드 생성이 빨라지면서 병목이 사람의 이해와 판단으로 옮겨 갔다는 위키 근거가 있다. Litt "Understanding is the new bottleneck"(`summaries/understanding-new-bottleneck-litt.md`, 의견), Anthropic AI-Native SDLC 플레이북의 "코드는 더 이상 병목이 아니다"(`summaries/anthropic-ai-native-sdlc-playbook.md`, 벤더 가이드), AWS AI-DLC의 "AI가 계획하고 사람이 검증"(`summaries/ai-dlc.md`, 벤더 방법론)이다.

**쓰는 범위는 AI 기반 개발 라이프사이클(AI-DLC) 전체다.** 사용자는 "전범위로 쓰는 것"이라고 했다. 예로 PR을 만들 때도 쓰고, 그림이 PR 같은 곳의 자료로 쓰이길 원한다. 이는 "11-08에 정한 것"의 참여자 항목(완성된 그림을 MR이나 사내 문서로 전달)과 맞는다.

사람은 계속 설계한다. 개발자는 구현을 에이전트에게 맡기면서 코드를 직접 읽는 시간이 줄어든다. 그래도 아키텍처·디자인·코드 관리 방향을 정하고 변경안을 판단해야 한다. 구조와 동작, 변경 이유를 이해할 수단이 필요하다.

사용자는 에이전트가 이해한 목표와 해결하려는 문제를 전문적인 그림·아키텍처·다이어그램으로 보고 싶어 한다. 긴 글과 전체 코드를 매번 읽는 부담을 줄이고, 책임 경계·데이터·순서·실패 처리·트레이드오프를 판단하려는 것이다. 필요한 부분은 실제 코드와 실행 근거로 내려가 확인할 수 있어야 한다.

에이전트가 하는 제안과 기존 로직 설명을 빠르고 쉽게 이해하는 도구로도 쓴다.

archdraw는 사람과 에이전트가 같은 캔버스를 보며 그 이해를 맞추는 스킬이다. 자신이 에이전트에게 맡긴 구현뿐 아니라 동료나 다른 에이전트의 작업을 이해하고 리뷰할 때도 쓴다. 그림은 두 참여자가 구조와 동작을 논의하는 공통 언어다. 사람이 그림을 읽는 과정과, 사람이 고치거나 그린 내용을 에이전트가 이해하는 과정을 함께 다룬다.

한 줄 정의는 사용자의 말로 "에이전트가 캔버스에 아키텍처 그림을 그리고, 사용자와 같이 보며 고친다"다. 개발 과정 전체에서 사람이 판단하고 결정할 일과 가지고 있어야 할 지식을 그림으로 돕는다(2026-11-13 사용자 정정). 11-08에 적은 "사람이 설계에 참여하는 능력을 잃는다"는 사용자의 뜻과 달라서 뺐다.

아래 네 가지는 사용자가 든 예이며 제한 목록이 아니다.

- 에이전트와 같이 설계할 때. grill-with-docs나 pstack의 설계 스킬과 함께 쓴다.
- 남이 구현한 것을 볼 때.
- 자신의 작업이지만 구현을 위임해 기억나지 않을 때.
- 설계나 아키텍처의 기억이 희미할 때.

### 캔버스를 쓰는 이유

- **HTML 대신 캔버스를 쓴다.** 사용자가 의도와 피드백을 주기 쉽기 때문이다. HTML은 피드백을 주는 방법이 까다롭다고 사용자는 본다. 사용자 판단이며 비교해 확인하지 않았다.
- **캔버스는 직접 유지한다(2026-11-13 사용자 결정).** Claude Whiteboard로 교체하지 않는다. 이유는 Claude에 묶이기 때문이다. archdraw는 Claude Code와 Codex를 함께 지원한다. Claude Whiteboard는 Claude의 `Artifact` 도구로만 그리고, 그림을 claude.ai에 저장하며, 표기와 기능을 우리가 고칠 수 없다. Codex에 그 도구가 없다는 것은 에이전트 추론이다. 구현 뒤 비교에서 보드를 만들 때는 레포 구조 일부가 claude.ai에 올라가므로 그때 사용자 승인을 받는다.
- **Claude Whiteboard가 나왔어도 재개편은 계속한다(2026-11-13 사용자 결정).** Claude Whiteboard는 claude.ai의 Whiteboard Artifact 타입이다. 주 참고 "whiteboard"는 dev.fast 제품이며 서로 다르다.
- **Claude Whiteboard의 위치는 확정하지 않았다.** 사용자의 제안은 우리 문제의 근거, 결과물 비교 대상, 경쟁 제품이다. 에이전트의 단서는 두 가지다. 발표문은 팀 브레인스토밍과 "결과를 다른 도구로 옮기면 Claude가 이후 수정을 보지 못한다"는 문제를 말한다(위키 요약 기준). 그래서 같이 고치는 화면이라는 수단의 근거이고, 코드 구조 이해라는 문제의 근거는 아니다. 겹치는 곳은 캔버스 왕복이며, 코드 근거·아키텍처 표기·계약 메모는 겹치지 않는다(안내문을 읽은 범위).

### 사람이 판단하는 것과 알아야 하는 것: 후보

2026-11-13에 사용자가 위키에서 찾으라고 했다. 에이전트가 그날 읽은 위키 요약에서 뽑은 후보이며 전수 조사가 아니다. 모두 실무 의견과 경험이고 측정 결과가 아니다. 그림이 담을 내용으로 쓸지는 사용자가 정하지 않았다.

| 구분 | 내용 | 읽은 위키 요약 |
|---|---|---|
| 판단·결정 | 무엇을 만들지, 누구에게 영향이 가는지, 배포해도 안전한지. | `summaries/critical-thinking-agents-osmani.md` |
| 판단·결정 | 변경의 범위와 방향. 맞는 곳을 건드렸는지, 접근법이 옳은지. | `summaries/two-kinds-of-code-review-bleasel.md` |
| 판단·결정 | 에이전트가 스스로 정한 것. 기본값, 범위 밖으로 둔 것, 충돌한 요구의 해석. | `summaries/critical-thinking-agents-osmani.md` |
| 판단·결정 | 틀리면 피해가 큰 곳. 중심 파일 몇 개와 DB 마이그레이션. | `summaries/how-i-work-with-agents-ball.md` |
| 지식 | 전체의 원거리 지도와 위험한 곳의 위치. | `summaries/here-be-monsters-adrq.md` |
| 지식 | 화살표 다이어그램 수준의 이해. | `summaries/how-i-work-with-agents-ball.md` |
| 지식 | "왜 이렇게 했어?"에 답할 이유와 확인한 것. | `summaries/critical-thinking-agents-osmani.md` |
| 지식 | 무엇을 모르는지. | `summaries/critical-thinking-agents-osmani.md` |
| 지식 | 다음 아이디어를 낼 수 있는 개념들. | `summaries/understanding-new-bottleneck-litt.md` |

### 병목이 옮겨 간 이유

11-08에 중심 문제의 이유로 세 가지를 들었다. 중심 문제의 표현은 11-13에 정정됐다. 이 세 가지는 이해가 병목이 된 이유로 읽는다. 모두 의견이다.

- 에이전트가 사람이 평가하는 속도보다 빨리 코드를 만든다(Osmani "Comprehension Debt").
- 에이전트가 스스로 내린 결정과 이유가 보이지 않는다(whiteboard `README.md:75`, 위키 `concepts/intent-debt.md`).
- 출력이 그럴듯할수록 사람이 다시 확인하지 않는다(Osmani "Critical thinking", 위키 `concepts/cognitive-surrender.md`).

## 원하는 사용 경험

1. 에이전트는 현재 질문에 맞는 그림으로 자기 이해를 보여준다.
2. 사용자는 그림에서 의도와 다른 부분을 짚는다. 직접 고치거나 새로 그릴 수도 있다.
3. 에이전트는 사용자 표시를 읽고 자기 이해와 그림을 고친다.
4. 더 깊게 볼 부분이 생기면 그림을 추가한다. 사용자는 큰 구조와 세부 동작을 오간다.

대상은 기존 코드, 변경안, 새 설계, 기술 개념이다. 아키텍처·서비스 구성·시퀀스·상태·데이터 관계 등 질문에 맞는 그림을 쓴다. 그림의 종류와 깊이는 사용자가 지금 이해하거나 결정하려는 내용에 맞춘다.

성공 기준은 사용자가 그림에서 구조와 변경 이유를 설명하고, 잘못된 이해를 짚고, 자기 의도를 전달해 다음 설계를 결정할 수 있는가다. 그림의 개수나 외형만으로 성공을 판단하지 않는다. 이 문단은 후보이며 확정한 기준이 아니다. 판단 방법은 "이어서 하기"의 "성공 판단"에 있다.

기존 코드의 사실, 아직 구현하지 않은 변경안, 설명용 가정, 실제 실행에서 확인한 결과를 구분한다. 코드 링크가 유효하거나 그림이 렌더됐다는 사실만으로 관계와 설명의 정확성을 보증하지 않는다.

### 11-08에 정한 것

11-08 두 번째 세션에서 위키와 주 참고 세 레포 원문으로 정했다. 사용자는 11-13에 이 목록의 요약을 다시 봤고 중심 문제 항목만 정정했다. 정정한 내용은 "해결하려는 문제"에 있다.

- 사용 장면: 주 장면과 장면별 모드를 두지 않는다. 에이전트가 질문과 맥락을 보고 가장 맞는 그림을 고른다. 현재 스킬의 방식(상황 23개, `routing-table.md`)과 같다. 사용자는 모드를 고르지 않는다. 예를 들어 "이 PR에서 무엇이 바뀌었어?"에는 전후 비교를, "이 서비스는 어떻게 생겼어?"에는 구조 지도를, "A안과 B안 중 무엇이 나아?"에는 두 안을 나란히 그린다. 장면의 예는 변경 리뷰, 기존 기능 이해, 버그를 찾으려고 기능을 알아볼 때, 대화 중 제안 이해와 선택이다. 이 예는 제한 목록이 아니다. 분류 기준(현재의 주제별, show-me의 질문 모양별)과 첫 버전의 지원 범위는 스펙에서 정한다.
- 이해 수준: 그림은 질문의 답만 그리지 않고 질문에 관련된 아키텍처를 그린다. 질문하지 않은 문제를 사용자가 지도에서 발견하게 하기 위해서다. 시스템 전체는 사용자가 원할 때만 그린다. 근거는 whiteboard `authoring.md:29`, archify `SKILL.md:38`·`repository-authoring.md:43-44`, show-me `SKILL.md:109,126`, 위키 Quiroga·Ball·Litt(의견·경험)다. "질문보다 얼마나 넓게"의 경계는 에이전트 추론이다.
- 추상화 수준 이동: 사용자는 언제든 줌인·줌아웃해 추상화 수준을 올리고 내린다. 에이전트는 다음에 볼 곳을 이유와 함께 제안한다. 강제하지 않는다. 근거는 위키 critical-thinking(Osmani, 의견)과 code-review-bottleneck(Holmes, 벤더 사례)다. 같은 그림 안에서 줌할지 다른 그림으로 할지는 스펙에서 정한다.
- 제안 기준: 에이전트가 "더 볼 만한 곳"으로 고르는 기준은 세 가지다. 에이전트가 스스로 정한 것, 에이전트가 확인하지 않은 것, 틀리면 피해가 큰 것이다. 사용자가 그림만 보고는 찾기 어려운 곳이기 때문이다. 근거는 whiteboard Decision log(`README.md:75`), archify의 "missing source evidence"(`SKILL.md:128`), 위키 Osmani·Hugo·Ball(의견·경험)이다.
- 참여자: 캔버스를 같이 쓰는 것은 개발자 한 명과 에이전트다. 다른 사람에게는 완성된 그림을 MR이나 사내 문서로 전달한다. 여러 사람이 같은 캔버스를 동시에 고치지 않는다. 세 레포가 모두 이렇게 한다(whiteboard `authoring.md:1`·`README.md:89`, archify `README.md:170`·`viewer-runtime.md:52`, show-me `SKILL.md:7`). 반대 의견으로 Litt는 팀이 함께 이해해야 한다고 본다(의견).
- 보는 대상: 기본은 소프트웨어 아키텍처와 계약이다. 계약은 경계를 넘는 모든 것이다. API, DB 테이블, Kafka 같은 메시지 토픽 등의 실제 모양과 값이다. 사용자가 원하면 구현(함수, 클래스, 로직)까지 내려간다. 어떤 형태로 그릴지는 사용 장면과 같이 에이전트가 질문에 맞게 고른다. 이 기준은 모든 장면에 공통이다. 근거는 whiteboard의 Design 절 "components, data and control flow, not functions"와 그다음 Implementation 절(`authoring.md:29,36`), show-me의 의사코드·호출 트리(`SKILL.md:9-27`), archify의 요소별 코드 위치(`repository-authoring.md:78-83`)다. 세 레포 모두 기본은 구조이고 필요할 때 구현으로 내려간다.
- 구현 수준의 표현: 의사코드와 호출 순서는 박스와 화살표로 그리지 않는다. 캔버스에서 관련 요소 옆에 텍스트 메모로 붙이고 코드 위치를 단다. 계약 메모와 같은 방식이다. 세 레포 모두 이 수준을 텍스트로 두고 그림 옆에 붙인다(show-me `SKILL.md:9-27,126`, whiteboard `README.md:71`·`authoring.md:36`, archify `explainer-authoring.md:82,219`).

## 스킬 구조의 필수 참고

**pstack은 이번 재개편의 필수 참고다.** 사용자는 원칙·템플릿을 두고 스킬 하나가 필요한 절차로 안내하는 구조를 원했다. 11/06에 이를 다시 확인했다. 동작·디자인 참고와 별도로 다룬다.

참고 원문은 [pstack 라우터](../../references/pstack/skills/poteto-mode/SKILL.md), [플레이북](../../references/pstack/skills/poteto-mode/playbooks/), [teach](../../references/pstack/skills/teach/SKILL.md)다. [위키 구조 분석](../../wiki/summaries/pstack-skill-design.md)은 읽기 안내로 쓴다.

| 구성 | archdraw에서 참고할 역할 |
|---|---|
| 진입점 | 현재 질문에 필요한 절차와 자료를 고른다. |
| 원칙 | 그림의 범위·근거·표현을 판단하는 공통 기준을 둔다. |
| 절차 | 선택한 작업의 순서와 완료 기준을 필요할 때 읽는다. |
| 템플릿과 참고 자료 | 그림 종류·계약 메모·디자인 예시를 해당 작업에서 읽는다. |

pstack에서는 필요한 판단을 원칙·절차·템플릿으로 나누는 구조를 참고한다. `teach`의 조사 결과 재사용과 그림을 단계별로 더하는 설명 방식도 참고한다. 기능·버그·배포 같은 개발 작업별 플레이북 전체를 archdraw의 그림 분류로 옮기지는 않는다.

이전 원장에서 확정된 다음 방향도 유지한다. 원장을 삭제하며 새 문서에서 빠졌던 내용이다.

- 자동으로 호출할 수 있는 스킬 하나를 진입점으로 둔다. 사용자가 직접 부르는 경로도 함께 둔다.
- 훅은 우선 쓰지 않는다. 호출이 부족하면 평가 결과를 보고 다시 검토한다.
- pstack·mattpocock과 함께 쓰며 다른 스킬이 작업 중 archdraw를 부를 수 있어야 한다. 역할을 어디까지 겸할지는 기능별로 정한다.
- 피드백은 작게 시작한다. 사용자가 "봐"라고 하면 캔버스를 읽고, 표시의 뜻을 모르면 묻는다.
- 리뷰·버그·계획 같은 작업 순간만으로 내부 절차를 나누지 않는다. 그림이 답할 근본 질문을 기준으로 분류한다. 실제 분류는 현재 [상황 23개](../../plugin/skills/archdraw/references/routing-table.md)에서 출발해 유지·통합·보완을 정한다.

## 계약과 데이터 표현

사용자는 show-me의 diff 표현처럼 API 응답, 메시지 페이로드, DB 테이블과 데이터를 읽기 쉽게 보여주길 원한다. 아키텍처나 다이어그램 옆에 메모로 붙이는 방식을 선호한다고 제안했다.

그림은 참여자와 관계를 보여주고, 메모는 그 관계에서 다루는 구체적인 데이터를 보여주는 방향이다.

| 대상 | 메모에서 확인할 내용 |
|---|---|
| API | 메서드·경로, 요청과 응답, 상태 코드, 실제 값 예시. |
| 메시지 | 토픽·이벤트 이름, 페이로드의 모양과 값 예시. |
| DB | 테이블·컬럼·키, 저장되는 행의 예시. 구조와 데이터를 구분한다. |

다음 표현 방식은 에이전트 제안이다. API·메시지 메모는 해당 화살표 옆에 두고, DB 메모는 관련 DB나 접근 관계 옆에 둔다. 평소에는 JSON·SQL·표처럼 내용에 맞는 형식을 쓴다. 변경을 설명할 때는 메모 안에서 줄 단위 diff로 차이를 보여준다.

아래는 주문 API 응답 변경을 설명하는 가상 예시다.

```diff
POST /orders → 201 Created

 {
   "orderId": "ord_123",
-  "status": "created"
+  "status": "pending",
+  "paymentId": null
 }
```

메모의 위치·크기·정보량과 펼쳐 보는 방식은 디자인 스펙에서 정한다. 데이터 관계 자체가 질문이면 ERD 같은 독립 그림을 쓸 수 있다. 계약 메모와 데이터 모델 그림의 분담도 함께 정한다.

기존 [계약 지침](../../plugin/skills/archdraw/references/situations/contract.md)은 경계의 주소와 실제 값, 화살표 옆 메모를 이미 규정한다. [캔버스 규격](../../docs/canvas-guide.md)의 Contract note는 줄 단위 diff를 규정한다. 재개편에서는 이 요구를 유지하면서 실제 표현과 읽기 경험을 다시 설계한다. 기존 규칙의 존재가 원하는 품질을 달성했다는 뜻은 아니다.

## 참고 자료를 고르는 기준

사용자는 whiteboard·archify·show-me를 목표에 가장 가까운 주 참고 대상으로 확인했다. HTML로 설명하는 레포에서도 필요한 그림 선택·배치·탐색·비교 방법을 참고한다. HTML 출력, 별도 IDE, 각 도구의 전체 기능을 도입한다는 뜻은 아니다.

채택 기준은 사람이 코드를 일일이 읽지 않아도 구조·동작·변경 결과를 이해하고 설계에 참여할 수 있는가다. 다음 질문으로 필요한 부분을 고른다.

- 지금 이해하거나 판단할 내용에 맞는 그림인가.
- 책임 경계·데이터·순서와 달라진 부분을 구분하기 쉬운가.
- 전체 맥락을 유지하며 필요한 부분을 깊게 보고 근거로 내려갈 수 있는가.
- 사람이 잘못된 이해를 짚고 수정 의도를 전달할 수 있는가.

아래 표는 2026-11-07 검수에 따른 적용 추천이다. 개별 기능의 구현 결정과 순서는 아직 정하지 않았다.

## 주 참고 세 레포

| 자료 | archdraw에서 참고할 부분 | 확인한 경계 |
|---|---|---|
| [whiteboard 작성 지침](../../references/whiteboard/packages/review/instructions/authoring.md), [선택 맥락](../../references/whiteboard/packages/review/src/agent-selection.ts) | 무엇을 왜 바꾸는지 먼저 설명하고 컴포넌트·데이터·제어 흐름으로 내려간다. 시퀀스·분기·DB·계약에 맞는 표현을 고른다. 선택한 부분과 버전을 질문에 붙이는 방식도 참고한다. | 문서 블록과 코드 중심이다. 별도 IDE와 PR 관리 구조는 필수 조건이 아니다. 자유 손그림의 의미 해석과 편집 병합은 별도 설계가 필요하다. |
| [archify 탐색 지침](../../references/archify/archify/references/viewer-runtime.md), [근거 조사](../../references/archify/archify/references/repository-authoring.md), [코드 인용](../../references/archify/archify/explainer/sources.mjs) | 원래 배치를 유지하며 관계·경로·상세를 읽는다. 설명 단계와 그림을 연결하고 지정 커밋의 근거 코드를 확인한다. | 탐색 대상은 작성된 관계다. 실제 실행 추적이나 전체 변경 영향을 수집한 결과가 아니다. 유효한 코드 인용도 그림의 주장을 자동 증명하지 않는다. |
| [show-me](../../references/humanlayer-skills/plugins/show-me/skills/show-me/SKILL.md) | 현재 질문에 필요한 최소 표현을 고른다. 호출 순서는 호출 트리, 상호작용은 시퀀스, 변경은 diff로 보여준다. 책임이나 순서가 생략되면 전체 구조를 보여준다. | 근거 수집과 사용자 편집 보존은 구현하지 않는다. API 응답 diff로의 적용은 우리의 설계 판단이다. |

## 필요한 부분을 보완할 레포

| 자료 | archdraw에서 참고할 부분 | 그대로 적용하지 않을 부분 |
|---|---|---|
| [visual-explainer의 계획](../../references/visual-explainer/plugins/visual-explainer/references/plans.md), [상태 탐색](../../references/visual-explainer/plugins/visual-explainer/references/machines.md) | 주장·그림·코드 근거를 연결한다. 사건별 상태 변화와 실패 경로를 설명한다. | 탐색은 지정한 사건과 모델 범위에 한정된다. 실제 코드에서 읽은 상태 전이와 복사한 모델을 구분한다. 일반 브라우저의 응답 복사와 Glimpse의 채팅 전송도 다르다. |
| [answer-me-with-html](../../references/answer-me-with-html/skills/answer-me-with-html/SKILL.md), [응답 처리](../../references/answer-me-with-html/src/runtime/reply-text.js), [부분 수정](../../references/answer-me-with-html/src/patch.js) | 내용 작성과 배치 계산을 나눈다. 그림·표·코드·질문을 함께 놓고 패널 단위로 수정한다. 추천과 실제 선택을 구분한다. | 모든 답변의 HTML 생성과 렌더러 전체 도입은 필요하지 않다. 패널 수정은 공동 캔버스 편집 병합과 다르다. |
| [Effective HTML의 그림 선택](../../references/effective-html/skills/html-diagram/SKILL.md), [배치 비교](../../references/effective-html/skills/html-wireframe/SKILL.md) | 질문에 맞는 그림을 고른다. 함께 보여야 하는 정보와 펼쳐 볼 정보를 나눈다. 같은 내용으로 구조가 다른 배치를 비교한다. | 상호작용은 판단에 도움이 될 때 선택한다. 공동 편집 서버나 이해 판정 기능으로 취급하지 않는다. |
| [diagram-design의 변경 비교](../../references/diagram-design/skills/diagram-design/references/type-architecture-delta.md), [검사 코드](../../references/diagram-design/scripts/verify-architecture-delta.py) | 같은 요소의 ID·위치를 유지하고 실제 이동·이름 변경·연결 변경을 구분한다. | 고정 노드 수와 색·점선 규칙은 다시 정한다. 구조 검사는 아키텍처 설명의 사실성을 증명하지 않는다. |
| [excalidraw-diagram-skill](../../references/excalidraw-diagram-skill/SKILL.md), [렌더러](../../references/excalidraw-diagram-skill/references/render_excalidraw.py) | 실제 JSON·이벤트·입출력 예시를 그림에 배치하고 렌더 결과를 보고 고친다. 계약 메모의 보완 자료다. | 실제 값 예시와 시각 검수는 관계의 정확성 검사와 다르다. 문장과 구현은 복사하지 않는다. |
| [Understand-Anything의 설명 절차](../../references/Understand-Anything/understand-anything-plugin/skills/understand-explain/SKILL.md), [GraphView](../../references/Understand-Anything/understand-anything-plugin/packages/dashboard/src/components/GraphView.tsx) | 상세 설명 전에 호출자·피호출자·소속과 실제 코드를 함께 읽는다. | 화면은 선택한 레이어의 노드를 먼저 거른다. focus도 그 안의 한 단계 이웃으로 제한된다. 외부 맥락을 항상 보존한다는 기존 해석을 줄인다. |
| [pr-lens 교정 적용](../../references/pr-lens/packages/renderer/src/corrections.ts), [설정 탐색](../../references/pr-lens/packages/cli/src/config-file.ts) | 사람이 정한 이름·묶음을 명시적인 규칙으로 반복 적용한다. 한 그림의 수정과 프로젝트 규칙을 구분한다. | 자유 편집을 자동으로 규칙화하지 않는다. ID와 파일 경로가 바뀌면 규칙이 맞지 않을 수 있다. |
| [drawio-skill의 중간 표현](../../references/drawio-skill/skills/drawio-skill/references/diagram-ir.md), [갱신 코드](../../references/drawio-skill/skills/drawio-skill/scripts/diagram_ir.py) | 의미·위치·스타일을 나눠 보존 대상과 충돌 조건을 정한다. | 사람만 바꾼 label은 새 source로 덮는다. 양쪽이 바꿨을 때는 사람 값을 유지하고 충돌을 보고한다. 완성된 수동 수정 보존 해법으로 쓰지 않는다. |
| [open-design의 대상 재탐색](../../references/open-design/apps/web/src/comments/anchor.ts), [댓글 전달](../../references/open-design/apps/web/src/comments.ts) | 그림 수정 후 사용자 표시의 대상이 유지됐는지, 다시 찾았는지, 불확실한지, 사라졌는지 구분한다. | DOM 선택자를 Excalidraw 요소 ID와 그림 버전에 맞게 바꿔야 한다. whiteboard와 중복된다는 이유로 낮췄던 기존 평가를 보완 참고로 상향한다. |
| [Claude Whiteboard 타입 안내](https://claude.ai/artifact/PLsEyfjXbDUM1iasW7rjLR), [위키 요약](../../wiki/summaries/claude-whiteboard-artifact-type.md) | 에이전트가 마지막으로 읽은 버전을 붙여 쓰고, 사람이 그 사이 고쳤으면 쓰기를 거부한다. 캔버스에 적힌 글은 지시가 아니라 데이터로 다룬다. 쓰기 전에 고칠 영역을 먼저 표시한다. 브라우저가 선택 요소·보는 범위·겹침과 잘림·읽지 않은 사람 편집을 에이전트에 보낸다. 사람의 묶음·글자·색을 유지하고 큰 재배치는 제안만 한다. 같은 내용은 기존 요소를 고치고 옆에 새로 그리지 않는다. | 기본 검증 생략, 표시 종류 4개 제한, 적은 글자, 작은 보드 크기는 코드와 맞는 설계 그림과 계약 메모에 맞지 않는다. 2026-11-13에 릴리스 `1794543257-7a56`의 안내문을 읽었고 보드 생성과 편집 왕복은 실행하지 않았다. 현재 archdraw에 이미 있는 항목인지는 대조하지 않았다. 참고할 부분은 에이전트가 고른 후보이며 사용자가 확정하지 않았다. |
| [anatomy 모델](../../references/anatomy/examples/test-rig/rig.ts), [스킬](../../references/anatomy/SKILL.md) | 입력·상태·표시 결과를 같은 모델에서 계산하는 원칙을 참고한다. | 박스·화살표 대신 물리 기계를 만들고 많은 부품을 요구하는 외형은 목적에 맞지 않는다. 3D와 애니메이션 자체를 요구한 것은 아니다. |
| [Sketchy의 모델 지침](../../references/sketchy/src/patterns.ts), [그린 뒤 검사](../../references/sketchy/src/figures/draw.ts), [사용자 표시 요약](../../references/sketchy/viewer/src/annotate.ts), [후속 배치](../../references/sketchy/src/layout/index.ts) | 서버가 글자 겹침과 캔버스 밖으로 나간 도형을 계산해 그리기 응답에 붙이고 설명 전에 고치게 한다(`src/figures/draw.ts:1207-1232`, `src/server.ts:137-143`). `step 제목: 설명 \| 강조할 id` 한 줄로 설명 단계와 그림 요소를 잇고 단계는 3~7개다(`src/patterns.ts:115,24`). 사용자가 펜으로 표시한 요소의 이름과 표시가 든 PNG를 새 메시지로 보낸다(`viewer/src/annotate.ts:202-222`, `viewer/src/main.ts:57-64`). 후속 그림은 흐름 방향이 같고 겹치는 요소가 충분할 때 이전 위치를 유지한다(`src/layout/index.ts:155-156,218-226`). 레포를 읽어 모듈·폴더·데이터 흐름을 그리고 요청 하나의 경로를 단계로 붙이는 프롬프트가 있다(`src/patterns.ts:73-79`). | 원자·회로·분자·지도까지 그리는 일반 설명 도구이고 소프트웨어 전용이 아니다. 계약, 변경 표시, 확인 못 한 관계 표시가 없다. 사용자의 표시는 그림에 저장되지 않고, 사람이 그림을 직접 고치는 캔버스가 아니다. 그린 뒤 검사는 자유 그림(`draw`) 블록만 보고 박스·화살표 그림은 보지 않는다(위키 `summaries/sketchy.md`가 읽음). 모델이 좌표를 쓰지 않고 레이아웃 엔진이 배치하는 구조는 구현 방향이라 스펙 뒤에 본다(에이전트 판단). 2026-11-19에 커밋 `c246cd4`의 위 줄을 읽었고 실행하지 않았다. 스크린샷은 열어 보지 않았다. |
| [summarize-pr](../../references/mellamopablo-skills/skills/summarize-pr/SKILL.md), [겹침 검사](../../references/mellamopablo-skills/skills/summarize-pr/scripts/render-charts.mjs) | 논의 없이 구현 중에 정한 결정에만 "Implicit" 라벨을 붙인다(`SKILL.md:122,293`). 결정을 한곳에 모으지 않고 그 결정이 닿는 부분 앞에 둔다(`SKILL.md:119`). 결정마다 이유, Trade-off, 가정을 둔다(`SKILL.md:120-126`). 그림을 headless Chrome으로 렌더해 겹친 이름표와 선, 박스보다 넓은 글을 알리고 고치게 한다(`SKILL.md:31`, `scripts/render-charts.mjs:3,69-93`). 그림은 부품 사이의 연결이 바뀌고 그 연결이 직선이 아닐 때만 그리고 주 경로만 보인다(`SKILL.md:206-213`). 화살표 이름표는 출발 박스가 주어인 동사이고 몇 단어다(`SKILL.md:218-219`). 전후 그림에서 없어진 박스를 제자리에 남긴다(`SKILL.md:383`). | PR 한 건을 HTML 한 장으로 요약하는 도구다. archdraw는 PR만 다루지 않는다(11-29 사용자 지적). 섹션 순서, 보이는 줄 20% 예산, Slack 검색, diff 뷰어는 가져오지 않는다. "Implicit" 라벨은 그림이 아니라 글 카드에 붙는다. 결정은 작성자가 PR 설명에 쓴 것만 싣고 에이전트가 더하지 않는다(`SKILL.md:118`). 에이전트가 찾아서 그림 요소에 붙이는 `AGENT` 배지와 다르다. 그림은 Graphviz가 배치하고 사람이 고치는 캔버스가 아니다. LICENSE 파일이 없어 아이디어만 참고하고 문장은 새로 쓴다. 2026-11-29에 커밋 `72199a8`의 `SKILL.md` 전체와 `template.html`·`render-charts.mjs`의 일부 줄을 읽었고 실행하지 않았다. |

pstack은 앞의 스킬 구조 절에서, 시스템 설계와 배치 샘플은 아래 절에서 다룬다. 이름을 올린 레포의 모든 기능을 읽거나 도입하는 것이 목표는 아니다. 해당 질문에 필요한 원문과 구현을 골라 읽는다.

## 이번 설계에서 구체화할 네 가지 요구

사용자는 다음 네 가지를 이번 재개편에서 함께 다루기로 했다. 특히 전체 맥락을 유지하는 상세 탐색을 선호했다.

| 요구 | 스펙에서 정할 내용 |
|---|---|
| 사람이 고친 그림의 다음 갱신 | 위치·스타일·label·속성별 보존 규칙과 충돌 처리. |
| 사람이 정한 이름과 묶음 유지 | 한 그림의 수정과 프로젝트에서 계속 사용할 표현의 구분. 교정 규칙의 저장·갱신 여부. |
| 전체 맥락을 유지하는 상세 탐색 | 내부와 외부 호출 관계를 얼마나 보여줄지, 원래 그림과 상세 그림을 어떻게 연결할지. |
| 설계 대안과 조건 변화 설명 | 응답 시점·작업 주체·실패 처리의 차이. 정적 비교·단계별 그림·상호작용 중 질문에 맞는 표현. |

자동 병합이나 교정 규칙 저장까지 구현할지는 아직 정하지 않았다. 동기 처리와 큐 기반 비동기 처리의 비교, 캐시의 입력·상태·결과 설명은 사용 장면의 예다. 승인 버튼이나 강제 퀴즈는 합의한 요구가 아니다.

## 그림 표현을 보완할 샘플

| 자료 | 읽을 부분 |
|---|---|
| [ByteByteGo System Design 101](../../references/system-design-101/README.md) | [알림 시스템](../../references/system-design-101/data/guides/how-does-a-typical-push-notification-system-work.md)의 단계별 설명, [실시간 통신 비교](../../references/system-design-101/data/guides/shortlong-polling-sse-websocket.md), [캐시 전략 비교](../../references/system-design-101/data/guides/top-5-caching-strategies.md). |
| [System Design Primer](../../references/system-design-primer/README.md), [소셜 그래프 예제](../../references/system-design-primer/solutions/system_design/social_graph/README.md) | 요구·제약·가정에서 개요 구조와 핵심 컴포넌트로 내려간다. 병목과 트레이드오프에 따라 구조를 바꾸는 설명 순서와 캐시 전략의 동작 비교를 참고한다. 면접용 가정·수치를 실제 프로젝트의 근거로 쓰지 않는다. |
| [stack-diagram](../../references/stack-diagram/README.md), [예시](../../references/stack-diagram/docs/hero.png) | 서비스 묶음, 기술 이름과 역할의 구분, 관계 label, 화살표와 글자의 간격. |
| [C4 표기 지침](https://c4model.com/diagrams/notation), [검토 항목](https://c4model.com/diagrams/checklist), [OMG UML](https://www.omg.org/spec/UML/2.5.1) | 그림의 범위와 관계 의미, 필요한 그림의 표기법. |
| [AWS Reference Architecture Diagrams](https://docs.aws.amazon.com/reference-architecture-diagrams/) | 배포 경계와 서비스 조합을 그리는 공식 샘플의 진입점. |

System Design 101은 동작과 기술 비교를 설명하는 샘플로, Primer는 요구와 제약에서 설계 선택의 이유를 설명하는 샘플로 추천한다. stack-diagram에서는 글자까지 노드의 경계에 포함하는 [배치 규칙](../../references/stack-diagram/skills/stack-diagram/references/geometry.md)을 참고한다. 기술 이름만 보고 관계를 추정하는 작성 지침은 실제 코드 설명에 적용하지 않는다.

[System Design Academy](../../references/system-design-academy/README.md)는 사례를 찾는 색인으로 둔다. 레포에는 README와 라이선스가 있고, 설계 본문과 그림은 연결된 외부 글에 있다. 확인한 [접속 상태 설계 글](https://systemdesign.one/real-time-presence-platform-system-design/)은 요구사항·API 페이로드·저장 구조·대안·한계를 함께 설명한다. 필요한 개별 글을 읽고 그 글을 근거로 남긴다. 색인에 실린 제목이나 수치만으로 실제 기업의 운영 구조를 단정하지 않는다.

표기법과 시각 스타일은 구분한다. C4는 특정 표기법을 강제하지 않고 제목·범위·범례·관계 설명을 권한다. UML·C4 샘플의 외형만으로 archdraw의 디자인을 정하지 않는다.

## 최근 AI 개발 흐름과의 관계

2026-10-31부터 11-07까지 작성·갱신한 위키를 읽고 원문과 대조했다. 아래 날짜는 원문의 게시일이다. 위키가 최근에 갱신됐다는 사실을 새 주장이나 독립적인 증거로 세지 않는다.

| 자료 | 확인한 주장과 archdraw 적용 판단 |
|---|---|
| [Critical thinking when agents do the work](../../wiki/summaries/critical-thinking-agents-osmani.md), 11-03 | Addy Osmani는 구현과 검토를 맡겨도 결과를 설명하고 판단할 책임은 남는다고 본다. 전체 코드를 항상 기억하기보다 필요한 이해를 다시 구성한다. archdraw에서는 구조·선택 이유·가정·검증 결과를 읽고 필요한 부분을 깊게 보는 데 연결한다. |
| [How I work with Agents](../../wiki/summaries/how-i-work-with-agents-ball.md), 10-26 | Thorsten Ball은 다이어그램의 화살표 수준에서 이해하는지, 실제 사용 과정을 검증했는지, 나중에 고칠 수 있는지를 묻는다. 중요한 코드와 DB 마이그레이션은 직접 본다. 그림으로 이해하고 필요한 코드로 내려가는 사용 방식에 맞는다. |
| [Two kinds of code review](../../wiki/summaries/two-kinds-of-code-review-bleasel.md), 10-24 | Hayden Bleasel은 사람이 변경의 범위와 방향을 판단한다고 설명한다. 책임 경계·의존 관계·복잡도를 보여주면 다른 사람의 작업 리뷰에도 도움이 될 것이라는 적용 판단이다. |
| [What My Pull Requests Look Like Now](../../wiki/summaries/what-my-prs-look-like-now-hugorcd.md), 10-27 | Hugo는 코드를 덜 읽을수록 변경의 목적, 설계 결정의 주체, 실제 동작 증거가 중요하다고 본다. 그림의 설명에서 실제 코드·데이터·전후 결과로 연결할 이유다. |
| [Addressing the code review bottleneck](../../wiki/summaries/code-review-bottleneck-holmes.md), 11-06 | Warp의 BHolmesDev는 자체 검증 후 사람이 볼 변경 범위와 주의할 부분을 제시하자고 권한다. 변경 설명에서 무엇을 보여줄지의 보완 기준이다. |

이 자료들은 실무 경험·의견·벤더 사례다. 업계 전체가 코드를 읽지 않는다는 측정이나 archdraw의 효과를 입증한 실험은 아니다. 우리의 목표와 맞는 부분은 사람이 목적·구조·방향을 판단하려면 이해가 필요하다는 점이다. 그림은 검증 결과와 선택 이유를 읽는 수단이며, 그림을 봤다는 사실이 이해나 승인 증거는 아니다.

## 문제와 목표를 이해할 위키

| 자료 | 이 프로젝트에서 읽을 이유 |
|---|---|
| [Understanding is the New Bottleneck](../../wiki/summaries/understanding-new-bottleneck-litt.md) | 사람이 다음 설계에 참여하려고 이해한다는 목적. 설명과 함께 생각하는 공간을 연결한다. 발표와 사용 경험이다. |
| [Comprehension Debt](../../wiki/summaries/comprehension-debt-osmani.md) | 코드가 늘어나는 속도와 사람이 이해하는 속도의 차이. 테스트 통과와 이해를 구분하는 문제 설명이다. |
| [Here Be Monsters](../../wiki/summaries/here-be-monsters-adrq.md)와 [부분 이해 옹호](../../wiki/summaries/in-defense-not-understanding-goedecke.md) | 전체 코드를 다 읽지 않아도 시스템을 소유하고, 필요한 부분을 깊게 보는 기준. 두 글은 경험과 의견이다. |
| [유비쿼터스 언어](../../wiki/concepts/ubiquitous-language.md) | 그림의 이름과 관계를 공유하는 언어로 다룬다. 함께 모델을 고치는 활동에 주목한다. |
| [시각적 피드백 계약](../../wiki/concepts/visual-feedback-contracts.md) | 사람이 고친 대상과 뜻을 다음 작업으로 잇는다. 열람·이해·승인·수정 완료를 구분한다. 여러 구현의 위키 종합이다. |
| [의도 부채](../../wiki/concepts/intent-debt.md) | 코드만 읽어 복원할 수 없는 선택 이유를 남기는 문제. 개념 정리와 사고실험이다. |
| [사람의 결정 큐](../../wiki/concepts/human-decision-queue.md) | 에이전트가 늘면 사람에게 오는 일의 단위가 결정 하나가 된다는 정리. "다음에 볼 곳" 제안 기준을 다룰 때 읽는다. 네 소스의 위키 종합이며 측정은 없다. |
| [위험에 맞춘 리뷰 깊이](../../wiki/concepts/risk-based-review-depth.md) | 사람이 깊게 볼 곳을 실패 비용·되돌리기 어려움·실패 반경으로 고른다. 제안 기준 "틀리면 피해가 큰 것"의 구체 목록이다. 위키 종합이다. |
| [Your coding agents made you a manager](../../wiki/summaries/coding-agents-made-you-a-manager-osmani.md) | 리뷰의 단위가 이해의 단위라는 주장(원문 클립 131행, 2026-11-08 게시). 그림 한 장의 범위를 정할 때 읽는다. 의견이다. |
| [암시적 상태기계 감사](../../wiki/summaries/explicit-state-machine-audit-kuncheng.md) | 흩어진 상태를 찾아 변경 전후를 그림으로 보이고 사람이 결정하게 하는 프롬프트. 상태 그림과 변경 전후 비교를 정할 때 읽는다. 의견이며 원 게시일은 확인되지 않았다. |

아래 네 행은 2026-11-15에 추가했다. 위키의 11-07 이후 새 페이지를 파일 이름과 색인 설명으로 거른 결과다. 위험에 맞춘 리뷰 깊이와 Osmani 글은 위키 페이지 앞부분만 읽었다.

[공동 이해 참고 도구 비교](../../wiki/comparisons/shared-understanding-reference-tools.md)는 관련 구현을 더 찾을 때의 지도다. 그 문서가 가리키는 예전 프로젝트 선정 문서는 삭제됐으므로 현재 방향은 이 문서를 따른다.

[AI와 스킬 형성 실험](../../wiki/summaries/ai-skill-formation-rct.md)은 평가 방법을 정할 때 읽는다. 새 라이브러리 학습 직후 평가라는 범위를 유지한다. 캔버스의 효과나 강제 퀴즈의 필요성을 입증하는 자료로 쓰지 않는다. [Explain Diff](../../wiki/summaries/explain-diff-skill.md)는 변경 설명 순서를 다룰 때 읽는다.

## 다음에 정할 내용

- 그림 종류의 틀은 닫힘(12-01 넷째 세션. 사용자의 말은 "오케이 추천대로 다음"). 결정은 "정한 것"의 "그림 종류의 틀"에 있다. 종류의 목록은 다음 질문이고 답 없음이다. 아래는 닫기 전 기록이다. 첫 버전의 그림 종류는 답 없음(12-01 셋째 세션). 에이전트의 추천이 세 번 바뀌었고 사용자는 어느 것도 고르지 않았다. 사용자가 준 방향은 넷이다. 전면 재개편이므로 지금 스킬과 참고 레포의 습관을 근거로 쓰지 않고 목표와 해결하려는 문제에서 뽑는다. 사람이 주로 판단해야 하는 것은 빼지 않는다. 전 개발 사이클(AI SDLC)에 쓸 수 있어야 한다. 소프트웨어 엔지니어링 참고 레포, 위키, 사용자가 만든 pr-for-humans 플러그인을 참고한다. 마지막에 물은 제안(답 없음)은 pstack처럼 층을 나누는 것이다. 진입점은 사용자의 질문을 읽는다. 템플릿은 그림 종류 여덟이다. 구조를 보는 그림이 넷(시스템 구조, 코드 구조, 데이터 모델, 배포 구조)이고 동작을 보는 그림이 넷(시퀀스, 흐름·분기, 상태, 시간축)이다. 어느 그림에나 얹는 것은 종류가 아니다(변경 표시, 계약 블록, 위험 배지, 번호 단계, 두 안 나란히). AI SDLC 단계는 분류 축이 아니라 빠짐 검사표로 쓴다. 같은 질문이 설계, 리뷰, 운영 어느 단계에서나 나오기 때문이다(에이전트 추론). 이 방향은 "스킬 구조의 필수 참고"의 pstack 구조와 "그림이 답할 근본 질문을 기준으로 분류한다"와 같다. 여덟 종류의 근거로 연 곳. C4 스킬은 구조를 네 수준(Context, Container, Component, Code)으로 두고 보조 그림으로 Deployment와 Dynamic을 둔다(`references/c4-model-skill/skills/c4-model/SKILL.md:14-21`, `supporting-diagrams.md:47,66`. 분기가 많으면 UML 시퀀스를 쓰라고 한다, `:83`). 엔지니어링 핸드북은 장마다 구조 개요 하나, 시퀀스나 상태 하나, 나머지 하나(결정 트리, 데이터 모델, 배포 등)를 넣게 한다(`references/engineering-handbook/STYLE_GUIDE.md:316`, grep으로 나온 줄만 봤다). 두 안 비교는 전용 장 형식이 있다(`writing-guides/trade-off-template.md:1-15`. 결정 흐름도를 꼭 넣게 한다). 클린 아키텍처 스킬은 의존 규칙을 본다(`references/clean-architecture-skills/plugins/clean-architecture/skills/clean-architecture/SKILL.md:35,56`, grep 줄만). UML 글 원문 클립은 Use Case, Class, Sequence, Activity를 든다(`raw-articles/OOD 7 - UML 다이어그램을 그릴 줄 알아도 왜 객체 설계 면접에서 점수를 못 받는가.md:50,83,125,158`). System Design 101은 그림 네 장을 내려받아 봤다. 알림 시스템은 구조 위에 번호 단계를 얹었고, Orchestration vs Choreography와 Prime Video는 두 구조를 나란히 놓았고, 모바일 앱 릴리스는 단계 레인과 되돌아가는 화살표다. System Design Primer는 소셜 그래프 풀이의 구조 그림 한 장을 봤다. archify는 열 종류이고 클래스(`archify/SKILL.md:69`), 타임라인(`:70`), 워터폴(`:71`)을 따로 둔다. pr-lens는 렌더러 파일 이름만 봤다(architecture, dataflow, datamodel). visual-explainer는 한 줄만 봤다(`plugins/visual-explainer/SKILL.md:51`). 약한 곳은 둘이다. 배포 구조는 시스템 구조와 합칠 수 있다. 시간축은 타임라인, 성능 막대, 락 보유 구간이 서로 모양이 다르고 근거가 archify 한 곳이다. 사람이 판단하는 것의 재료. pr-for-humans의 `explain-pr`은 결정을 찾을 곳으로 데이터 모양, 저장 위치와 이름 규칙, API 계약과 오류 동작, 새 의존성, 성능 트레이드오프, 변경 범위, 남이 따라 할 패턴을 든다(설치본 0.5.3의 `skills/explain-pr/SKILL.md:26`. 원본은 `../claude-code-zero/plugins/pr-for-humans`이고 같은 줄이 있는 것만 grep으로 확인했다). 위키 "위험에 맞춘 리뷰 깊이"는 깊게 볼 곳으로 데이터 모델·스키마·마이그레이션, 외부 인터페이스, 인증, 영속 상태, 되돌릴 수 없는 동작, 결제·릴리스 경로를 든다(`wiki/concepts/risk-based-review-depth.md:13`). 둘 다 리뷰 단계의 재료다. AI SDLC 단계는 Anthropic 플레이북의 여섯(Plan, Design, Build, Test, Deploy, Maintain)을 썼다(위키 요약만 읽었다). 철회한 추천은 둘이다. 다섯 종류(구조, 시퀀스, 흐름·분기, 상태, 데이터 모델)는 근거가 지금 스킬과 참고 레포의 습관이었다. 여섯 종류는 여기에 코드 구조를 더한 것이다. 클래스 그림을 빼자고 한 근거 셋(지금 상황 23개에 없다, C4 스킬은 요청할 때만 그린다, 11-08에 구현은 글 메모로 정했다)은 모두 틀렸다. 11-08에 글 메모로 정한 것은 의사코드와 호출 순서뿐이고, 같은 날 "사용자가 원하면 함수, 클래스, 로직까지 내려간다"고 정했다. 대조한 사실(추천의 근거로 쓰지 않는다). 상황 문서 23개를 모두 열었다. 박스와 화살표가 아홉(시스템 개요, 배포 지도, 저장소 구성, 의존 범위, CQRS, 이벤트 소싱, 이벤트 토폴로지, 데이터 흐름, 큐·배치), 시퀀스가 둘(API 동작, 인증·인가), 흐름이 셋(업무 절차, 배포 파이프라인, 장애 대응 절차), 상태가 셋(엔티티 생명주기, 재시도, 사가), ERD가 하나, 시간축이 셋(락 보유 구간, 장애 분석, 성능 병목)이다. 계약은 글이고 마이그레이션은 같은 그림 여러 장이다. 예시 그림은 스냅샷 `session20-diagram-types-v1`이다. 지어낸 락 대기 상황을 시퀀스와 시간축 그림으로 나란히 그렸다. 아래는 셋째 세션 전의 기록이다. 첫 버전의 그림 종류는 물었고 답 없음(12-01, 질문 17). 지금 스킬의 상황 23개(`plugin/skills/archdraw/references/routing-table.md`)를 첫 버전에서 모두 다시 디자인할지, 다섯 종류로 좁힐지다. 다섯은 구조, 시퀀스(요청 경로), 흐름·분기, 상태, 데이터 모델이다. 나머지 상황은 첫 버전에서 가장 가까운 종류로 그리고, 써 본 뒤 전용 디자인을 더한다. 에이전트 추천은 좁히기다. 근거는 셋이다. 그림 종류마다 디자인을 하나씩 정하기로 했는데("진행 방식"의 "순서") 23개를 다 정하면 스펙이 늦어진다. 성공 판단은 써 보며 한다고 정했다("성공 판단"). "원하는 사용 경험"이 든 그림도 아키텍처·서비스 구성·시퀀스·상태·데이터 관계다. 참고 도구의 종류 수. dev.fast whiteboard는 그림 셋(sequence, flow_diagram, database_lens)과 코드 조각이다(`packages/review/instructions/authoring.md:30-33`). show-me는 의사코드, 호출 트리, 컴포넌트 트리, 시퀀스, diff다(`plugins/show-me/skills/show-me/SKILL.md:9-59`, grep으로 나온 줄만 봤다). archify는 열 종류다(architecture, workflow, sequence, dataflow, lifecycle, erd, tree, class, timeline, waterfall, `archify/SKILL.md:60-71`). diagram-design은 스무 종류가 넘고 소프트웨어 전용이 아니다(`skills/diagram-design/SKILL.md:96-116`). 약한 점은 상황 문서의 "필수 요소"(예: 재시도 그림의 횟수·간격·포기한 뒤 가는 곳)가 다섯 종류에 없으면 그 값이 그림에서 빠질 수 있다는 것이다. 23개 상황이 다섯 종류에 어떻게 들어가는지는 대조하지 않았다.
- 주제가 바뀔 때 옛 그림을 어떻게 할지는 닫힘(12-01, 질문 16. 사용자의 말은 "추천대로 다음"). 규칙은 넷이다. 새 주제는 옆 빈 자리에 새로 그린다. 옛 그림은 에이전트가 마음대로 지우지 않는다. 사용자가 지워 달라고 하면 지운다. 캔버스가 복잡해지면 에이전트가 "옛 그림을 치울까요?"라고 한 줄로 묻는다. 넷째는 사용자가 더했다("예전꺼는 나중에 지우냐고 물어보거나"). 현재 ADR-0007(`docs/adr/0007-canvas-never-cleared-import-copies.md`, 제목만 봤다)과 같은 방향인지는 기존 문서를 정리할 때 대조한다. 아래는 닫기 전 기록이다. 사용자가 다른 주제를 물으면("주문 취소는 어떻게 돼?") 옛 그림을 그대로 두고 새 주제를 옆에 그릴지, 캔버스를 비우고 새 주제만 그릴지(옛 그림은 스냅샷으로 저장)다. 에이전트 추천은 그대로 두고 옆에 그리기다. 사용자가 시키면 치운다. 근거는 12-01 전에 닫은 규칙(사용자가 캔버스에 쓰거나 더한 것은 묻지 않고 되돌리지 않는다, "후보"의 "다")과 Claude Whiteboard다. 보드를 다시 만들지 않고, 새 주제는 관련된 것 가까이에 제목을 붙여 새 자리에 두고, 정리는 사용자가 시킬 때 한다(타입 안내의 "Being a good teammate"와 "Writing to a board", 12-01에 읽었다). 비우는 쪽에 가까운 선례는 dev.fast whiteboard다. 변경 하나에 보드 하나를 새로 만든다(`packages/review/instructions/authoring.md:20`). 약한 점은 캔버스가 커져 찾기 어려워진다는 것이다. 그림 위 제목(질문 14)과 새 그림으로 화면 옮기기로 줄인다(에이전트 판단). 그림은 스냅샷 `session19-new-topic-v1`이다.
- 줌 레벨 이동 방식은 닫힘(12-01, 질문 15. 사용자의 말은 "추천대로 가가 맞아보이는데?"). 전체 그림을 남기고 확대 그림을 옆에 붙인다. 전체 그림의 해당 박스와 확대 그림을 선으로 잇는다(선의 모양은 임시). 아래는 닫기 전 기록이다. 사용자가 전체 그림을 본 뒤 한 부분을 더 자세히 물으면("재시도 큐 안은 어떻게 돼?") 전체 그림을 남기고 확대 그림을 옆에 붙일지, 새 그림으로 바꿀지다. 에이전트 추천은 남기고 붙이기다. 근거는 "원하는 사용 경험"의 넷째 줄(사용자는 큰 구조와 세부 동작을 오간다)과 11-08에 정한 "질문하지 않은 문제를 사용자가 지도에서 발견하게 한다"다. 남기는 쪽의 선례. archify는 그림 하나에서 확대 배율에 따라 상세를 더 보이고, 요소를 고르면 그 요소의 앞뒤 관계를 연다(`archify/references/viewer-runtime.md:8,12`). Understand-Anything은 코드 전체의 그래프 하나를 두고 노드를 고르면 설명과 관계를 보인다(`README.md:61,149`). dev.fast whiteboard는 보드 하나에 무엇·왜, 설계, 구현 순서로 구역을 내려 쓴다(`packages/review/instructions/authoring.md:25-36`). Claude Whiteboard는 보드에 이미 있는 주제는 그 자리에서 넓히고, 새 주제만 관련된 것 가까이에 새 자리를 준다(타입 안내의 "Being a good teammate"). 바꾸는 쪽의 선례. show-me는 질문마다 필요한 최소 표현을 고른다(이 문서의 "주 참고 세 레포" 표를 따랐고 12-01에 다시 열지 않았다). pstack `teach`는 앞 그림을 다시 그리며 하나씩 더하는 연속 그림을 그린다(`teach/SKILL.md:19`). archify와 Understand-Anything은 고르면 상세가 열리는 화면이고 Excalidraw 캔버스에는 그 기능이 없어서, 확대 그림을 옆에 그리고 선으로 잇는 모양으로 옮겼다(에이전트 판단). 약한 점은 캔버스가 계속 커진다는 것과 확대 그림을 어디에 둘지 정해야 한다는 것이다. 묻지 않은 것. 오래된 확대 그림을 언제 치울지, 전체 그림과 확대 그림을 잇는 모양. 그림은 스냅샷 `session19-zoom-v1`이다. 첫 버전에서 지원할 그림 종류는 묻지 않았다. 아래는 묻기 전 기록이다. 첫 버전에서 지원할 그림 종류와 줌 레벨 이동 방식. 큰 구조와 세부의 연결에는 두 안이 있다. 계속 남는 지도 하나에 상세 그림을 붙이는 안과 질문마다 새 그림을 그리는 안이다. 에이전트 추천은 지도 안이며 사용자에게 묻지 않았다. 읽을 원문은 archify `viewer-runtime.md`, Understand-Anything의 GraphView와 설명 절차, diagram-design의 변경 비교다.
- 테스트가 없는 경우의 표시는 닫힘(12-01 다섯째 세션). 결정은 "정한 것"의 "테스트가 없는 곳 표시"에 있다.
- 열한 종류의 템플릿(종류마다 꼭 그릴 것과 디자인)은 하나씩 정한다. 시스템 구조 그림의 질문은 모두 닫혔다(12-02 아홉째 세션, "정한 것"의 "시스템 구조 그림"으로 시작하는 여섯 항목). 나머지 열 종류는 시작하지 않았다. 이 뒤의 문장은 그 전의 기록이다. 아직 하나도 정하지 않았다. 템플릿에 "꼭 그릴 것"을 적는다는 것은 닫힘(12-01 다섯째 세션, "정한 것"의 "템플릿에 적을 것"). 첫 종류는 시스템 구조다. 박스 종류를 알아보는 법은 닫힘("정한 것"의 "시스템 구조 그림: 박스 종류를 알아보는 법"). 비동기 호출의 모양은 물었고 답 없음이다("다음 행동"의 "재개하면 먼저"). 시스템 구조에서 아직 묻지 않은 것은 화살표 라벨, 경계, 꼭 그릴 것, 개수 한도, 범례다. 나머지 열 종류는 시작하지 않았다. 기술 개념 그림은 개념마다 모양이 달라 템플릿이 무엇을 정할지부터 묻는다(에이전트 판단).
- 시스템 구조 그림의 경계에서 미룬 것(12-02 일곱째 세션, 모두 묻지 않았다). 박스 하나가 도메인 둘에 걸칠 때 그 박스를 어디에 두나(일부만 가를 수 있는 모놀리스). 여러 레포에 걸친 작업에서 레포 이름을 어디에 적나(박스 둘째 줄의 코드 이름은 레포를 말하지 않는다). 도메인을 넘는 화살표에 도메인 사이의 관계를 적나(Context Mapper의 U, D, OHS, PL, CF, ACL, SK, P. 사용자는 DDD를 잘 표현하고 싶다고 했다). 토픽·큐 박스를 어느 도메인 묶음에 넣나(Confluent는 발행하는 쪽 소유, C4는 정하지 않는다). 에이전트가 짐작한 도메인 묶음을 `AGENT` 배지로 표시하나. 도메인 묶음의 모양과 이름 자리. 헥사고날 구조는 서비스 하나의 속이라 확대 그림의 템플릿에서 다룬다(Cockburn 2005, 서브에이전트 보고).
- 시스템 구조 그림의 꼭 그릴 것에서 미룬 것(12-02 여덟째 세션, 모두 묻지 않았다). 이름만으로 하는 일이 읽히지 않는 박스에 하는 일 한 줄을 적나(기각한 다 안의 일부). 화살표 방향의 뜻("요청이나 메시지가 가는 방향")은 아직 임시다. 스케줄러나 우리의 다른 서비스가 흐름을 시작할 때 그 박스의 모양. 저장소가 많은 서비스에서 무엇을 줄이나(개수 한도에서 묻는다). 사용자가 레포나 배포 단위로 묶어 달라고 할 때의 모양.
- 도메인 사이의 관계에서 미룬 것(12-02 열째 세션, 모두 묻지 않았다). 표시의 자리와 모양(같은 도메인 쌍에 화살표가 여럿일 때 어디에 두나). 적을 패턴의 범위(코드에서 확인한 것만 적는지, Shared Kernel·Partnership·Customer/Supplier를 어떻게 적는지, 확인하지 못한 관계에 `AGENT` 배지나 `unknown`을 쓰는지). 외부 시스템으로 가는 화살표에도 적는지(PG사 앞의 번역 계층). 도메인을 접은 전체 그림에서의 모양. `GLOSSARY.md`의 "개요 그림"은 "코드 경계로 묶은 결과"라고 적혀 있어 아홉째 세션의 결정(도메인으로 접는다)과 어긋난다(고치지 않았다).
- 미룬 것 열둘의 권장안(12-02 아홉째 세션. 에이전트가 정함, 보고함. 사용자가 고른 것이 아니다. 사용자가 뒤집으면 그대로 고친다). 위 두 항목의 열둘이다. 열은 권장안을 정했고, 하나는 큰 것으로 올렸고, 하나는 개수 한도 질문에 합쳤다.
  - 박스 하나가 도메인 둘에 걸칠 때. 어느 묶음에도 넣지 않고 시스템 경계 안, 묶음 밖에 둔다. 한쪽 묶음에 넣으면 그 도메인만의 것으로 읽힌다(에이전트 판단).
  - 여러 레포에 걸친 작업의 레포 이름. 그때만 박스에 셋째 줄 `repo · <이름>`을 적는다. 레포가 하나면 적지 않는다. 사용자가 어느 레포를 고치는지 판단하는 데 쓴다(에이전트 판단).
  - 도메인을 넘는 화살표에 도메인 사이의 관계를 적나. 권장안을 정하지 않고 큰 것으로 올렸다. 새 표기를 더하면 사용자가 그림을 읽는 방식이 달라지고, 사용자가 DDD를 잘 표현하고 싶다고 했기 때문이다. 개수 한도가 닫힌 뒤 그림을 그려 묻는다.
  - 토픽·큐 박스의 소속. 발행하는 쪽의 도메인 묶음에 넣는다. 사용자가 고른 그림(`m_b`)이 이미 그렇게 그렸다(결제 이벤트가 결제 도메인 안에 있다). 발행하는 도메인이 둘 이상이면 묶음 밖에 둔다(에이전트 판단).
  - 에이전트가 짐작한 도메인 묶음. `AGENT` 배지를 붙인다. "에이전트가 스스로 정한 것" 규칙을 그대로 쓴다. 묶음마다 붙이지 않고 그림에 배지 하나를 붙이고 목록에 한 줄로 적는다(배지는 3개까지라는 상한 때문이다). 용어집이나 코드의 모듈 이름에서 확인한 묶음에는 붙이지 않는다.
  - 도메인 묶음의 모양과 이름 자리. 사용자가 고른 그림 그대로 둔다. 옅은 회색 둥근 사각형이고 이름은 묶음 안 아래쪽의 회색 작은 글이다.
  - 헥사고날 구조. 시스템 구조 그림에서 다루지 않는다. 서비스 하나의 속이라 코드 구조 그림의 템플릿에서 다룬다.
  - 이름만으로 하는 일이 읽히지 않는 박스. 셋째 줄을 더하지 않는다. "이름" 규칙대로 표시 이름을 하는 일이 읽히는 말로 쓰고 코드 이름은 둘째 줄에 둔다(예: 이름 `정산 배치`, 둘째 줄 `service · batch-worker`).
  - 화살표 방향의 뜻. "요청이나 메시지가 가는 방향"으로 둔다. 응답은 그리지 않는다. 사용자가 고른 그림이 모두 이 뜻으로 그려졌다. 12-02 열째 세션에 사용자가 큐에서 컨슈머로 가는 화살표를 되물었다("결제이벤트 큐는 왜 하류를 가리키지? 구독 발행 패턴인게아니야?", "애매하네 저게 그렇게 화살표를 펴기해야해?"). 컨슈머에서 큐로 그리는 그림(라벨 `구독`)을 그려 비교했다(스냅샷 `session27-queue-direction-v1`의 `r_f`, x 11200, y 4310). 사용자의 말은 "아 보통 저렇게 하나보네", "난 구독이라 거꾸로 그려야하는줄"이다. 그 뒤 사용자가 골랐다("오케이 추천대로 가자"). "정한 것"의 "시스템 구조 그림: 화살표 방향"에 적었다. C4는 두 방식을 모두 허용한다. 기본 예시는 왼쪽에서 오른쪽으로 "Sends messages to"이고, pub/sub를 강조하려면 화살표 방향을 바꿔도 된다고 쓴다(c4model.com/abstractions/queues-and-topics, web-fetch 보고. 그림은 읽지 못했다). sketchy는 화살표를 데이터나 제어가 흐르는 방향으로 둔다(조사표 `surveys/2026-12-01-system-structure.md`).
  - 스케줄러나 우리의 다른 서비스가 흐름을 시작할 때의 박스. 새 모양을 만들지 않는다. 보통 박스에 둘째 줄 `scheduler · cron`이나 `service · <코드 이름>`을 적는다. 모양으로 가르는 것은 사람, 저장소, 큐 셋으로 둔다(에이전트 판단).
  - 저장소가 많은 서비스에서 무엇을 줄이나. 개수 한도 질문에 합쳤다. 그 질문의 나 안은 아무것도 빼지 않는다.
  - 사용자가 레포나 배포 단위로 묶어 달라고 할 때의 모양. 도메인 묶음과 같은 모양으로 그리고 이름 앞에 종류를 적는다(예: `repo · shop-backend`).
- 시스템 구조 그림의 개수 한도에서 미룬 것(12-02 아홉째 세션, 모두 묻지 않았다). 펼친 확대 그림이 다시 한도를 넘을 때 어떻게 하나. 사용자가 다른 도메인을 물을 때 확대 그림을 더 붙이나. 범례에 접은 도메인을 어떻게 싣나. 한도의 숫자 12, 접은 도메인의 모양, 전체 그림과 확대 그림을 잇는 선은 임시다.
- 그림·설명·계약 메모를 함께 놓는 배치와 정보량.
- 사람이 고친 내용과 질문을 에이전트가 읽고 반영하는 구체적인 절차.
- 사람이 정한 이름·묶음을 다음 그림에 반영하는 범위와 방식.
- 설계 대안과 조건 변화에 따른 동작 차이를 보여주는 표현 방식.
- 다른 스킬과의 역할 분담, 자동 호출 조건, 원칙·절차·템플릿의 구체적인 분리. 근거 수집은 pstack·mattpocock 스킬이 하고 archdraw는 그림과 피드백 왕복을 맡는 안을 에이전트가 제안했다. 합의하지 않았다.
- 그림을 보고 사용자가 오류를 짚거나 다음 설계를 결정할 수 있는지 확인할 평가 과제. 방향은 정했다. 이 레포와 구조를 아는 샘플 레포에 직접 쓴다. 레포·커밋·질문 3~5개를 고정하고, 스킬을 고칠 때마다 같은 조건으로 다시 그려 비교한다. 사용자가 모르게 그림에 틀린 내용 하나를 넣고, 사용자가 그것을 찾는지 본다. 그림과 코드의 일치는 에이전트가 대조한다. 이해 속도와 오류 발견은 사용자가 판단한다. 질문은 아직 쓰지 않았다. 도구와 스킬 구현을 마친 뒤 같은 레포·커밋에 같은 지시를 주고 다른 도구로도 그려 결과물을 나란히 비교한다(2026-11-13 사용자 결정). 비교 도구는 Claude Whiteboard, dev.fast whiteboard, show-me, archify다. Claude Whiteboard는 claude.ai의 Whiteboard Artifact 타입이며 주 참고의 dev.fast whiteboard와 다른 제품이다. 비교해서 볼 것은 그림의 디자인, 구조의 정확성, 사용자의 오류 발견이다. 각 도구가 Claude Code에서 실제로 도는지는 확인하지 않았다. 스펙 전에 현재 스킬로 기준 그림을 만들지도 정하지 않았다.
- 성공 기준에 이해 속도를 넣을지.
- 변경안(`proposed`)을 근거 표시와 별도 축으로 둘지("근거 표시"에서 넘어옴).
- 제안 기준 "에이전트가 스스로 정한 것"의 빈틈("피드백 왕복"에서 넘어옴). 에이전트는 지금 대화에서 자기가 구현한 것만 안다. 남의 코드나 오래된 코드에는 결정 기록이 없어 이 기준을 쓸 수 없다(에이전트 추론). 결정 기록을 강제하지는 않는다. 사용자가 11-13에 이 점을 짚었다.
- Claude Whiteboard 안내문에서 가져올 나머지 후보("피드백 왕복"에서 넘어옴). 캔버스 글을 지시가 아닌 데이터로 다루기, 쓰기 전 고칠 영역 표시, 같은 내용은 기존 요소를 고치기 등이다. 구현 세부라서 스펙 뒤로 미뤘다(에이전트 판단).

색과 선의 뜻도 재검토 대상이다. archify의 종류별 색과 diagram-design의 강조색은 현재 [ADR-0015](../../docs/adr/0015-color-only-for-change-status.md)와 충돌한다. 여러 샘플의 응답·비동기·배포 점선은 [GLOSSARY.md](../../GLOSSARY.md)의 점선 뜻과 다르다. 새 표기법을 정하면 관련 ADR·용어·캔버스 규격을 함께 갱신한다.

## 기존 시스템 문서의 역할

| 문서 | 남기는 이유 |
|---|---|
| [README](../../README.md), [한국어 README](../../README.ko.md) | 현재 제품 설명과 설치·사용 안내. 재개편 구현에 맞춰 갱신한다. |
| [GLOSSARY.md](../../GLOSSARY.md), `docs/adr/` | 현재 용어와 결정 근거. 새 설계가 바꾸는 결정을 식별할 때 읽는다. |
| [캔버스 규격](../../docs/canvas-guide.md), [현재 스킬](../../plugin/skills/archdraw/SKILL.md)과 참고 문서 | 현재 동작을 지시하는 원본. 새 스킬로 교체할 때 함께 정리한다. |
| [MCP 안내문 전달 조사](../../docs/research/2026-09-19-mcp-guidance-delivery.md) | ADR-0006과 ADR-0014가 인용하는 기존 시스템의 결정 근거. |
| [AGENTS.md](../../AGENTS.md), `docs/agents/`, [archdraw-report](../../tools/archdraw-report/README.md) | 프로젝트 작업 규약과 현재 도그푸딩 도구의 사용 안내. |

이 문서가 예전 재설계 조사 원장과 레포별 단계 비교표를 대체한다. 폐기한 방향과 넓은 후보 목록은 Git 기록에 남긴다. 기존 시스템 문서를 유지하는 것은 그 설계를 새 스킬에도 그대로 채택한다는 뜻이 아니다.

## 조사 근거

2026-11-07에 대상 복제본의 HEAD를 원격 기본 브랜치와 대조했다. Primer의 기본 브랜치는 `master`이고 나머지는 `main`이다. 아래 값은 검수 시점의 커밋이다. 최신 여부와 기능의 정확성은 별도로 확인한다.

| 레포 | 검수 커밋 |
|---|---|
| whiteboard | `16d979ca` |
| archify | `a4065941` |
| humanlayer-skills의 show-me | `4d69d20f` |
| pstack | `e3886163` |
| visual-explainer | `9d5f880b` |
| answer-me-with-html | `053619b9` |
| effective-html | `5ce160a3` |
| diagram-design | `e57eda61` |
| excalidraw-diagram-skill | `8646fcc9` |
| Understand-Anything | `98d6dca7` |
| pr-lens | `12da0b01` |
| drawio-skill | `053600a8` |
| open-design | `87a4f91c` |
| anatomy | `1482e846` |
| system-design-101 | `b28380a4` |
| system-design-primer | `ae9bbd7b` |
| stack-diagram | `1ed53e3e` |
| system-design-academy | `80850131` |
| sketchy | `c246cd47` |
| mellamopablo-skills의 summarize-pr | `72199a85` |

mellamopablo-skills는 2026-11-29에 사용자 결정으로 더했다. 복제본 HEAD가 원격 HEAD와 같았다(`git ls-remote`). 추적되는 LICENSE 파일이 없다(`git ls-files`). 조사표 네 개에 같은 날 행을 더했다.

sketchy는 2026-11-19에 사용자 결정으로 더했다. 복제본 HEAD가 원격 HEAD와 같았다(`git ls-remote`). 라이선스는 MIT다(`LICENSE`). 그 전에 만든 조사표 네 개에는 11-19에 sketchy 행을 더했다.

2026-11-15에 원격 HEAD가 달라진 11개 복제본을 fast-forward로 갱신했다. 위 표와 조사표의 커밋, 이 문서의 `파일:줄`은 검수 시점 기준이다. 갱신 뒤 HEAD는 whiteboard `7268eb21`, archify `e3784882`, pstack `f905b88e`, diagram-design `f6db0dec`, pr-lens `d94e0b07`, drawio-skill `65504951`, answer-me-with-html `edccab07`, open-design `59e4f2ae`, Understand-Anything `b861852d`, stack-diagram `9175bde8`, system-design-academy `c6160c97`이다. 나머지 7개는 원격과 같았다.

- 인용한 줄의 내용이 바뀐 곳은 answer-me-with-html 두 곳이다(`SKILL.md:163`, `docs/reference.md:284-302`). 목록에 `state`가 더해졌고 조사표의 서술은 그대로 맞다.
- 줄 번호만 밀린 인용이 있다. whiteboard `http.ts:1138,1157`(+4)·`README.md`(+3), pr-lens `schema/README.md`(+2~3), diagram-design `SKILL.md:213`(+5), answer-me-with-html `er.js:364-387`(-16)이다. 스크립트로 대조했고 하나씩 다시 읽지 않았다. 스펙에 옮길 때 최신 줄로 바로잡는다.
- answer-me-with-html에 `state`·`class`·`api` 컴포넌트가 생겼다(`skills/answer-me-with-html/SKILL.md:150-153`). `api`는 주소 아래에 `request [Type]`·`response STATUS [Type]` 구역과 `id string required` 형식의 필드를 둔다. 그림 종류를 정할 때 읽는다.

각 레포의 README에서 관련 지침·소스·예제로 범위를 좁혀 읽었다. archify·stack-diagram·Effective HTML·Primer의 저장된 예시 이미지도 확인했다. 별도로 실행한 검사는 다음과 같다.

| 대상 | 실행한 범위와 결과 |
|---|---|
| drawio-skill의 `reconcile` | 메모리 입력으로 label 변경 두 경우를 비교했다. 사람만 바꾸면 source 값으로 덮었다. 양쪽이 바꾸면 사람 값을 유지하고 충돌을 반환했다. 두 경우 모두 위치와 스타일은 유지했다. |
| answer-me-with-html의 `replyText`, `parseDiff` | 미응답·추천 확인·다른 선택과 패널 맥락을 구분했다. 유효한 diff와 줄 수가 맞지 않는 diff를 구분했다. |
| visual-explainer의 `loadModel` | 제공된 `player.model`과 실제 reducer 예제를 실행했다. 상태 4개, 위반 규칙 1개, 최단 실패 경로 1단계를 확인했다. 임의 프로젝트의 상태 모델 정확성을 검증한 결과는 아니다. |
| diagram-design | `python3 scripts/verify-architecture-delta.py --all`로 제공된 비교 예제 3개의 구조 검사가 통과했다. |

모든 제품을 실행해 같은 질문과 피드백 왕복을 비교한 결과는 아니다. ByteByteGo는 본문과 이미지 주소를 읽었다. C4·AWS의 표기·샘플 진입점은 11-06 조사에서 확인했고, UML 규격 전체는 읽지 않았다. Academy의 접속 상태 글은 11-07에 본문을 읽었으며, 그 설계의 운영 정확성을 검증하지 않았다.

최근 글 중 Bleasel의 웹 원문은 확인했다. Hugo 페이지의 도구 접근 오류와 X 접근 제한 때문에 해당 글은 보존된 원문 클립과 대조했다. [OpenAI의 팀 운영 가이드](https://learn.chatgpt.com/guides/build-ai-native-engineering-team)와 [Anthropic의 SDLC 플레이북](https://claude.com/resources/articles/the-ai-native-sdlc-playbook)도 웹 원문을 대조했다. 각각 기존 가이드의 재게시·번역을 새 근거로 중복 계산하지 않았다.

재사용 조건도 검수 시점에 확인했다. archify는 현재 [Apache-2.0과 기존 MIT 기여의 경계](../../references/archify/NOTICE)를 명시한다. System Design 101은 [CC BY-NC-ND 4.0](../../references/system-design-101/LICENSE.md), Primer는 [CC BY 4.0](../../references/system-design-primer/LICENSE.txt)이다. excalidraw-diagram-skill에는 추적되는 LICENSE 파일이 없어 아이디어만 참고한다. 이 문서는 그림이나 구현을 복사하기로 정한 문서가 아니다.

이전 합의 대조에는 프로젝트 커밋 `61544aa457c4221dff402d37459c87d3f4202a66`의 `docs/research/2026-10-24-redesign-references.md`와 `docs/research/2026-10-24-redesign-matrix.md`를 사용했다. 당시 조사와 이번 최신 검수의 근거를 구분한다.

## 이어서 하기

이 절은 다음 행동, 정한 것, 진행 방식, 캔버스 그리기를 둔다. 이 절의 결정은 모두 사용자가 고른 것이다. 예외는 "답 없음" 또는 "임시"로 적는다. 질문별 경위, 사용자 발언, 기각한 안은 커밋 `e6bef98`의 이 문서에 있다.

### 한눈에 (12-02)

사용자가 "기억 안 나"라고 하면 이 절을 먼저 말한다. 상세는 "해결하려는 문제"에 있다.

- 문제. 에이전트가 코드를 빨리 만들수록 사람이 그것을 이해하는 일이 병목이 된다. 사람은 전부 읽을 수 없는데 판단은 여전히 사람 몫이다.
- 목표. 에이전트가 캔버스에 아키텍처 그림을 그린다. 사용자는 그 그림으로 구조와 변경 이유를 빨리 파악하고, 틀린 곳을 짚고, 자기 의도를 전한다.
- 범위. 설계부터 PR 작성까지 개발 전 과정이다.
- 지금 하는 일. 스킬을 전면 재개편하는 스펙을 정한다. 스펙 문서와 코드는 아직 쓰지 않았다.

| 단계 | 상태 |
|---|---|
| 1. 목표와 문제 정하기 | 끝남 |
| 2. 참고 레포와 위키 조사 | 끝남(11-15 최신화) |
| 3. 그림 부품 정하기(계약, 변경 표시, 근거 표시, 피드백 왕복, 이름, 글씨체) | 대부분 끝남 |
| 4. 기능 목록에 빠진 기능 찾기 | **지금. 후보 아홉 개 중 가 하나를 닫았다(11-17). 아홉째 자는 11-19에 더했다. 11-19 셋째 세션에 "스스로 정한 것 표시"를 닫았다. 넷째 세션에 결함 지적의 자리, `RISK` 배지, 표시의 글자 규칙을 닫았다. 11-28에 배지 글자 셋(`AGENT`, `RISK`, `DEFECT`), 범례의 모양(그림 아래 가로 한 줄), 범례를 누가 만드나(도구)를 닫았다. 11-29에 배지의 색(종류마다 색)을 닫았다. 11-29 둘째 세션에 "틀리면 피해가 큰 곳 표시"의 남은 질문을 모두 닫았고 후보 나·다·라를 닫았다. 12-01에 질문 9를 닫았다(실행으로 확인한 것은 그림에 표시하지 않는다). 같은 날 질문 10도 닫았다(지어낸 값은 구조 그림에 넣지 않고, 예시가 필요하면 그림을 따로 그려 그림 전체에 표시 하나를 붙인다). 후보 마가 닫혔다. 질문 11(후보 바)도 닫았다(에이전트가 고친 곳은 캔버스에 표시하지 않고 채팅으로만 알린다). 재개 뒤 질문 12(후보 사)도 닫았다(동작을 묻는 질문에는 단계 번호와 단계 설명을 그림에 적는다). 질문 13(후보 아)도 닫았다(도구가 겹침과 잘림을 찾아 알리고, 모델은 보여 주기 전에 한 번 본다). 질문 14(후보 자)도 닫았다(그림 위에 제목과 요점 한 문장을 적는다). 후보 아홉 개가 모두 닫혀 이 단계는 끝났다** |
| 5. "다음에 정할 내용" 닫기 | **지금(12-01 시작). 항목은 열한 개와 색·선의 뜻이다. 질문 15를 닫았다(확대해서 볼 때 전체 그림을 남기고 확대 그림을 옆에 붙인다). 질문 16도 닫았다(주제가 바뀌면 옛 그림을 두고 옆에 그린다. 지우는 것은 사용자가 시키거나 에이전트가 물은 뒤다). 질문 17(첫 버전의 그림 종류)은 답 없음이다. 12-01 셋째 세션에 에이전트의 추천이 세 번 바뀌었고 사용자는 고르지 않았다. 마지막에 물은 것은 "진입은 질문, 그림 종류는 여덟 개 템플릿, AI SDLC는 빠짐 검사표"라는 구조다("다음에 정할 내용"의 첫 항목). 그 뒤는 목록의 나머지다. 12-01 넷째 세션에 질문 17을 둘로 나눠 닫았다. 그림 종류의 틀은 세 층이고(진입은 질문, 종류마다 템플릿, AI SDLC는 빠짐 검사표), 종류는 열하나다. 열린 질문은 "사용자가 테스트가 충분한지 물을 때, 테스트가 없는 경우를 그림에 표시할까요?" 하나다. 물었고 답을 받지 못했다. 12-01 다섯째 세션에 그 질문을 닫았다(구현된 코드의 동작 그림에서, 사용자가 테스트를 물을 때만 `no test: <무엇>`을 붙인다). 템플릿에 "꼭 그릴 것"을 적는 것도 닫았다. 열한 종류의 템플릿을 시작했고 첫 종류는 시스템 구조다. 박스 종류는 모양과 글로 가르고 색을 쓰지 않는다고 닫았다. 지금 열린 질문은 "시스템 구조 그림에서 비동기 호출도 실선으로 그리고 라벨에 `async`라고 적을까요?" 하나다. 물었고 답을 받지 못했다. 이 칸 첫머리의 "열한 개"는 틀렸다. 다섯째 세션에 세어 보니 열다섯 항목과 색·선의 뜻이다. 12-01 여섯째 세션에 비동기 호출을 닫았다(검은 파선과 라벨의 `async`). 이 규칙은 큐의 화살표에도 예외 없이 쓴다. 화살표 라벨도 닫았다(말 한 줄과 계약 이름 한 줄). 지금 열린 질문은 "시스템 구조 그림에서 경계는 우리 시스템을 두르는 하나만 그릴까요?" 하나다. 물었고 답을 받지 못했다. 12-02 일곱째 세션에 경계를 닫았다(우리 시스템 경계 안에 도메인마다 묶음을 그린다. 레포·배포 단위·팀 경계는 그리지 않는다. 도메인이 하나뿐이거나 가를 수 없으면 묶음을 생략한다). 지금 열린 질문은 없다. 다음에 물을 것은 시스템 구조 그림의 "꼭 그릴 것"이다. 12-02 여덟째 세션에 꼭 그릴 것을 닫았다(그린 서비스에 직접 닿는 흐름을 시작하는 쪽, 외부 시스템, 저장소와 그 화살표). 경계 결정의 뜻도 바로잡았다(레포·배포 단위·팀 경계는 금지가 아니고, 지침에는 그릴 것만 적는다). 지금 열린 질문은 없다. 다음에 물을 것은 시스템 구조 그림의 개수 한도다. 12-02 아홉째 세션에 미룬 것 열둘의 권장안을 보고했고(에이전트가 정함) 개수 한도를 닫았다(박스가 약 12개를 넘으면 도메인을 박스 하나씩으로 접은 전체 그림을 그리고 볼 도메인만 옆에 펼친다). 시스템 구조 그림의 질문이 모두 닫혔다. 지금 열린 질문은 없다. 다음에 물을 것은 도메인을 넘는 화살표에 도메인 사이의 관계를 적을지이고, 그 뒤는 나머지 열 종류다. 12-02 열째 세션에 그것을 닫았다(도메인 묶음이 맞닿는 곳에 `상류`·`하류`와 패턴 약자 `OHS`·`PL`·`ACL`·`CF`를 적는다). 화살표 방향도 닫았다(요청이나 메시지가 가는 방향. 큐에서 컨슈머로 가는 화살표도 같다). 지금 열린 질문은 없다. 다음은 나머지 열 종류다. 12-02 열한째 세션에 나머지 열 종류의 첫 종류로 시퀀스 그림을 시작했다. 같은 세션에 사용자가 진행 방식을 바꿨다(그림 종류의 표기는 에이전트가 정해 보고한다). 시퀀스 그림은 권장안으로 끝냈다. 나머지 아홉 종류는 규칙 초안을 모두 적었고 세 종류(상태, 흐름·분기, 유스케이스)의 예시 그림을 그려 검수했다. 여섯 종류의 그림, 아홉 종류의 조사표, AI SDLC 대조, 마지막 보고가 남았다. 지금 열린 질문은 없다. 사용자가 결정할 것은 셋이다(역할 분담, 평가 방법, 스펙 초안 승인)** |
| 6. 스펙 쓰기 | 안 함 |
| 7. 기존 문서 정리 | 안 함 |
| 8. 구현, 다른 도구와 비교 | 안 함 |

### 다음 행동

1. **더할 것을 찾는다.** "꼭 다룰 것" 8개에 깜빡하고 안 넣은 기능이 있는지 확인한다. 후보마다 "진행 방식"의 "묻기 전 준비"와 "추천"을 따라 하나씩 묻는다.
   - **재개하면 먼저(12-02 열한째 세션에 멈춤, 이 줄이 가장 새것이다).** 사용자가 `다음세션에서 이어서하게 pause safely 남은게먼지 보고도해`로 멈췄다. 재개하면 묻지 않고 바로 이어서 한다. 첫 행동은 그리지 않은 여섯 종류의 예시 그림이다(코드 구조, 데이터 모델, 배포 구조, 시간축, 데이터 흐름, 기술 개념 그림). 규칙과 예시 계획은 "정한 것"의 "나머지 아홉 종류의 템플릿 초안"에 있다. 그림마다 추가된 요소와 지워진 요소를 하나씩 넣고, 내보낸 PNG를 직접 열어 겹침과 잘림을 본다. 그다음 할 일은 넷이다. 아홉 종류의 조사표를 쓴다(`surveys/<날짜>-<종류>.md`, `check-survey.mjs` 통과. 이 세션에 읽은 줄은 초안에 적혀 있고, 조사표에 없는 레포는 종류마다 grep 한 번으로 "없음" 행을 채운다). 초안을 종류마다 "정한 것"의 항목으로 옮긴다. 열한 템플릿의 꼭 그릴 것을 AI SDLC 단계별 판단 목록과 대조한다. 사용자에게 한 번만 보고한다(결론 한 줄, 사용자가 고른 결정을 건드린 곳 한 줄씩, 사용자가 결정할 것 셋. 그림은 넣지 않는다). 보고에 넣을 건드린 곳은 지금까지 하나다. 시퀀스 그림에서 질문 12의 "그림 아래 단계 설명"을 "라벨로 말하지 못한 것만"으로 좁혔다. 사용자가 결정할 것 셋(다른 스킬과의 역할 분담, 평가 방법, 스펙 초안 승인)은 말했고 답은 없다. 그리는 도구는 `.scratch/archdraw-redesign/draw/`에 있다(커밋하지 않았다). `lib.mjs`는 프레임, 박스, 화살표, 범례, 내보내기와 자르기를 맡는다. `kinds-a.mjs`는 그린 세 종류다. `reset.mjs <스냅샷>`은 캔버스를 그 스냅샷으로 되돌린다. 그림을 고쳐 다시 그릴 때는 요소를 지우지 않고 `node reset.mjs <기준 스냅샷>` 뒤에 다시 그린다. 지금 기준 스냅샷은 `session28-kinds-a-v1`이다(요소 2007개). 다음 여섯 그림은 x 15900, y 2650부터 아래로 둔다. 캔버스 세션 `1ff9cf`(`http://127.0.0.1:57996`)는 멈출 때 살아 있었다. 이 대화에는 미리보기 탭이 없고 예전 대화가 연 탭 하나가 붙어 있다. 주의할 것은 "캔버스 그리기"의 "12-02 열한째 세션"에 있다. `GLOSSARY.md`는 고치지 않았다. 아래는 멈추기 전의 기록이다. 사용자가 진행 방식을 바꿨다. 그림 종류의 표기는 묻지 않고 에이전트가 정해 예시 그림 한 장과 목록으로 보고한다("진행 방식"의 "그림 종류의 표기는 에이전트가 정한다"). 시퀀스 그림은 그렇게 끝냈다("정한 것"의 "시퀀스 그림"). 아래에 적힌 열린 질문은 사용자의 답 없이 에이전트가 나로 정했다. 보고했고 사용자의 답은 아직 없다. 남은 종류는 아홉이다(유스케이스, 코드 구조, 데이터 모델, 배포 구조, 흐름·분기, 상태, 시간축, 데이터 흐름, 기술 개념 그림). 다음은 상태 그림이다(에이전트가 고름. 재시도와 사가처럼 판단이 걸린 그림이다). 종류마다 조사표를 만들고, 템플릿을 정하고, 예시 그림 한 장을 그려 에이전트가 검수한다. 종류마다 보고하지 않고 아홉을 마친 뒤 한 번만 보고한다. 묻지 않는다. 종류를 하나 마칠 때마다 "정한 것"에 적고 스냅샷을 저장한다. 사용자가 결정할 것 셋(역할 분담, 평가 방법, 스펙 초안 승인)은 말했고 답은 아직 없다. 아래는 방식을 바꾸기 전의 기록이다. 열째 세션에 정한 것을 다시 말했다. 나머지 열 종류의 첫 종류는 시퀀스 그림으로 에이전트가 골랐다(권장안, 보고함. 근거는 참고 파일이 가장 많고 시스템 구조의 파선·화살표 규칙이 처음 부딪히는 종류라는 것이다). 조사표는 `surveys/2026-12-02-sequence.md`다(19곳, `check-survey.mjs` 통과, 서브에이전트 없이 에이전트가 직접 열었다. UML은 영문 위키백과의 web-fetch 보고다). 열린 질문은 하나다. "시퀀스 그림에서 요청, 응답, 비동기를 나처럼 가를까요?"다(정하는 것은 세 화살표를 가르는 선 모양 하나다. 나와 다는 구조 그림과 달리 응답을 그린다). 물었고 답 없음이다. 가는 구조 그림 규칙 그대로다(응답을 그리지 않고 파선은 비동기다). 나는 응답을 회색 실선으로 그리고(선만 회색이고 라벨은 요청과 같은 색이다) 파선은 비동기다. 다는 응답이 파선이고, 비동기는 실선과 열린 화살촉과 `async`다(응답의 파선과 열린 화살촉은 UML, 비동기의 실선은 whiteboard와 pr-lens다). 에이전트 추천은 나다. 근거는 셋이다. 응답은 방향(호출한 쪽으로 돌아간다)으로 이미 갈리지만 기다리는지는 방향으로 알 수 없다. 구조 그림과 시퀀스 그림이 캔버스에 나란히 놓여서 같은 선이 같은 뜻이어야 한다(에이전트 판단). 사용자가 12-01에 비동기를 파선과 글자 둘 다로 보이자고 골랐다. 다의 근거는 UML과 응답만 파선인 네 곳이다(whiteboard `packages/review/app/src/diagrams.tsx:493-503`, pr-lens `packages/renderer/src/svg/styles.ts:120-121`·`dataflow.ts:80-87`, answer-me-with-html `src/components/sequence.js:42`, show-me 예시 `SKILL.md:50-56`). 그리지 않고 글로만 말한 방식은 둘이다. 응답과 비동기를 둘 다 파선으로 그리고 화살촉이나 색으로 가르는 방식(diagram-design `type-sequence.md:19-21`, drawio-skill `diagram-types.md:41-42`, archify `render-sequence.mjs:27,29`), 선 모양으로 가르지 않는 방식(system-design-notes `retry-mechanism.png`)이다. 검사용 그림(`s_d`, 지어낸 결제 실패 변경안)에서 본 것. 나는 새로 생긴 응답(`7. 결제 실패`)이 초록 실선이 되어 회색을 잃고, 새로 생긴 요청과 방향과 라벨로만 갈린다. 다는 지워진 요청(`4. 다시 승인 요청`)이 빨간 파선이 되어 응답과 같은 선이 되고 화살촉으로만 갈린다. 처음에는 나의 응답 라벨도 회색으로 그렸고, 실패 응답(`3. 잔액 부족`)이 묻혀 보여서 선만 회색으로 바꿨다(스냅샷 `-v2`). 약한 점은 나가 표준과 다르다는 것과 선례가 없다는 것이다(visual-explainer는 파선을 어느 그림에서나 비동기로 쓰지만 응답을 어떻게 그리는지는 적지 않았다, `diagrams.md:25,31`). 예시는 지어낸 주문 생성 흐름이다(참여자 여섯, 메시지 여덟). 예시에 임시로 그린 것은 생명선(회색 가는 실선), 응답 라벨(말 한 줄과 상태 코드 한 줄), 메시지 번호(`1. 주문하기`. 질문 12의 규칙을 적용했고 그림 아래 단계 설명은 그리지 않았다)다. 활성 막대, 분기 틀, 꼭 그릴 것, 개수 한도는 묻지 않았다. 그림은 스냅샷 `session28-sequence-arrows-v2`의 `frameId`가 `s_a`, `s_b`, `s_c`, `s_d`인 요소다(x 13460, y 0·762·1752·2742, 1630×682·910·910, `s_d`는 2300×808이고 `sips -c 860 2340 --cropOffset 2722 13440`으로 잘랐다. `-v1`은 응답 라벨이 회색인 처음 그림이다). 그리기 전 상태는 `session28-before-sequence-arrows`다. 내보낸 PNG는 15110×5120이고 `sips -c 740 1670 --cropOffset 1 13440`(가), `-c 960 1670 --cropOffset 745 13440`(나), `-c 960 1670 --cropOffset 1735 13440`(다)로 잘랐다. 그린 스크립트(`gen-seq.mjs`)와 PNG는 세션 스크래치패드에 있어 사라질 수 있다. 캔버스 세션 `1ff9cf`는 살아 있다. 다크 모드는 그리지 않았다. `GLOSSARY.md`는 고치지 않았다.
   - **재개하면 먼저(12-02 열째 세션에 멈춤).** 사용자가 `오케이 추천대로 가자 pause safely`로 멈췄다. 재개하면 이 세션에 정한 것을 먼저 짧게 말한다(결론 한 줄과 불릿 셋). 정한 것은 둘이다. 도메인 묶음이 맞닿는 곳에 도메인 사이의 관계를 적는다. `상류`·`하류`는 말로, 패턴은 약자 `OHS`·`PL`·`ACL`·`CF`로 적는다("정한 것"의 "시스템 구조 그림: 도메인 사이의 관계"). 화살표는 요청이나 메시지가 가는 방향으로 그리고, 큐에서 컨슈머로 가는 화살표도 같다("정한 것"의 "시스템 구조 그림: 화살표 방향"). 시스템 구조 그림의 질문은 모두 닫혔고 열린 질문은 없다. 다음은 나머지 열 종류의 첫 종류다. 진행 방식은 묻지 않는다. 그 종류의 조사표를 만들고 예시 그림을 그려, 그 그림에서 정할 것 하나를 묻는다. 먼저 열 파일은 `surveys/2026-12-01-system-structure.md`의 끝 절에 있다. 어느 종류부터 할지는 정하지 않았다. 이 세션에 미룬 것은 "다음에 정할 내용"의 "도메인 사이의 관계에서 미룬 것"에 있다. 꺼내지 않는다. 캔버스 세션 `1ff9cf`(`http://127.0.0.1:57996`)는 멈출 때 살아 있었다. 이 세션의 그림은 x 11200에 세로로 여섯 프레임이다(`r_a`·`r_b`·`r_c`는 가·나·다, `r_d`는 풀어 쓴 말, `r_e`는 정한 모양, `r_f`는 컨슈머에서 큐로 그린 비교 그림). 마지막 스냅샷은 `session27-queue-direction-v1`이다. 내보낸 PNG와 그린 스크립트(`gen.mjs`~`gen4.mjs`)는 세션 스크래치패드에 있어 사라질 수 있다. 사용자가 짚은 것은 "진행 방식"의 "12-02 열째 세션에 사용자가 짚은 것"에 있다. `GLOSSARY.md`는 고치지 않았다. 아래 줄은 이 세션의 기록이다.
   - **12-02 열째 세션의 기록.** 닫혔다("정한 것"의 "시스템 구조 그림: 도메인 사이의 관계"). 사용자가 낸 모양으로 정했다. 상류·하류는 말로, 패턴은 약자(`OHS`, `PL`, `ACL`, `CF`)로 적는다. 시스템 구조 그림의 질문이 모두 닫혔고 열린 질문은 없다. 다음은 나머지 열 종류의 첫 종류다. 조사표를 만들고 예시 그림을 그려 그 그림에서 정할 것 하나를 묻는다. 이 뒤의 문장은 닫히기 전의 기록이다. 아홉째 세션에 정한 것을 다시 말했고, 다음 질문을 물었다. 답 없음이다. 질문은 "시스템 구조 그림에서 도메인 묶음이 맞닿는 곳에 도메인 사이의 관계를 적을까요?"다. 가는 적지 않는다. 나는 도메인 묶음이 맞닿는 곳에 Context Mapper의 표기를 적는다(`U`·`D` 글자와 네모 안의 `OHS, PL`·`ACL`·`CF`). 다는 그림에는 적지 않고 그림 아래 목록에 글로 적는다(Microsoft의 방식). 에이전트 추천은 나다. 근거는 사용자가 이 그림에서 판단하는 것이 어느 호출이 도메인을 넘는가이고, 그다음 판단이 넘는 곳에서 한쪽 모델이 바뀌면 다른 쪽이 따라 바뀌어야 하는가인데, 그 답이 번역 계층이 있나(`ACL`)와 그대로 쓰나(`CF`)라는 것이다(에이전트 판단). 표시가 넘는 곳에 있어야 사용자가 캔버스에서 그곳을 짚어 의도를 전한다. 사용자는 DDD를 잘 표현하고 싶다고 했다(일곱째 세션). 서비스·저장소 그림에 이 표기를 적는 선례는 찾지 못했다(0곳). 표기를 그리는 곳은 모두 context만 그린 그림이다(Context Mapper, ddd-crew). 위키와 참고 레포에서도 찾지 못했다. 약한 점은 넷이다. 상류·하류는 호출 방향이 아니라 영향의 방향이라 화살촉과 어긋날 수 있다(Evans 28쪽). 관계는 화살표 하나가 아니라 도메인 한 쌍에 붙는다. 범례가 한 줄 늘어난다. 팀 관계인 `P`, `C/S`는 코드에서 확인할 수 없다(Evans 29쪽). 예시는 지어낸 주문·결제 시스템이다. 주문과 결제 사이에 화살표 둘이 반대 방향으로 지나간다(`POST /payments` 호출과 `payment.paid` 전달). 외부 시스템(PG사)으로 가는 화살표에는 적지 않고 그렸다. 예시의 표시 자리(묶음 가장자리 밖, 화살표에서 떨어진 곳)와 범례의 풀이 말은 임시다. 조사표는 `surveys/2026-12-02-domain-relationship.md`, 그림은 스냅샷 `session27-domain-relationship-v1`의 `frameId`가 `r_a`, `r_b`, `r_c`인 요소다(x 11200부터, 2110×740·770·830). 그리기 전 상태는 `session27-before-domain-relationship`이다. 내보낸 PNG는 13330×2540이고 `sips -c 780 2140 --cropOffset 1 11190`(가), `-c 810 2140 --cropOffset 795 11190`(나), `-c 880 2140 --cropOffset 1645 11190`(다)로 잘랐다. 다크 모드는 그리지 않았다. 이 질문에서 미룬 것은 넷이다. 표시의 자리와 모양, 적을 패턴의 범위(코드에서 확인한 것만 적는지), 외부 시스템으로 가는 화살표에도 적는지, 도메인을 접은 전체 그림에서의 모양이다. `GLOSSARY.md`의 "개요 그림"은 "코드 경계로 묶은 결과"라고 적혀 있어 아홉째 세션의 결정(도메인으로 접는다)과 어긋난다. 고치지 않았고 사용자에게 꺼내지 않았다. 사용자가 나에 기울었고 둘을 되물었다("너 추천인 나 가 좋아보이긴하는데 저런 단축어로 하는게맞나 그리고 업스트림 다운스트림 ohs pl acl이 머지 ddd에서 cf도", "이것도 이해못함"은 상류·하류가 화살촉과 어긋난다는 줄을 가리킨다). 약자의 뜻을 사용자가 물어야 했으므로 약자만 적는 모양은 빠른 이해에 맞지 않는다고 보고 추천을 바꿨다. 나-2는 나와 같은 자리에 풀어 쓴 말을 적는다(`상류`·`하류`, `공개 API`, `공개 스키마`, `번역 계층`, `번역 없이 씀`). DDD 이름은 범례에 한 줄로 적는다. 다시 물은 질문은 "나로 하고, 표시는 약자 대신 풀어 쓴 말로 적을까요?"이고 답 없음이다. 풀어 쓴 한국어 말은 에이전트가 지은 것이고 표준이 아니다. 나-2 그림은 스냅샷 `session27-domain-relationship-v2`의 `frameId`가 `r_d`인 요소다(x 11200, y 2580, 2110×800). `sips -c 850 2140 --cropOffset 2555 11190`으로 잘랐다. 닫히면 나머지 열 종류로 간다.
   - **재개하면 먼저(12-02 아홉째 세션에 멈춤).** 사용자가 `오케이 추천대로 pause safely`로 멈췄다. 재개하면 이 세션에 정한 것을 먼저 짧게 말한다(결론 한 줄과 불릿 셋). 정한 것은 시스템 구조 그림의 개수 한도다. 박스가 약 12개를 넘으면 도메인을 박스 하나씩으로 접은 전체 그림을 그리고, 볼 도메인만 옆에 펼친다("정한 것"의 "시스템 구조 그림: 개수 한도"). 이것으로 시스템 구조 그림의 질문이 모두 닫혔다. 미룬 것 열둘의 권장안은 보고했고 사용자가 뒤집은 것은 없다(사용자가 따로 고른 것은 아니다). 열린 질문은 없다. 다음에 물을 것은 하나다. "도메인을 넘는 화살표에 도메인 사이의 관계를 적을까요?"다(권장안에서 큰 것으로 올렸다). 묻기 전에 조사표 `surveys/2026-12-02-boundary-criteria.md`의 Context Mapper 줄과 그 원문을 다시 열고, 위키와 참고 레포에서 도메인 사이 관계를 그림에 적는 곳을 찾고, 선택지를 캔버스에 그린다. 그 뒤는 나머지 열 종류다. 아래 기록이 "나머지 열 종류를 예시 한 장으로 시작할지 묻는다"고 적은 것은 틀렸다. 진행 방식은 묻지 않는다(12-01 다섯째 세션에 사용자가 짚었다). 다음 종류의 조사표를 만들고 예시 그림을 그려, 그 그림에서 정할 것 하나를 묻는다. 다음 종류에서 먼저 열 파일은 `surveys/2026-12-01-system-structure.md`의 끝 절에 있다. 그림은 스냅샷 `session26-count-limit-v1`의 `frameId`가 `n_a`, `n_b`인 요소다(x 7000부터). 캔버스 세션 `1ff9cf`(`http://127.0.0.1:57996`)는 멈출 때 살아 있었고 T3 미리보기 탭이 열려 있다. 내보낸 PNG와 그린 스크립트(`gen.mjs`)는 세션 스크래치패드에 있어 사라질 수 있다. 사용자가 짚은 것은 "진행 방식"의 "12-02 아홉째 세션에 사용자가 짚은 것"에 있다. `GLOSSARY.md`는 고치지 않았다. 아래 줄은 이 세션의 기록이고, 그 줄의 "답 없음"은 닫히기 전의 기록이다.
   - **12-02 아홉째 세션의 기록(개수 한도를 묻기까지).** 한 일은 셋이다. 여덟째 세션에 정한 것을 다시 말했다. 미룬 것 열둘의 권장안을 보고했다("다음에 정할 내용"의 "미룬 것 열둘의 권장안"). 개수 한도를 물었고 답 없음이다. 질문은 "시스템 구조 그림에 그릴 박스가 많으면, 도메인을 박스 하나씩으로 접은 전체 그림을 그리고 볼 도메인만 옆에 펼칠까요?"다. 가는 한도를 두지 않고 한 장에 모두 그린다. 나는 박스가 약 12개(사람, 서비스, 저장소, 큐, 외부를 모두 센다. 숫자는 임시다)를 넘으면 도메인 묶음을 박스 하나로 접은 전체 그림을 그리고, 질문과 관련된 도메인만 확대 그림으로 옆에 펼친다. 아무것도 빼지 않는다. 도메인을 가를 수 없으면 접지 않고 한 장에 그린다. 에이전트 추천은 나다. 근거는 사용자가 이 그림에서 판단하는 것이 어떤 도메인이 있고 어느 호출이 도메인을 넘는가인데(경계 결정), 박스 18개 그림은 화면에 맞추면 글자가 읽히지 않는다는 것이다(예시 가는 2700×1420이다. 에이전트 판단). 접는 단위를 도메인으로 하는 것은 경계 결정과 확대 그림 결정(질문 15)을 이어 쓴 에이전트 제안이고 참고 레포에는 없다. 넘으면 개요와 상세로 나누는 곳은 셋이다. diagram-design은 노드 9개를 넘으면 개요와 상세 두 장으로 나눈다(`references/diagram-design/skills/diagram-design/SKILL.md:242,250`). visual-explainer는 약 12개를 넘으면 5~8개 개요와 둘째 그림을 그린다(`references/visual-explainer/plugins/visual-explainer/references/diagrams.md:24`). engineering-handbook은 약 15개를 넘으면 둘로 나누거나 Excalidraw로 옮긴다(`references/engineering-handbook/STYLE_GUIDE.md:364`). 이 줄은 Mermaid의 한도이고, 같은 문서가 15개가 넘는 빽빽한 다중 서비스 구조는 Excalidraw에 그리라고 쓴다(`:368`). 그래서 우리 캔버스의 숫자 근거로는 쓰지 않는다. sketchy는 3~12개라고만 쓰고 넘을 때의 처리는 없다(`references/sketchy/skill/SKILL.md:133`). 한도를 두지 않는 곳은 archify 하나다(`references/archify/archify/references/authoring-defaults.md:9`, 배치가 실패하면 다시 묶는다). 조사표가 c4-model-skill을 "15~20"이라고 적은 것은 틀렸다. 그 줄은 컨테이너 하나 안의 컴포넌트 수를 말하고 그림의 한도가 아니다(`references/c4-model-skill/skills/c4-model/SKILL.md:225`). 조사표의 그 줄을 고쳤다. 사용자가 C4 레벨과 관계가 있는지 물었다("추천대로할까? 이번질문은 c4 레벨이랑 관련은 없는건가"). 관계가 있고 추천은 그대로라고 답했다. 명시적인 "예"는 아직 받지 못했다. 대조한 것은 셋이다(이 세션에 직접 열었다). C4의 레벨은 한 단계씩 들어가는 확대이고(Context는 시스템과 행위자·외부 시스템, Container는 서비스와 내부 저장소, `references/c4-model-skill/skills/c4-model/SKILL.md:12-17`), 나의 전체 그림과 펼친 그림도 같은 구조다. 도메인을 박스 하나로 접은 단계는 C4에 없고 Context와 Container 사이에 놓인다(에이전트 판단). C4는 한 그림에 레벨을 섞지 말라고 쓴다(`SKILL.md:223`, `review-checklist.md:41`). 나가 도메인을 제자리에서 펼치지 않고 그림을 따로 그리는 것과 같은 방향이다. C4의 System Landscape는 시스템이 약 7~10개를 넘으면 도메인으로 나누라고 쓴다(`supporting-diagrams.md:45`). 넘으면 도메인 단위로 나눈다는 점이 나와 같고, 처음 물을 때 빠뜨린 줄이다. 다만 이 줄은 시스템 여러 개를 보는 그림의 수이고 서비스의 수가 아니다. 위키 색인에서는 그림의 크기나 개수를 말하는 아티클을 찾지 못했다. 한도를 넘는 것을 글 목록으로 빼는 방식(visual-explainer의 카드, archify의 메모)은 꼭 그릴 것과 충돌해 선택지로 내지 않았다. 숫자를 따질 때 본 사실. 어제 사용자가 고른 그림(`m_b`)은 서비스 셋에 박스가 9개다. 모든 박스를 세면 9는 서비스 셋에서 이미 닿는다. 약한 점은 접힌 도메인의 서비스와 저장소가 펼치기 전에는 보이지 않는다는 것과, 박스 18개에서는 나의 두 그림을 합친 박스 수(17)가 가와 거의 같다는 것이다. 예시의 접은 도메인 모양(겹친 박스 둘과 둘째 줄 `domain · 박스 3개`)과 전체 그림과 확대 그림을 잇는 회색 선은 임시다. 처음에 접은 도메인을 회색 채움으로 그렸다가 외부 시스템의 회색과 구분되지 않아 겹친 박스로 바꿨다. 그림은 스냅샷 `session26-count-limit-v1`의 `frameId`가 `n_a`, `n_b`인 요소다(x 7000부터). 그리기 전 상태는 `session26-before-count-limit`이다. 이 질문이 닫히면 시스템 구조 그림이 끝난다. 그 뒤에 물을 것은 둘이다. 도메인을 넘는 화살표에 도메인 사이의 관계를 적을지(권장안에서 큰 것으로 올렸다), 나머지 열 종류를 예시 한 장으로 시작할지(여덟째 세션에 답 없음)다. `GLOSSARY.md`는 고치지 않았다. 다크 모드는 그리지 않았다.
   - **재개하면 먼저(12-02 여덟째 세션에 멈춤).** 사용자가 `오케이 추천대로, pause safely`로 멈췄다. 재개하면 이 세션에 정한 것을 먼저 짧게 말한다(결론 한 줄과 불릿 셋). 정한 것은 시스템 구조 그림의 "꼭 그릴 것"이다. 그린 서비스에 직접 닿는 셋을 꼭 그린다. 흐름을 시작하는 쪽, 외부 시스템, 저장소와 그 화살표다("정한 것"의 "시스템 구조 그림: 꼭 그릴 것"). 경계 결정의 뜻도 바로잡았다. 레포·배포 단위·팀 경계는 금지가 아니다. 줄여 말할 때 "그리지 않는다"고 하지 않고 "기본으로는 도메인으로 묶는다"고 말한다. 열린 질문은 없다. 다음에 물을 것은 시스템 구조 그림의 개수 한도다. 그것이 닫히면 시스템 구조 그림이 끝나고 나머지 열 종류로 간다. 묻기 전에 조사표 `surveys/2026-12-01-system-structure.md`의 "개수 한도" 줄(9, 약 12, 약 15, 15~20, 없음)과 그 원문을 다시 열고, 선택지를 캔버스에 그린다. 이 세션에 미룬 것은 "다음에 정할 내용"의 "시스템 구조 그림의 꼭 그릴 것에서 미룬 것"에 있다. 꺼내지 않는다. 그림은 스냅샷 `session25-must-draw-v1`의 `frameId`가 `m_a`, `m_b`, `m_c`인 요소다(x 4900부터). 캔버스 세션 `1ff9cf`(`http://127.0.0.1:57996`)는 멈출 때 살아 있었고 T3 미리보기 탭이 열려 있다. 탭을 닫으면 사라질 수 있다. 내보낸 PNG와 그린 스크립트는 세션 스크래치패드에 있어 사라질 수 있다. 사용자가 짚은 것은 "진행 방식"의 "12-02 여덟째 세션에 사용자가 짚은 것"에 있다. `GLOSSARY.md`는 고치지 않았다. 아래 줄은 이 세션의 기록이고, 그 줄의 "답 없음"은 닫히기 전의 기록이다. 멈추면서 사용자가 남은 진행을 물었다("남은 진행상황도 좀 보고해봐 언제까지 그릴해야함?"). 에이전트가 답한 것은 추정이다. 5단계에 남은 질문은 55~75개쯤이다(시스템 구조의 개수 한도 하나, 나머지 열 종류에 30~50, "다음에 정할 내용"의 일반 항목 열하나, 미룬 것 열둘). 시스템 구조 한 종류에 질문 여섯과 세션 넷을 썼다. 에이전트가 줄이는 안을 냈고 답 없음이다. 나머지 열 종류는 정한 규칙을 적용한 예시 그림을 종류마다 한 장 그리고, 그 종류에만 있는 것 한두 가지만 묻는다. 미룬 것과 일반 항목 가운데 써 봐야 아는 것은 스펙에 임시 기본값으로 적고 스펙을 볼 때 확인한다. 그 뒤 사용자가 작은 것의 처리만 골랐다("진행 방식"의 "작은 결정"). 열 종류를 예시 한 장으로 시작하는 것은 따로 답하지 않았으므로 답 없음이다. 재개하면 미룬 것 열둘의 권장안을 먼저 보고하고, 그다음 개수 한도를 묻는다.
   - **12-02 여덟째 세션의 기록(꼭 그릴 것을 묻기까지).** 사용자가 경계 결정의 뜻을 바로잡았다. 레포·배포 단위·팀 경계는 금지가 아니고, 지침에는 그릴 것(도메인 묶음)만 적는다("정한 것"의 "시스템 구조 그림: 경계"에 반영했다). 재개 보고에서 "그리지 않는 것"이라고 말한 것이 금지로 읽혔다. 시스템 구조 그림의 "꼭 그릴 것"을 물었고 답 없음이다. 질문은 "시스템 구조 그림에, 그린 서비스에 직접 닿는 요청을 시작하는 쪽·외부 시스템·저장소를 꼭 그리게 할까요?"다. 이 질문은 11-08의 "이해 수준"(질문의 답보다 넓게 그린다)이 남겨 둔 "얼마나 넓게"의 최소 폭을 정한다. 가는 서비스와 큐, 그 사이 호출만 그린다. 비교하려고 그린 기준 그림이고, 고르면 11-08의 결정을 뒤집는다. 나는 가에 더해 셋을 꼭 그린다. 흐름을 시작하는 쪽(사람, 외부 시스템, 스케줄러, 우리의 다른 서비스), 그린 서비스가 호출하거나 호출받는 외부 시스템, 그린 서비스가 읽고 쓰는 저장소와 그 화살표다. 다는 나에 더해 박스마다 하는 일 한 줄을 셋째 줄에 적는다. 에이전트 추천은 나다. 근거는 셋이 빠지면 빠졌다는 사실이 그림에서 보이지 않고(외부 의존, 데이터를 가진 쪽, 누가 시작하나), 박스가 하는 일은 이름, 도메인 묶음, 화살표의 말 한 줄이 이미 말한다는 것이다(에이전트 판단). 나와 같은 방향은 C4다. Context 그림은 시스템과 행위자·외부 시스템을, Container 그림은 서비스와 내부 저장소를 담는다(`references/c4-model-skill/skills/c4-model/SKILL.md:14-15`). 외부 시스템을 빠뜨리지 말라고도 쓴다(`SKILL.md:224`, `review-checklist.md:42`). archify의 `archify/references/authoring-defaults.md:7,18`은 구조 그림을 주된 사용자 여정이 이끈다는 구성 기본값과 저장소를 두는 자리다. 꼭 그리라는 줄은 아니라서 근거로 쓰지 않는다. 스케줄러나 우리의 다른 서비스가 시작하는 흐름에도 같은 규칙을 쓴다는 것은 에이전트 판단이다. 처음 물을 때 근거를 C4 하나만 댔고 사용자가 짚었다("참고 아티클이나 레포가 하나밖에없어..?"). 같은 방향의 줄은 셋 더 있다(이 세션에 직접 열었다). humanlayer rpi는 시스템 설계를 논의할 때 서비스, 엔드포인트, 스키마, 큐, 저장소, 외부 시스템이 맞물리는 모습을 설명하라고 쓴다(`references/humanlayer-skills/plugins/rpi/skills/rpi/references/create-tdd/process.md:23`). pr-lens는 바뀌지 않은 이웃도 그려야 변경이 닿는 범위가 보인다고 쓴다(`references/pr-lens/packages/agent-skill/references/graph-document.md:40`). dev.fast whiteboard는 흐름을 항상 사용자나 에이전트의 진입점에서 시작하고(`references/whiteboard/packages/review/instructions/authoring.md:37`, 구현 수준의 호출 경로 그림에 대한 줄이다) 저장소는 누가 읽고 쓰는지를 보인다(`:33`). 목록을 두지 않는 쪽은 archify다(노드와 화살표의 정해진 개수가 없다, `archify/references/authoring-defaults.md:9`). 줄이는 쪽은 summarize-pr다(주요 경로만 그린다, `references/mellamopablo-skills/skills/summarize-pr/SKILL.md:213`. 오류 응답과 재시도 같은 예외를 빼라는 줄이다). 위키 색인에서는 시스템 구조 그림에 무엇을 그릴지 말하는 아티클을 찾지 못했다(C4 Model Skill 요약뿐이다). 다와 같은 방향은 C4다(요소마다 책임을 짧게 적는다, `SKILL.md:91`, `review-checklist.md:18`). 이 줄들은 이 세션에 직접 열었다. 약한 점은 이름만으로 하는 일이 읽히지 않는 박스(`batch-worker` 같은)는 나에서 책임이 보이지 않는다는 것이다. 이미 정한 규칙으로 답이 나와 묻지 않은 것은 제목과 요점 한 문장, 범례, 박스의 종류와 기술, 화살표의 라벨 두 줄과 비동기 파선, 경계와 도메인 묶음, 확인 못 한 관계의 `unknown`이다. 그림은 스냅샷 `session25-must-draw-v1`의 `frameId`가 `m_a`, `m_b`, `m_c`인 요소다(x 4900부터, 지어낸 주문·결제 시스템). 그리기 전 상태는 `session25-before-must-draw`다. 그 뒤는 개수 한도다. 화살표 방향의 뜻("요청이나 메시지가 가는 방향")은 아직 임시이고 묻지 않았다.
   - **재개하면 먼저(12-02 일곱째 세션에 멈춤).** 사용자가 `오케이 추천대로, pause safely`로 멈췄다. 재개하면 이 세션에 정한 것 하나를 먼저 짧게 말한다(결론 한 줄과 불릿 셋). 시스템 구조 그림의 경계다. 우리 시스템 경계 안에 도메인(bounded context)마다 묶음을 그린다. 레포·배포 단위·팀 경계는 그리지 않는다. 도메인이 하나뿐이거나 가를 수 없으면 묶음을 생략한다("정한 것"의 "시스템 구조 그림: 경계"). 열린 질문은 없다. 다음에 물을 것은 시스템 구조 그림의 "꼭 그릴 것"이고 그 뒤는 개수 한도다. 범례는 묻지 않는다(11-28 규칙을 쓴다). 묻기 전에 조사표 `surveys/2026-12-01-system-structure.md`의 "꼭 그릴 것과 개수 한도" 내용과 그 줄의 원문을 다시 열고, 선택지를 캔버스에 그린다. 이 세션에 미룬 것 여섯은 "다음에 정할 내용"의 "시스템 구조 그림의 경계에서 미룬 것"에 있다. 꺼내지 않는다. 조사 근거는 `surveys/2026-12-02-boundary-criteria.md`다(외부 원문 포함, 서브에이전트 셋). 내려받은 원문 텍스트는 세션 스크래치패드에 있어 사라질 수 있다. 그림은 스냅샷 `session24-boundary-v2`의 `frameId`가 `b_a`, `b_b`, `b_c`인 요소다(`session23-boundary-v1`에서 다 그림의 `결제 요청` 라벨을 오른쪽으로 40 옮겨 겹침을 고쳤다). 캔버스 세션 `1ff9cf`(`http://127.0.0.1:57996`)는 멈출 때 살아 있었고 T3 미리보기 탭이 열려 있다. 탭을 닫으면 사라진다. 사용자가 짚은 것은 "진행 방식"의 "12-02 일곱째 세션에 사용자가 짚은 것"에 있다. `GLOSSARY.md`는 고치지 않았다(`도메인`, `묶음`은 항목이 없다. 기존 문서 정리는 스펙 뒤다). 아래 줄의 경계 질문은 닫혔다. 아래 줄이 visual-explainer의 경계 줄을 `references/diagrams.md:15`라고 적은 것은 틀렸고 `:23`이 맞다.
   - **재개하면 먼저(12-01 여섯째 세션에 멈춤).** 사용자가 `이거부터 다시하게 pause safely`로 멈췄다. "이거"는 아래의 경계 질문이다. 재개하면 이 세션에 정한 것 둘을 먼저 짧게 말한다(결론 한 줄과 불릿 둘). 비동기 호출은 검은 파선과 라벨의 `async`이고 큐의 화살표에도 예외 없이 쓴다. 화살표 라벨은 말 한 줄과 계약 이름 한 줄이다. 그다음 경계 질문을 같은 말로 다시 묻고 가·나·다 세 그림을 같이 보인다. 사용자는 답하지 않고 멈췄고 이유는 말하지 않았다. 그림은 스냅샷 `session23-boundary-v1`에서 `frameId`가 `b_a`, `b_b`, `b_c`인 요소다(x 3100부터, 같은 스냅샷의 다른 프레임은 닫힌 질문의 그림이다). 내보낸 PNG(`bound-a.png`, `bound-b.png`, `bound-c.png`)는 세션 스크래치패드에 있어 사라질 수 있다. 캔버스 세션 `1ff9cf`(`http://127.0.0.1:57996`)는 끝나면 사라진다. 이 세션에 사용자가 짚은 것은 "진행 방식"의 "12-01 여섯째 세션에 사용자가 짚은 것"에 있다. `GLOSSARY.md`는 고치지 않았다(`점선` 항목은 재개편의 파선 규칙과 다르고, 기존 문서 정리는 스펙 뒤로 미뤘다). 화살표 라벨은 닫혔다("정한 것"의 "시스템 구조 그림: 화살표 라벨"). 아래 줄이 화살표 라벨을 열린 질문이라고 적은 것은 그 전의 기록이다. 지금 열린 질문은 "시스템 구조 그림에서 경계는 우리 시스템을 두르는 하나만 그릴까요?"다. 가는 우리 시스템 경계 하나, 나는 경계 없음, 다는 우리 시스템 경계 안에 도메인별 묶음도 그리는 것이다. 에이전트 추천은 가다. 근거는 사용자가 "우리가 고칠 수 있는 것과 외부"를 한눈에 가르고, 안쪽을 더 나눠 볼 때는 이미 정한 확대 그림(전체를 남기고 옆에 붙인다)을 쓴다는 것이다(에이전트 판단). 같은 방향은 C4의 `System_Boundary`다(`references/c4-model-skill/skills/c4-model/SKILL.md:168`). 안쪽 묶음을 그리는 곳은 stack-diagram(런타임·벤더·레포 단위, 중첩 한 단, `skills/stack-diagram/SKILL.md:33`), diagram-design(같은 계층이나 신뢰 경계의 노드 둘 이상, `references/type-architecture.md:56`), visual-explainer(프로세스·네트워크·신뢰 구역, `references/diagrams.md:15`)다. 그림은 스냅샷 `session23-boundary-v1`의 오른쪽 세 프레임이다. 다에서 `결제 요청` 라벨이 묶음의 테두리와 겹친다. 물었고 답 없음이다. 그 뒤는 꼭 그릴 것, 개수 한도다. 범례는 묻지 않는다. 11-28에 정한 규칙(그림 아래 가로 한 줄, 그 그림에 쓴 표시만, 도구가 만든다)을 그대로 쓴다.
   - **지금(12-01 여섯째 세션).** 아래 "재개하면 먼저(12-01 다섯째 세션에 멈춤)"의 열린 질문은 닫혔다("정한 것"의 "시스템 구조 그림: 비동기 호출"). 에이전트가 "시스템 구조 그림에서 큐 박스를 거치는 화살표는 실선으로 둘까요?"를 묻고 실선을 추천했다. 이 질문은 틀렸고 거뒀다. 사용자가 둘을 짚었다("비동기를 파선에 라벨로 하기로햇는데 왜 실선을 추천?", "큐에 발행핳때 동기일수도 비동기일수도 잇는거아님!"). 틀린 것은 둘이다. 방금 정한 규칙에 예외를 추천했다. 큐로 가는 화살표를 통째로 실선이나 파선으로 묶었다. 발행은 보낸 뒤 브로커의 확인을 기다릴 수도, 기다리지 않을 수도 있다. 에이전트가 고쳐 낸 규칙은 "선 모양은 화살표마다 정하고, 기준은 보내는 쪽이 응답을 기다리느냐 하나다. 큐로 가는 화살표도 같다"다. 그 뒤 에이전트가 "큐에서 받는 쪽으로 가는 화살표는 항상 파선으로 그리고 `async`를 적을까요?"를 또 물었고, 사용자가 물을 일이 아니라고 했다("이거를 왜 따지지? 비동기는 파선에 라벨 하기로 규칙을 한거아냐?"). 이 질문도 거뒀다. 큐의 화살표는 "정한 것"의 "시스템 구조 그림: 비동기 호출"에 적었다. 지금 열린 질문은 하나다. "시스템 구조 그림의 화살표에, 무엇을 하는 호출인지 한 줄을 적고 그 아래 계약 이름을 적을까요?"다. 가는 계약 이름만, 나는 말 한 줄과 계약 이름이다. 에이전트 추천은 나다. 근거는 C4(화살표마다 의도를 적고 컨테이너 사이에는 프로토콜을 적는다, `references/c4-model-skill/skills/c4-model/SKILL.md:96-97`)와 summarize-pr(라벨은 보내는 박스에서 받는 박스로 가는 문장의 동사, `references/mellamopablo-skills/skills/summarize-pr/SKILL.md:218`)다. 그림은 스냅샷 `session23-arrow-label-v1`의 왼쪽 두 프레임이다(위가 나, 아래가 가). 열린 미리보기 탭이 둘이면 `POST /api/elements/sync` 뒤에 새로 고치지 않은 탭이 옛 장면을 서버에 다시 올린다(이 세션에 겪었다. 원인은 확인하지 않았다). 프레임을 더할 때는 `POST /api/elements/batch`를 쓴다. 물었고 답 없음이다. 아래는 거둔 질문에 쓴 자료다. 실선 쪽 선례는 큐 화살표를 실선으로 그린 실제 설계 그림이다(`references/system-design-notes/10. Notification System/images/improved-design.png`, 이 세션에 열어 봤다). C4는 큐를 종류가 적힌 박스로 두고 화살표에 `Publishes OrderCreated events to` 같은 의도를 적는다(`references/c4-model-skill/skills/c4-model/SKILL.md:90,96`). 파선을 쓰는 세 곳(dev.fast whiteboard, visual-explainer, diagram-design)의 지침에는 큐를 거치는 화살표를 따로 말한 줄이 없다(이 세션에 연 줄 안에서). 그림은 스냅샷 `session23-queue-arrow-v2`의 오른쪽 두 프레임이다(기다리는 발행과 기다리지 않는 발행 두 줄. 큐 박스의 세로줄이 박스에 가려 보이지 않는다). `session23-queue-arrow-v1`은 거둔 질문의 그림이다. 물었고 답 없음이다. 그 뒤는 화살표 라벨, 경계, 꼭 그릴 것, 개수 한도, 범례다. 화살표 라벨에서 이미 정한 것이 있다. "계약"의 "보일 계약"과 "자리"가 그대로인 계약은 화살표에 이름만 두고 바뀐 계약은 번호와 이름을 둔다고 정했다. 남은 것은 그 위에 동사 한 줄을 더 적을지다. 캔버스 세션은 `1ff9cf`(`http://127.0.0.1:57996`)이고 미리보기 탭을 닫으면 사라진다. 스냅샷의 화살표는 `start.id`와 `end.id`로 박스에 묶여 있어서, 프레임을 복제할 때 이 둘을 새 id로 바꾸지 않으면 화살표가 원래 박스에 붙는다(실행 확인). 같은 이름의 스냅샷은 다시 저장되지 않는다.
   - **재개하면 먼저(12-01 다섯째 세션에 멈춤).** 사용자가 `q4부터 다시하게 pause safely`로 멈췄다. 재개하면 이 세션에 정한 것 셋과 열린 질문 하나를 먼저 짧게 말한다(결론 한 줄과 불릿 셋 안팎). 정한 것은 테스트가 없는 곳 표시, 템플릿에 "꼭 그릴 것"을 적는 것, 시스템 구조 그림에서 박스 종류를 모양과 글로 가르고 색을 쓰지 않는 것이다. 열린 질문은 "시스템 구조 그림에서 비동기 호출도 실선으로 그리고 라벨에 `async`라고 적을까요?"다. 같은 말로 다시 묻고 가·나 두 그림을 같이 보인다(스냅샷 `session22-async-arrow-v1`, 내용과 근거는 아래 "기록 2"). 사용자는 답하지 않고 멈췄고 이유는 말하지 않았다. 그 뒤는 시스템 구조 그림의 나머지다. 화살표 라벨(동사 한 줄과 mono 계약 이름 한 줄), 경계, 꼭 그릴 것, 개수 한도, 범례를 하나씩 묻는다. 예시 그림에 그려 둔 그 모양들은 임시다. 시스템 구조가 끝나면 나머지 열 종류로 간다. 종류마다 조사표를 먼저 만든다(다음 종류에서 먼저 열 파일은 `surveys/2026-12-01-system-structure.md`의 끝 절에 있다). 사용자가 짚은 것은 "진행 방식"의 "12-01 다섯째 세션에 사용자가 짚은 것"에 있다. 캔버스 세션 `43eca5`(`http://127.0.0.1:57698`)는 끝나면 사라지고, 그림을 다시 보이려면 스냅샷을 올린다("캔버스 그리기"). 내보낸 PNG와 그린 스크립트는 세션 스크래치패드에 있어 사라질 수 있다. `GLOSSARY.md`는 고치지 않았다. 아래 둘은 이 세션의 기록이다.
   - **12-01 다섯째 세션의 기록 1(테스트 표시, 템플릿, 박스 종류를 묻기까지).** 닫은 것은 둘이다. 테스트가 없는 곳 표시("정한 것"의 같은 이름)와 템플릿에 "꼭 그릴 것"을 적는 것("템플릿에 적을 것")이다. 진행 방식을 물은 질문("기본 그림을 한 장 그리고 짚은 곳만 대안을 묻는 방식으로 갈까요?")은 사용자가 이해하지 못해("Q3 먼소리야") 취소했다. 에이전트가 종류마다 예시 그림을 그려 보이고 사용자가 "이대로" 또는 "여기 바꿔"라고 답하는 식으로 간다고 알렸다. 사용자의 답은 받지 않았다. 짚지 않은 곳을 정한 것으로 치지 않고, 그림마다 무엇을 정하는지 말하고 답을 받는다. 첫 종류는 시스템 구조다. 조사표는 `surveys/2026-12-01-system-structure.md`다(19곳과 표준 셋, `check-survey.mjs` 통과). 열린 질문은 하나다. "시스템 구조 그림에서 요소의 종류(서비스, 저장소, 큐, 외부)를 색 없이 박스 둘째 줄의 글로 적을까요?"다. 가는 글(`DB · PostgreSQL`), 나는 종류마다 채움색이다. 에이전트 추천은 가다. 근거는 색이 이미 변경 표시 셋과 배지 셋에 쓰인다는 것이다. 나 예시의 노랑(`#fff3bf`)과 보라(`#e5dbff`)는 `RISK`와 `AGENT` 배지의 채움과 같은 값이다. 모양으로 가르는 안은 Excalidraw에 원통이 없어 내지 않았다(도구의 요소 종류는 rectangle, ellipse, diamond다). 사용자가 되물었다("둘다는 별로인거야? 그리고 색은 고정해야해 꼭?", "엑스칼리드로는 원통이없너?"). 원통을 뺀 것은 틀렸다. Excalidraw 0.18.1에 원통 도형은 없지만(`node_modules/@excalidraw/excalidraw/dist/types/excalidraw/element/types.d.ts`의 type 목록) 타원 둘, 선 둘, 채움 사각형을 묶어 그릴 수 있다(실행 확인). 선택지 둘을 더 그렸다. 다는 글로 적고 저장소는 원통, 큐는 오른쪽에 세로줄 셋을 그은 박스로 가른다(색 없음). 라는 글로 적고 저장소와 큐에만 옅은 색을 준다(연두 `#e9fac8`, 하늘 `#d0ebff`, 값은 임시). 에이전트 추천은 다로 바꿨다. 근거는 원통이 저장소라는 관례를 조사한 곳 여섯이 쓰고(dev.fast whiteboard, visual-explainer, drawio-skill, system-design-primer, engineering-handbook, system-design-notes), 색을 쓰지 않아 변경 표시와 배지의 색과 겹치지 않는다는 것이다. 약한 점은 원통이 요소 여덟 개의 묶음이라 사용자가 캔버스에서 크기를 바꾸면 모양이 깨질 수 있다는 것(에이전트 추론, 해 보지 않았다)과 큐의 모양은 레포마다 달라 관례가 약하다는 것이다. 색을 쓴다면 종류마다 고정하자고 답했다. 그림을 옆에 계속 붙이기로 정해서 같은 색이 그림마다 다른 뜻이면 헷갈린다(에이전트 판단). 스냅샷은 `session22-system-structure-v2`(다, 라)다. 사용자가 Excalidraw를 올려도 원통이 없느냐고 물었다. 없다. 이 레포가 쓰는 0.18.1이 npm의 최신 정식판이고(2026-04-20 게시), 가장 최근 시험판 `0.18.0-699826`(2026-06-13 게시)의 도형 type에도 원통이 없다(`npm pack`으로 받아 `dist/types/element/src/types.d.ts`를 봤다. 새로 생긴 type은 `document`와 `video`다). 물었고 답 없음이다. 같은 예시가 임시로 정한 것. 박스는 이름과 mono 회색 둘째 줄을 왼쪽 정렬로 둔다. 화살표는 요청이나 메시지가 가는 방향이고 선은 모두 실선이다(비동기는 큐 박스와 라벨로 보인다). 라벨은 동사 한 줄과 mono 계약 이름 한 줄이다. 우리 시스템 경계는 옅은 회색 바탕이고 외부는 경계 밖 회색 박스, 사람은 타원이다. 이것들은 아직 묻지 않았다. 그림은 스냅샷 `session22-system-structure-v1`이다. 캔버스 세션 `db611b`와 `f04818`은 미리보기 탭을 닫은 뒤 사라졌다.
   - **12-01 다섯째 세션의 기록 2(비동기 화살표, 여기서 멈춤).** 박스 종류를 알아보는 법은 닫혔다("정한 것"의 "시스템 구조 그림: 박스 종류를 알아보는 법"). 기록 1의 "열린 질문"은 이 결정으로 끝났다. 지금 열린 질문은 하나다. "시스템 구조 그림에서 비동기 호출도 실선으로 그리고 라벨에 `async`라고 적을까요?"다. 가는 실선과 `async · POST /notify`, 나는 검은 파선이다. 에이전트 추천은 가다. 근거는 셋이다. 파선은 이미 지워진 호출(빨강·파선·흐리게)에 쓴다. 파선의 뜻이 참고 레포마다 다르다(visual-explainer "dashed = async or optional" `references/diagrams.md:30`, dev.fast whiteboard "Dashed means async: a reply, a stream, a background send" `whiteboard.d.ts:406`, diagram-design "Optional, passive, return, async" `primitives-core.md:50`, stack-diagram은 개발·배포. 앞 셋은 에이전트가 직접 열었다). C4는 선 모양을 바꾸지 않고 의도와 프로토콜을 라벨에 적는다(`references/c4-model-skill/skills/c4-model/SKILL.md:95-97`). 약한 점은 `async` 글자가 파선보다 눈에 늦게 들어온다는 것이다. 그림은 스냅샷 `session22-async-arrow-v1`이다(평소 호출, 비동기 호출, 지워진 호출 세 줄을 가·나 두 프레임으로). 물었고 답 없음이다. 그 뒤에 물을 것은 화살표 라벨(동사 한 줄과 mono 계약 이름 한 줄), 경계, 꼭 그릴 것, 개수 한도, 범례다. 캔버스 세션은 `43eca5`(`http://127.0.0.1:57698`)다.
   - **재개하면 먼저(12-01 넷째 세션에 멈춤).** 사용자가 `q3부터 이어하게 pause safely`로 멈췄다. 재개하면 이 세션에 정한 것 둘(그림 종류의 틀은 세 층, 종류는 열하나)과 열린 질문 하나를 먼저 짧게 말한다. 열린 질문은 "사용자가 테스트가 충분한지 물을 때, 테스트가 없는 경우를 그림에 표시할까요?"다. 같은 말로 다시 묻고, 가·나 두 그림을 같이 보인다(스냅샷 `session21-test-mark-v1`, 아래 "다음 질문"). 사용자는 답하지 않고 멈췄고 이유는 말하지 않았다. 그 뒤는 "다음에 정할 내용"의 나머지다. 사용자가 짚은 것은 "진행 방식"의 "12-01 넷째 세션에 사용자가 짚은 것"에 있다. `GLOSSARY.md`는 고치지 않았다. 아래는 이 세션의 기록이다.
   - **12-01 넷째 세션(준비 셋을 끝내고 같은 질문을 다시 물음).** 닫은 것은 둘이다(틀과 목록). 첫째 기록. "진입은 질문, 그림 종류는 템플릿, AI SDLC 단계는 빠짐 검사표라는 세 층으로 갈까요?"를 다시 물었고 사용자가 "오케이 추천대로 다음"으로 닫았다("정한 것"의 "그림 종류의 틀"). 다음 질문은 종류의 목록이다. 종류의 목록(여덟)은 이 질문에서 떼어 다음 질문으로 둔다고 사용자에게 말했다. 조사 서브에이전트는 띄우지 않았고 캔버스도 그리지 않았다. 아래 "재개하면 먼저"의 준비 셋은 끝났다.
     - 원문 클립 셋을 열었다. Anthropic 플레이북(`raw-articles/The AI-Native SDLC playbook  Claude by Anthropic.md`)은 단계마다 사람이 판단하는 것을 적는다. Plan은 문제, 기대 결과, 영향받는 사용자와 시스템, 제약, 열린 질문이다(`:132-146`). Design은 스펙이 문제를 푸는지와 표시된 우려다(`:193-198`). Build는 바뀌는 파일, 작업 순서, 위험, 증명(`:259-272`)과 코드 생성 전 설계 리뷰다(`:278`). Test는 증거가 붙은 상태에서 의도와 위험을 본다(`:574`). Deploy는 변경이 계획대로인지와 위험을 받아들일 수 있는지다(`:665`). Maintain은 이상과 근거, 영향 시스템(`:914`), 지금 고칠지·미룰지·버릴지다(`:915`). OpenAI "Building an AI-Native Engineering Team"(`raw-articles/Building an AI-Native Engineering Team – Codex.md`)은 이 세션에 새로 찾았다. 일곱 단계(Plan, Design, Build, Test, Review, Document, Deploy and Maintain)마다 Delegate·Review·Own 표를 둔다(`:54,79,124,157,183,212,235`). AWS AI-DLC 원문은 세 단계다(Inception, Construction, Operations, `:41-43`).
     - 같은 판단이 여러 단계에 나온다. 영향받는 시스템은 플레이북의 Plan(`:139`)과 Maintain(`:914`)에 있다. 아키텍처 판단은 OpenAI의 Design(`:79`), Build(`:124`), Review(`:183`)에 있다. 단계를 분류 축으로 쓰지 않는 근거다. 셋째 세션에는 에이전트 추론이었다.
     - 단계별 대조. 여덟 종류와 "어느 그림에나 얹는 것"으로 덮이지 않는 곳은 둘이다. Test 단계의 "테스트가 스펙의 경우를 덮는가"(OpenAI `:157`)는 흐름·분기나 상태 그림 위에 어느 경우에 테스트가 있는지 얹는 표시가 필요한데 얹는 것 목록에 없다. 기술 개념 그림(해시 링, 쿼드트리, LSM 트리)은 여덟 종류에 없다. "원하는 사용 경험"은 대상에 기술 개념을 든다. Build의 작업 순서(`:262-266`)는 번호 단계나 흐름 그림으로 그릴 수 있다고 봤다(에이전트 판단). 지표 차트는 범위 밖으로 봤다(에이전트 판단, 묻지 않았다).
     - 참고 레포 다섯. 그림이 있는 곳은 `system-design-notes`(커밋 `9d83887`, 이미지 392장) 하나다. 여섯 장을 열어 봤다. 결제 흐름은 구조 위에 번호 단계를 얹었다(`26. Payment System/images/payin-flow-high-level.png`). 재시도는 시퀀스로 그렸다(`retry-mechanism.png`). 예약 상태는 상태 그림이다(`22. Hotel Reservation System/images/status-state-machine.png`). 모놀리스와 마이크로서비스는 두 구조를 나란히 놓았다(`microservices-vs-monolith.png`). 락 대기는 시간 화살표 아래 두 레인이다(`pessimistic-locking.png`). 해시 링은 개념 그림이다(`20. Metrics Monitoring and Alerting System/images/consistent-hash-ring.png`). 나머지 이미지는 파일 이름만 봤다. 나머지 넷은 배울 그림이 없다. `system-design-academy`(`c6160c9`)와 `awesome-scalability`(`c9ca9f2`)는 링크 목록이다. `awesome-system-design-resources`(`58bf0b4`)는 링크 목록과 그림 파일 둘이다(열지 않았다). `food-ordering-system`(`f2c1609`)은 Java 코드와 다섯 줄 README다.
     - 시간축의 근거가 하나 늘었다. `pessimistic-locking.png`는 왼쪽에 Time 화살표가 있고, 기다리는 트랜잭션의 상자가 기다린 시간만큼 길다. 길이가 시간을 뜻하므로 시퀀스가 아니라 시간축 그림이다. 에이전트는 이 세션의 첫 답에서 "시퀀스에 가까운 레인"이라고 잘못 말했고 다음 답에서 바로잡았다.
     - 배포 구조. `01. Scaling/images/data-center.png`는 시스템 구조 그림에 데이터센터 경계(DC1 US-East, DC2 US-West)를 두른 모양이다. 모양은 시스템 구조와 같고 그리는 내용(리전, 복제, 지역 라우팅)이 다르다.
     - 문서에서 어긋난 곳. "다음에 정할 내용"에 열린 것으로 남은 두 항목(사람이 고친 내용을 읽고 반영하는 절차, 사람이 정한 이름·묶음의 반영)은 "정한 것"의 "피드백 왕복"과 "이름"에서 대부분 닫혔다. 한눈에 표의 "열한 개"는 실제 열세 개다. 고치지 않았다.
     - 종류의 목록(닫힘, 열한 종류. 사용자의 말은 "오케이 추천대로 다음". 결정은 "정한 것"의 "그림 종류의 목록"에 있다. UML 목록은 닫힌 뒤 영문 위키백과로 확인했다). 아래는 닫기 전 기록이다. 에이전트가 "첫 버전의 그림 종류를 여덟으로 할까요?"를 물었고 기술 개념 그림은 종류로 넣지 않는다고 했다. 사용자가 짚었다("첫버전이라고 스펙 하향시키지마 이해햇어? 정석으로 가 경험적으로 가", "기술 개념 그림은 안넣는게 무슨말이지"). 첫 버전이라는 이유로 범위를 줄이지 않는다. 종류는 표준(UML, C4)과 실제 설계 자료가 쓰는 그림에서 뽑는다("정석", "경험적"의 뜻은 에이전트 해석이다). 에이전트가 고쳐 낸 추천은 열한 종류다. 구조가 넷(시스템 구조, 코드 구조, 데이터 모델, 배포 구조), 동작이 다섯(시퀀스, 흐름·분기, 상태, 시간축, 데이터 흐름), 요구가 하나(유스케이스), 개념이 하나(기술 개념 그림)다. 여덟에 없던 것의 근거. 유스케이스는 UML 글 원문이 든 네 그림 중 하나다(`wiki/summaries/svs-ood-object-oriented-design-uml-7.md`). 데이터 흐름은 pr-lens에 전용 렌더러가 있고(`references/pr-lens/packages/renderer/src/svg/dataflow.ts`, 파일 이름만 봤다) archify의 열 종류에도 있다. C4의 일곱 그림(Context, Container, Component, Code, System Landscape, Deployment, Dynamic)은 모두 열한 종류나 번호 단계에 들어간다(`references/c4-model-skill/skills/c4-model/SKILL.md:12-21`). 확인하지 않은 것. UML의 나머지 그림(State Machine, Deployment, Timing 등)과 DFD는 에이전트의 사전 지식이고 원문을 열지 않았다. `system-design-notes`의 `use-case-*.png`는 열지 않았다. 다시 묻기 전에 UML 그림 목록을 원문으로 확인한다.
     - 다음 질문(물었고 답 없음). "테스트가 충분한지 물을 때, 테스트가 없는 경우를 그림에 표시할까요?"다. 가는 표시하지 않고 채팅으로 말한다. 나는 테스트가 없는 전이나 분기 옆에 회색 글 `no test: <무엇>`을 붙인다(글자와 모양은 임시). 에이전트 추천은 나다. 근거는 둘이다. OpenAI 가이드는 Test 단계에서 사람이 맡는 것으로 테스트가 스펙의 경우를 덮는지와 엣지 케이스를 든다(`raw-articles/Building an AI-Native Engineering Team – Codex.md:157`). 정한 원칙은 사용자가 판단해야 하는 곳에만 표시한다는 것이다(질문 9). 그래서 테스트가 있는 곳이 아니라 없는 곳을 표시한다. 참고 레포 19곳의 문서를 grep했고 그림에 테스트 유무를 표시하는 곳은 없었다. 가까운 것은 visual-explainer의 `check="…"`(주장을 증명하는 테스트를 적는 칸, `plugins/visual-explainer/references/plans.md:102`) 하나다. 표시는 사용자가 테스트를 물을 때만 붙인다(에이전트 판단). 그림은 스냅샷 `session21-test-mark-v1`이다(지어낸 주문 상태 그림, 가·나 두 프레임). 캔버스 세션은 `5f9468`(`http://127.0.0.1:56554`)이다.
   - **재개하면 먼저(12-01 셋째 세션에 멈춤).** 사용자가 `pause safely 다음세셩에서 이어서 논의하자`로 멈췄다. 이 세션에 정한 것은 없다. 열린 질문은 하나다. "이 구조로 갈까요? 진입은 질문, 그림 종류는 여덟 개 템플릿, AI SDLC는 빠짐 검사표입니다."를 물었고 답을 받지 못했다. 내용과 근거는 "다음에 정할 내용"의 첫 항목에 있다. 재개하면 정한 것이 없다는 것과 이 질문을 먼저 짧게 말한다. 다시 묻기 전에 할 일은 셋이다. 첫째, 사람이 판단하는 것의 목록을 원문 클립까지 열어 확인한다. 이 세션에는 위키 페이지 셋(`concepts/risk-based-review-depth.md`, `summaries/ai-dlc.md`, `summaries/anthropic-ai-native-sdlc-playbook.md`)만 읽었고 그 원문 클립은 열지 않았다. 둘째, AI SDLC 단계마다 사람이 판단하는 것이 여덟 종류와 "어느 그림에나 얹는 것"으로 덮이는지 대조한다. 이 세션의 단계별 표는 에이전트 초안이고 테스트 단계의 그림 칸은 비어 있다. 셋째, 열지 않은 소프트웨어 엔지니어링 참고 레포(`references/system-design-notes`, `references/system-design-academy`, `references/awesome-system-design-resources`, `references/awesome-scalability`, `references/food-ordering-system`)를 연다. 이 세션에 조사표는 만들지 않았다. 조사 서브에이전트는 사용자가 시킬 때만 띄운다. 이 세션에 새로 연 레포(`references/c4-model-skill`, `references/engineering-handbook`, `references/clean-architecture-skills`)와 사용자의 pr-for-humans 플러그인을 `design-refs.txt`와 참고 표에 올릴지는 묻지 않았다. 캔버스 세션과 스냅샷은 "캔버스 그리기"의 "12-01 셋째 세션"에 있다. 사용자가 짚은 것은 "진행 방식"의 "12-01 셋째 세션에 사용자가 짚은 것"에 있다. 아래는 이전 기록이다.
   - **12-01에 두 번 멈춤(셋째 세션 전의 기록).** 둘째로 멈춘 곳은 질문 17이다. 사용자가 질문 17을 본 뒤 답하지 않고 `이 질문부터 다시이어하게 pause safely`로 멈췄다. 이유는 말하지 않았다. 다시 묻기 전에 할 일이 하나 있다. 상황 23개가 다섯 종류(구조, 시퀀스, 흐름·분기, 상태, 데이터 모델)에 각각 어떻게 들어가는지 상황 문서(`plugin/skills/archdraw/references/situations/`)를 열어 대조하고, 어디에도 안 들어가는 상황과 사라지는 "필수 요소"를 표로 보인다. 질문 17에서 에이전트가 이 대조를 하지 않았다고 말했다. 아래는 첫째로 멈출 때의 기록이다. 사용자가 `지금 질문한 부분부터 다시하도록 pause safely`로 멈췄다. 같은 날 `/grill-with-docs`로 재개했다. 사용자 지시는 "하나씩 진행하자 뭐가 안건인지 우리 플러그인의 의도와 목표와 해결하려는 문제에 맞게 그리고 참고 레포들과 아티클도 참고해서 추천 방향에 근거나 존재하는 출처를 제시해"다. 질문은 "안건, 목표와의 관계, 참고 자료가 하는 방식(파일:줄 링크), 추천" 순서로 썼고 질문 12는 바로 답을 받았다. `GLOSSARY.md`는 고치지 않았다. 다시 멈추면, 재개할 때 정한 것과 정하지 않은 것을 먼저 짧게 말하고 열린 질문(지금은 질문 17, "다음에 정할 내용"의 첫 항목. 그림 없이 표로 물었다)을 같은 말로 다시 묻는다. 12-01에 닫은 것은 여덟이다(질문 9~16). 후보는 모두 닫혔고 "다음에 정할 내용"을 위에서부터 하나씩 묻는다. 재개하면 캔버스 세션을 띄우고 스냅샷 `session19-new-topic-v1`을 올린다. 스크린샷에서 Excalidraw 도구 막대가 그림 위쪽을 가리면 `POST /api/viewport`에 `"viewportZoomFactor": 0.75`를 같이 보낸다(방법은 "캔버스 그리기"의 "12-01 실행"). 아래 "11-29 둘째 세션에 멈춤"부터는 이전 기록이다.
   - **11-29 둘째 세션에 멈춤, 셋째 세션에도 같은 곳에서 멈춤.** 사용자가 `pause safely, 질문 9부터 다시`로 멈췄다. 질문 9는 12-01에 닫혔다.
     - 12-01 세션. 질문 9를 가로 닫았다(사용자의 말은 "추천대로 다음"). 실행으로 확인한 것은 그림에 표시하지 않는다. 사용자가 물으면 채팅으로 답하고, PR에는 본문에 적는다. 사용자가 받아들인 근거는 목표에서 나온 것이다. 표시는 사용자의 눈을 끄는 장치이므로 사용자가 판단해야 하는 곳(`unknown`, `RISK`)에만 쓴다. 확인한 곳까지 표시하면 표시가 늘고 표시 없는 곳이 의심스러워 보인다(에이전트 추론). 질문을 처음 다시 보였을 때 사용자가 "아 질문이 머야? 우리 플러그인의 의도와 목표와 해결하려는 문제에 집중해"라고 했다. 질문은 한 문장으로 먼저 쓰고, 목표(사용자가 어디를 봐야 하는지)에서 시작해 설명한다. 상황 보고도 두 번 줄였다("아 장황해").
     - 질문 10(닫힘, 12-01, 다). 후보 마의 나머지 절반이다. 에이전트가 설명하려고 지어낸 값(예: "10분 장애 시 약 600건 대기")을 그림에 표시할지다. 가는 표시하지 않고 채팅으로만 말한다. 나는 그 값 앞에 회색 글 `example:`을 붙인다(모양은 `unknown:`에 맞춘 임시). 에이전트 추천은 나다. 근거는 질문 9와 같은 원칙이다. 지어낸 값은 사용자가 사실로 믿으면 안 되는 곳이라 표시가 필요하다. 선례는 archify다. 시간을 다루는 그림 둘(Timeline, Waterfall)에서 기록에서 온 값이 아니면 `meta.evidence: "illustrative"`를 반드시 적고, 그림 왼쪽 위에 배지로 그린다(`archify/references/authoring-contract.md:468-471,488-490`, `renderers/timeline/README.md:38-39`, `renderers/waterfall/README.md:29-30`, 커밋 `e3784882`, 에이전트가 이 줄들을 직접 읽었다). 다른 점은 archify의 배지는 그림 전체에 하나이고 값마다 붙이지 않는다는 것이다. visual-explainer의 `evidence="guess"`는 코드에서 확인하지 못한 주장이라 `unknown` 쪽이고 이 질문의 선례가 아니다(`plans.md:101`). 그림은 스냅샷 `session19-example-value-v1`이다. 사용자가 셋째 안을 냈다("예시는 전용 그림으로 새로 해야하나 아니면 그림에 붙여야하나 예시용 그림이 아닌데 예시까지 접목하면 별로같기도 하고 애매하네"). 에이전트가 추천을 다로 바꿨다. 다는 구조 그림에 지어낸 값을 넣지 않고, 예시가 필요하면 그림을 따로 그려 그 그림 전체에 `example: <상황>` 한 줄을 붙인다. 근거는 구조 그림에 표시가 늘지 않는다는 것과 archify가 같은 방식(그림 전체에 배지 하나)이라는 것이다. 약한 점은 그림이 하나 더 생긴다는 것이다. 다의 그림은 스냅샷 `session19-example-value-v2`다. 닫힘(12-01, 다. 사용자의 말은 "오케이 다음"). `example:` 글자와 자리는 임시이고 묻지 않았다. 스펙을 쓸 때 정한다. 후보 마는 모두 닫혔다. 질문 11(후보 바)도 12-01에 닫혔다(아래 "후보"의 "바"). 다음은 질문 12(후보 사, 아래 "후보"의 "사")이고 그 뒤는 아, 자다. 캔버스 세션은 `cd103d`(`http://127.0.0.1:52961`)이고 T3 브라우저 미리보기 탭으로 보였다(사용자가 폰에서 봤다. 스크린샷을 답에 같이 넣었다).
     - 셋째 세션(11-29). 상황 보고, 목표 되짚기, 참고 자료 설명, 위키 새 페이지 거르기, summarize-pr 추가를 했다(아래 "끝낸 일(11-29 셋째 세션)"). 새로 닫은 결정은 없다. 질문 9를 두 번 다시 보였고 사용자는 답하지 않고 `pause safely`로 멈췄다. 캔버스 세션 `c303f7`은 멈출 때 살아 있었고 질문 9의 두 그림(`session18-ran-mark-v1`과 같은 그림)이 떠 있었다. 보고는 결론 한 줄과 불릿 서너 개로 한다("진행 방식"의 "11-29 셋째 세션에 사용자가 짚은 것").
     - 닫은 것(여덟). 다섯은 "정한 것"의 "틀리면 피해가 큰 곳 표시"에 있다. 배지의 개수(중요한 것만 붙이고 나머지는 "그 밖"), 배지의 상한(3개), 그림에 붙일 곳이 없는 결정("그림에 없는 것"에 한 줄), "전부가 아님" 문구(두지 않는다), `RISK`를 고르는 기준(목록 + 에이전트 판단)이다. 셋은 아래 "후보"에 있다. 나(그린 시점만 적고 시킬 때만 대조), 다(사용자가 캔버스에 쓴 것·더한 것·지운 것의 규칙 넷), 라(기능으로 넣지 않고 채팅으로 답한다)다. "틀리면 피해가 큰 곳 표시"의 남은 질문은 없다.
     - 닫힘(12-01, 가. 위 "12-01 세션"). 아래는 닫기 전 기록이다. 질문 9, 후보 마다. 에이전트가 실제로 실행해서 확인한 것(예: `retry.test.ts`를 돌려 재시도 5회를 확인)을 그림에 표시할지다. 가는 표시하지 않고 물으면 채팅으로 답한다. 나는 그 요소 옆에 회색 글 `ran: retry.test.ts`를 붙인다(글자 모양은 에이전트가 지은 예시). 에이전트 추천은 가였다. 근거는 "확인하지 못한 곳만 `unknown`으로 표시한다"는 정한 원칙과 표시 종류가 늘지 않는다는 것이다. 반대쪽 근거는 visual-explainer의 `check="…"`다(주장을 증명하는 테스트를 적는 칸, `plugins/visual-explainer/references/plans.md:100`). 그림은 스냅샷 `session18-ran-mark-v1`이다. 사용자는 답하지 않고 멈췄다. 이유는 말하지 않았다.
     - 12-01에 질문 10으로 물었다(위 "질문 10"). 아래는 묻기 전 기록이다. 후보 마의 나머지 절반인 "설명용 가정"(설명하려고 지어낸 값)의 표시다. archify는 지어낸 기록에 `meta.evidence: "illustrative"`를 붙인다(`archify/references/repository-authoring.md:89`, grep으로 나온 줄만 봤다). 질문 9가 닫힌 뒤 묻는다.
     - 그 뒤의 순서. 후보 바, 사, 아, 자. 그다음 "다음에 정할 내용".
     - 진행 방식. `/grill-with-docs`로 진행했고 사용자 지시는 "하나씩 진행하자. 그리고 너무장황해"다. 질문마다 캔버스에 두 안을 그렸다. 바로 통한 형식은 질문 8을 다시 물을 때 쓴 것이다. 상황을 두세 문장으로 쓰고, "두 그림은 한 곳만 다릅니다. 왼쪽(가) / 오른쪽(나)"로 보이고, 추천을 한 줄로 쓴다. 18곳 조사 서브에이전트는 띄우지 않았다. `GLOSSARY.md`는 고치지 않았다. 사용자가 짚은 것은 "진행 방식"의 "11-29 둘째 세션에 사용자가 짚은 것"에 있다.
     - 캔버스. 세션 `c303f7`(`http://127.0.0.1:58919`)이 멈출 때 살아 있었다. 스냅샷은 일곱이다. `session18-badge-limit-v1`, `-no-place-decision-v1`, `-not-exhaustive-note-v1`, `-stale-drawing-v1`, `-keep-user-edits-v1`, `-wrap-up-list-v1`, `-ran-mark-v1`이다. 예시는 `session17-badge-count-v1`의 "나" 그림을 스크립트로 바꿔 `POST /api/elements/batch`로 그렸다. 화살표는 스냅샷의 `start`·`end`·`points`를 그대로 보낸다. `startElementId`·`endElementId`만 보내면 화살표가 짧게 깨진다(이번 세션 실행). 다크 모드는 그리지 않았다.
   - **11-29 첫째 세션의 기록.** 사용자가 "이건 고민이 드네 다음세션에서 다시하자 참고 레포나 아티클도 다시 확인해보고"라고 하고 멈췄다. 11-29에 닫은 것은 하나다. 배지의 색이다(종류마다 색, "정한 것"의 "배지의 색"). 답을 받지 못한 질문도 하나다. 배지 개수다.
     - 닫힘(11-29 둘째 세션, 나. "정한 것"의 "배지의 개수"). 다음 질문은 "몇 개까지"다. 아래는 닫기 전 기록이다. 에이전트가 찾은 것이 많을 때 그림에 전부 붙일지(가), 중요한 몇 개만 붙이고 나머지는 목록 아래 "그 밖"에 위치 이름과 함께 적을지(나)다. 에이전트 추천은 나였다. 댄 근거는 visual-explainer `commands/plan-review.md:16` 하나다(큰 지적은 심각한 순으로 5개까지 올리고 작은 지적은 그 아래에 둔다). 약한 점은 배지가 없는 곳을 놓치기 쉽고, 어느 것이 중요한지를 에이전트가 고른다는 것이다. "몇 개까지"는 이 질문이 나로 닫히면 묻는다. 그림은 스냅샷 `session17-badge-count-v1`이다. 박스가 다섯이고, 가는 배지 8개, 나는 배지 3개와 "그 밖 5곳"이다.
     - 다시 묻기 전에 할 일(사용자 지시). 참고 레포와 아티클을 다시 확인한다. 11-29에 연 것은 다섯 곳이다. visual-explainer `commands/plan-review.md:10-20`, humanlayer-skills `plugins/visual-pr/skills/visual-pr/SKILL.md:26-32`(주의할 점 1~3개), diagram-design `SKILL.md:36-46`(강조 1~2곳, 노드가 9개를 넘으면 그림 둘)과 `type-story-map.md:15-32`(강조 최대 2개, 넘치면 그림을 나눈다 `:29`), 위키 `concepts/risk-based-review-depth.md:10-16,43-47`이다. 볼 것은 둘이다. 표시가 많을 때 각 레포가 무엇을 하는지(자르기, 아래로 내리기, 그림 나누기, 그대로 두기)와, 표시 없는 곳이 안전해 보이는 문제를 다루는 아티클이다. 그림을 나누는 안은 11-29에 선택지로 내지 않았다. 18곳 조사 서브에이전트는 띄우기 전에 범위를 한 줄로 말한다(에이전트 해석. 사용자가 11-19에 두 번 멈춘 적이 있다).
     - 경로 바로잡기. 이 문서가 `plugins/visual-pr/skills/visual-pr/SKILL.md`라고 적은 파일은 `references/humanlayer-skills` 아래에 있다. visual-explainer 아래가 아니다(11-29에 `fd`로 확인).
     - 그 뒤의 순서. "에이전트가 스스로 정한 것"의 답 없는 항목, "틀리면 피해가 큰 곳 표시"의 남은 질문, 후보 나부터 자까지다.
     - 11-29의 진행 방식. `/grill-with-docs`로 진행했고 사용자 지시는 "하나씩 그릴해보자"다. 질문은 한 번에 하나였다. `GLOSSARY.md`는 고치지 않았다. 사용자가 짚은 것은 "진행 방식"의 "11-29에 사용자가 짚은 것"에 있다.
     - 11-29의 캔버스. 세션 `c303f7`(`http://127.0.0.1:58919`)이 11-28부터 살아 있었고 멈출 때도 살아 있었다. 스냅샷은 셋이다. `session17-before-badge-color`(11-28 그림의 사본), `session17-badge-color-v1`(배지 색 가·나), `session17-badge-count-v1`(배지 개수 가·나). MCP 도구 `batch_create_elements`로 그렸고 스크린샷에서 겹침과 잘림이 없었다. 다크 모드는 그리지 않았다.
   - **11-28의 기록.** 사용자가 `pause safely`로 멈췄다. 11-28에 닫은 것은 넷이다. 결함 배지의 글자 `DEFECT`, 스스로 정한 것의 배지 글자 `AGENT` 확정, 범례의 모양(그림 아래 가로 한 줄, 넘치면 둘째 줄), 범례를 도구가 만든다. 넷 다 "정한 것"의 "틀리면 피해가 큰 곳 표시"에 있다. 다음 질문은 아래 목록의 4번 난잡함이고 아직 묻지 않았다. 묻기 전에 "정한 것"의 표시 규칙을 읽고 그 표시로 캔버스에 그린다(확인 못 한 관계는 실선과 회색 글 `unknown: ...`이다. 점선이 아니다). 그 뒤는 "에이전트가 스스로 정한 것"의 답 없는 항목, "틀리면 피해가 큰 곳 표시"의 남은 질문, 후보 나부터 자까지다.
     - 11-28에 사용자가 짚은 것. 다시 하지 않는다. 괄호는 사용자의 말이다.
       - 동작을 묻는 질문(범례를 누가 만드나)을 글로만 길게 물었다("질문 4 이해안가", "머라는거야", "예시들어 이해안가"). 표와 선택지 셋, 컴포넌트를 주어로 한 번호 단계, 두 줄 요약이 모두 통하지 않았다. 캔버스에 "처음 / A / B" 세 장을 그리고 다른 곳 하나만 짚자 바로 답을 받았다. 동작을 묻는 질문도 처음부터 캔버스에 전후 그림으로 보이고, 선택지는 둘로 줄인다.
       - 참고 레포와 추천이 같은 쪽인데 "개수는 추천의 근거가 아니다"를 덧붙여 헷갈리게 했다("먼소리야? 가가 많네??"). 같은 쪽이면 그렇게만 말한다.
       - dev.fast whiteboard의 범례를 참고 레포 표에서 빠뜨렸다("화이트보드는 이런거없어?"). 문서 파일만 검색해서 타입 정의(`whiteboard.d.ts`)에 있는 것을 놓쳤다. 주 참고 세 레포는 문서, 타입 정의, 코드를 모두 검색한 뒤 "없음"이라고 말한다.
       - 예시에 현재 archdraw의 옛 규칙(점선 = 미확인)을 그렸다("점선은 왜 미확인이야? 이유가잇엇나"). "정한 것"의 "틀리면 피해가 큰 곳 표시" 끝 항목에 적었다.
     - 11-28의 진행 방식. `/grill-with-docs`로 진행했다. 사용자 지시는 "질문은 한번에 하나, 참고 레포들은 어떻게하는지, 추천방향과 근거(레포나 아티클이나 출처잇으면 출처도)"다. 18곳 조사 서브에이전트는 띄우지 않았다. 질문마다 이 문서가 그 주제에 적어 둔 파일과 `legend` 같은 낱말 검색으로 나온 파일을 직접 열었다. `GLOSSARY.md`는 고치지 않았다("기존 문서 정리 시점").
     - 11-28의 캔버스. 세션 `c303f7`(`http://127.0.0.1:58919`)이 멈출 때 살아 있었다. 끝나면 사라진다. 스냅샷은 둘이다. `session16-legend-shape-v1`(범례 모양 가·나·다)과 `session16-legend-who-v1`(범례를 누가 만드나, 처음·A·B). 둘 다 옛 점선 규칙이 그려져 있다.
   - **11-19 넷째 세션의 기록.** 사용자가 "이런 용어 다음세션에서 확정해보자"라고 하고 멈췄다. 재개하면 지난 세션에 정한 것과 정하지 않은 것을 먼저 말한다. 그다음 아래 순서로 하나씩 묻는다. 앞 질문이 닫히기 전에는 다음 질문을 꺼내지 않는다.
     1. 배지 용어. 결함 배지는 11-28에 `DEFECT`로 닫혔다("정한 것"의 "결함 배지의 글자"). `RISK`는 사용자가 고른 말이라 정한 것으로 본다. `AGENT`도 11-28에 확정했다. 2번 범례의 모양(가로 한 줄)과 3번 범례를 누가 만드나(도구)도 11-28에 닫혔다. 남은 것은 4번 난잡함이다. 캔버스 세션 `c303f7`(`http://127.0.0.1:58919`)은 끝나면 사라진다. 아래는 닫기 전 기록이다. 결함 배지의 글자를 `ISSUE`에서 `DEFECT`로 바꿀지 물었고 답을 받지 못했다. 사용자가 먼저 "결함을 이슈로 표기해도 되냐고 잘 맞는 용어냐고"라고 물었다. `ISSUE`가 안 맞는 이유는 둘이다. 이 프로젝트의 "이슈"는 `.scratch/<기능>/issues/`의 구현 티켓이고 GitHub 이슈와도 같은 말이다. 뜻이 넓어 `RISK`와 구분이 약하다. 후보는 `DEFECT`(에이전트 추천, 이 문서의 "결함"과 같은 말이고 `RISK`와 대비된다, 에이전트 추론), `FINDING`(visual-explainer `commands/plan-review.md:15-16`과 pr-lens `packages/cli/src/prompt.ts:15`가 쓰는 말, `RISK`까지 포함하는 것처럼 읽힌다), `BUG`(빨리 읽히지만 계획의 결함은 버그가 아니다)다. `GLOSSARY.md`에는 이슈·결함·위험에 해당하는 용어가 없다(grep). `RISK`도 같이 본다. 사용자가 `RISK`와 `ISSUE`의 차이를 헷갈려 했다. visual-explainer는 찾은 결함을 "Risks" 표에 넣는다(`commands/diff-review.md:19-21`). `AGENT` 글자도 임시다. 사용자의 "이런 용어"는 배지 글자 전체를 가리킨다고 봤다(에이전트 해석).
     2. 범례의 모양. 아래 "셋째 세션의 기록" 2번이다.
     3. 범례를 누가 만드나. 아래 "셋째 세션의 기록" 3번이다.
     4. 난잡함. 사용자가 배지 넷이 붙은 예시를 보고 "쫌 그림이 난잡해보이긴하네 하... 이게 최선인가"라고 했다. 줄이는 방법은 둘이고 둘 다 묻지 않았다. 표시 개수 제한(이미 "답 없음"에 있다. visual-explainer는 지적 최대 5개 `commands/plan-review.md:16`, visual-pr는 1~3개 `SKILL.md:30`, diagram-design은 강조 최대 2개 `type-story-map.md:28`)과 배지 색(세 종류에 색을 따로 줄지, 한 색에 단어로만 구분할지)이다. 에이전트는 개수 제한의 효과가 가장 크다고 봤다(에이전트 추론). 배지 색은 11-29에 닫혔다(종류마다 색, "정한 것"의 "배지의 색"). 남은 것은 개수 제한이다.
     - 넷째 세션에 닫은 것. 결함 지적도 같은 목록에 배지로 적는다. 피해가 큰 곳은 원 글자 대신 `RISK` 배지를 쓴다. 글자는 종류와 관계없이 전체에 한 줄로 매긴다. 셋 다 "정한 것"의 "틀리면 피해가 큰 곳 표시"에 있다.
     - 캔버스. 세션 `9de124`(`http://127.0.0.1:49814`)가 멈출 때 살아 있었다. 끝나면 사라진다. 넷째 세션의 스냅샷은 넷이다. `session15-defect-finding-v1`(결함을 채팅으로만 / 같은 목록에 배지로), `-defect-finding-v2`(같은 두 안에 참고 레포 네 곳의 방식을 같은 예시로 옮긴 그림), `session15-numbering-v1`(숫자, 종류별 / 전체), `-numbering-v2`(글자, 종류별 / 전체. 마지막 그림). `session15-before-defect-finding`은 셋째 세션 그림의 사본이다. 다크 모드는 그리지 않았다.
   - **셋째 세션의 기록(11-19).** 사용자가 "내가 질문 대답안햇는데 왜 자꾸 질문이 바껴?"라고 하고 멈췄다. 답을 못 받은 질문이 셋 쌓였다. 1번은 넷째 세션에 닫혔고, 2번과 3번은 위 목록으로 옮겼다.
     1. 닫힘(11-19 넷째 세션, 사용자의 말은 "일단 이건 오케이"). 결함 지적도 같은 목록에 배지로 적는다. 결정은 "정한 것"의 "틀리면 피해가 큰 곳 표시"에 있다. 아래는 닫기 전 기록이다. 사용자가 Q2에 가(채팅으로만)를 고른 뒤 다시 열었다("채팅으로만 하는것도 좀 별로같네 통일성도 없을거같고"). 에이전트는 아직 다시 묻지 않았다. 에이전트 추천이 바뀌었다. `AGENT`처럼 종류 배지(예: `ISSUE · C`)를 붙이면 "확인할 곳"과 "고칠 것"이 섞이는 문제가 줄어든다(에이전트 추론). 선택지는 채팅으로만(pr-lens `packages/cli/src/prompt.ts:15`)과 같은 목록에 배지로(visual-explainer `commands/plan-review.md:15-16`)다. 묻기 전에 두 안을 캔버스에 그린다.
     2. 범례의 모양. 그림 아래 한 줄에 견본과 한두 단어를 두고 그림에 쓴 표시만 싣는 안을 물었고 답을 받지 못했다. 근거와 그림은 "정한 것"의 "틀리면 피해가 큰 곳 표시" 끝 항목과 스냅샷 `session14-own-decision-shape-v1`의 "나" 그림에 있다.
     3. 범례를 누가 만드나. 에이전트가 그리는 안(지금 방식)과 도구가 그림에 쓴 표시를 찾아 정해진 모양으로 만드는 안(archify `archify/references/authoring-contract.md:42-50`)을 물었고 답을 받지 못했다. 에이전트 추천은 도구다.
     - 그 뒤의 순서. "에이전트가 스스로 정한 것"의 답 없는 항목, ⑨의 남은 질문, 후보 나부터 자까지.
     - 캔버스. 세션은 끝나면 사라진다. 스냅샷은 넷이다. `session14-own-decision-how-v1`(찾는 방법 설명), `-yesno-v1`(표시 있음과 없음), `-design-v1`(설계할 때 예시), `-shape-v1`(표시 모양 가·나·다, "나"만 범례를 견본 줄로 고침). 이번에는 MCP 도구 `batch_create_elements`로 그렸다.
     - 닫힘(11-19 셋째 세션). Q2 "결함 지적도 ⑨의 목록에 넣을지"에 사용자가 가(이유만 적고 결함은 채팅으로)를 골랐다. 결정은 "정한 것"의 "틀리면 피해가 큰 곳 표시"에 있다. visual-explainer의 실제 경로는 `plugins/visual-explainer/commands/plan-review.md`다.
     - 질문 형식(11-19 셋째 세션 사용자 지시). 질문마다 요지, 안건, 문제, 예시를 먼저 쓰고 선택지와 추천을 낸다. 사용자가 요구하면 선택지를 캔버스에 그린다. 이 형식으로 물은 Q2는 바로 답을 받았다.
     - 이번 세션은 `/grill-with-docs`로 진행했다. 사용자 지시는 "하나씩 진행하자. 질문은 한 번에 하나"다. grilling 스킬의 "한 라운드에 여러 질문"은 따르지 않는다. domain-modeling 스킬의 `GLOSSARY.md` 즉시 수정도 따르지 않는다("기존 문서 정리 시점").
     - 캔버스 예시는 스냅샷 `session13-q1-risk-marking-v3`에 있다. 그린 스크립트는 세션 임시 폴더에 있어 남지 않는다.
   - 끝낸 일(11-29 셋째 세션). summarize-pr(`references/mellamopablo-skills`)를 "필요한 부분을 보완할 레포" 표와 `design-refs.txt`에 더했다. 에이전트 추천에 사용자가 "더해"로 답했다. 조사 대상은 19곳이 됐다. 조사표 네 개에 행을 채웠고 네 개 모두 `check-survey.mjs`를 통과한다. 에이전트가 `SKILL.md` 전체를 직접 읽었다. 닫은 결정을 바꿀 근거는 나오지 않았다(에이전트 판단). "스스로 정한 것의 배지 글자"의 "이것에 배지를 붙이는 참고 레포는 없다"는 그대로 맞다. summarize-pr의 "Implicit" 라벨은 그림이 아니라 글 카드에 붙는다. 후보 아(그린 뒤 검수)를 물을 때 `scripts/render-charts.mjs`를 같이 읽는다.
     - 같은 날 위키의 11-16 이후 새 페이지 100쪽을 제목과 색인으로 걸렀고 15쪽은 앞부분을 읽었다. 표에 넣지 않은 후보는 셋이다. reverse-spec-flow(`references/sample-reverse-spec-flow`, 확인 못 한 곳을 `UNKNOWN[partial]`처럼 종류로 나누고 partial에는 확인한 범위를 적는다, `dev/host-adapter-plan.md:216`, 질문 9와 후보 마를 물을 때 본다), Warp Merge Risk(민감 경로에 개인정보·의존성·인프라가 있다, `raw-articles/Merge Risk assess risk before you merge.md:20`, 벤더 소개 글), Doraisamy의 글(`wiki/summaries/developers-into-architects.md`, 기능만 주문하면 성능과 데이터 구조 결정도 에이전트가 정한다, 의견과 사례 하나)이다. 셋 다 grep으로 나온 줄과 위키 앞부분만 봤다. 시스템 디자인 그림 샘플로 쓸 새 자료는 찾지 못했다.
   - 끝낸 일(11-15). 참고 자료를 최신화했다. 위키의 11-07 이후 새 페이지를 걸러 4개를 "문제와 목표를 이해할 위키"에 더했고, lavish-axi와 plannotator를 "피드백 왕복"에 읽을 때와 함께 적었고, 참고 레포 11개를 갱신했다("조사 근거").
   - 끝낸 일(11-19). Sketchy(`references/sketchy`)를 "필요한 부분을 보완할 레포" 표와 `design-refs.txt`에 더했다. 에이전트 추천에 사용자가 "저건 너 추천대로"로 답했다. 조사 대상은 18곳이 됐다. 11-19 전에 만든 조사표 네 개(`surveys/2026-11-14-*`, `2026-11-17-risk-marking.md`)에는 사용자 지시("한번 체크해")로 sketchy 행을 채웠다. 에이전트가 직접 읽었고 네 개 모두 `check-survey.mjs`를 통과한다. Sketchy는 변경 표시, 계약 블록, 위험 표시가 없다. 색은 고정 팔레트에 강조 하나이고 글씨는 손글씨 Kalam 하나다. 닫은 결정 네 개를 바꿀 근거는 나오지 않았다(에이전트 판단). 그림 종류별 색을 정할 때(①) 볼 것이 둘 있다. 렌더러가 팔레트를 고정해 장면이 색을 넣지 못하게 한 것(`viewer/src/palette.ts:3-7`)과 단계 강조에만 쓰는 빨간 펜(`viewer/src/steps.ts:9-10`)이다. 후보 아와 사를 물을 때 Sketchy의 그린 뒤 검사와 `step` 줄을 같이 읽는다.
   - 끝낸 일(11-17). 판단하지 않았던 위키 페이지 10개를 서브에이전트가 읽어 후보를 냈다. 에이전트가 인용 줄을 다시 열어 확인했다. 후보가 없는 페이지는 `language-lawyer-to-gestalt-unclebob`, `writing-as-thinking-tool-murat`, `svs-frontend-figma`, `claude-sheets-whiteboards-connectors`다.
   - 후보. 가는 닫혔다. 나머지는 묻지 않았다.
     - 가. 닫힘(11-17). 위험한 곳(틀리면 피해가 큰 곳)을 그림에도 표시한다. 결정은 "정한 것"의 "틀리면 피해가 큰 곳 표시"에 있다. 조사표는 `surveys/2026-11-17-risk-marking.md`다.
       - 에이전트 메모(묻지 않음). 목표에 맞는지 볼 때 걸리는 점이다. 그림은 PR 자료로 채팅 밖에 나가는데 채팅 제안은 같이 가지 않는다(⑧). archify와 pr-lens는 그림이 위험을 말하지 못하게 일부러 막는다. diagram-design은 강조를 1~2개로 제한한다. 위험 판정이 틀리면 표시 없는 곳이 안전해 보인다(`wiki/concepts/risk-based-review-depth.md:45`). 변경 3색은 변경에만 쓰기로 했다.
     - 나. 닫힘(11-29 둘째 세션, 사용자의 말은 "추천대로 다음"). 그림에 그린 시점(날짜와 커밋)만 적는다. 사용자가 시킬 때만 지금 코드와 대조해 달라진 곳을 알린다. 선례는 archify(근거를 커밋 하나에 고정한다, `README.md:88`)와 elephant-goldfish-model(사용자가 시킬 때 설계 문서와 코드를 대조해 다른 곳만 보고한다, `distributions/claude/skills/egm-drift-report/SKILL.md:16-41`)이다. 기각한 안은 다시 열 때마다 자동으로 대조하기다(가까운 선례는 Understand-Anything의 커밋마다 자동 갱신, `README.md:331`). 약한 점은 사용자가 날짜를 보고 낡았다고 스스로 알아채야 한다는 것이다. 달라진 곳을 그림에 어떻게 보일지는 묻지 않았다. 그림은 스냅샷 `session18-stale-drawing-v1`이다. 아래는 닫기 전 기록이다. 낡은 그림 알림. 예전에 그린 그림을 다시 열면 지금 코드와 대조해 달라진 곳을 알린다. `wiki/summaries/elephant-goldfish-model.md:26,78`, `wiki/comparisons/code-understanding-tools.md:24`(다른 도구의 구현 사실, 위키가 읽음).
     - 다. 닫힘(11-29 둘째 세션, 사용자의 말은 "ㅇㅋㅇㅋ 다음"). 규칙은 넷이다. 사용자가 캔버스에 쓰거나 더하거나 지운 것은 에이전트가 모두 읽는다. 뜻이 분명하면 그림에 반영한다(예: "실패 요청 보관 필요?"라고 쓰면 답하고, 필요하면 보관 큐를 변경안으로 그린다). 뜻이 애매하면 한 줄로 묻는다(예: "알림 서비스를 지우셨는데, 설계에서 빼자는 건가요?"). 어느 경우든 묻지 않고 되돌리지 않는다. 소통(메모)과 직접 고친 것을 모양으로 나누지 않는다. 사용자가 손글씨나 텍스트 박스로도 쓸 수 있다고 짚었다. "피드백 왕복"의 "캔버스를 직접 고친 뜻 읽기"(뜻이 바뀔 수 있는 수정은 한 줄로 묻는다)에 지우기와 더하기를 넣은 것이다. 선례는 pr-lens다. 사람이 고친 것을 따로 저장해 그림을 다시 만들어도 남게 한다(`README.md:314`, `packages/agent-skill/manual.md:404`). 위키는 사람이 고친 부분을 다음 생성이 덮어쓰는 것과 지운 것이 돌아오는 것을 실패로 꼽는다(`wiki/concepts/human-authored-content-contracts.md:14,47`, 글에 대한 내용이고 그림에 옮긴 것은 에이전트 추론). 기각한 안은 에이전트가 코드에 맞춰 다시 그리기다(OpenKB는 다시 만들면 손으로 고친 것을 덮어쓴다, `llm-wiki/raw/repos/OpenKB/README.md:187`). 에이전트의 처음 추천(그대로 두고 채팅에 한 줄로 알린다)은 사용자가 "소통을 하면 반영한 그림을 그려주는 게 낫지 않아?"라고 해서 바꿨다. 반영한 뒤 사용자의 메모를 지울지는 묻지 않았다. 그림은 스냅샷 `session18-keep-user-edits-v1`이다(가 그림은 에이전트가 메모를 읽지 않은 것으로 잘못 그렸다). 아래는 닫기 전 기록이다. 사람이 그린 것 보존. 사용자가 직접 그리거나 지운 요소를 에이전트가 다시 그릴 때 묻지 않고 되살리거나 덮어쓰지 않는다. `wiki/concepts/human-authored-content-contracts.md:14,33,47`. 그림에 옮긴 것은 에이전트 추론이다.
     - 라. 닫힘(11-29 둘째 세션, 사용자의 말은 "ㅇㅋㅇㅋ 다음"). 기능으로 넣지 않는다. 대화에서 정한 것과 남은 질문은 사용자가 시키면 에이전트가 채팅으로 답한다. 그림에는 적지 않는다. 사용자가 "그림에 적어"라고 하면 적는다. 근거는 셋이다. 시킨 직후의 답은 채팅에 묻히지 않는다. PR과 스펙에는 본문이 있고 정한 내용은 본문에 쓰는 편이 고치고 찾기 쉽다(에이전트 판단). 그림 아래 글이 늘지 않는다. 기각한 안은 사용자가 시키면 그림 아래에 "정한 것"과 "남은 질문"을 적는 것이다(에이전트의 처음 추천. 선례는 dev.fast whiteboard `packages/review/instructions/authoring.md:34`와 archify `archify/references/explainer-authoring.md:220`). 사용자가 "애매하네 이걸 그림에 넣어야 할지 그냥 모델이 대답하게 할지"라고 했고 에이전트가 추천을 바꿨다. 그림은 스냅샷 `session18-wrap-up-list-v1`이다. 아래는 닫기 전 기록이다. 대화 끝 정리. 짚은 오류, 내린 선택, 남은 질문을 정리해 스펙이나 PR로 넘긴다. `wiki/comparisons/code-understanding-tools.md:31`(위키 해석).
     - 마. 닫힘(12-01). 질문 9는 실행으로 확인한 것을 그림에 표시하지 않는다. 질문 10은 지어낸 값을 구조 그림에 넣지 않고 예시 그림을 따로 그린다("재개하면 먼저"의 "12-01 세션"과 "질문 10"). 아래는 닫기 전 기록이다. 실행으로 확인한 결과 구분. 이 문서 70행은 코드의 사실, 변경안, 가정, 실행 결과를 구분한다고 쓰는데 정한 것은 `unknown` 표시뿐이다. 새 후보가 아니라 목록에서 빠진 문장이다.
     - 바. 닫힘(12-01, 질문 11, 가. 사용자의 말은 "오케이 추천대로 다음"). 고친 곳을 캔버스에 따로 표시하지 않고 채팅으로만 알린다. 아래는 닫기 전 기록이다. 사용자가 고쳐 달라고 한 뒤 에이전트가 그림을 고치면, 고친 곳을 캔버스에도 표시할지다. 가는 채팅으로만 알린다(이미 정한 "피드백 왕복"의 "고친 뒤 알리기"). 나는 고친 요소에 파란 테두리도 두른다(모양은 에이전트가 지은 예시). 에이전트 추천은 가다. 근거는 셋이다. 사용자가 방금 시킨 수정이라 어디를 볼지 안다. 채팅 한 줄이 고친 것과 안 고친 것을 이름으로 알린다. 테두리는 변경 표시 색(코드가 바뀌는 곳) 옆에 뜻이 다른 표시를 하나 더 만들고, 다음에 지워야 한다(에이전트 추론). 약한 점은 그림이 크거나 고친 곳이 많으면 찾기 어렵다는 것이다. 원문은 Claude Sheets의 한 문장이다("outlining each new edit so you can track changes", `raw-articles/Claude Whiteboards, Claude Sheets, and Claude Data.md:23`, 벤더 소개 글이고 스프레드시트 얘기다. 에이전트가 이 줄을 직접 읽었다). 그림은 스냅샷 `session19-edit-mark-v1`이다. 아래는 묻기 전 기록이다. 고친 곳 캔버스 표시. 근거가 Claude Sheets의 벤더 설명 하나다(`wiki/summaries/claude-whiteboards-sheets-data-announcement.md:14`).
     - 사. 닫힘(12-01 재개 뒤, 질문 12, 나. 사용자의 말은 "추천대로 다음"). 동작을 묻는 질문에는 화살표 이름 앞에 번호를 붙이고 그림 아래에 단계 설명을 번호 순으로 적는다. 구조만 묻는 그림에는 번호를 붙이지 않는다. 번호 모양은 임시다. 아래는 닫기 전 기록이다. 사용자가 동작을 물을 때("결제가 실패하면 어떻게 돼?") 단계 번호와 단계 설명을 그림에 적을지다. 가는 그림에 순서를 적지 않고 단계는 채팅으로만 설명한다. 나는 화살표 이름 앞에 번호를 붙이고(`1. POST /payments`) 그림 아래에 단계 설명을 번호 순으로 적는다. 에이전트 추천은 나다. 근거는 화살표만으로는 순서를 알 수 없다는 것, 채팅의 설명은 그림과 떨어져 있고 PR에 같이 가지 않는다는 것, 읽은 참고 세 곳이 모두 단계를 그림에 잇는다는 것이다. system-design-101은 그림에 번호를 적고 그림 아래에 "Step 3 - ..." 목록을 둔다(`data/guides/how-does-a-typical-push-notification-system-work.md:22-28`). archify는 설명 페이지에서 단계 목록을 그림 옆에 두고 단계마다 그림의 해당 부분을 밝힌다(`archify/references/explainer-authoring.md:82`). Sketchy는 흐름 그림에 단계 3~7개를 두고 단계마다 관련 요소를 강조한다(`src/patterns.ts:15,24`). archify와 Sketchy는 단계를 하나씩 넘겨 보는 화면이고 Excalidraw 캔버스에는 그 기능이 없어서, 고정된 그림인 system-design-101의 방식을 옮겼다(에이전트 판단). 세 곳 모두 에이전트가 이 줄들을 직접 읽었다. 반대쪽 근거는 pstack `teach`다. 움직이는 부분이 셋 이상이면 그림 하나에 다 그리지 말고, 앞 그림을 다시 그리며 하나씩 더하는 짧은 연속 그림을 그리라고 한다. 한 번에 다 그린 그림은 참고 자료이지 가르침이 아니라고 쓴다(`~/.claude/plugins/cache/cursor-plugins/pstack/0.15.50/skills/teach/SKILL.md:19`, 12-01 재개 뒤 에이전트가 이 문단을 직접 읽었다). 선택지로 내지 않은 이유는 그림 수가 단계 수만큼 늘고, 사용자가 자기 프로젝트의 동작을 빨리 파악하는 장면에는 그림 하나가 더 맞다고 봤기 때문이다(에이전트 판단). 위키 색인을 낱말(단계별, walkthrough, step)로 검색했고 이 주제를 직접 다루는 글은 찾지 못했다. 약한 점은 그림에 글이 늘어난다는 것이다. 그래서 동작을 묻는 질문에만 쓴다. 묻지 않은 것. 번호 모양이 계약의 원 번호(`① POST /payments`, "계약"의 "자리")와 겹친다. 예시는 `1.`로 그렸다. 그림은 스냅샷 `session19-steps-v1`이다. 아래는 묻기 전 기록이다. 단계별 설명. 그림을 단계로 나눠 설명과 잇는다. 8개 목록에 없다는 것은 문서 대조 결과이고, 빠진 기능으로 볼지는 에이전트 판단이다(아래 "끝낸 확인").
     - 아. 닫힘(12-01 재개 뒤, 질문 13, 나. 사용자의 말은 "ㅇㅇ 다음"). 도구가 그릴 때마다 겹침과 잘림을 찾아 에이전트에게 알린다. 에이전트는 고친 뒤, 사용자에게 보여 주기 전에 그림을 한 번 본다. 그때 보는 것은 그림이 이해되는지다. 순서는 사용자가 냈다("나를 먼저하고 가를 하면?"). 사용자가 "너무 무거워지나??"라고 물었고, 도구 검사는 그리기 응답에 같이 와서 추가 단계가 없고 모델이 보는 횟수는 지금 규칙(그리거나 고칠 때마다)보다 줄어든다고 답했다(에이전트 추론, 재지 않았다). 사용자가 짚은 것. 보고가 길었다("장황해 다시보고해"). "나, 가"만 쓰니 뜻이 전해지지 않았다("나 가 머야? 예시들어봐"). 참고를 이름만 나열했다("방향별 참고 도구들 이름으로 설명해"). 선택지는 기호 대신 내용으로 부르고(모델이 찾는다, 도구가 찾는다), 예시는 컴포넌트를 주어로 한 번호 단계로 쓰고, 참고는 방향별로 도구 이름과 그 도구가 하는 일을 한 줄씩 쓴다. 아래는 닫기 전 기록이다. 그림의 겹침과 잘림을 누가 찾느냐다. 가는 지금처럼 스킬의 글 규칙만 둔다(그린 뒤 스크린샷을 보고 고치라는 규칙, `plugin/skills/archdraw/SKILL.md:194-197`). 나는 도구가 그릴 때마다 겹침과 잘림을 찾아 응답에 적고, 에이전트가 고친 뒤 사용자에게 보인다. 스크린샷을 보는 규칙은 나에서도 남긴다. 그림이 이해되는지는 도구가 계산하지 못하기 때문이다. 에이전트 추천은 나다. 근거는 다섯이다. 글 규칙이 이미 있는데도 11-17에 에이전트가 가려진 화살표를 보고 넘어갔다. 사용자의 전역 지침은 실수를 막을 때 코드 구조를 먼저 고치고 글 규칙은 판단이 필요한 것에만 쓰라고 한다(`~/.codex/AGENTS.md`의 "When an instruction file and the code disagree" 셋째 항목). Sketchy는 서버가 글자 겹침과 캔버스 밖으로 나간 도형을 계산해 그리기 응답에 "Sketchy noticed: …"로 붙이고 설명 전에 고치게 한다(`src/figures/draw.ts:1207-1232`, `src/server.ts:137-143`, `src/patterns.ts:97`). summarize-pr는 스크립트가 겹친 이름표와 박스보다 넓은 글을 출력하고 하나라도 있으면 실패로 끝난다. 스킬은 모두 고치고 다시 돌린 뒤 PNG를 읽으라고 한다(`skills/summarize-pr/scripts/render-charts.mjs:3-4`, `SKILL.md:31`). Claude Whiteboard는 화면이 잰 문제를 `issues`로 에이전트에 보낸다(최대 5개, 심한 순). 에이전트에게는 미리보기나 스크린샷으로 검증하지 말라고 한다(타입 안내 릴리스 `1796103903-758f`의 "Writing to a board", 12-01에 Artifact 도구로 읽었다). 위키도 PNG 검토는 겹침과 잘림을 볼 수 있지만 에이전트의 판단과 반복 실행이 필요하다고 적는다(`wiki/comparisons/diagram-editing-feedback.md:45`). 가와 같은 방식은 excalidraw-diagram-skill이다(렌더 결과를 보고 고친다. 이 문서의 보완 레포 표를 따랐고 12-01에 다시 열지 않았다). 사용자가 "모델이하냐 도구가 하냐 이거지? 참고들은??"이라고 되물어 조사 대상을 낱말(`overlap`, `collision`, `collide`, `clipped`, `truncat`)로 검색하고 나온 줄을 열었다(12-01, 조사표는 만들지 않았다). 도구가 찾고 모델도 본다: archify(`finalize`가 `check`와 `browser-check`를 돌리고 0이 아닌 종료는 실패다, `archify/SKILL.md:47-49`, `schemas/README.md:258`), visual-explainer(렌더가 헤드리스 Chrome으로 페이지를 열어 겹친 글 같은 문제를 `✗`로 적고, 모두 고친 뒤 시트를 한 번 본다, `kit/look.mjs:1-3`, `SKILL.md:19`), diagram-design(`verify_geometry.py`와 체크리스트, `SKILL.md:230,298`), drawio-skill(`validate.py` 뒤 PNG를 보고 두 번까지 고친다, `SKILL.md:87,92-94`), summarize-pr, Sketchy, anatomy(`node build.mjs --audit`가 통과해야 한다, `SKILL.md:73`). 도구만: Claude Whiteboard. 모델만: excalidraw-diagram-skill(`SKILL.md:233`), stack-diagram(`SKILL.md:96-104`), effective-html(`skills/html-diagram/SKILL.md:46`). 찾지 못함: dev.fast whiteboard, pr-lens, humanlayer-skills, answer-me-with-html, Understand-Anything, open-design. 그림 샘플 모음 셋(system-design-101, system-design-primer, system-design-academy)은 그리는 도구가 아니라 검색하지 않았다. 나는 "도구가 찾고 모델도 본다" 쪽과 같다. 약한 점은 도구가 찾는 것이 겹침과 잘림뿐이라는 것, Sketchy의 검사는 자유 그림 블록만 본다는 것이다. 구현 방법(서버가 계산할지 브라우저가 잴지)은 묻지 않았다. 그림은 스냅샷 `session19-post-draw-check-v2`다(`-v1`은 글에 역슬래시가 섞였다). 아래는 묻기 전 기록이다. 그린 뒤 검수. 사용자가 11-17 둘째 세션에 "우리 스킬이나 도구에서도 항상 검수를 하도록 해야겠네?"라고 했다. 계기는 에이전트가 Q1 예시를 그리고 내보낸 이미지에서 화살표 이름표가 화살표를 가린 것을 보고도 넘어간 일이다. 묻지 않았다. 묻기 전에 볼 것은 다음과 같다. 현재 스킬에는 그린 뒤 스크린샷을 보라는 글 규칙이 이미 있다(`plugin/skills/archdraw/SKILL.md:194-197`). 서버에는 겹침·잘림을 계산해 알리는 코드가 없다(`src/core`와 `src/server.ts`를 grep). Claude Whiteboard는 브라우저가 겹침과 잘림을 에이전트에 보낸다(이 문서의 보완 레포 표, 안내문을 읽은 범위). excalidraw-diagram-skill은 렌더 결과를 보고 고친다(같은 표). 에이전트 메모(묻지 않음). 보고도 넘어간 실수라서 "보라"는 글 규칙만으로는 막지 못한다. 서버가 그릴 때 겹침·잘림을 계산해 응답에 넣는 쪽이 먼저다.
     - 자. 닫힘(12-01 재개 뒤, 질문 14. 사용자의 말은 "추천대로 다음"). 그림 위에 제목과 요점 한 문장을 적는다. 글자 크기와 자리는 임시다. 후보 아홉 개가 모두 닫혔다. 아래는 닫기 전 기록이다. 그림 위에 제목과 요점 한 문장을 적을지다. "채팅으로만 말한다"와 "그림 위에 적는다" 둘이다. 에이전트 추천은 그림 위에 적는다. 근거는 그림이 PR에 붙으면 채팅의 설명이 같이 가지 않는다는 것, 캔버스에 그림이 여럿일 때(구조 그림과 예시 그림, 줌인 그림) 어느 그림인지 구분해야 한다는 것이다. 그림에 적는 쪽의 선례. dev.fast whiteboard는 보드의 첫 구역에 무엇을 왜 바꾸는지를 쓴다(`packages/review/instructions/authoring.md:24-27`). visual-explainer는 제목(3~7단어) 아래 한 문장을 둔다(`plugins/visual-explainer/references/plans.md:17`). archify 설명 페이지는 결론을 먼저 읽게 하고 독자의 말을 쓴다(`archify/references/explainer-authoring.md:89,92`). Claude Whiteboard는 새 보드를 제목과 가져갈 한 문장(10단어 이내)으로 시작한다(타입 안내 릴리스 `1796103903-758f`의 "A good board"). 채팅으로 말하는 쪽의 선례. archify는 그림만 만들 때 요점 한두 문장을 채팅 답에 쓰고, 그림이 이미 보이는 것을 되풀이하는 문장은 빼라고 한다(`archify/SKILL.md:127`). 모두 12-01에 에이전트가 직접 읽었다. 약한 점은 문장이 그럴듯하면 사용자가 그림을 덜 볼 수 있다는 것(에이전트 추론)과 그림에 글이 늘어난다는 것이다. 그림은 스냅샷 `session19-title-lead-v1`이다. 아래는 묻기 전 기록이다. 그림 머리의 결론 한두 문장(11-19 추가). 이 그림이 무엇을 보이고 왜 그렸는지를 그림에 적는다. 용어는 용어집과 사용자의 말을 쓴다. 에이전트가 낸 후보이고 사용자가 "일단 후보로 넣고"라고 했다. 넣을지는 묻지 않았다. 근거는 글을 쓰는 참고 레포 세 곳이 결론을 앞에 두는 것이다. whiteboard는 "무엇을, 왜"를 먼저 쓴다(`packages/review/instructions/authoring.md:24,27`). archify는 페이지를 결론으로 시작하고 독자의 말을 쓴다(`archify/references/explainer-authoring.md:3,88`). visual-explainer는 제목 아래 한 문장을 둔다(`plugins/visual-explainer/references/plans.md:18`). 11-19의 HEAD에서 grep으로 찾은 줄만 읽었다. 처음 안은 "프로젝트 밖 사람도 따라올 2~3문장"이었다(Hugo `pr-writing`의 ELI5, `wiki/summaries/what-my-prs-look-like-now-hugorcd.md:62-65`). 캔버스를 보는 사람이 그 프로젝트의 개발자이고 용어집 용어를 쓰기로 정했기 때문에 바꿨다(에이전트 판단). 묻기 전에 볼 것은 "다음에 정할 내용"의 "그림·설명·계약 메모를 함께 놓는 배치와 정보량"과 겹치는지다. 약한 점은 문장이 그럴듯하면 사용자가 그림을 덜 볼 수 있다는 것이다(에이전트 추론).
       - 계기(11-19). 사용자가 GPT-6.2 Astra의 말이 어렵다는 X의 불만을 찾아보라고 했다. 에이전트가 Chrome으로 X 원문을 읽었다. Theo는 설명이 세부에 빠져 전체를 놓치고 ELI5를 요청해도 고쳐지지 않는다고 썼다(`x.com/theo/status/2122760447103484410`). Dan Shipper는 극도로 간결해서 이해하기 어렵다고 썼다(`x.com/danshipper/status/2122754729012777052`). 경험담이고 측정이 아니다. 사용자는 이 문제가 archdraw가 풀려는 문제와 같다고 봤다.
     - 뺀 것. 맥락 없는 검토자가 그림을 먼저 검수하기. 사용자가 겪는 동작이 아니고 그 글이 효과를 측정하지 않았다고 쓴다(에이전트 판단).
   - 중단한 곳(11-17). 후보 가를 Q1로 물었다가 철회했다. 참고 레포를 보지 않고 물었기 때문이다. 그 뒤 17곳 조사표를 채웠고 `check-survey.mjs`가 통과한다. 서브에이전트 보고를 옮겨 적은 것이라 인용 줄은 다시 열지 않았다. 인용 확인과 Q1 다시 묻기는 둘째 세션에 했다(아래 "재개").
   - 재개(11-17 둘째 세션). 후보 가의 질문에 쓸 인용을 직접 열어 확인했다. archify `DESIGN.md:15,115,218,244`·`README.md:291`·`viewer-runtime.md:48`·`authoring-defaults.md:49`·`explainer-authoring.md:220`, pr-lens `README.md:117-127`·`packages/cli/src/prompt.ts:15`·`packages/agent-skill/manual.md:214`, diagram-design `SKILL.md:43`·`type-story-map.md:23`, visual-pr `SKILL.md:30`, visual-explainer `commands/diff-review.md:19`, drawio-skill `references/semantic-workflows.md:48-53`이다. 조사표의 서술과 맞았다. 선택지 네 개(그림에 표시 없음, 글자표와 이유 목록, 강조와 RISK 태그, 종류 태그)를 캔버스에 그려 Q1을 다시 물었다. 그림은 스냅샷 `session13-q1-risk-marking-v3`다. 그림 부분과 그림 밖 글을 잇는 선례는 둘이다. visual-explainer plan-review는 지적이 닿는 그림 부분을 표시하고 그 지적 글과 잇는다(`commands/plan-review.md:15`, 지적은 심각한 순으로 최대 5개 `:16`). archify는 설명 단계 `@steps`를 노드·화살표와 잇고 경고 콜아웃 `@callout`에는 잇는 칸이 없다(`explainer-authoring.md:219-220`). 글자표라는 모양은 에이전트 추론이다. 사용자는 가를 빼고 나·다·라 중에서 고민했고, 목록의 이유는 에이전트가 이해한 이유이지 결함 지적이 아니라는 구분을 냈다. 에이전트는 결함 지적을 목록에서 빼자고 제안했다. visual-explainer는 반대로 결함 지적을 목록에 둔다. 답 대기.
   - 끝낸 확인(11-17 둘째 세션). 참고 레포 표와 "네 가지 요구"를 8개 목록과 대조했다. 문서만 대조했고 레포 원문은 다시 열지 않았다.
     - 묶음 규칙과 전체 맥락을 유지하는 상세 탐색은 "다음에 정할 내용"에 남아 있다.
     - 사람이 고친 그림의 속성별 보존 규칙은 ⑤에 자리 유지만 있다. 나머지는 후보 다가 다룬다.
     - 실패 경로 설명은 ⑦(정하지 않음)의 "실패 처리의 차이"로만 남아 있다. 독립 그림으로 둘지는 ①에서 그림 종류를 정할 때 묻는다(에이전트 판단).
     - 단계별 설명은 8개 목록에 없다. 후보 사로 더한다. 그림을 단계로 나눠 설명과 잇는 방식이다(archify 표의 "설명 단계와 그림을 연결", system-design-101의 단계별 설명, pstack `teach`).
   - 답 없음. 질문마다 `design-refs.txt` 17곳(11-19부터 18곳, 11-29부터 19곳)을 모두 읽을지, 이 문서가 그 주제에 적어 둔 레포와 아티클만 읽을지. 사용자가 "왜 모두 읽어야 해? 뭘 참고할지는 얼추 정해 놓지 않았어?"라고 했고 에이전트가 뜻을 되물었으나 답을 받지 못했다. 답을 받을 때까지 "조사" 순서대로 모두 읽는다. 둘째 세션에 에이전트가 "그 주제에 적어 둔 레포와 글만 읽기"를 추천하며 다시 물었고 답을 받지 못했다. 11-19 넷째 세션에 사용자가 18곳 조사 서브에이전트의 실행을 두 번 멈췄다. 그 세션의 질문 셋은 조사표 없이 에이전트가 직접 연 파일만으로 물었다. 답은 아직 없다.
2. **"다음에 정할 내용"을 닫는다.**
3. **스펙을 쓴다.** `.scratch/archdraw-redesign/spec.md`에 쓰고, 구현 이슈는 같은 폴더 `issues/`에 둔다(`docs/agents/issue-tracker.md`).
4. **기존 문서를 정리한다.** 아래 "기존 문서 정리 시점"대로 한다.

### 정한 것

**꼭 다룰 것(임시, 11-13).** 사용자가 "일단 이렇게 하고"로 받았다. "이번 설계에서 구체화할 네 가지 요구"를 대신한다.

| # | 할 일 | 상태 |
|---|---|---|
| ① | 질문에 맞는 그림 고르기 | "11-08에 정한 것". 그림 종류별 디자인도 여기서 하나씩 정한다. |
| ② | 질문 관련 아키텍처 그리기, 줌인·줌아웃, 다음 볼 곳 제안 | "11-08에 정한 것". |
| ③ | 계약 보여 주기 | 부품 모두 닫힘. 아래 "계약". |
| ④ | 확인 못 한 관계에 unknown 표시 | 닫힘. 아래 "근거 표시". |
| ⑤ | 사용자 표시 읽기, 동시 수정 거절, 고친 것 알리기. 묶음 안으로 옮긴 것도 여기서 묻는다 | 닫힘. 아래 "피드백 왕복". |
| ⑥ | 용어집 용어 쓰기, 코드 이름 괄호, 용어집이 없을 때 한 번 알리기 | 닫힘. 아래 "이름". |
| ⑦ | 설계 대안 나란히 비교 | 정하지 않음. |
| ⑧ | 다른 작업 중에 부르기. 예: PR 작성 중에 사용자나 다른 스킬이 부르고, 그린 그림은 그 PR의 자료가 된다 | 사용 장면이다. 내보내기 기능이 아니다. 현재 서버에는 `export_to_image`·`export_to_excalidraw_url`이 있다(`src/core/mcp-dispatch.ts:537,664`). |
| ⑨ | 틀리면 피해가 큰 곳을 그림에 표시하기 | 자리와 내용은 닫힘(11-17). 아래 "틀리면 피해가 큰 곳 표시". 남은 질문도 닫힘(11-29 둘째 세션). |

**성공 판단.** 기준을 미리 정하지 않는다. 써 보며 결과물을 확인하고, 같은 지시로 다른 스킬·도구와 비교한다. 방법은 "다음에 정할 내용"의 평가 과제다. 11-08 후보(구조와 변경 이유를 설명한다, 틀린 곳을 찾는다, 다음 설계를 정한다)는 후보로 남기고 다시 묻지 않는다. 세 레포는 사람의 이해를 확인하지 않는다. 위키 `concepts/visual-feedback-contracts.md`는 보여 준 기록이 이해나 동의의 증거가 아니라고 쓴다.

**근거 표시.**

- 코드에서 확인하지 못한 관계만 표시한다. 선은 실선이고, 옆에 회색 작은 글 `unknown: 재시도 여부`처럼 무엇을 모르는지 적는다. 근거는 archify `repository-authoring.md:57-61`(명시적 unknown), visual-explainer `plans.md:101`(`guess`)이다.
- 실행으로 확인한 것은 그림에 표시하지 않는다(12-01, 질문 9). 사용자가 물으면 채팅으로 답하고, PR에는 본문에 적는다. 표시는 사용자가 판단해야 하는 곳에만 쓴다. 기각한 안은 요소 옆 회색 글 `ran: retry.test.ts`다(같은 방향의 선례는 visual-explainer `check="…"`, `plans.md:102`). 그림은 스냅샷 `session18-ran-mark-v1`이다.
- 설명하려고 지어낸 값은 구조 그림에 넣지 않는다(12-01, 질문 10). 예시가 필요하면 그림을 따로 그리고, 그 그림 전체에 `example: <상황>` 한 줄을 붙인다(글자와 자리는 임시). 그 그림의 값은 모두 지어낸 것으로 읽는다. 예시가 값 하나뿐이면 그림에 넣지 않고 채팅으로 말한다. 사용자가 낸 안이다. 선례는 archify의 그림 전체 배지다(`archify/references/authoring-contract.md:468-471,488-490`). 기각한 안은 표시하지 않기와 값마다 회색 글 `example:` 붙이기다. 그림은 스냅샷 `session19-example-value-v1`(기각한 두 안)과 `-v2`(정한 안)다.
- 점선은 추측의 뜻으로 쓰지 않는다. 참고 레포 어디도 그렇게 쓰지 않는다. archify는 비동기 배치(`authoring-defaults.md:49`), diagram-design은 선택·응답·비동기·삭제·영역 경계(`SKILL.md:213`, `type-architecture-delta.md:32`, `type-deployment.md:9`), stack-diagram은 개발·배포 시점 관계(`SKILL.md:37`)에 쓴다.
- 읽은 코드에서 이어 내린 결론에는 표시하지 않는다. 사용자가 먼저 의심할 곳은 코드 근거가 없는 곳이다(에이전트 추론).
- 캔버스에 코드 링크를 넣지 않는다. 사용자가 채팅에서 물으면 에이전트가 지금 코드를 읽어 `파일:줄`로 답한다. 줄 번호가 낡지 않는다. 대가로 캔버스만 볼 때는 코드로 갈 수 없다.

**틀리면 피해가 큰 곳 표시(⑨, 11-17).** 사람이 실제 코드까지 내려가 직접 확인해야 하는 곳을 그림에도 적는다. 잘못되면 비용이 크거나 되돌리기 어려운 곳이다. "11-08에 정한 것"의 제안 기준 셋 중 "틀리면 피해가 큰 것"에 해당한다.

- 자리. 그림의 요소에 글자표를 붙이고, 그림 옆 목록에 이유를 적는다. 사용자가 든 이유는 둘이다. 채팅 글은 묻히고, 그림에 표시가 없으면 못 본다.
- 내용. 목록의 이유는 에이전트가 그곳을 중요하게 본 이유다. "틀렸다"는 지적이 아니다(사용자 구분). 사용자는 이유를 읽고 동의하거나, 고쳐 주거나, 더 자세히 말하라고 하거나, 그 부분을 그리라고 한다. 이유는 코드에서 확인되는 사실로 쓴다(예: "마이그레이션이다. 되돌리기 어렵다"). 추측은 적지 않는다.
- 근거. 모양은 visual-explainer plan-review가 가깝다. 지적이 닿는 그림 부분을 표시하고 지적 글과 잇는다(`commands/plan-review.md:15-16`). 그 목록의 내용은 결함 지적이라 우리와 다르다. visual-pr는 주의할 점 1~3개를 그림 앞에 글로 둔다(`plugins/visual-pr/skills/visual-pr/SKILL.md:30`). "근거 있는 것만"은 archify의 조건이다(`DESIGN.md:244`).
- 참고 레포와 다르게 가는 곳. pr-lens는 그림에서 위험도 막는다(`packages/cli/src/prompt.ts:15`). pr-lens는 그 판단을 호스팅 앱에서만 리뷰로 내고 지도와 같은 댓글에 함께 싣는다(`README.md:119,123`, 11-19에 원문을 다시 읽어 "별도 리뷰 댓글"을 고쳤다). archdraw에는 그 짝이 없다는 것이 다르게 가는 이유다(에이전트 추론). archify는 그림 위에 종류 표시만 둔다(`authoring-defaults.md:49`).
- 남는 약점. 표시가 없는 요소가 안전해 보일 수 있다(`wiki/concepts/risk-based-review-depth.md:45`).
- 기각한 안. 그림에 표시하지 않기, 강조와 `RISK` 태그만 두기(diagram-design), 종류 태그만 두기(archify). 그림은 스냅샷 `session13-q1-risk-marking-v3`이다.
- 결함 지적(11-19 셋째 세션에 닫혔다가 같은 세션에 사용자가 다시 열었다. 아래 "사용자가 다시 연 것"). 에이전트가 그림을 그리려고 코드를 읽다 발견한 결함("멱등 키가 없다")은 이 목록에 적지 않고 채팅으로 말한다. 목록에는 이유만 둔다. 근거는 pr-lens가 지도 문서에 결함을 못 넣게 막는 것이다(`packages/cli/src/prompt.ts:15`). 기각한 안은 visual-explainer plan-review처럼 결함을 같은 목록에 적는 것이다(`commands/plan-review.md:15-16`). 대가는 결함 지적이 채팅에 묻힐 수 있다는 것이다.
- 남은 질문(11-29 둘째 세션에 모두 닫힘. 아래 "배지의 개수", "배지의 상한", "전부가 아님 문구", "`RISK`를 고르는 기준"이다. 글자표의 모양은 11-19 넷째 세션의 `RISK` 배지와 글자 규칙으로 닫혔다). 아래는 닫기 전 기록이다. 개수 제한과 "전부가 아님" 문구. 글자표의 모양. 고르는 기준(위키 목록 `risk-based-review-depth.md:13`을 쓸지).
- 에이전트가 스스로 정한 것(11-19 셋째 세션 닫힘). 사용자가 말하지 않아 에이전트가 정한 것은 그림의 그 요소에 전용 배지 `AGENT · A`를 붙이고 목록에 한 줄로 적는다. 구현 전 설계 그림과 구현 후 그림에 똑같이 쓴다. 사용자가 말한 것과 코드에 있던 것에는 표시하지 않는다. 사용자가 든 이유는 둘이다. 글로 말하면 길어서 넘어가고, 에이전트가 말하지 않을 수도 있다. 근거는 Osmani(`raw-articles/Critical thinking when agents do the work.md:82,84`)와 `wiki/concepts/intent-debt.md:72-74`다. 배지의 선례는 pr-lens의 고정 글자 배지다(`svg/datamodel.ts:71-139`). 기각한 안은 회색 원 글자(피해가 큰 곳과 구분되지 않는다)와, 정한 값을 그 자리에 적고 목록을 없애는 것이다. 보라색과 `AGENT` 글자는 임시다. 사용자의 말은 "나가 젤나은거같에"다. 세 안의 그림은 스냅샷 `session14-own-decision-shape-v1`이다. 다크 모드는 그리지 않았다.
  - 답 없음(자리는 11-29 둘째 세션에 닫혔다. 아래 "그림에 붙일 곳이 없는 결정". 빠뜨리지 않게 하는 방법은 스펙 뒤로 미뤘다). 빠뜨리지 않게 하는 방법(스킬 지시만 둘지, 그리는 도구가 빈 칸을 거절할지). 그림에 붙일 자리가 없는 결정(범위 밖으로 뺀 것)의 자리.
  - 결함 지적(11-19 넷째 세션 닫힘, 사용자의 말은 "일단 이건 오케이"). 에이전트가 코드를 읽다 찾은 결함도 그림의 그 요소에 종류 배지 `ISSUE`를 붙이고 같은 목록에 한 줄로 적는다. 위 "결함 지적" 항목의 "채팅으로 말한다"를 대신한다. 사용자가 든 이유는 채팅으로만 말하면 통일성이 없다는 것이다("채팅으로만 하는것도 좀 별로같네"). 가까운 선례는 visual-explainer다. 그림 부품에 번호를 붙이고 옆의 지적 목록과 잇는다(`references/plans.md:20,24,37`, `commands/plan-review.md:15-16`). 반대 선례는 pr-lens다(`packages/cli/src/prompt.ts:15`). 종류 배지를 쓰는 레포와 결함을 그림에 적으라는 아티클은 없다. 추천의 근거는 목표에서 나온 에이전트 추론이다. `ISSUE` 글자와 색은 임시다. 약한 점은 에이전트의 지적이 틀려도 그림에 적히면 사실처럼 보인다는 것이다. 그림은 스냅샷 `session15-defect-finding-v2`다.
  - 피해가 큰 곳의 표시 모양(11-19 넷째 세션, 사용자 지시). 원 글자 대신 `RISK` 배지로 맞춘다. 사용자의 말은 "위험 표시는 구린데? 비슷하게 리스크 태그로 하면 되는거아냐?"다. 가까운 선례는 diagram-design의 `RISK` 태그다(`type-story-map.md:19,23`, 스토리 맵의 카드 한 장에만 쓴다). 색은 임시다.
  - 표시의 글자(11-19 넷째 세션 닫힘, 사용자의 말은 "오케이 추천대로"). 종류와 관계없이 전체에 한 줄로 글자를 매긴다(`AGENT · A`, `AGENT · B`, `RISK · C`, `ISSUE · D`). 글자 하나가 한 곳만 가리킨다. 숫자는 쓰지 않는다. 사용자가 숫자는 절차나 흐름처럼 보인다고 했고, 바뀐 계약의 화살표가 이미 번호(`①`)를 쓴다. 기각한 안은 종류별로 따로 매기는 것이다(한 목록에 `A`가 여러 번 나온다). 여러 종류에 글자를 매기는 참고 레포는 찾지 못했다(18곳 조사는 하지 않았다. 연 곳은 visual-explainer `references/plans.md:20,37`과 archify `explainer-authoring.md:220`). 근거는 에이전트 추론이다. 약한 점은 `RISK · C`가 세 번째 위험처럼 읽힐 수 있다는 것이다. 그림은 스냅샷 `session15-numbering-v2`다.
  - 결함 배지의 글자(11-28 닫힘, 사용자의 말은 "ㅇㅇ 다음"). `DEFECT`로 한다. 위 항목들의 `ISSUE`를 대신한다(`AGENT · A`, `RISK · C`, `DEFECT · D`). `ISSUE`는 이 프로젝트에서 구현 티켓 파일과 GitHub 이슈를 뜻한다. `FINDING`은 찾은 문제에 이름을 붙이는 참고 레포 셋이 모두 쓰는 말이지만 위험까지 포함하는 넓은 말이다(visual-explainer `commands/plan-review.md:15`·`commands/diff-review.md:19`, pr-lens `packages/cli/src/prompt.ts:15`·`README.md:119-121`, drawio-skill `references/semantic-workflows.md:52`). 사용자도 "우린 리스크가 잇으니깐 파인딩은 별로인가"라고 봤다. `DEFECT`를 표시 글자로 쓰는 참고 레포는 없다. 근거는 에이전트 추론이다. 약한 점은 단정하는 말이라 틀린 지적도 사실처럼 보인다는 것이다(drawio-skill 같은 줄이 찾은 것을 사실로 다루지 말라고 쓴다). 18곳 조사는 하지 않았고 위험 표시 조사표가 이름을 붙인다고 적은 다섯 곳만 열었다. 색은 임시다.
  - 스스로 정한 것의 배지 글자(11-28 닫힘, 사용자의 말은 "추천대로 다음"). `AGENT`로 확정한다. 읽는 사람이 알아야 하는 것은 "내가 정한 게 아니다"이고, 후보 넷(`AGENT`, `ASSUMED`, `DECIDED`, `DEFAULT`) 중 누가 정했는지를 말하는 글자는 `AGENT`뿐이다(에이전트 추론). 참고 자료도 이것을 에이전트가 정했다는 점으로 정의한다(dev.fast whiteboard `README.md:77`, Osmani `raw-articles/Critical thinking when agents do the work.md:82,84`). 이것에 배지를 붙이는 참고 레포는 없다. 약한 점은 둘이다. 그림에 에이전트가 부품으로 나오면 "이 박스가 에이전트다"로 읽힐 수 있다. `RISK`와 `DEFECT`는 그곳이 무엇인지를 말하고 `AGENT`는 누가 했는지를 말한다. 색은 임시다. 배지 글자 셋(`AGENT`, `RISK`, `DEFECT`)이 모두 정해졌다.
  - 사용자가 짚은 것(11-19 넷째 세션, 답 없음). 배지가 여럿 붙으면 그림이 난잡해 보인다("쫌 그림이 난잡해보이긴하네").
  - 사용자가 짚은 것. 범례 문장이 길다("범례가 너무 길어서 좀 별로같아", "내가 디자인 참고 하라고햇잫아"). 에이전트가 참고 레포의 범례를 보지 않고 문장으로 썼다. 참고 레포는 문장을 쓰지 않는다. diagram-design은 그림 아래 가로 한 줄에 견본과 한두 단어를 두고, 쓴 표시만 싣고, 그림 영역 안에 두지 않는다(`references/primitives-core.md:121-131`, `SKILL.md:284,300`, `docs/screenshots/architecture-delta.png`). stack-diagram도 견본과 짧은 이름의 가로 줄이다(`assets/template.html:157-162,246`). archify는 그림에 실제로 쓴 종류만 자동으로 싣는다(`archify/references/authoring-contract.md:42`). pr-lens는 표시 하나에 뜻 하나만 실어 범례가 필요 없게 한다(`packages/renderer/src/svg/dataflow.ts:75-78`). 캔버스의 "나" 그림 범례를 견본 줄로 고쳤다.
  - 범례의 모양(11-28 닫힘, 사용자의 말은 "가로 하고", "ㅇㅇ 다음"). 그림과 목록 아래에 가는 선을 긋고 견본 하나에 한두 단어를 붙여 가로 한 줄로 둔다. 그 그림에 쓴 표시만 싣는다. 한 줄을 넘으면 같은 자리에서 둘째 줄로 넘긴다. 사용자는 넘칠 때 구석 상자로 바꾸는 안을 물었고 줄 넘김을 골랐다. 근거는 자리가 그림마다 같다는 것이다(에이전트 추론). 선례는 dev.fast whiteboard(`packages/review/instructions/whiteboard.d.ts:302-305`, 그림 아래 한 줄, 독자가 풀어야 하는 것만), diagram-design(`references/primitives-core.md:121-123`, `SKILL.md:284,300`), stack-diagram(`assets/template.html:157-162`, 줄 넘김은 `:157-158`)이다. 기각한 안은 구석의 세로 상자(drawio-skill `references/xml-authoring.md:163-172`, 빈 구석이 있어야 한다), 범례 없음(pr-lens `packages/renderer/src/svg/dataflow.ts:75-78`, 점선의 뜻을 그림만으로 알 수 없다), 문장 범례다. 18곳 조사는 하지 않았다. 그림은 스냅샷 `session16-legend-shape-v1`이다. 다크 모드는 그리지 않았다.
  - 범례를 누가 만드나(11-28 닫힘, 사용자의 말은 "머 추처대로"). 에이전트가 범례를 그리지 않는다. 도구가 그 그림에 쓴 표시를 찾아 범례를 붙인다. 사용자가 캔버스에서 표시를 지우거나 더하면 범례도 그에 맞는다. 근거는 범례가 틀리면 그림 전체를 잘못 읽는다는 것과, 사용자가 직접 고친 뒤에도 맞는 방식이 이것뿐이라는 것이다(에이전트 추론). 선례는 archify(`archify/references/authoring-contract.md:42-50`, 있는 종류만 자동으로 싣고 에이전트는 말만 바꾼다)와 Understand-Anything(`packages/dashboard/src/components/LayerLegend.tsx:19-27`)이다. 기각한 안은 에이전트가 직접 그리기(diagram-design `SKILL.md:284`, drawio-skill `references/xml-authoring.md:163-165`)와 에이전트가 항목을 고르고 도구가 모양을 그리기(dev.fast whiteboard `instructions/animation.md:48`)다. 약한 점은 그 그림에서만 쓰는 뜻(예: 청록은 저장소)을 도구가 알 수 없다는 것이다. 그림 종류별 색(①)을 정할 때 다시 본다. 그림은 스냅샷 `session16-legend-who-v1`이다.
  - 배지의 색(11-29 닫힘, 사용자의 말은 "일단 가"). 종류마다 색을 따로 준다. `AGENT` 보라(`#7048e8` 테두리, `#e5dbff` 채움), `RISK` 주황(`#e67700`, `#fff3bf`), `DEFECT` 분홍(`#c2255c`, `#ffdeeb`)이다. 위 항목들의 "색은 임시"를 대신한다. 색 값은 예시에 그린 값이고 따로 묻지 않았다. 사용자가 두 그림을 보고 가가 더 좋아 보인다고 했다. 근거는 글자를 읽지 않아도 종류가 보이고 회색보다 눈에 띈다는 것이다(에이전트 추론). 표시 배지에 종류별 색을 주는 참고 레포는 찾지 못했다(18곳 조사는 하지 않았다). 기각한 안은 배지를 모두 회색으로 두고 글자로만 구분하는 것이다. 약한 점은 변경 3색에 색이 셋 더해지고 `DEFECT` 분홍이 삭제 빨강과 헷갈릴 수 있다는 것이다. 그림은 스냅샷 `session17-badge-color-v1`이다. 다크 모드는 그리지 않았다.
  - 배지의 개수(11-29 둘째 세션 닫힘, 사용자의 말은 "일단 나로 하자"). 에이전트가 찾은 것이 많으면 중요한 몇 개만 그림에 배지로 붙인다. 나머지는 목록 아래 "그 밖"에 종류와 위치 이름과 함께 적는다. 선례는 visual-explainer다. 큰 지적은 심각한 순으로 5개까지 올리고 작은 지적은 그 아래에 둔다(`commands/plan-review.md:16`). visual-pr는 주의할 점을 1~3개만 쓰고(`SKILL.md:30`), diagram-design은 강조를 2개로 묶고 넘치면 그림을 나누거나 개수 카드로 접는다(`type-story-map.md:23,27-29`). 전부 붙이는 참고 레포는 없다(다섯 곳을 다시 열었다. 18곳 조사는 하지 않았다). 기각한 안은 전부 붙이기다. 그림을 나누는 안은 에이전트가 선택지에서 뺐다(한 장에서 전체를 보지 못한다, 에이전트 판단). 약한 점은 중요한 것을 에이전트가 고르고, 잘못 고르면 배지 없는 곳이 안전해 보인다는 것이다(`wiki/concepts/risk-based-review-depth.md:45`). 그림은 스냅샷 `session17-badge-count-v1`이다.
  - 배지의 상한(11-29 둘째 세션 닫힘, 사용자의 말은 "추천대로 다음"). 그림에 붙이는 배지는 3개까지다. 근거는 셋이다. 사용자가 11-19에 배지 4개가 붙은 그림을 난잡하다고 했다. diagram-design은 강조를 5곳에 쓰면 신호가 사라진다고 쓴다(`skills/diagram-design/SKILL.md:43`). visual-pr는 1~3개다(`SKILL.md:30`). 기각한 안은 5개까지다(visual-explainer `commands/plan-review.md:16`). 예시는 박스가 다섯인 그림 하나였다. 박스가 많은 그림에서도 3개인지는 묻지 않았다. 그림은 스냅샷 `session18-badge-limit-v1`이다.
  - 그림에 붙일 곳이 없는 결정(11-29 둘째 세션 닫힘, 사용자의 말은 "가, 다음"). 에이전트가 스스로 정했는데 그림에 요소가 없는 결정(예: "실패한 요청을 따로 보관하는 저장소는 만들지 않았다")은 목록 맨 아래 "그림에 없는 것"에 종류 글자 `AGENT`와 함께 한 줄로 적는다. 위 "답 없음"의 "그림에 붙일 자리가 없는 결정의 자리"를 닫는다. 근거는 사용자가 결함 지적에 든 이유와 같다(채팅으로만 말하면 통일성이 없다). 선례는 visual-pr(일부러 뺀 것을 "주의할 점" 목록에 쓴다, `SKILL.md:30`)와 visual-explainer(페이지 끝에 바뀌지 않는 것을 둔다, `references/plans.md:49`)다. 기각한 안은 채팅으로만 말하기다. 그림은 스냅샷 `session18-no-place-decision-v1`이다. "빠뜨리지 않게 하는 방법"은 구현 방법이라 묻지 않고 스펙 뒤로 미뤘다(에이전트 판단).
  - "전부가 아님" 문구(11-29 둘째 세션 닫힘, 사용자의 말은 "추천대로 다음"). "배지가 없는 곳이 안전하다는 뜻은 아니다" 같은 문구를 그림에 두지 않는다. 위 "남은 질문"의 "전부가 아님 문구"를 닫는다. 근거는 모든 그림에 같은 문장이 붙으면 읽지 않고 넘긴다는 것(에이전트 추론)과 "그 밖" 줄이 배지 없이 남긴 곳을 이미 보인다는 것이다. 이런 문구를 두는 참고 레포는 찾지 못했다(archify, pr-lens, visual-explainer, dev.fast whiteboard, diagram-design, visual-pr의 문서만 검색했다). 기각한 안은 목록 끝에 회색 한 줄을 두는 것이다. 배지 없는 곳이 안전해 보이는 약점은 그대로 남는다. 그림은 스냅샷 `session18-not-exhaustive-note-v1`이다.
  - `RISK`를 고르는 기준(11-29 둘째 세션, 사용자의 말은 "목록 + 에이전트 판단이 낫지않나 싶네"). 사용자가 낸 안이다. 에이전트가 "이대로 적을까요"를 두 번 물었고 사용자는 "그래서 어떻게 하자는 거야"라고 했다. 명시적인 "예"는 받지 못했다. 위 "남은 질문"의 "고르는 기준"을 닫는다. 정해 둔 목록에 해당하는 곳은 항상 `RISK` 후보다. 목록은 스키마와 마이그레이션, 외부 인터페이스, 인증, 저장되는 상태, 되돌릴 수 없는 동작, 결제와 릴리스 경로다(`wiki/concepts/risk-based-review-depth.md:13`, 위키가 여러 글을 묶은 목록). 목록에 없어도 에이전트가 "잘못되면 비용이 크거나 되돌리기 어려운 곳"으로 판단하면 후보에 더한다(예: 여러 곳이 같이 쓰는 공통 모듈). 이유는 어느 쪽이든 코드에서 확인되는 사실로 쓴다. 선례는 Claude Code 팀이다. 분류기가 변경마다 등급을 고르고, 정해 둔 경로는 항상 사람이 본다(`raw-articles/How the Claude Code team does code review.md:110,229`). Warp도 변경마다 판단하는 기준과 민감한 경로를 같이 둔다(`raw-articles/Addressing the code review bottleneck.md:79-80`). 기각한 안은 목록만 쓰기(에이전트의 처음 추천)와 정의만 두기다. 열지 않은 원문은 위키 표의 Imprint, Caddie, 정상혁, Osmani, Kakkar, Scion, No AI Slop 행이다. 목록의 항목을 프로젝트마다 바꿀 수 있는지는 묻지 않았다.
  - 11-28의 두 스냅샷에서 틀린 것. 예시에 "점선 = 미확인"과 범례 항목 "미확인"을 그렸다. 이것은 현재 archdraw의 규칙이고(`GLOSSARY.md:175-176`, `docs/adr/0005-server-checks-evidence-and-demotes.md:7`), 재개편은 "근거 표시"에서 이미 바꿨다(실선과 회색 글 `unknown: ...`, 점선은 추측의 뜻으로 쓰지 않는다). 사용자가 "점선은 왜 미확인이야?"라고 물어 드러났다. 범례의 모양과 만드는 주체의 결정은 이 표시와 관계없다(에이전트 판단). 예시를 그리기 전에 "정한 것"의 표시 규칙을 먼저 읽는다.

**피드백 왕복.**

- 틀린 곳 알려주기. 사용자는 말이나 캔버스에 그린 표시로 알려준다. 에이전트는 둘 다 읽고, 어느 요소인지 애매하면 되묻는다. 요소 ID 복사 같은 기능은 써 보고 헷갈림이 잦으면 더한다. 반대 근거로 dev.fast whiteboard(`packages/review/src/review-api/http.ts:1138,1157`)와 archify(`reader.js:527-528`)는 처음부터 ID 복사를 둔다.
- 캔버스를 직접 고친 뜻 읽기. 자리만 옮긴 것은 정리로 보고 그 자리를 유지한다. 묶음 안으로 넣기·화살표 변경·이름 변경처럼 뜻이 바뀔 수 있는 수정은 한 줄로 묻는다(예: "Kafka를 결제 서비스 안으로 옮기셨는데, 소속을 바로잡은 건가요?"). 근거는 위키 `comparisons/diagram-editing-feedback.md:24,58`(배치 보존, 좌표만으로 의도 확정 금지)이다. 서버는 변경 목록을 주지 않으므로 에이전트가 이전 그림과 비교한다. 프레임 안으로 넣으면 `frameId`가 바뀐다(`src/core/describe.ts:79`, 에이전트 추론).
- 동시 수정. 에이전트가 읽은 뒤 그림이 바뀌었으면 에이전트의 쓰기를 거절한다. 에이전트는 최신 그림을 다시 읽고 다시 고친다. 사용자 수정이 말없이 사라지지 않게 하기 위해서다. 근거는 Claude Whiteboard 안내문과 dev.fast whiteboard의 버전 불일치 거절(`http.ts:434-438`)이다. 다른 방식은 drawio-skill의 필드 단위 병합(`scripts/diagram_ir.py:1181-1239`)이다. 거절이 잦으면 병합으로 바꾼다. 현재 서버는 읽은 시점을 비교하지 않고 덮어쓴다(`src/server.ts:398-404`). 브라우저 동기화 `POST /api/elements/sync`는 장면 전체를 지우고 교체한다(`src/server.ts:1017`). 둘 다 코드만 읽었다.
- 고친 뒤 알리기. 고친 것과 안 고친 것·이유를 한두 줄로 알린다(예: "고침: publish 화살표 → Outbox. 안 고침: Kafka 위치(코드에 근거 없음)"). 가까운 근거는 drawio-skill의 `added`·`changed`·`removed`·`conflicts`(`diagram_ir.py:1402-1407`)다. 고친 곳을 캔버스에 따로 표시하지는 않는다(12-01, 질문 11). 기각한 안은 고친 요소에 테두리 두르기다. 그림은 스냅샷 `session19-edit-mark-v1`이다.
- 나중에 참고할 것. open-design의 댓글 재탐색 상태 `anchored`·`reanchored`·`stale`·`lost`(`apps/web/src/comments/anchor.ts:56-82`)는 요소를 가리키는 기능을 더할 때 본다. answer-me-with-html의 "untouched: 추천"(`src/runtime/reply-text.js:14-18`)은 변경안(`proposed`) 표시를 정할 때 본다.
- 변경 요약을 정할 때 볼 것. lavish-axi는 사람이 Excalidraw에서 고치기 전과 후의 요소를 비교해 `added`·`removed`·`moved`·`relabeled`·`drawn`으로 요약한다(`references/lavish-axi/src/whiteboard-core.js:765`, 커밋 `589681fe`). 원본이 Mermaid이고 Excalidraw는 편집 화면이라 그 구조는 가져오지 않는다. 조사 대상(`design-refs.txt`)에는 넣지 않는다(11-15 사용자 결정). 위키 요약과 grep만 봤고 실행하지 않았다.
- 질문 형식을 정할 때 볼 것. plannotator는 에이전트의 질문 한 개에 선택지(`- [ ]`), 추천(`Recommended:`), 배경(`Context:`), 결정 기록 여부(`Decision:`), 대체하는 이전 질문(`Replaces:`)을 정해진 줄로 쓰게 한다(`references/plannotator/packages/core/question-block.ts:49-98`, 커밋 `47a2f0de`). 여러 세션의 질문을 모아 나중에 답하는 용도라 대화 중에 바로 묻는 archdraw와 쓰임이 다르다. 조사 대상(`design-refs.txt`)에는 넣지 않는다. 주석 줄만 읽었고 실행하지 않았다.
- 현재 캔버스는 브라우저 선택을 에이전트에 넘기지 않는다. `src/core/canvas-state.ts:18`의 `selectedElements`를 채우는 코드가 없다(grep).

**이름.** 그림의 이름은 DDD 유비쿼터스 언어의 문제로 다룬다.

- 용어집이 있으면 에이전트가 찾아 그 용어를 쓴다. 파일 이름과 형식은 정하지 않는다. 사용자가 그림에서 용어를 바꾸면 "용어집에 넣을까요?"라고 한 줄로 묻는다. pr-lens도 설정의 `glossary`로 팀 용어 문서를 읽는다(`packages/schema/README.md:199,222`). 읽고 추가를 묻는 도구는 없다.
- 용어집이 없으면 이번 대화 안에서 한 대상에 이름 하나를 쓰고 사용자의 말을 우선한다(archify `explainer-authoring.md:93`). 사용자가 이름을 처음 고칠 때 한 대화에 한 번 알린다(예: "이 이름은 이번 대화에서만 씁니다. 프로젝트에 용어 문서가 있으면 다음 대화에도 씁니다."). 용어집을 만들자고 권하지 않는다. README에도 같은 동작을 적는다.
- 고친 이름만 따로 저장하는 파일은 두지 않는다. pr-lens는 `map.rename`을 쓰지만(`packages/renderer/src/corrections.ts:68-94`), 용어집과 함께 두면 같은 용어가 두 곳에 나뉜다(에이전트 추론).
- 코드 이름은 괄호로 같이 쓴다. 예: "주문 알림 (`OrderEventPublisher`)". 캔버스에 코드 링크가 없으므로 표시 이름과 코드를 잇는 자리다.

**계약(③).** 경계를 넘는 것(API, 메시지 토픽, DB 테이블, 설정)의 모양을 보인다.

- 보일 계약. 바뀌거나 추가된 계약과 사용자가 물은 계약만 필드를 보인다. 그대로인 계약은 화살표에 이름만 둔다. 근거는 diagram-design의 "그대로는 조용한 배경"(`type-architecture-delta.md:26`)과 visual-explainer의 콜아웃 3~6개(`diagrams.md:66-68`)다.
- 자리. 바뀐 계약의 화살표에는 번호와 이름(`① POST /payments`)만 둔다. 계약 블록은 그림 밖 목록에 둔다. 다섯 레포가 같은 방식이다(visual-explainer `diagrams.md:66-72`, system-design-101 `how-does-grpc-work.md:20-30`, system-design-primer `pastebin/README.md:151-162`, archify `authoring-defaults.md:45`, diagram-design `type-architecture-delta.md:18-33`). 참고 레포의 화살표 라벨은 12~17자다.
- 필드 형식. 타입이 기본이다. 단위·허용 값처럼 타입만으로 판단이 안 되는 곳에만 값을 붙인다(예: `amount: number // 원, 예: 12900`, `status: "PAID" | "FAILED"`). 값은 코드·테스트·로그에서 찾은 것만 쓴다. 근거는 pr-lens의 "데이터가 아니라 모양"(`packages/schema/README.md:81`)과 excalidraw-diagram-skill의 실제 형식 찾기(`SKILL.md:58,79`)다.
- 계약 블록 모양. 흰 카드에 회색 머리 띠를 둔다. 머리 띠 왼쪽은 `① POST /payments`와 그 아래 타입 요약 `PaymentRequest → PaymentResult`다. 타입 요약은 코드에 타입 이름이 있을 때만 쓴다. 오른쪽은 종류 태그 `API`다. 아래에 `REQUEST`·`RESPONSE 200` 구역을 위아래로 둔다. 조사표는 `surveys/2026-11-14-contract-block.md`, 그림은 스냅샷 `session11-q2-contract-eight`의 4번이다.
- 표 카드. DB 테이블은 저장소 박스 안, 설정값은 설정 박스 안에 둔다.
  - 머리 띠는 계약 블록과 같다. 왼쪽에 표시 이름(`Payment`)과 부제(`payments · 10 columns`, Redis는 `session:{id} · TTL 30m`), 오른쪽에 종류 태그(`TABLE`·`COLLECTION`·`HASH`·`CONFIG` 등)를 둔다. 아이콘은 두지 않는다.
  - 행은 변경 기호, 키 칩(`PK`·`FK`·`UQ`, 이름 앞, 회색 채움), 이름(mono), 타입(오른쪽) 순이다. NULL 허용은 `type?`이고 `?`가 없으면 NOT NULL이다(whiteboard `database-lens.tsx:1248`). 그대로인 컬럼은 `+ N unchanged columns`로 접는다. 행 배경은 교차하지 않는다(diagram-design 원형과 다르다).
  - 아래 `CONSTRAINTS` 구역에는 바뀌었거나 판단에 필요한 제약만 둔다(CHECK, DEFAULT, INDEX, FK 규칙, 벡터의 distance·인덱스). 근거는 diagram-design `type-db-schema.md:14`다.
  - 저장소 종류와 관계없이 같은 카드다. 근거는 pr-lens `svg/datamodel.ts:62-236`·`schema/README.md:81`(`table` 하나가 "테이블, 컬렉션, 키 묶음")과 whiteboard `database_lens.ts:24-25,49`(`relational`·`document`를 같은 카드로, 중첩 필드는 들여쓰기)다. Mongo 중첩 필드는 들여쓰고, 벡터는 `vector float[1536]` 행 하나로 둔다. 벡터 DB를 다루는 레포는 없어 벡터 행은 에이전트 추론이다.
  - 원래 정의(DDL, JPA 엔티티, Mongoose 스키마, 컬렉션 생성 호출)는 캔버스에 두지 않는다. 사용자가 물으면 채팅에 `파일:줄`과 원문 일부를 보인다.
- 변경 표시. 그림마다 상황(기존·변경·추가)을 고르지 않는다. 요소와 필드마다 그대로·추가·수정·삭제를 붙인다. 기존 동작 그림은 모두 "그대로"라 전체 모양이 된다. 근거는 pr-lens 컬럼별 `delta`(`schema/README.md:58-64,81`)와 diagram-design 요소별 상태(`type-architecture-delta.md:26-35`)다.
  - 필드 행은 `+`·`~`·`−`와 색이다. 바뀐 타입은 `int`(취소선) `→ bigint`다. 삭제 행은 취소선과 흐리게다.
  - 박스·화살표는 추가 초록, 수정 파랑 `#1971c2`, 삭제 빨강·파선·흐리게·취소선이다. 고정 영어 글자 배지 `NEW`·`CHANGED`·`REMOVED`를 단다(pr-lens `svg/datamodel.ts:71-139`, diagram-design `docs/screenshots/architecture-delta.png`). 그대로는 검정 1px이다.
  - 수정 색 파랑은 사용자가 주황을 기각하고 고른 것이다. 조사에서는 호박색·주황·노랑이 6곳으로 많고, `~`는 3곳이 쓴다(`surveys/2026-11-14-change-marker.md`).
  - ADR-0015(수정은 노랑, 계약 안 변경은 `+`·`−` 줄)와 다르다. 새 ADR이 ADR-0015를 대체한다.
- 데이터 예시 행(실제 값이 든 가로 표, system-design-101 샤딩 그림)은 계약 부품이 아니다. ①에서 "데이터 분포" 같은 그림 종류로 정한다(에이전트 추론).

**색과 글씨체.** 두 층으로 나눈다.

- 전역: 글씨체, 중립 회색 톤, 변경 3색(초록·파랑·빨강). 변경 3색은 변경에만 쓴다.
- 그림 종류별(①에서 정함): 그룹·경계 배경, 주요 경로 강조색, 요소 종류별 색. 레포마다 쓰임이 다르다(stack-diagram `SKILL.md:35-37`, archify `DESIGN.md:102-148`, visual-explainer `style-guide.md:10,18`). 조사표는 `surveys/2026-11-14-color-font.md`다.
- 글씨체: 이름·보조 글은 Nunito(Excalidraw 6), 코드 이름·타입·계약 필드는 Comic Shanns(8, mono)다. 이름 sans + 코드 mono는 7곳이 쓴다. Cascadia(3)는 Excalidraw 0.18.1에서 deprecated다(`src/types.ts:341-342`). 한글은 대체 글꼴로 나온다.
- 괄호 라벨: 박스 안은 둘째 줄에 mono 회색 코드 이름, 박스 밖 글은 괄호다.

**기존 문서 정리 시점(11-14).** 스펙을 다 쓴 뒤 한 번에 정리한다. 지금은 지우지 않는다. 에이전트 추천에 사용자가 "ㅇㅋㅇㅋ"로 답했다.

- 남겨 둬도 결정을 묶지 않는다. 진행 방식이 현재 archdraw 동작을 근거로 쓰지 않기 때문이다.
- 서버·배포 ADR 9개(0001·0002·0003·0007·0009·0010·0011·0013·0014)는 재개편 뒤에도 코드의 이유로 남는다(에이전트 추론).
- 그림 규칙 ADR 6개(0004·0005·0006·0008·0012·0015)는 유지·대체·폐기로 나눈다. 0015는 새 ADR로 대체한다(아래 "계약"의 변경 표시).
- `GLOSSARY.md`는 새 스펙의 말로 다시 쓴다. 그때까지 한 줄씩 고치지 않는다. `GLOSSARY.md:57` 계약 정의("그 경계의 원래 모양대로 글자로 써서 해당 화살표 옆에 둔다")도 그때 고친다. 수정 안은 "경계를 넘는 데이터의 약속된 모양. 주소와 필드(이름과 타입)로 이루어진다"다.
- `docs/canvas-guide.md`와 현재 스킬 문서는 새 스킬이 들어오는 커밋에서 함께 교체한다. `canvas-guide.md`는 서버가 시작할 때 읽으므로(`src/core/canvas-guide.ts:9`) 그 전에 지우면 서버가 깨진다.

**그림 종류의 틀(12-01 넷째 세션).** 세 층으로 나눈다. 진입은 사용자의 질문이다. 사용자는 단계나 모드를 고르지 않는다. 그림 종류마다 템플릿 하나를 둔다. AI SDLC 단계는 그림을 나누는 기준으로 쓰지 않고, 단계마다 사람이 판단하는 것이 그림으로 덮이는지 확인하는 검사표로 쓴다. 근거는 같은 판단이 여러 단계에 나온다는 것이다. 영향받는 시스템은 Anthropic 플레이북의 Plan과 Maintain에 있다(`raw-articles/The AI-Native SDLC playbook  Claude by Anthropic.md:139,914`). 아키텍처 판단은 OpenAI 가이드의 Design, Build, Review에 있다(`raw-articles/Building an AI-Native Engineering Team – Codex.md:79,124,183`). 약한 점은 검사표가 스펙을 쓸 때만 쓰인다는 것이다. 종류의 목록은 정하지 않았다.

**그림 종류의 목록(12-01 넷째 세션).** 열한 종류다. 첫 버전이라는 이유로 줄이지 않는다(사용자 지시). 종류는 표준(UML, C4)과 실제 설계 자료가 쓰는 그림에서 뽑는다. 요구가 하나(유스케이스), 구조가 넷(시스템 구조, 코드 구조, 데이터 모델, 배포 구조), 동작이 다섯(시퀀스, 흐름·분기, 상태, 시간축, 데이터 흐름), 개념이 하나(기술 개념 그림)다. 종류마다 템플릿 하나를 두고 디자인은 하나씩 정한다. 표준과의 대응. C4의 Context·Container·System Landscape는 시스템 구조, Component·Code는 코드 구조, Deployment는 배포 구조, Dynamic은 구조 위의 번호 단계다(`references/c4-model-skill/skills/c4-model/SKILL.md:12-21`). UML 2는 열네 그림을 둔다(영문 위키백과 "Unified Modeling Language"의 Diagrams 절, 12-01에 서브에이전트가 가져왔다. uml-diagrams.org는 인증서 오류로 열지 못했다). Use case는 유스케이스, Class·Component·Package·Composite structure는 코드 구조, Deployment는 배포 구조, Sequence는 시퀀스, Activity와 Interaction overview는 흐름·분기, State machine은 상태, Timing은 시간축, Communication은 구조 위의 번호 단계, Object는 예시 그림이다(대응은 에이전트 판단). Profile은 UML을 넓히는 장치라 시스템 그림이 아니다(에이전트 판단). 데이터 흐름은 DFD다. 화살표가 데이터의 이동이고 분기와 반복은 그리지 않는다(영문 위키백과 "Data-flow diagram"). 시스템 구조의 화살표(호출)나 흐름·분기와 다른 점이다.

**테스트가 없는 곳 표시(12-01 다섯째 세션, 사용자의 말은 "추천대로 다음").** 두 조건이 모두 맞을 때만 붙인다. 사용자가 테스트가 충분한지 물었다. 그림이 이미 구현된 코드의 동작 그림이다(상태의 전이, 흐름·분기의 분기, 시퀀스의 단계처럼 테스트 하나가 그림의 한 곳에 대응한다). 테스트가 없는 전이나 분기 옆에 회색 글 `no test: <무엇>`을 붙인다. 글자와 모양은 임시다. 그 밖의 그림(새 설계안, 기술 개념 그림, 시스템 구조·배포 구조 같은 구조 그림)에서는 채팅으로 말한다. 근거는 사용자가 판단해야 하는 곳에만 표시한다는 원칙("근거 표시")과 OpenAI 가이드의 Test 단계다(`raw-articles/Building an AI-Native Engineering Team – Codex.md:157`. 사람이 테스트 범위를 스펙에 맞춘다고만 쓰고 그림 표시는 말하지 않는다). 약한 점은 셋이다. 참고 레포 19곳과 위키 색인에 선례가 없다. "테스트 없음"은 에이전트가 테스트 파일을 읽고 추론한 것이라 간접으로 덮는 테스트를 놓치면 틀린다. 쓰임이 좁다. 붙는 그림과 붙지 않는 그림의 구분은 에이전트 판단이다. 그림은 스냅샷 `session21-test-mark-v1`이다.

**템플릿에 적을 것(12-01 다섯째 세션, 사용자의 말은 "오케이 추천대로").** 그림 종류의 템플릿에 "꼭 그릴 것"을 적는다. 상황에 따라 더 그릴 것도 그 종류의 템플릿에 적는다(예: 상태 그림으로 재시도를 그리면 횟수, 간격, 포기한 뒤 가는 곳). 근거는 사용자가 그림에 있는 것으로 판단하고, 빠진 값은 빠졌다는 사실도 그림에서 보이지 않는다는 것이다(에이전트 판단). 참고. archify는 종류마다 스키마와 예시를 둔다(`references/archify/archify/SKILL.md:60-71`, 스키마 안은 열지 않았다). C4 스킬의 그림 문서 틀에는 Elements, Key relationships, Legend 칸이 있다(`references/c4-model-skill/skills/c4-model/level-template.md`, 제목만 봤다). diagram-design의 종류 문서는 배치 규칙, 하지 말 것, 예시뿐이다(`references/diagram-design/skills/diagram-design/references/type-flowchart.md`, 제목만 봤다). 조사표는 만들지 않았고 다섯 곳만 열었다. 약한 점은 상황별 목록이 길어지면 템플릿이 지금 스킬의 상황 23개 문서처럼 된다는 것이다. 나머지 칸(언제 쓰나, 표기, 예시 그림)은 처음 물을 때 같이 냈지만 사용자가 이해하지 못해 "꼭 그릴 것"만 다시 물었다. 사용자가 따로 고르지 않았으므로 임시다. 모든 그림에 공통인 것(제목, 요점 한 문장, 범례, 단계 번호, 배지)은 템플릿에 다시 적지 않는다(에이전트 판단). 그림은 스냅샷 `session22-template-fields-v1`이다(지어낸 결제 승인 재시도, 가·나 두 프레임).

**시스템 구조 그림: 박스 종류를 알아보는 법(12-01 다섯째 세션, 사용자의 말은 "ㅇㅋ추천대로 다음").** 박스 종류(서비스, 저장소, 큐, 외부)에는 색을 쓰지 않는다. 종류는 모양과 글로 가른다. 저장소는 원통, 큐는 오른쪽에 세로줄을 그은 박스, 사람은 타원이다. 박스 둘째 줄에 mono 회색으로 `종류 · 기술이나 코드 이름`을 적는다(예: `DB · PostgreSQL`, `queue · Kafka`, `service · order-api`, `external`). 외부 시스템의 회색 채움은 강조색이 아니라서 둔다. 색은 변경 표시 셋과 배지 셋에만 쓴다. 근거는 색을 많이 쓸수록 "여기를 먼저 보라"는 신호가 약해진다는 것이다(에이전트 판단). 같은 방향은 visual-explainer("About 90% of the page is neutral", `plugins/visual-explainer/references/style-guide.md:18`), diagram-design(강조색은 한두 곳, `skills/diagram-design/SKILL.md:194`), pr-lens(종류는 아이콘, 색은 변경에만. 조사표의 [inf])다. 종류를 글로 적는 것은 C4다("Type is always explicit", `references/c4-model-skill/skills/c4-model/SKILL.md:90`). 반대 방향은 종류마다 색을 주는 일곱 곳이다(archify, system-design-primer, Understand-Anything, drawio-skill, dev.fast whiteboard, diagram-design의 역할별 채움, excalidraw-diagram-skill. 조사표를 에이전트가 나눈 것이다). 원통은 Excalidraw 도형에 없어 타원 둘, 선 둘, 채움 사각형, 화살표를 받는 투명 사각형을 묶어 그린다. 도구에 원통을 한 번에 그리는 기능을 둘지는 스펙에서 정한다. 약한 점은 묶음이라 사용자가 크기를 바꾸면 깨질 수 있다는 것(해 보지 않았다)과 큐의 모양은 관례가 약하다는 것이다. 기각한 안은 글만 적기(가), 종류마다 색(나), 글과 옅은 색(라)이다. 조사표는 `surveys/2026-12-01-system-structure.md`, 그림은 스냅샷 `session22-system-structure-v1`(가, 나)과 `-v2`(다, 라)다. 다른 그림 종류가 이 표기를 물려받는지는 묻지 않았다.

**시스템 구조 그림: 비동기 호출(12-01 여섯째 세션, 사용자의 말은 "추천대로 다음").** 비동기 호출은 검은 파선으로 그리고 라벨의 계약 이름 앞에 `async`를 적는다(예: `async · POST /notify`). 파선과 글자를 둘 다 쓴다. 이 안은 사용자가 냈다("파선 플러스 라벨 은 별루?"). 근거는 둘이다. 파선은 글자를 읽기 전에 눈에 들어와, 호출한 쪽이 응답을 기다리지 않는 곳을 그림 전체에서 한 번에 찾는다(에이전트 판단). 지워진 비동기 호출은 지워진 동기 호출과 선이 같아서 `async` 글자만 둘을 가른다(검사용 그림에서 확인). 같은 방향은 비동기를 파선으로 그리는 네 곳이다(dev.fast whiteboard `packages/review/instructions/whiteboard.d.ts:406`, visual-explainer `plugins/visual-explainer/references/diagrams.md:30`, diagram-design `skills/diagram-design/references/primitives-core.md:50`, archify의 데이터 흐름 그림 `archify/references/authoring-defaults.md:49`). 반대 방향은 선을 그대로 두고 라벨에 적는 두 곳이다(c4-model-skill `SKILL.md:95-97`, archify의 구조 그림 `authoring-defaults.md:11`). 파선은 뜻이 둘이 된다. 검은 파선은 비동기이고, 빨갛고 흐린 파선에 `REMOVED`가 붙으면 지워진 호출이다. 약한 점은 지워진 동기 호출도 파선이라 "파선은 비동기"로 익힌 사람이 잠깐 잘못 읽을 수 있다는 것이다(사람에게 시험하지 않았다). 기각한 안은 실선과 `async` 글자(가), 파선만(나)이다. 에이전트의 첫 추천은 가였고 근거로 든 "나에서는 비동기와 지워진 호출이 색 하나로만 갈린다"는 틀렸다(빨강, 흐림, `REMOVED` 셋으로 갈린다). 다섯째 세션의 임시 표기 "선은 모두 실선이다"는 이 결정으로 바뀐다. 그림은 스냅샷 `session23-async-arrow-v2`(가, 나, 다)와 `-v3`(검사용 프레임 추가)다. 검사용 프레임에서 배지와 계약 이름을 한 줄에 둔 모양은 정한 것이 아니다. 이 규칙은 시스템 구조 그림의 모든 화살표에 예외 없이 쓴다. 큐로 가는 화살표와 큐에서 받는 쪽으로 가는 화살표도 같다(사용자의 말은 "이거를 왜 따지지? 비동기는 파선에 라벨 하기로 규칙을 한거아냐?"). 선 모양은 화살표마다 정한다. 발행한 뒤 브로커의 확인을 기다리면 실선이고 기다리지 않으면 파선과 `async`다(사용자의 말은 "큐에 발행핳때 동기일수도 비동기일수도 잇는거아님!"). 큐에서 받는 쪽으로 가는 화살표는 기다리는 쪽이 없어 파선과 `async`다(규칙을 에이전트가 적용한 것이다). 다른 그림 종류에 이 표기를 쓰는지는 이 결정에 들어 있지 않다.

**시스템 구조 그림: 화살표 라벨(12-01 여섯째 세션, 사용자의 말은 "추천대로 다음").** 화살표 라벨은 두 줄이다. 첫 줄은 무엇을 하는 호출인지 적은 말이다(예: `결제 요청`, `발행`, `전달`). 둘째 줄은 mono 회색의 계약 이름이다(예: `POST /payments`, `async · payment.paid`). 계약 이름을 화살표에 두는 것은 "계약"의 "보일 계약"과 "자리"에서 이미 정했고, 이 결정은 그 위의 말 한 줄을 더한다. 근거는 계약 이름만으로는 호출의 목적이 읽히지 않는 경우가 있다는 것이다. 예시에서 `POST /v1/approve`는 무엇을 하는지 모르고, `async · payment.paid` 둘은 발행인지 전달인지 갈리지 않는다(에이전트 판단). 같은 방향은 C4(화살표마다 의도를 적고 컨테이너 사이에는 프로토콜을 적는다, `references/c4-model-skill/skills/c4-model/SKILL.md:96-97`)와 summarize-pr(라벨은 보내는 박스에서 받는 박스로 가는 문장의 동사이거나 움직이는 것의 이름, `references/mellamopablo-skills/skills/summarize-pr/SKILL.md:218`)이다. 반대 방향은 프로토콜만 적는 stack-diagram과 뜻이 뻔하지 않은 화살표에만 라벨을 다는 engineering-handbook이다(조사표 기준, 이 세션에 원문을 열지 않았다). 약한 점은 두 줄이라 화살표가 많으면 자리를 많이 쓴다는 것이다. 기각한 안은 계약 이름만 적기(가)다. 말 한 줄의 길이 한도와 계약 이름이 없는 화살표를 어떻게 적는지는 묻지 않았다. 그림은 스냅샷 `session23-arrow-label-v1`이다.

**시스템 구조 그림: 경계(12-02 일곱째 세션, 사용자의 말은 "오케이 추천대로").** 우리 시스템을 두르는 경계 하나를 그리고 왼쪽 위에 시스템 이름을 적는다. 그 안에 도메인(DDD의 bounded context, 같은 업무 개념과 용어가 통하는 범위)마다 묶음을 하나 그린다. 묶음의 기본 기준은 도메인이다. 지침에는 그릴 것(도메인 묶음)만 적는다. 레포, 배포 단위, 팀 경계를 금지하는 문장은 넣지 않는다(12-02 여덟째 세션에 사용자가 바로잡았다. 사용자의 말은 "이거는 안그리도록 하는건 아니지? 정한것만 그리는 지침을 넣는거지?"). 이 문서의 다른 곳에 남은 "레포·배포 단위·팀 경계는 그리지 않는다"는 "기본으로는 도메인으로 묶는다"로 읽는다. 사용자가 레포나 배포 단위로 묶어 달라고 하면 그렇게 그린다(에이전트 해석). 도메인이 하나뿐이거나 코드에서 도메인을 가를 수 없으면 묶음을 생략한다. 그때는 시스템 경계 하나만 남는다. 코드가 DDD로 짜여 있지 않아도 이 규칙을 쓴다. 사용자가 낸 방향이다("가 좋은데 여러 레포와 연관된 작업이라면? 그러면 다?", "뭔가 ddd 개념으로 잘보엿으면 좋겟는데", "난 ddd 를 잘표현할수잇으면 좋긴하겟어 개인적으로"). 근거는 사용자가 이 그림에서 판단하는 것이 책임의 경계, 곧 어느 서비스와 데이터가 어느 업무 영역의 것이고 어느 호출이 영역을 넘는가라는 것이다(에이전트 판단). 이 기준을 정해 주는 표준이나 베스트 프랙티스는 없다(조사표의 한 줄 결과). 같은 방향의 원문은 넷이다. Evans는 bounded context의 경계가 팀 조직, 코드베이스, DB 스키마로 드러난다고 쓴다(DDD Reference 2015, 원문 확인). Evans는 경계가 없는 곳에는 전체에 경계 하나를 긋고 big ball of mud라고 부르라고 쓴다(같은 문서, 원문 확인). 묶음 생략 규칙의 근거다. Microsoft는 bounded context 하나가 서비스 여럿일 수 있고 그 반대는 아니라고 쓴다(Newman 견해로 소개, 서브에이전트 보고). Brandolini는 bounded context가 팀이 아니라고 쓴다(Team Topologies 미니북 2023, 원문 확인). 배포 단위를 경계로 그리지 않는 근거는 박스 하나가 이미 배포 단위라는 것(`references/c4-model-skill/skills/c4-model/review-checklist.md:43`, 직접 열었다)과 C4·arc42가 배포 구조를 다른 그림으로 나눈다는 것이다(서브에이전트 보고). 레포를 경계로 그리라는 자료는 찾지 못했다. 반대 근거가 있는 것은 아니다. 반대 방향은 넷이다. C4는 묶음을 서비스 하나와 그 DB로 잡고 기준은 소유다(c4model.com/abstractions/microservices, 원문 확인). C4 FAQ는 경계를 그리기보다 bounded context 등으로 그림을 나누라고 한다(원문 확인). Structurizr의 그룹 예시는 조직 경계다(서브에이전트 보고). UML은 그림 종류 사이의 경계를 엄격히 강제하지 않는다(서브에이전트 보고). 참고 레포에서 안쪽 묶음을 그리는 세 곳은 기준이 도메인이 아니다. stack-diagram은 런타임·벤더·레포(`skills/stack-diagram/SKILL.md:33`), diagram-design은 계층·신뢰 경계(`references/type-architecture.md:56`), visual-explainer는 프로세스·네트워크·신뢰 구역(`references/diagrams.md:23`)이다. 약한 점은 DDD가 아닌 코드에서는 도메인을 에이전트가 짐작해서 묶는다는 것이다. Evans는 경계가 없는 시스템에서 경계를 적으려다 수렁에 빠진다고 경고한다(같은 문서, 원문 확인). 기각한 안은 시스템 경계 하나만 그리기(가)와 경계 없음(나)이다. 에이전트의 첫 추천은 가였다. 근거로 든 "안쪽은 확대 그림으로 본다"는 틀렸다. 확대 그림은 박스 하나의 속을 보이고, 어느 박스들이 같은 도메인인지는 보이지 못한다. 에이전트가 사전 지식으로 말한 "MSA는 서비스 하나가 bounded context 하나"도 틀렸다(위 Microsoft 줄). 묶음의 모양(옅은 회색 박스, 아래쪽의 회색 이름), 토픽 박스를 발행하는 쪽 도메인 묶음에 넣은 것은 예시 그림의 임시 모양이다. 미룬 것은 "다음에 정할 내용"의 "시스템 구조 그림의 경계에서 미룬 것"에 있다. 조사표는 `surveys/2026-12-02-boundary-criteria.md`, 그림은 스냅샷 `session24-boundary-v2`(가, 나, 다)다. 다른 그림 종류가 이 규칙을 물려받는지는 묻지 않았다.

**시스템 구조 그림: 꼭 그릴 것(12-02 여덟째 세션, 사용자의 말은 "오케이 추천대로").** 그린 서비스에 직접 닿는 셋을 꼭 그린다. 흐름을 시작하는 쪽(사람, 외부 시스템, 스케줄러, 우리의 다른 서비스), 그린 서비스가 호출하거나 호출받는 외부 시스템, 그린 서비스가 읽고 쓰는 저장소와 그 화살표다. 이 결정은 11-08의 "이해 수준"(질문의 답보다 넓게 그린다)이 남겨 둔 "얼마나 넓게"의 최소 폭이다. 근거는 이 셋이 빠지면 빠졌다는 사실이 그림에서 보이지 않는다는 것이다. 사용자가 이 그림에서 판단하는 것은 누가 흐름을 시작하는지, 어느 외부에 의존하는지, 어느 서비스가 어느 데이터를 가지는지다(에이전트 판단). 같은 방향은 넷이다. C4는 Context 그림에 행위자와 외부 시스템을, Container 그림에 내부 저장소를 넣고(`references/c4-model-skill/skills/c4-model/SKILL.md:14-15`) 외부 시스템을 빠뜨리지 말라고 쓴다(`SKILL.md:224`, `review-checklist.md:42`). humanlayer rpi는 시스템 설계를 논의할 때 서비스, 엔드포인트, 스키마, 큐, 저장소, 외부 시스템이 맞물리는 모습을 설명하라고 쓴다(`references/humanlayer-skills/plugins/rpi/skills/rpi/references/create-tdd/process.md:23`). pr-lens는 바뀌지 않은 이웃도 그려야 변경이 닿는 범위가 보인다고 쓴다(`references/pr-lens/packages/agent-skill/references/graph-document.md:40`). dev.fast whiteboard는 흐름을 사용자나 에이전트의 진입점에서 시작하고 저장소는 누가 읽고 쓰는지를 보인다(`references/whiteboard/packages/review/instructions/authoring.md:33,37`. 37번 줄은 구현 수준의 호출 경로 그림에 대한 줄이라 약하다). 다른 방향은 둘이다. archify는 노드와 화살표의 정해진 개수를 두지 않는다(`archify/references/authoring-defaults.md:9`). summarize-pr는 주요 경로만 그린다(`references/mellamopablo-skills/skills/summarize-pr/SKILL.md:213`, 오류 응답과 재시도 같은 예외를 빼라는 줄이다). 이 줄들은 이 세션에 직접 열었다. 위키 색인에서는 시스템 구조 그림에 무엇을 그릴지 말하는 아티클을 찾지 못했다. 스케줄러나 우리의 다른 서비스가 시작하는 흐름에도 같은 규칙을 쓴다는 것은 에이전트 판단이고 사용자가 따로 고르지 않았다. 이미 정한 규칙으로 답이 나와 묻지 않은 것은 제목과 요점 한 문장, 범례, 박스의 종류와 기술, 화살표의 라벨 두 줄과 비동기 파선, 경계와 도메인 묶음, 확인 못 한 관계의 `unknown`이다. 이것들도 템플릿의 "꼭 그릴 것"에 들어가는지, 공통 규칙으로만 두는지는 "템플릿에 적을 것"의 임시 판단(공통인 것은 다시 적지 않는다)을 따른다. 기각한 안은 서비스와 큐, 그 사이 호출만 그리기(가)와 박스마다 하는 일 한 줄을 셋째 줄에 적기(다)다. 다의 근거는 C4 하나다(요소마다 책임을 짧게 적는다, `SKILL.md:91`, `review-checklist.md:18`). 다를 추천하지 않은 근거는 박스가 하는 일을 이름, 도메인 묶음, 화살표의 말 한 줄이 이미 말한다는 것이다(에이전트 판단). 약한 점은 이름만으로 하는 일이 읽히지 않는 박스(`batch-worker` 같은)는 책임이 보이지 않는다는 것과 저장소가 많은 서비스는 그림이 커진다는 것이다(개수 한도에서 다룬다). 예시 그림에서 결제 서비스 아래에 결제 DB와 큐를 좌우로 벌려 둔 배치는 임시 모양이다. 그림은 스냅샷 `session25-must-draw-v1`(가, 나, 다)이다. 다른 그림 종류가 이 규칙을 물려받는지는 묻지 않았다.

**시스템 구조 그림: 개수 한도(12-02 아홉째 세션, 사용자의 말은 "오케이 추천대로").** 그릴 박스가 약 12개를 넘으면 그림을 둘로 나눈다. 박스는 사람, 서비스, 저장소, 큐, 외부 시스템을 모두 센다. 전체 그림은 도메인 묶음을 박스 하나씩으로 접어 그린다. 사람과 외부 시스템은 그대로 그린다. 질문과 관련된 도메인만 확대 그림으로 옆에 펼치고, 그 그림에는 꼭 그릴 것을 모두 그린다. 빼는 것은 없다. 한도를 넘지 않으면 접지 않는다. 도메인을 가를 수 없는 시스템도 접지 않고 한 장에 그린다. 근거는 사용자가 이 그림에서 판단하는 것이 어떤 도메인이 있고 어느 호출이 도메인을 넘는가인데, 박스가 많은 그림은 화면에 맞추면 글자가 읽히지 않는다는 것이다(예시의 박스 18개 그림은 2700×1420이다. 에이전트 판단). 접는 단위를 도메인으로 하는 것은 경계 결정과 확대 그림 결정(전체 그림을 남기고 확대 그림을 옆에 붙인다)을 이어 쓴 에이전트 제안이다. 넘으면 개요와 상세로 나누는 곳은 셋이다. diagram-design은 노드 9개(`references/diagram-design/skills/diagram-design/SKILL.md:242,250`), visual-explainer는 약 12개(`references/visual-explainer/plugins/visual-explainer/references/diagrams.md:24`), engineering-handbook은 약 15개다(`references/engineering-handbook/STYLE_GUIDE.md:364`. Mermaid의 한도이고 더 큰 그림은 Excalidraw로 보낸다, `:368`). C4의 System Landscape는 시스템이 약 7~10개를 넘으면 도메인으로 나눈다(`references/c4-model-skill/skills/c4-model/supporting-diagrams.md:45`, 시스템 여러 개를 보는 그림의 수다). C4는 한 그림에 레벨을 섞지 말라고 쓴다(`SKILL.md:223`, `review-checklist.md:41`). 도메인을 제자리에서 펼치지 않고 그림을 따로 그리는 것과 같은 방향이다. 다른 방향은 한도를 두지 않는 archify다(`references/archify/archify/references/authoring-defaults.md:9`). 위키 색인에서는 그림의 크기를 말하는 아티클을 찾지 못했다. 임시인 것은 셋이다. 숫자 12(써 보며 고친다. 사용자가 고른 꼭 그릴 것 그림은 서비스 셋에 박스 9개였다), 접은 도메인의 모양(겹친 박스 둘과 둘째 줄 `domain · 박스 3개`), 전체 그림의 박스와 확대 그림을 잇는 회색 선이다. 약한 점은 접힌 도메인의 서비스와 저장소가 펼치기 전에는 보이지 않는다는 것과, 박스 18개에서는 두 그림을 합친 박스 수(17)가 한 장(18)과 거의 같다는 것이다. 기각한 안은 한도를 두지 않고 한 장에 모두 그리기(가)다. 한도를 넘는 것을 글 목록으로 빼는 방식은 꼭 그릴 것과 충돌해 선택지로 내지 않았다. 묻지 않은 것은 셋이다. 펼친 그림이 다시 한도를 넘을 때, 사용자가 다른 도메인을 물을 때 확대 그림을 더 붙이는지, 범례에 접은 도메인을 어떻게 싣는지다. 그림은 스냅샷 `session26-count-limit-v1`이다(가 `n_a`, 나 `n_b`).

**순서.** 부품을 먼저 정했다. 그림 종류(시퀀스, 상태, ERD 등)별 디자인은 ①에서 다룰 그림을 정할 때 하나씩 정한다. 지금 스킬의 상황 23개(`plugin/skills/archdraw/references/routing-table.md`)도 재개편 대상이다.

**시스템 구조 그림: 도메인 사이의 관계(12-02 열째 세션, 사용자의 말은 "너 추천인 나 가 좋아보이긴하는데", "그냥 라벨로 하는게 낫지않아? 상류 하류? 나머지는 약어로 해도될거같아 ohs pl acl cf").** 도메인 묶음이 맞닿는 곳에 도메인 사이의 관계를 적는다. 어느 쪽이 상류이고 하류인지는 한국어 말 `상류`, `하류`로 적는다. 상류는 바뀌면 상대도 바뀌어야 하는 쪽이고 하류는 따라가는 쪽이다. 통합 패턴은 DDD의 약자를 네모 안에 적는다. `OHS`(Open Host Service, 공개 API), `PL`(Published Language, 공개 스키마), `ACL`(Anticorruption Layer, 번역 계층을 둔다), `CF`(Conformist, 번역 없이 그대로 쓴다)다. 범례에 뜻을 한 줄로 푼다. 말과 약자를 섞는 모양은 사용자가 냈다. 근거는 사용자가 이 그림에서 판단하는 것이 어느 호출이 도메인을 넘는가이고, 그다음 판단이 넘는 곳에서 한쪽이 바뀌면 다른 쪽을 얼마나 고쳐야 하는가라는 것이다. 번역 계층이 있으면 그 층만 고치고, 그대로 쓰면 여러 곳을 고친다(에이전트 판단). 표시가 넘는 곳에 있어야 사용자가 캔버스에서 그곳을 짚어 의도를 전한다. 상류·하류는 화살촉으로 알 수 없다. 화살표는 요청이나 메시지가 가는 방향이고, 의존은 하류가 상류에 기대는 방향이라 화살표와 같을 때도 반대일 때도 있다(Evans, DDD Reference 2015, 28쪽. 직접 읽었다). 표기의 출처는 Context Mapper다(`U`·`D` 글자와 네모 안의 패턴 약자. 예시 그림을 직접 봤다). 서비스·저장소 그림에 이 표기를 적는 선례는 찾지 못했다(0곳). 표기를 그리는 곳은 모두 context만 그린 그림이다(Context Mapper, ddd-crew). 다른 방향은 그림에 선만 긋고 관계를 글 목록에 적는 Microsoft다(web-fetch 보고). 위키와 참고 레포에서는 찾지 못했다. 약한 점은 셋이다. 범례가 한 줄 늘어난다. 팀 사이의 관계인 Partnership과 Customer/Supplier는 코드에서 확인할 수 없다(Evans 29쪽). 관계는 화살표 하나가 아니라 도메인 한 쌍에 붙어서, 같은 쌍에 통합 지점이 여럿이고 패턴이 다르면 한 표시로 적기 어렵다. 기각한 안은 적지 않기(가), 그림 아래 목록에 적기(다), 약자만 적기(나), 모두 풀어 쓴 한국어 말로 적기(나-2)다. 에이전트의 첫 추천은 약자만 적는 나였고, 사용자가 뜻을 물은 뒤 나-2로 바꿨다. 임시인 것은 표시의 자리(묶음 가장자리 밖, 화살표에서 떨어진 곳)와 범례의 풀이 말이다. 묻지 않은 것은 "다음에 정할 내용"의 "도메인 사이의 관계에서 미룬 것"에 있다. 조사표는 `surveys/2026-12-02-domain-relationship.md`, 그림은 스냅샷 `session27-domain-relationship-v3`의 `frameId`가 `r_e`인 요소다(x 11200, y 3460, 2110×770. 가·나·다는 `r_a`·`r_b`·`r_c`, 나-2는 `r_d`). `sips -c 820 2140 --cropOffset 3435 11190`으로 잘랐다. 다크 모드는 그리지 않았다.

**시스템 구조 그림: 화살표 방향(12-02 열째 세션, 사용자의 말은 "오케이 추천대로 가자").** 화살표는 요청이나 메시지가 가는 방향으로 그린다. 큐에서 컨슈머로 가는 화살표도 같다. 컨슈머가 큐를 구독해도 화살표는 큐에서 컨슈머를 가리키고 라벨은 `전달`이다. 응답은 그리지 않는다. 누가 누구에게 의존하는지는 화살표가 아니라 `상류`·`하류` 표시가 말한다. 근거는 "결제 결과가 어디로 가는가"가 결제, 큐, 주문으로 한 줄로 읽힌다는 것이다(에이전트 판단). 컨슈머에서 큐로 그리면 결제 → 큐 ← 주문이 되어 흐름이 끊긴다. C4는 두 방식을 모두 허용한다. 기본 예시는 왼쪽에서 오른쪽으로 "Sends messages to"이고, pub/sub를 강조하려면 방향을 바꿔도 된다고 쓴다(c4model.com/abstractions/queues-and-topics, web-fetch 보고. 그림은 읽지 못했다). sketchy는 화살표를 데이터나 제어가 흐르는 방향으로 둔다(조사표 `surveys/2026-12-01-system-structure.md`). 약한 점은 구독하는 쪽이 화살표의 꼬리가 아니라 머리에 있어, 구독을 "컨슈머가 큐를 가리킨다"로 익힌 사람이 처음에 헷갈린다는 것이다. 사용자가 그렇게 물었다("난 구독이라 거꾸로 그려야하는줄"). 기각한 안은 컨슈머에서 큐로 그리고 `구독`이라고 적기다. 그 안의 좋은 점은 화살표가 의존 방향과 같아진다는 것이다. 그림은 스냅샷 `session27-queue-direction-v1`의 `r_e`(정한 방향)와 `r_f`(기각한 안)다. `r_f`는 `sips -c 820 2140 --cropOffset 4285 11190`으로 잘랐다. 다른 그림 종류가 이 규칙을 물려받는지는 묻지 않았다.

**시퀀스 그림(12-02 열한째 세션, 권장안. 에이전트가 정함, 보고함. 사용자가 고른 것이 아니다. 사용자가 뒤집으면 그대로 고친다).** 조사표는 `surveys/2026-12-02-sequence.md`, 그림은 스냅샷 `session28-sequence-template-v1`의 `frameId`가 `s_t`인 요소다(x 13460, y 3640, 1630×1446. `sips -c 1500 1670 --cropOffset 3622 13440`으로 잘랐다. 지어낸 주문 생성 흐름, 참여자 여섯, 메시지 열둘).

- 화살표 셋의 구분. 요청은 검은 실선, 응답은 회색 실선(선만 회색이고 라벨은 요청과 같은 색), 비동기는 검은 파선과 `async`다. 파선의 뜻은 시스템 구조 그림과 같다. 근거는 응답이 방향으로 이미 갈리고 기다리는지는 방향으로 알 수 없다는 것, 두 그림이 캔버스에 나란히 놓인다는 것, 사용자가 12-01에 비동기를 파선과 글자 둘 다로 보이자고 골랐다는 것이다. 표준과 다르다. UML과 네 곳은 응답을 파선으로 그린다(whiteboard `packages/review/app/src/diagrams.tsx:493-503`, pr-lens `packages/renderer/src/svg/styles.ts:120-121`·`dataflow.ts:80-87`, answer-me-with-html `src/components/sequence.js:42`, show-me 예시). 약한 점은 새로 생긴 응답이 초록 실선이 되어 회색을 잃고 방향과 라벨로만 갈린다는 것이다(검사용 그림 `s_d`).
- 그릴 응답. 셋만 그린다. 흐름을 시작한 쪽으로 돌아가는 마지막 응답, 실패나 분기를 만드는 응답, 뒤 단계가 쓰는 값을 돌려주는 응답이다. 저장소 쓰기의 응답은 그리지 않는다. 근거는 사용자가 판단하는 것이 무엇이 돌아와서 다음 단계가 달라지는가라는 것이다(에이전트 판단). 모든 응답을 그리면 화살표가 두 배가 된다.
- 꼭 그릴 것. 흐름을 시작하는 쪽, 외부 시스템 호출, 상태를 바꾸는 쓰기(저장소 쓰기와 큐 발행), 비동기로 넘기는 곳, 사용자가 물은 경우(실패를 물었으면 실패 경로)다. 근거는 "시스템 구조 그림: 꼭 그릴 것"과 같다. 빠지면 빠졌다는 사실이 그림에서 보이지 않는다.
- 참여자. 시스템 구조 그림의 박스 규칙을 그대로 쓴다(사람은 타원, 저장소는 원통, 큐는 줄 그은 박스, 외부는 회색, 둘째 줄에 mono 회색 `종류 · 코드 이름`). 왼쪽에서 오른쪽으로 처음 등장하는 순서로 둔다.
- 생명선. 회색 가는 실선이다. 파선으로 그리지 않는다(UML, diagram-design, pr-lens는 파선이다). 파선의 뜻을 비동기 하나로 두려는 것이다.
- 분기와 반복. 옅은 회색 테두리의 틀로 묶고 왼쪽 위에 조건을 말로 적는다(`조건: PG사가 승인하면`, `아니면: ...`, `반복: 최대 3회, 2초 간격`). `alt`·`opt`·`loop` 같은 약자는 쓰지 않는다. 틀은 그림 하나에 하나이고 겹쳐 넣지 않는다. 더 필요하면 그림을 나눈다. 근거는 diagram-design이다(흩어진 화살표 대신 틀, 중첩 한 단, `type-sequence.md:13,81-82`). 약자를 쓰지 않는 근거는 12-02 열째 세션에 사용자가 약자의 뜻을 물어야 했다는 것이다.
- 활성 막대. 그리지 않는다. 누가 얼마나 오래 쥐고 있나가 질문이면 시간축 그림으로 그린다(에이전트 판단). 자기 호출도 그리지 않고, 필요하면 그림 아래 메모에 적는다(archify `renderers/sequence/README.md:108-115`).
- 라벨과 번호. 화살표 라벨은 두 줄이다(말 한 줄과 mono 계약 이름. 응답은 말 한 줄과 상태 코드·돌려주는 값). 말 앞에 번호를 붙인다(질문 12). 그림 아래 목록에는 라벨로 말하지 못한 것만 적는다(트랜잭션 경계, 실패해도 나가는 응답 같은 것). 질문 12의 "그림 아래에 단계 설명을 번호 순으로 적는다"를 이 종류에서 좁힌 것이다. 사용자가 고른 결정을 건드리므로 보고에서 따로 밝혔다. 근거는 시퀀스 그림에서는 세로 순서와 라벨의 말이 이미 단계 설명이라는 것이다(에이전트 판단).
- 개수 한도. 참여자 약 6, 메시지 약 12를 넘으면 그림을 나눈다(정상 경로와 실패 경로, 또는 구간별). 숫자는 임시다. 근거는 diagram-design(생명선 5, 메시지 12, 넘으면 정상 경로와 실패 경로로, `type-sequence.md:89-97`)과 "시스템 구조 그림: 개수 한도"의 약 12다. pr-lens는 참여자 12, 메시지 64까지다(`graph-document.md:112-113`).
- 변경 표시, 제목과 요점 한 문장, 범례, 배지, `unknown`은 공통 규칙을 그대로 쓴다.
- 정하지 않은 것. 틀의 조건 글자와 모양의 세부, 다크 모드, 응답 시간이나 타임아웃 값을 그림에 적는 자리다.

**나머지 아홉 종류의 템플릿 초안(12-02 열한째 세션, 권장안 초안. 에이전트가 정함. 끝나지 않았다).** 사용자에게 보고하지 않았다. 아홉 종류의 조사표는 아직 쓰지 않았다. 아래 `파일:줄`은 이 세션에 에이전트가 직접 연 줄이다. 그림을 그려 검수한 것은 셋이다(상태, 흐름·분기, 유스케이스. 스냅샷 `session28-kinds-a-v1`의 `frameId`가 `k_state`, `k_flow`, `k_usecase`인 요소, x 15900, y 0·720·1810, 1620×640·1420×1010·1500×760). 그리지 않은 것은 여섯이다(코드 구조, 데이터 모델, 배포 구조, 시간축, 데이터 흐름, 기술 개념 그림). 그리지 않은 종류의 규칙은 그림으로 확인하지 않은 생각이다.

- 공통 규칙을 물려받는 범위.
  - 색은 모든 종류에서 변경 표시 셋과 배지 셋에만 쓴다. 종류를 가르는 데는 모양, 글, 채움 무늬를 쓴다.
  - 파선은 모든 종류에서 뜻이 하나다. 보내는 쪽이 기다리지 않는 것이다(`async`, `batch`). 참고 자료가 파선을 다른 뜻으로 쓰는 세 곳에서는 실선으로 그린다. 코드 구조의 구현과 의존(UML, diagram-design `type-uml-class.md:33,37`, archify `renderers/class/README.md:54,57`, drawio-skill `diagram-types.md:28`), 데이터 모델의 FK(drawio-skill `diagram-types.md:18`, archify의 non-identifying, pr-lens의 강제하지 않는 참조 `graph-document.md`의 "enforced: false"), 배포 구조의 구역 테두리(diagram-design `type-deployment.md:9`, visual-explainer `diagrams.md:23`)다.
  - 박스 규칙(사람은 타원, 저장소는 원통, 큐는 줄 그은 박스, 외부는 회색, 둘째 줄에 mono 회색 `종류 · 코드 이름`)은 시퀀스, 유스케이스, 배포 구조, 데이터 흐름이 그대로 쓴다. 타원은 어느 종류에서나 사람이다. 그래서 유스케이스는 타원이 아니라 둥근 박스로, 흐름의 시작과 끝은 점으로 그린다.
  - 화살표의 뜻은 종류마다 한 줄로 정하고 범례에 적는다. 구조·시퀀스·배포는 요청이나 메시지가 가는 방향, 코드 구조는 의존 방향(쓰는 쪽에서 쓰이는 쪽으로), 상태는 전이, 흐름·분기는 다음 단계, 데이터 흐름은 데이터의 이동, 데이터 모델은 화살표 없이 관계선이다.
  - 묶음(옅은 회색 둥근 사각형과 회색 이름)은 도메인(구조, 데이터 모델), 레이어·모듈(코드 구조), 구역(배포), 시스템 범위(유스케이스), 주체별 레인(흐름·분기, 시간축)에 쓴다.
  - 개수 한도는 종류마다 약 12를 기준으로 하고, 넘으면 접거나 나눈다.
- 상태 그림(그림 검수함). 상태는 둥근 박스이고 둘째 줄에 저장되는 값을 적는다(`status = 'PAID'`. whiteboard `animations/state-machine/README.md:13`). 시작은 채운 점, 더 나갈 곳이 없는 상태는 두 겹 테두리다(archify `renderers/lifecycle/README.md:62-63`). 전이 라벨은 무엇이 일어나면 넘어가는지 말 한 줄과 mono 이벤트·메서드 이름이고, 조건은 `[조건]`으로 적는다(diagram-design `type-state.md:14`). 꼭 그릴 것은 시작, 끝 상태 모두, 모든 전이의 라벨, 실패·취소로 가는 전이, 되돌아가는 전이, 재시도의 횟수·간격·포기한 뒤 가는 곳이다. 어느 상태에서나 일어나는 전이는 화살표를 모두 그리지 않고 그림 아래 한 줄로 적는다(`type-state.md:21`). 상태 약 8개를 넘으면 나눈다(archify는 주 경로 여섯, `README.md:99`). 상태 종류별 색은 쓰지 않는다(archify는 쓴다, `README.md:60-61`). `no test: <무엇>`은 이미 정한 조건에서 전이 옆에 붙는다.
- 흐름·분기 그림(그림 검수함). 단계는 사각형이고 둘째 줄은 mono 코드 이름이다. 갈림은 마름모이고 나가는 화살표마다 조건을 꼭 적는다. 출구는 셋까지다(diagram-design `type-flowchart.md:6-11,17-18`). 시작은 채운 점, 끝은 테두리 두른 점이고 끝마다 어떻게 끝났는지 적는다. 위에서 아래로 그린다. 주체가 둘 이상이면 주체마다 레인으로 나눈다(archify `renderers/workflow/README.md:236`, diagram-design `type-swimlane.md:8-11`). 실패·대기·재시도 길은 정상 길 옆으로 뺀다(archify `README.md:240`). 꼭 그릴 것은 무엇이 흐름을 시작하나, 모든 끝, 갈림의 모든 출구와 조건, 실패하면 가는 곳, 사람이 기다리거나 승인하는 단계, 상태를 바꾸는 단계다. 단계 약 12개, 갈림 약 4개를 넘으면 정상 길과 예외 길로 나눈다.
- 유스케이스 그림(그림 검수함. 근거가 얇다. 참고 레포 19곳에 0건이고 UML과 원문 클립 하나뿐이다, `raw-articles/OOD 7 - ...md:50-74`). 왼쪽에 사람(타원), 가운데 시스템 범위를 두른 큰 박스, 그 안에 시스템이 해 주는 일(둥근 박스, "주문을 취소한다"처럼 동사로 끝나는 말), 오른쪽에 외부 시스템과 스케줄러다. 화살표는 그 일을 시작하는 쪽에서 그 일로, 그 일이 부르는 외부로 간다. `include`·`extend`는 그리지 않고 꼭 필요하면 말 한 줄(`항상 거친다`)로 적는다. 꼭 그릴 것은 모든 행위자(사람, 외부 시스템, 스케줄러), 시스템 범위, 이번에 빼는 일이다. 일 약 10개, 행위자 약 5를 넘으면 행위자별로 나눈다.
- 코드 구조 그림(그리지 않음). 박스는 타입이나 모듈이고 둘째 줄은 mono `interface`·`class`·`module`이다. 레이어나 모듈을 묶음으로 그리고 프로젝트가 쓰는 이름을 적는다(헥사고날, 클린, 3티어 이름 그대로). 바깥 레이어를 위에, 안쪽을 아래에 두어 정상 의존이 모두 아래를 향하게 한다(diagram-design `type-dependency.md:7`). 화살표는 모두 실선이고 의존 방향이다. 관계 종류는 말 한 줄(`호출`, `구현`, `상속`, `소유`)과 화살촉으로 가른다(구현과 상속은 빈 삼각형). 멤버는 판단에 필요한 공개 메서드만 다섯 개까지 적는다(`type-uml-class.md:47,53-54`, archify `class/README.md:30`). 꼭 그릴 것은 레이어·모듈 묶음, 레이어를 넘는 의존의 방향, 포트(인터페이스)와 그 구현체, 바깥과 닿는 곳(컨트롤러, 저장소 구현, 외부 클라이언트)이다. 레이어 규칙을 어기는 의존은 `DEFECT` 배지 대상이다. 박스 약 9개를 넘으면 묶음을 접는다(`type-dependency.md:22`). 예시 계획. 주문 서비스의 속을 세 줄로 그린다. `adapter` 줄에 `PgPaymentClient`, `OrderController`, `JpaOrderRepository`, `application` 줄에 `PaymentPort`, `OrderService`, `OrderRepository`, `domain` 줄에 `Order`와 추가되는 `RefundPolicy`다. 지워지는 것은 `OrderController`에서 `PgPaymentClient`로 가는 직접 호출이다.
- 데이터 모델 그림(그리지 않음). 테이블은 "계약"에서 정한 표 카드를 그대로 쓴다. 관계선은 실선이고 FK 컬럼의 줄에서 가리키는 컬럼의 줄로 잇는다(diagram-design `type-db-schema.md:18,37`). 양쪽 끝에 개수를 까마귀발로 그린다(archify `renderers/erd/README.md`의 Input 절, visual-explainer `diagrams.md:25`). 선의 라벨은 삭제 규칙이다(`ON DELETE CASCADE`. `type-db-schema.md:39`). DB가 강제하지 않는 참조는 실선에 `FK 없음`이라고 적는다. 컬럼은 판단에 필요한 것만 적고 나머지는 `+ N more columns`로 적는다(`type-db-schema.md:13`). 도메인이나 저장소마다 묶음으로 나눈다(archify의 domain bands, pr-lens의 store). 꼭 그릴 것은 PK, FK와 가리키는 곳, NULL 허용, 유니크, 관계 양쪽의 개수, 삭제 규칙, 바뀐 컬럼과 바뀐 테이블이 가리키는 그대로인 테이블이다(pr-lens `graph-document.md`의 Data model 절). 코드에 스키마가 없는 설계 단계에는 엔티티 이름과 핵심 필드만 그린다. 테이블 약 6개, 줄 약 8개를 넘으면 도메인별로 나눈다(`type-db-schema.md:32`). 예시 계획. `order_items`, `orders`, `payments` 세 테이블에 `int → bigint` 수정, 추가 컬럼, 삭제 컬럼을 하나씩 넣는다. Excalidraw의 `crowfoot_many`·`crowfoot_one` 화살촉이 그려지는지는 확인하지 않았다.
- 배포 구조 그림(그리지 않음). 구역(환경, 네트워크 경계)은 묶음이고 이름은 `종류 · 이름`이다(`subnet · private`). 박스는 실행 단위이고 둘째 줄에 `종류 ×복제 수 · 기술`을 적는다(`pod ×3 · EKS`. diagram-design `type-deployment.md:13,36`). 화살표는 네트워크 경로이고 라벨은 말 한 줄과 `프로토콜:포트`다(`type-deployment.md:15,38`). 환경 하나에 그림 하나다(c4-model-skill `supporting-diagrams.md:62`). 꼭 그릴 것은 구역, 구역을 넘는 경로의 프로토콜과 포트, 복제 수, 밖에서 들어오는 입구, 매니지드 서비스와 그 위치다. 하나뿐인 지점은 `RISK` 배지 대상이다. 구역 약 3개, 박스 약 8개를 넘으면 환경이나 구역별로 나눈다(`type-deployment.md:21-29`). 예시 계획. 밖에 구매자와 PG사, `subnet · public`에 ALB와 NAT, `subnet · private`에 주문·결제 서비스와 추가되는 알림 워커, `subnet · data`에 주문 DB와 결제 이벤트, 지워지는 것은 bastion이다.
- 시간축 그림(그리지 않음. 근거가 얇다). 가로가 시간이고 왼쪽에서 오른쪽으로 흐른다. 주체마다 레인 한 줄이다. 구간은 막대, 순간은 점이다. 축에 단위와 눈금을 꼭 적고 간격은 실제 시간에 비례한다(diagram-design `type-timeline.md:10,13-14`). 줄인 구간은 끊긴 표시를 한다(archify `renderers/timeline/README.md`의 Axis 절). 일하는 구간은 흰 막대, 기다리는 구간은 빗금 막대다. 막대마다 길이를 숫자로 적는다(archify `renderers/waterfall/README.md`의 Layout 절). 지어낸 값이면 `example:`, 잰 값이면 출처(로그, 트레이스) 한 줄을 적는다(archify는 `evidence` 배지가 필수다). 꼭 그릴 것은 단위와 눈금, 막대의 길이, 누가 누구를 기다리나, 겹치는 구간이다. 레인 약 6, 막대 약 12를 넘으면 나눈다. 예시 계획. PG 승인을 재고 잠금 밖으로 빼는 변경안을 결제 A와 결제 B 두 레인으로 그린다. 이 종류는 실제 시스템 그림 하나를 본 것이 전부다(`references/system-design-notes/.../pessimistic-locking.png`, 12-01).
- 데이터 흐름 그림(그리지 않음). 박스는 구조 그림의 규칙을 그대로 쓴다. 화살표는 데이터의 이동이고 라벨 첫 줄은 옮겨 가는 데이터의 이름이다. 수단의 이름이 아니다(archify `renderers/dataflow/README.md:134-135`). 둘째 줄은 mono 형태와 민감도다(`orders 행 · PII`. 같은 문서 `:136-137`). 배치와 비동기 이동은 파선과 `batch`·`async`다(같은 문서 `:139-140`). 갈림과 반복은 그리지 않는다. 꼭 그릴 것은 데이터가 처음 생기는 곳, 마지막에 쓰는 곳, 저장되는 곳 모두, 형태가 바뀌는 처리, 민감한 데이터가 지나는 길이다. 예시 계획. 구매자, 주문 서비스, 주문 DB, 정산 배치, 정산 DB, 판매자를 한 줄로 그리고, 추가되는 분석 이벤트 큐와 지워지는 외부 분석 업체 덤프를 아래 줄에 둔다.
- 기술 개념 그림(그리지 않음. 근거가 얇다). 개념마다 모양이 달라 템플릿이 모양을 정하지 않는다. 정하는 것은 넷이다. 그 개념의 동작을 닮은 모양으로 그린다(excalidraw-diagram-skill `SKILL.md:180-192`). 우리 시스템의 실제 이름과 값으로 그리고, 지어낸 값이면 `example:`을 붙인다. 그림 하나에 개념 하나를 그리고, 바뀌기 전과 뒤는 변경 표시로 보인다(whiteboard `animations/before-after-structure/README.md`). 강조는 색이 아니라 굵은 선으로 한다. 꼭 그릴 것은 이 개념이 푸는 문제 한 문장, 움직이는 것(무엇이 어디로 가나), 한계가 드러나는 경우 하나다. 예시 계획. 캐시 노드 넷의 해시 링에 노드 하나를 넣을 때 옮겨 가는 키를 그린다.
- 대안 비교(⑦)와 그 밖에 에이전트가 정하기로 한 것(초안, 원문 대조 전). 대안은 대안마다 프레임 하나로 나란히 그린다. 같은 요소는 같은 자리에 둔다. 요점 한 문장에 차이를 쓰고 그림 아래에 얻는 것과 잃는 것을 한 줄씩 적는다. 변경 3색은 대안의 차이에 쓰지 않는다. 아직 코드에 없는 설계안은 변경 표시를 그대로 쓰고 그림에 `proposed` 글자 하나를 붙인다(`example:`과 같은 자리). 사람이 정한 이름과 묶음은 같은 캔버스 세션의 뒤 그림 모두에 쓴다.
- 남은 검사. 열한 템플릿의 꼭 그릴 것을 AI SDLC 단계별 판단 목록과 대조한다(12-01에는 종류의 목록만 대조했다).

### 진행 방식

- 전면 개편이다. 그림 규칙·화면과 "꼭 다룰 것" 목록도 다시 정한다. 현재 규칙과의 차이는 문제로 세지 않는다.
- 지금은 스펙만 정한다. 코드 구현 방향은 스펙 뒤에 다룬다.

**묻기 전 준비(11-17 사용자 지적).** 사용자가 짚어 줄 때까지 기다리지 않는다. 묻기 전에 이 문서가 정해 둔 참고 레포와 위키 아티클을 먼저 본다. 그림에 둘지 말지 같은 범위 질문도 같다. 준비하지 않은 질문은 내지 않는다.

**11-17에 틀린 것.** 다시 하지 않는다.

- 참고 자료를 보지 않고 위키 글 하나로 질문과 추천을 냈다.
- 지적받은 뒤에는 "레포 몇 곳이 이렇게 한다"를 세는 것을 추천의 근거로 삼으려 했다. 기준은 다수가 아니라 목표다.
- 질문과 보고를 길게 썼다. 줄여 달라는 말을 듣고는 추천의 근거까지 빼서, 사용자가 근거가 어디 있느냐고 다시 물었다.

**11-17 둘째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 질문 앞에 지금 어느 단계인지와 이 질문이 무엇을 정하는지를 쓰지 않았다("이게 지금 무슨 질문이야? 지금 무슨 진행상황이고").
- 한 질문에 결정 둘을 섞었다. "넣을지"와 "어떤 방식으로"를 같이 물었고, 나중에는 결함 지적 질문을 덧붙였다. 한 질문은 결정 하나다.
- 질문을 고쳐 다시 물으면서 선택지와 근거를 뺐다("선택지랑 추천 방향과 근거 말 안 해?"). 다시 물을 때도 선택지, 추천, 근거를 모두 쓴다.
- 지어낸 이름 "먼저 볼 곳"을 설명 없이 썼다("먼저 볼 곳인데 뭔데?"). 이 문서의 말을 쓰고, 처음 쓸 때 뜻과 예를 붙인다.
- 참고 레포를 인용하면서 그 도구가 무엇인지, 그 줄이 무엇을 말하는지, 어느 쪽 근거인지 쓰지 않았다("뭔 소리야?"). pr-lens의 같은 줄을 반대쪽 근거로도 썼다. 인용은 원문 전체를 읽고 한쪽 근거로만 쓴다.
- 이전 세션의 결정을 "정해진 것(11-08)"이라고만 썼다("이건 또 뭔 소리래? 정한 것?"). 이전 결정을 꺼낼 때는 무엇을 정했는지와 예를 같이 쓴다.
- 캔버스 예시가 무슨 상황인지 설명하지 않았다("지금 이거 무슨 예시인 거야?"). 예시를 보일 때 지어낸 상황과 그림마다 다른 점을 먼저 쓴다.
- 내보낸 이미지에서 화살표 이름표가 화살표를 가린 것을 보고도 넘어갔다("니가 그려놓고 검수를 안 하네?"). 보이기 전에 겹침과 잘림을 고친다. 그때는 박스 사이 간격 110px가 이름표 폭과 같았고, 210px로 넓혀 고쳤다.
- 예시 그림의 설명 글을 한 선택지에 유리하게 썼다. 사용자가 짚기 전에 에이전트가 고쳤다. 선택지 설명은 각 그림에 무엇이 있는지만 쓴다.

**11-19에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 보고를 길게 썼다. 같은 세션에 세 번 들었다("장황하네 다시보고해"). 보고는 결론 한 줄과 불릿 서너 개로 쓴다.
- 검색 요약만 보고 원문을 열지 않은 채 설명했다("왜 안읽어?"). 대상은 `anthropics/claude-plugins-community`의 `eli5` 스킬이었다. 설명하기 전에 원문을 연다.
- 문서 안의 말(조사표, 검사 스크립트, 후보 목록)을 뜻 없이 썼다("이게 정확히 무슨말이지?", "이건또 뭔말이냐"). 처음 쓸 때 한 문장으로 뜻을 붙인다.
- 확인할 수 있는 일을 "그대로 두자"고 추천했다("누가 넘어가래? 한번 체크해"). 예전 조사표에 Sketchy 행을 채우는 일이었다. 에이전트가 바로 확인할 수 있는 것은 확인한 뒤 보고한다.
- 레포의 성격을 한쪽만 말했다("아 소프트웨어용이 아니여?"). Sketchy를 "일반 설명 도구"라고만 쓰고 레포 구조를 그리는 기능을 빠뜨렸다. README의 기능 목록을 읽고 말한다.
- 참고 레포의 기능 이름만 대고 선택지의 근거로 썼다("이렇게하자는거야? 뭔소리지", 셋째 세션). dev.fast whiteboard의 Decision log를 "별도 목록" 선택지의 근거로 댔는데, 실제로는 에이전트 세션 기록을 저장해 코드 줄에서 거꾸로 찾는 기능이다(`README.md:78`, `packages/review/instructions/trace-archaeology.md:3,24-30`). 그림 옆 목록이 아니다. 인용하기 전에 그 기능이 사용자에게 무엇을 보여 주는지 원문에서 확인하고, 우리 선택지와 같은 것일 때만 근거로 쓴다.
- 답을 받기 전에 질문을 바꿨다("내가 질문 대답안햇는데 왜 자꾸 질문이 바껴?", 셋째 세션). 사용자가 되묻거나 다른 걱정을 말할 때마다 답 끝에 새 질문을 붙였다. "스스로 정한 것" 하나를 두고 질문이 여덟 가지로 바뀌었다(같은 목록에 적을지, 비교해 찾을지, 누가 정했나 붙일지, 가벼운 형태로 갈지, 표시할지, 표시 모양, 범례 모양, 범례를 누가 만드나). 사용자가 되물으면 그 물음에만 답하고, 열려 있던 질문을 같은 말로 다시 묻는다. 새로 생긴 질문은 "다음에 정할 내용"에 적고 꺼내지 않는다.
- 예시에 단계를 빠뜨렸다("요청하는데 왜 그림을 그려??", "보통 구현전에 아키텍처를 설꼐하지?"). 구현 요청 뒤에 사용자가 그림을 요청하는 단계를 빼고, 구현 후 경우만 들었다. 예시는 구현 전 설계와 구현 후를 둘 다 든다.
- 스펙 단계에 구현 방법을 끌어왔다(요청과 diff 비교, 요소마다 출처 붙이기, 서버 거절). 사용자가 "디시젼 로그를 하자는건가 설마"라고 했다. 사용자가 겪는 일만 묻고, 구현 방법은 사용자가 물을 때 답한다.

**11-19 넷째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 재개해서 상황을 보고한 뒤 지난 세션에 정한 것을 말하지 않고 다음 질문 준비로 넘어갔다("정해진게 하나도없는데 그냥 자꾸 넘어가는거같네?"). 재개하면 정한 것과 정하지 않은 것을 먼저 말한다.
- 참고 레포 18곳을 읽는 서브에이전트를 묻지 않고 띄우려 했다. 사용자가 두 번 멈췄다. 첫 번째는 재개 직후였고, 두 번째는 사용자가 "참고들은.?"이라고 물은 뒤였다. 조사 서브에이전트는 사용자가 시킬 때만 띄운다. 그 전에는 이 문서가 그 주제에 적어 둔 파일을 직접 열고, 연 범위를 말한다(에이전트 해석. 사용자가 이유를 말하지는 않았다).
- 한 예시에서 `RISK`와 `ISSUE`를 같은 재시도 문제에 붙였다("리스크랑 이슈의 차이는 머야? 헷갈리네"). 종류가 다른 표시는 서로 다른 곳에 붙인 예로 보인다.
- 번호를 숫자로 그렸다("숫자는 너무 절차 같아보이나 플로우?나 프로세스?"). 순서가 아닌 것에 숫자를 쓰지 않는다.
- 임시로 고른 모양(원 글자, a·b·c)을 임시라고만 쓰고 그렸다("a,b,c 저렇게해야해..? 그리고 위험 표시는 구린데?"). 임시 모양은 이미 정한 모양(배지)에 맞춰 그린다.

**11-29에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 우리 선택지와 다른 것을 말하는 줄을 추천의 근거로 댔다("이건 머야"). diagram-design `SKILL.md:43`은 강조색 하나를 1~2곳에만 쓰라는 줄이다. 강조하는 곳의 개수를 말하고, 배지 종류마다 색을 줄지는 말하지 않는다. 회색 배지 안의 근거로 댔다가 철회했다. 개수 제한을 물을 때의 근거다.
- 되물음에 답하면서 근거를 다시 늘어놓고 추천을 흐리게 말했다("아니 그니깐 장황해 머 어떻게 하자고"). 사용자가 한쪽으로 기울었고 추천이 약하면 "그쪽으로 하자"고 한 줄로 말한다.

**11-29 둘째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 위키 페이지만 읽고 원문 클립을 열지 않은 채 추천했다("위키 참고해봄?", "로우아티클 참고한거지?"). 위키를 근거로 댈 때는 그 줄이 가리키는 `raw-articles` 원문을 먼저 연다.
- 사용자가 방향을 말했는데 "이대로 적을까요"를 두 번 물었다("그래서 어떻게 하자는 거야"). 사용자가 낸 안에 동의하면 "그렇게 한다"고 한 줄로 말하고 기록한다.
- 예시 하나에 소통(메모)과 직접 고친 것(지우기)을 섞었고, "노란 메모는 에이전트에게 하는 말"이라고 모양으로 구분하듯 말했다("이게 먼소리야? 그냥 손글씨 쓰거나 텍스트 박스로 할 수도 있잖아"). 사용자가 캔버스에 쓰는 방식을 한 가지로 가정하지 않는다.
- 보고와 질문이 길다("너무 장황해"). 세션을 시작할 때 들었다.

**11-29 셋째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 상황 보고에서 닫은 결정을 하나씩 늘어놓았다("아 장황해 다시보고해"). 상황 보고는 결론 한 줄과 불릿 서너 개다. 닫은 것은 묶어서 한 줄로 말한다.
- 참고 자료가 무엇인지 물었는데 "그림 표현을 보완할 샘플" 절을 빼고 답했다("그런말을 왜안햇어?"). 참고 자료를 물으면 동작 참고, 디자인 샘플, 아티클 세 묶음을 모두 말한다.
- 원문을 grep 줄만 보고 summarize-pr의 "Implicit" 라벨을 "`AGENT` 배지의 첫 선례"라고 말했다. 전체를 읽으니 그 라벨은 그림이 아니라 글 카드에 붙고, 작성자가 쓴 결정에만 붙는다. 사용자는 "근데 우린 pr만 요약하는 도구는 아닌거알지?"라고 짚었다. 선례라고 말하기 전에 원문 전체를 읽고, 그 도구가 무엇을 하는 도구인지와 가져오지 않을 부분을 같이 말한다.

**12-01에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 상황 보고를 불릿 넷에 그림 얘기까지 붙여 썼다("아 장황해"). 결론 한 줄, 한 줄짜리 불릿 서너 개, 질문 한 줄로 쓴다.
- 질문을 두 그림의 차이와 추천으로만 보였다("아 질문이 머야? 우리 플러그인의 의도와 목표와 해결하려는 문제에 집중해"). 질문은 첫 문장에 굵게 한 문장으로 쓴다. 그다음 목표(사용자가 어디를 봐야 하는지, 무엇을 판단하는지)에서 시작해 이 결정이 왜 필요한지를 쓴다. 이 형식으로 물은 질문 9, 11은 바로 답을 받았다.
- 통한 것. 사용자가 셋째 안을 내며 망설이면(질문 10) 그 안을 바로 캔버스에 그리고 추천을 그쪽으로 바꿔 한 줄로 말한다. 닫은 뒤 다음 질문은 같은 답에서 바로 낸다(사용자의 말은 "추천대로 다음", "오케이 다음").
- 사용자가 폰으로 볼 때가 있다("브라우저 프리뷰로 나 폰이야"). 캔버스는 T3 브라우저 미리보기 탭으로 열고, 답에 스크린샷도 같이 넣는다.

**12-01 셋째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 지금 스킬(상황 23개)과 참고 레포의 습관을 근거로 그림 종류를 줄이고 클래스 그림을 뺐다("몬개소리야 아예재개편이라니깐?? 우리 목펴와 해결하려는 문제에 집중해서 만들라니깐??? 이해를 못햇어?"). 재개편의 질문은 지금 스킬에서 출발하지 않는다. "지금 23개에 없다"는 근거가 아니다. 선택지는 목표와 사람이 판단하는 것에서 뽑는다.
- 참고 레포 세 곳만 열고 종류의 수를 추천했다("참고 레포들과 시스테 디자인리나 llm wiki 참고한 결과야??? 5가지 종류가 먼데 그래서"). 묻기 전에 동작 참고, 디자인 샘플, 소프트웨어 엔지니어링 레포, 위키를 연다. 사용자는 뒤에 같은 것을 다시 짚었다("그래서 내가 소프트웨어 엔지니어링 관련 참고레포도 보라햇잖아… 그래서 추천이머냐고 그림종류").
- 지적 한 번에 추천의 숫자가 다섯에서 여섯으로 바뀌었다("이러면 너의 추천 못믿겟는데??"). 그 뒤에도 축이 세 번 바뀌었다(판단 목록, AI SDLC 단계, 엔지니어링 종류). 사용자는 "아니 어떻게 하자는거야 aisdc로 가야해? 엔지니어링 종류에 가야해? 아니면 융합해야해? Pstack 처럼?"이라고 했다. 준비가 끝나기 전에는 추천을 내지 않는다. 추천을 바꿀 때는 무엇이 틀렸는지 한 줄로 말하고 새 추천을 한 문장으로 낸다.
- 사람이 판단하는 것의 목록을 PR 리뷰 자료(pr-for-humans, 위키의 리뷰 깊이)에서만 뽑았다("너의 제안은 좀 이상한데?? 우리는 전개발 사이클에 사용할수잇어야하는데?? Ai sdv"). 범위는 AI SDLC 전체다.
- 답이 길었다("장황해 어떻게하자는거야?"). 사용자가 "어떻게 하자는 거야"라고 물으면 첫 문장에 할 일 하나를 쓴다.
- 사용자가 준 방향. 사람이 주로 판단해야 하는 것은 빼지 않는다("사람이 주로 판단해야하는건 뮤조건 빼면 안되겟지? Llm wiki에도 잇을것이고"). 사용자가 만든 pr-for-humans 플러그인을 참고한다("내가 클로드코드 프로젝트에 리뷰폴 휴먼 플러그링 만들엇잖아 알지?").

**12-01 넷째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- "첫 버전"을 이유로 범위를 줄였다("첫버전이라고 스펙 하향시키지마 이해햇어? 정석으로 가 경험적으로 가"). 종류를 여덟으로 묻고 기술 개념 그림을 뺐다. 첫 버전이라는 이유로 스펙을 낮추지 않는다. 범위는 표준(UML, C4)과 실제 설계 자료가 쓰는 그림에서 뽑는다. "첫 버전의 ○○"라는 말로 묻지 않는다.
- 뺀다는 말의 뜻을 쓰지 않았다("기술 개념 그림은 안넣는게 무슨말이지"). "종류로 넣지 않는다"가 그리지 않는다는 뜻인지 템플릿을 만들지 않는다는 뜻인지 적지 않았다. 무엇을 빼자고 할 때는 사용자가 겪는 차이를 한 문장으로 쓴다.
- 지시를 받은 뒤 답이 늦었다("그래서 추천대로 하면 된다는거야?"). 사용자가 방향을 고치면 조사를 더 하기 전에 "그대로 되는지, 안 되는지"를 첫 문장으로 먼저 답한다.
- 표준과 대조하지 않고 목록을 추천했다. 판단 목록에서만 뽑았고, 대조하니 유스케이스와 데이터 흐름이 빠져 있었다. 종류나 범위를 추천하기 전에 표준의 목록과 한 줄씩 대조한다.
- 원문 그림을 잘못 읽고 근거로 썼다. `pessimistic-locking.png`를 "시퀀스에 가까운 레인"이라고 했다가 다음 답에서 시간축 그림으로 바로잡았다. 그림을 근거로 쓸 때는 축과 길이가 무엇을 뜻하는지 먼저 본다.
- 통한 것. 추천을 고칠 때 "무엇이 틀렸나"를 한 줄로 쓰고 새 추천을 표 하나로 냈다. 사용자가 바로 답했다("오케이 추천대로 다음"). 확인하지 못한 근거를 "사전 지식"이라고 밝히고, 닫힌 뒤 바로 확인해 결과를 다음 답의 첫머리에 썼다.

**12-01 다섯째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 상황 보고가 길었다("장황해 다시보고하고 이어서하자"). 문서에서 어긋난 곳 목록과 질문의 근거까지 보고에 넣었다. 상황 보고는 결론 한 줄과 불릿 셋 안팎으로 쓴다. 어긋난 곳은 사용자가 물을 때 말한다.
- 문서 구조를 표로만 물었다("이해안가 예시좀 그리고 추천이 머라고? 다시"). 템플릿의 다섯 칸을 표로 내고 그림을 그리지 않았다. 지침이나 문서의 구조를 묻는 질문도, 그 답에 따라 달라지는 그림 두 장을 먼저 그린다. 한 번에 한 가지만 묻고 추천은 한 문장으로 쓴다.
- 진행 방식을 사용자에게 물었다("Q3 먼소리야"). "기본 그림을 한 장 그리고 짚은 곳만 대안을 묻는 방식으로 갈까요?"는 사용자가 판단할 그림이 없는 질문이었다. 진행 방식은 묻지 않고, 그림을 그려 보이며 그 그림에서 정할 것 하나를 묻는다.
- 도구에 없다는 이유로 선택지를 뺐다("엑스칼리드로는 원통이없너?", "엑스칼리드로 업데이트 해도안되는거야?"). 원통이 Excalidraw 도형에 없다고 모양으로 가르는 안을 내지 않았다. 묶어서 그릴 수 있었다. 선택지를 빼기 전에 다른 방법으로 그릴 수 있는지 해 본다. 판 올림으로 풀리는지도 같이 확인한다.
- 반대쪽 선례를 줄여 말했다("참고 레포들은 색안써?"). 종류에 색을 주는 곳이 일곱인데 둘만 말했다. 추천과 반대 방향인 선례도 수를 그대로 말한다.
- 통한 것. 근거가 약하다고 먼저 말하고 차선을 같이 냈다. 사용자가 좁힌 조건("코드 관련 그림에만 그거겟네?")을 받아 질문을 그 조건으로 다시 썼고 바로 닫혔다. 사용자가 추천의 뜻을 되물을 때("구니깐 박스종류엔 색쓰지말자 이거지??") 첫 문장에 "네"로 답하고 무엇이 바뀌고 무엇이 그대로인지 불릿 셋으로 썼다.

**12-01 여섯째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 방금 정한 규칙에 예외를 추천했다("비동기를 파선에 라벨로 하기로햇는데 왜 실선을 추천?"). 비동기를 파선과 `async`로 정한 직후에 큐의 화살표만 실선으로 두자고 했다. 정한 규칙은 그대로 쓴다. 예외가 필요하면 사용자가 겪을 문제를 먼저 보인다.
- 정한 규칙으로 답이 나오는 것을 다시 물었다("이거를 왜 따지지? 비동기는 파선에 라벨 하기로 규칙을 한거아냐?"). 큐에서 받는 쪽으로 가는 화살표를 따로 물었다. 묻기 전에 정한 규칙을 그 경우에 대 본다. 답이 나오면 묻지 않고 적용한 것을 한 줄로 알린다.
- 경우를 하나로 묶어 틀린 선택지를 냈다("큐에 발행핳때 동기일수도 비동기일수도 잇는거아님!"). 큐로 가는 화살표를 모두 실선이나 모두 파선으로 냈다. 선택지를 내기 전에 그 경우가 코드에서 둘로 갈리는지 본다.
- 답이 늦었다("??"). 지적에 답하기 전에 다음 질문의 그림을 그렸다. 지적에는 먼저 답하고 그림은 그 뒤에 그린다.
- 통한 것. 사용자가 셋째 안(파선과 라벨)을 냈을 때 가장 헷갈릴 경우를 그려 확인하고 추천을 한 문장으로 말했다. 바로 닫혔다.

**12-02 일곱째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 선택지를 기각한 근거가 다른 경우에서 깨졌다("가 좋은데 여러 레포와 연관된 작업이라면? 그러면 다? 이런게 하나? 특히 msa"). 가를 추천하며 "안쪽은 확대 그림으로 본다"고 했다. 확대 그림은 어느 박스들이 같은 도메인인지 보이지 못한다. 선택지를 기각하기 전에 여러 레포, MSA, 모놀리스에 그 근거를 대 본다.
- 아키텍처 개념이 걸린 질문에 외부 자료를 보지 않고 추천했다("이런 ddd, msa, eda, 헥사고날 아키텍처 같은 자료들 찾아보고 베스트 프랙티스를 좀보고 다시 질문하고 추천하는게 낫지않아?", "외부 자료도 찾아보란소리야 좋은 테크글, 공신력잇는글, 도서"). 위키와 참고 레포에 없으면 외부의 표준, 저자 원전, 도서를 먼저 본다. 사용자가 조사를 시켰으므로 서브에이전트 셋을 띄웠다.
- 사전 지식으로 말한 것이 틀렸다. "MSA는 서비스 하나가 bounded context 하나"라고 했고, 원문은 bounded context 하나가 서비스 여럿일 수 있다고 한다. 사전 지식이라고 밝혔지만 추천을 더 강하게 하는 데 썼다. 확인하지 않은 것은 추천의 근거로 쓰지 않는다.
- 조사 뒤 답이 길었다("장황하네 뭐 어떻게 하자는거야"). 단위별 근거, 반대 근거, 인용 둘을 한 답에 넣었다. 조사가 길어도 답은 할 일 한 문장과 불릿 셋이다. 근거는 조사표 경로로 넘기고 사용자가 물을 때 말한다.
- 추천을 선택지 이름으로만 말했다("그게 다 그림이라는거야?"). 추천을 말할 때 그 그림을 같은 답에 다시 넣는다.
- 통한 것. 할 일 한 문장과 불릿 셋, 그다음 그림 한 장과 불릿 셋으로 답하자 바로 닫혔다("오케이 추천대로").

**12-02 여덟째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 재개 보고에서 정한 것을 줄여 말하다 뜻이 바뀌었다("이거는 안그리도록 하는건 아니지? 정한것만 그리는 지침을 넣는거지?"). 경계 결정을 "그리지 않는 것. 레포, 배포 단위, 팀 경계"라고 말해 금지로 읽혔다. 원장의 문장도 금지처럼 적혀 있었다. 지침에는 그릴 것을 적는다. 정한 것을 줄여 말할 때 금지인지 기본값인지 가른다.
- 추천의 근거를 한 곳만 댔다("참고 아티클이나 레포가 하나밖에없어..?"). C4 하나만 댔고, 같은 세션에 연 줄 가운데 같은 방향이 셋, 다른 방향이 둘 더 있었다. 질문할 때 같은 방향과 다른 방향의 곳을 수와 함께 모두 말하고, 위키에서 찾았는지와 찾지 못했는지도 말한다. 12-01 다섯째 세션의 "반대쪽 선례를 줄여 말했다"와 같은 실수다.
- 통한 것. 되물음에는 첫 문장으로 답하고 열려 있던 질문을 같은 말로 다시 물었다. 선택지마다 그림 한 장을 답에 넣었다. 두 번 되물은 뒤 바로 닫혔다("오케이 추천대로").

**12-02 아홉째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 표준과 대조하지 않고 물었다("이번질문은 c4 레벨이랑 관련은 없는건가"). 전체 그림과 확대 그림으로 나누는 안을 내면서 C4의 레벨에 대 보지 않았다. 대조하니 같은 방향의 줄이 둘 있었고(레벨을 섞지 않는다, System Landscape는 7~10개를 넘으면 도메인으로 나눈다) 처음 질문에서 빠져 있었다. 조사표의 요약 줄만 열고 그 레포의 다른 파일(`supporting-diagrams.md`)을 열지 않았다. 구조를 나누는 질문은 묻기 전에 C4와 UML에 한 줄씩 대 본다. 12-01 넷째 세션의 "표준과 대조하지 않고 목록을 추천했다"와 같은 실수다.
- 통한 것. 되물음에 첫 문장으로 "그대로 간다"와 "관련 있다"를 답하고 불릿 셋으로 끝냈다. 바로 닫혔다("오케이 추천대로"). 작은 것 열둘은 권장안을 따로 한 번에 보고하고 질문은 하나만 냈다.

**12-02 열째 세션에 사용자가 짚은 것.** 다시 하지 않는다. 각 항목 뒤의 괄호는 사용자의 말이다.

- 사용자가 모를 수 있는 개념의 약자를 선택지의 모양으로 내고 뜻은 한 줄로만 붙였다("저런 단축어로 하는게맞나 그리고 업스트림 다운스트림 ohs pl acl이 머지 ddd에서 cf도"). 새 개념이 든 선택지는 그리기 전에 용어마다 뜻과 예시 그림의 박스 이름을 표로 먼저 푼다. 비슷한 개념과의 차이도 같이 쓴다(사용자가 뒤에 "cf가 머라고? 공유커널 개념인건가"라고 물었다).
- 약한 점을 예 없이 한 줄로 썼다("이것도 이해못함"). "상류·하류는 호출 방향이 아니라 영향의 방향이라 화살촉과 어긋날 수 있다"였다. 약한 점도 예시 그림의 화살표 이름으로 쓴다. 같은 것을 "영향의 방향"과 "의존의 방향" 두 말로 설명했다. 사용자의 말("의존 방향")로 하나만 쓴다.
- 예시 그림에 묻지 않은 규칙이 헷갈리게 그려져 있었다("결제이벤트 큐는 왜 하류를 가리키지? 구독 발행 패턴인게아니야?", "애매하네"). 화살표 방향의 뜻은 권장안으로만 정해 둔 것이었다. 새 표시를 더하는 질문에서는 그 표시와 부딪히는 기존 규칙이 있는지 먼저 보고, 있으면 같은 답에서 미리 푼다.
- 통한 것. 사용자가 모양을 내자("그냥 라벨로 하는게 낫지않아? 상류 하류? 나머지는 약어로") 바로 그려 "그렇게 합니다" 한 줄로 닫았다. 사용자가 방향을 의심하자 반대 방향 그림을 그려 나란히 보였고, 두 방식이 모두 쓰인다는 것과 추천을 같이 말했다. 바로 닫혔다("오케이 추천대로 가자").

**조사.** 디자인·표현을 묻거나 정한 결정을 다시 볼 때는 이 순서를 따른다.

1. `.scratch/archdraw-redesign/design-refs.txt`의 레포를 모두 읽는다. 레포가 많으면 서브에이전트 셋에 나눠 읽힌다.
2. 조사표 `.scratch/archdraw-redesign/surveys/<날짜>-<주제>.md`를 만든다. 레포마다 한 행에 커밋, 방식(없으면 "없음"), 근거(`파일:줄` 또는 이미지 경로)를 쓴다. 앞 조사표에서 같은 커밋으로 "없음"을 확인한 레포는 그 행을 옮겨 쓴다.
3. `node scripts/check-survey.mjs <조사표>`를 돌린다. 통과하면 다음으로 간다.
4. 찾은 서로 다른 방식을 모두 선택지로 낸다. 질문할 때 조사표 경로를 같이 보인다. 참고 자료에 없는 방향이 목표에 더 맞으면 그것도 선택지로 낸다. 추천은 아래 "추천"을 따른다.

**추천(11-17 사용자 정정).** 추천은 방향과 근거를 같이 낸다. 기준은 "해결하려는 문제"의 목표와 사용자 의도다. 참고 자료는 재료이고 정답 목록이 아니다. 추천은 참고 자료와 같은 방향일 수도, 새 방향일 수도 있다. 질문은 이 순서로 쓴다. 이 기능이 목표(빠른 이해, 판단, 의도 전달)에 어떻게 도움이 되는지, 참고 자료가 같은 문제를 어떻게 푸는지, 추천 방향과 그 근거.

**근거.** 선택지와 추천마다 참고 레포 원문(`파일:줄`)이나 위키 아티클을 댄다. 근거가 없으면 "에이전트 추론"이라고 쓴다. 현재 archdraw의 동작은 재개편 대상이라 근거로 쓰지 않는다.

**디자인 정하기.**

- 기능 하나씩 작게 정한다. 공통 규칙(색, 기호, ADR 충돌)도 그 중에 생기면 작은 질문 하나로 묻는다.
- ③의 남은 부품은 에이전트가 조사 근거로 기본값을 정해 한 장에 그렸다. 사용자가 짚은 부품만 대안을 그려 물었다. 짚지 않은 부품은 기본값이 정한 것이 됐다. 이 방식을 그림 종류별 디자인에도 쓸지는 답 없음이다.
- 부품 모양은 그 부품이 쓰일 경우를 모두 그려 비교한다(예: 표 카드는 PG·MongoDB·벡터 DB·Redis). 참고 원형이 판단에 필요한 정보를 빼면 그 점을 먼저 말하고 보완안을 같이 그린다(예: NULL 허용, 제약조건).
- 사용자가 고른 결정은 조사 결과가 달라도 그대로 둔다. 바꿀 근거가 생기면 따로 묻는다.

**작은 결정(12-02 여덟째 세션, 사용자의 말은 "작은것은 너가 그러면 우리 목표와 해결하려는 문제와 우리 프로젝트의 의도에 집중해서 권장안으로 해두고 보고하면 되겟다 오케이?").** 결정은 모두 한다. 빼는 것은 없다. 큰 것은 지금처럼 그림을 그려 하나씩 묻는다. 작은 것은 에이전트가 목표, 해결하려는 문제, 프로젝트의 의도를 기준으로 권장안을 정해 두고 보고한다. 보고는 항목마다 권장안과 근거 한 줄이다. 사용자가 뒤집으면 그대로 고친다. 원장에는 "권장안(에이전트가 정함, 보고함)"으로 적어 사용자가 직접 고른 것과 가른다. 큰 것과 작은 것을 가르는 기준은 사용자가 그림을 보고 판단하는 방식이 달라지는가다(에이전트가 낸 기준이고 사용자가 따로 고르지 않았다). 지금 작은 것으로 보는 것은 "다음에 정할 내용"의 "시스템 구조 그림의 경계에서 미룬 것"과 "시스템 구조 그림의 꼭 그릴 것에서 미룬 것"이다. 큰 것은 그림 열 종류의 모양과 꼭 그릴 것, 개수 한도와 배치, 대안 비교와 변경안 표시, 피드백을 읽고 반영하는 절차, 다른 스킬과의 역할 분담, 평가다.

**그림 종류의 표기는 에이전트가 정한다(12-02 열한째 세션, 사용자의 말은 "근데 이거 언제까지 그릴해야해? 애초에 왜 질문하는거야? 스킬에 지시로 하게? 참고레포들이나 시스템 디자인 기반으로 결정못해? 우리프로젝트의 목표와 해결하려는 문제에 집중해서").** 위 "작은 결정"의 큰 것 목록에서 "그림 열 종류의 모양과 꼭 그릴 것, 개수 한도와 배치"를 뺀다. 남은 그림 종류는 에이전트가 조사표, 표준(UML, C4), 목표와 해결하려는 문제를 기준으로 템플릿을 정한다. 종류마다 정한 규칙을 모두 적용한 예시 그림 한 장을 그려 에이전트가 검수한다. 그림에는 추가된 요소와 지워진 요소를 하나씩 넣어 변경 표시와 부딪히는지 본다. 사용자에게는 종류마다 보이지 않는다. 남은 종류를 모두 마친 뒤 한 번만 보고한다(사용자의 말은 "오케이 근데 안물어도 된다는데 왜 종류별로 그려서 보야줌?"). 사용자가 짚은 곳만 고친다. 원장에는 "권장안(에이전트가 정함)"으로 적는다. 사용자가 결정할 것은 셋이다. 다른 스킬과의 역할 분담, 평가 방법(레포와 질문, 이해 속도를 성공 기준에 넣을지), 스펙 초안 승인이다(12-02 열한째 세션에 이 셋을 사용자에게 말했다. 목록은 에이전트 해석이다). "작은 결정"이 큰 것으로 적은 대안 비교와 변경안 표시, 피드백을 읽고 반영하는 절차도 에이전트가 참고 자료로 정하고 마지막 보고에서 밝힌다. 이미 사용자가 고른 결정을 건드리는 권장안은 보고에서 따로 밝힌다. 시퀀스 그림의 짧은 보고에 사용자가 "오케이"라고 답했다. 그 보고에는 질문 12를 좁힌 것이 빠져 있었으므로 그 항목은 권장안으로 남고 마지막 보고에 다시 넣는다.

**캔버스 예시.** 보이는 모습을 정하는 질문은 처음부터 캔버스에 그린다. 참고 레포의 디자인을 먼저 읽고 그 모양대로 그린다. 라이트 모드와 다크 모드를 같이 보인다. 그리기 전에 이전 그림을 스냅샷으로 저장하고, 지금 질문의 선택지만 그린다. "메모", "블록" 같은 새 말도 그림으로 먼저 보인다.

**질문.**

- 질문과 보고는 짧게 쓴다. 사용자가 "장황하게 말하지 마"라고 했다(11-17). 줄여도 추천의 방향과 근거(`파일:줄` 또는 위키 글)는 남긴다. 약한 점과 경위는 사용자가 되물을 때 말한다.
- 사용자가 예시를 요구하면 범위 질문도 캔버스에 선택지를 그려 눈으로 비교하게 한다(11-17).
- 질문은 한 번에 하나이고, 한 질문을 잘게 쪼개지 않는다. 그 질문을 닫은 뒤 다음 질문으로 간다. 생긴 다른 질문은 "다음에 정할 내용"으로 미룬다. 한 질문이 두 상황을 섞었다고 보이면, 나눠 묻기 전에 나눌지부터 확인한다.
- 형식은 이 순서다. 첫 줄에 무엇을, 어떤 상황에서 그릴 때의 모양인지 쓴다. 이어서 왜 묻는지, 캔버스 예시, 선택지(가·나·다), 추천과 근거를 쓴다.
- 사용자가 겪는 일과 그 결과로 묻는다. 클릭·단축키 같은 조작 방법은 구현으로 미룬다.
- 추천은 예시와 같은 답에 낸다. 사용자가 되물으면 약한 근거와 차선을 그대로 말한다.
- 질문과 관계있는 근거만 꺼낸다. 비유 대신 실제 이름을 쓴다. whiteboard는 dev.fast whiteboard(`references/whiteboard`)와 Claude Whiteboard(claude.ai Artifact 타입)로 이름을 나눠 쓴다.

**보고.** 결론 한 줄과 불릿 몇 개로 쓴다. 진행 상황과 다음 할 일도 같다. 각 항목이 끝낸 일인지 할 일인지 첫 말로 밝힌다.

**기록.**

- 사용자가 고른 것만 정한 것으로 적는다. "진행하자"는 제안의 승인이 아니다. 답하지 않은 제안은 "답 없음"으로 적는다.
- 질문이 닫히면 "정한 것"에 결정과 근거만 적는다. 경위와 사용자 발언은 커밋 기록에 맡긴다.
- 목표와 문제는 사용자의 표현으로 적는다. 목적을 설명할 때는 "해결하려는 문제" 첫 두 문단을 기준으로 한다. 상세와 근거는 그 절에만 둔다. 사용자의 짧은 말은 말한 뜻(예: 사용 장면) 그대로 적는다.

**그 밖.**

- 그림의 형태(의사코드, 클래스 다이어그램 등)는 에이전트가 질문에 맞게 고른다.
- 문서의 다른 절에 있는 요구도 범위 안이면 사용자가 꺼내기 전에 먼저 묻는다.
- 소프트웨어 용어는 한국어가 어색하면 영어로 쓴다.

### 캔버스 그리기

- 캔버스 세션이 없으면 `node dist/bin.js session start --project <레포>`로 띄운다. `dist/server.js`를 직접 띄우면 `ARCHDRAW_PROJECT_ROOT` 오류가 난다.
- `POST /api/elements/batch`로 그린다. `POST /api/export/image`(`{"format":"png"}`)로 확인한다. 브라우저 탭이 열려 있어야 한다. 그리기 전에 `POST /api/snapshots`로 이전 그림을 저장한다. 그린 스크립트는 커밋하지 않는다.
- 스냅샷은 `~/.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/`에 있다. 11-17 둘째 세션에 예전 폴더 `excalidraw-architect-09860e67`과 그 안의 스냅샷(`session11-q2-contract-eight`, `session12-parts-defaults`, `session12-fonts`)을 찾지 못했다. 찾은 곳은 `~/.excalidraw-architect/`, `~/Library/Application Support/excalidraw-canvas`, 홈 아래 6단계까지의 `*09860e67*` 이름이다. 못 찾으면 이 문서가 그 스냅샷을 가리키는 곳은 그림을 다시 그려야 볼 수 있다. 사라진 이유는 확인하지 않았다.
- MCP 도구로 그릴 때(11-19 넷째 세션 실행). 글자가 든 도형을 `delete_element`로 지우면 브라우저 탭에 그 글자만 남는다. 서버의 `describe_scene`에는 없다. `snapshot_scene` 뒤 `restore_snapshot`으로 화면을 맞췄다. 원인은 확인하지 않았다. 글자를 넣은 작은 원(28~40px)은 세로로 늘어난다. 원과 글자를 따로 그린다.
- 12-01 실행. 스냅샷을 다시 올릴 때는 `GET /api/snapshots/<이름>`으로 받은 `snapshot.elements`를 `POST /api/elements/sync`(`{"elements": [...], "timestamp": "..."}`)로 보낸다. 장면 전체가 교체된다. 열려 있는 탭은 이 요청 뒤에 그림이 바뀌지 않았다. 탭을 다시 불러오면 바뀐다(T3 미리보기는 `preview_open`을 같은 포트로 다시 부른다). 그 뒤 `POST /api/viewport`(`{"scrollToContent": true}`)로 전체가 보이게 맞추고 `preview_snapshot`(`save=true`)으로 스크린샷을 받는다. 세션 `cd103d`(`http://127.0.0.1:52961`)가 멈출 때 살아 있었다. 12-01의 스냅샷은 넷이다. `session19-example-value-v1`, `-example-value-v2`, `session19-edit-mark-v1`, `session19-steps-v1`이다. 예시는 `session18-ran-mark-v1`의 "가" 그림을 스크립트로 바꿔 만들었다. 다크 모드는 그리지 않았다.
- 12-01 넷째 세션. 세션 `5f9468`(`http://127.0.0.1:56554`)이 멈출 때 살아 있었다. 끝나면 사라진다. 스냅샷은 하나다. `session21-test-mark-v1`은 지어낸 주문 상태 그림(결제 대기, 결제 완료, 배송 중, 취소, 환불, 완료)을 "가. 표시 없음"과 "나. 테스트가 없는 곳만 표시" 두 프레임으로 그린 것이다. 나는 환불 화살표 옆에 회색 mono 글 `no test: 환불 경로`가 있다. MCP 도구 `batch_create_elements`로 그렸다. 전이 이름은 화살표의 `label`이 아니라 화살표 옆에 따로 둔 글자다. 내보내기는 T3 미리보기 탭을 `preview_open`으로 연 뒤 `export_to_image`로 했고, 선택지별로 `sips -c 360 940 --cropOffset 1 1`(가)과 `--cropOffset 1 1090`(나)으로 잘라 답에 넣었다. 겹침과 잘림은 없었다. 다크 모드는 그리지 않았다.
- 12-01 다섯째 세션, 스크립트로 그리기. 요소가 많으면 `dist/core/normalize.js`의 `prepareElement`로 요소를 만들고 `POST /api/elements/batch`(`{"elements": [...]}`)로 보낸다. 묶인 화살표, 프레임, `fillStyle`, `roundness`가 MCP 도구와 같게 그려졌다(114개, 실행 확인). 프레임에는 `width`와 `height`를 직접 줬다. 박스 안 두 줄 글은 박스의 `text`가 아니라 따로 둔 글자 둘이다(이름 Nunito 16, 둘째 줄 Comic Shanns 14 회색, 박스 왼쪽에서 14 안쪽). 미리보기 탭을 닫으면 캔버스 세션이 사라졌다(두 번 겪었고 원인은 확인하지 않았다). 스냅샷 `session22-system-structure-v1`은 지어낸 주문·결제 시스템을 "가. 종류를 글로 적는다"와 "나. 종류마다 색을 준다" 두 프레임으로 그린 것이다. 내보낸 PNG는 `sips -c 735 1580 --cropOffset 1 1`(가)과 `-c 730 1580 --cropOffset 770 1`(나)로 잘랐다.
- 12-01 다섯째 세션. 스냅샷은 하나다. `session22-template-fields-v1`은 지어낸 결제 승인 재시도 상태 그림을 "가. 꼭 그릴 것을 적는다"(횟수, 간격, 포기한 뒤 수동 처리 큐)와 "나. 표기와 예시만 적는다" 두 프레임으로 그린 것이다. 요소에 묶지 않은 화살표에 `width: 0`을 주면 기본 너비로 비스듬히 그려진다. 세로 화살표는 `width: 1`로 준다. 위로 가는 화살표는 `height`를 음수로 준다. 같은 두 박스 사이를 오가는 화살표 둘은 묶지 않고 x를 100 띄워 그렸다. 내보낸 PNG는 `sips -c 360 810 --cropOffset 1 1`(가)과 `--cropOffset 440 1`(나)로 잘랐다. 다크 모드는 그리지 않았다.
- 12-01 셋째 세션. 세션 `298fda`(`http://127.0.0.1:55488`)가 멈출 때 살아 있었다. 끝나면 사라진다. 스냅샷은 하나다. `session20-diagram-types-v1`은 지어낸 락 대기 상황(결제 A가 PG 승인 동안 재고 행 잠금을 쥐고 결제 B가 700ms 기다린다)을 "가. 시퀀스"와 "나. 시간축 그림" 두 프레임으로 그린 것이다. 시퀀스의 생명선과 메시지는 요소에 묶지 않은 선과 화살표로 그렸고, 화살표 이름은 화살표 위에 따로 둔 글자다. 화살표에 `label`을 주면 280px 화살표를 이름표가 가린다. 내보낸 PNG를 선택지별로 자를 때는 `sips -c <높이> <너비> --cropOffset <y> <x>`를 쓴다. 오프셋 `0 0`은 가운데 자르기로 동작해서 왼쪽 위는 `1 1`로 준다. 이 기기에는 `magick`과 PIL이 없다. 다크 모드는 그리지 않았다.
- 12-02 일곱째 세션. 세션 `1ff9cf`가 하루 뒤에도 살아 있었다(탭 0개인 채로). `preview_open`으로 탭을 다시 열자 내보내기가 됐다. 글자 하나를 옮길 때는 `PUT /api/elements/<id>`에 `{"x": <값>}`을 보낸다. 화면을 특정 프레임에 맞출 때는 `POST /api/viewport`에 `{"scrollToElementIds": ["b_a", "b_b", "b_c"]}`를 보낸다. 스냅샷은 하나다. `session24-boundary-v2`는 `session23-boundary-v1`에서 다 그림의 라벨 겹침을 고친 것이다. 내보낸 PNG는 4770×2270이고 다 그림은 `sips -c 700 1670 --cropOffset 1562 3100`으로 잘랐다. 다크 모드는 그리지 않았다.
- 12-02 여덟째 세션. 세션 `1ff9cf`가 계속 살아 있었다. 이 대화에는 미리보기 탭이 없어서 `preview_open`으로 새로 열었다. `POST /api/elements/batch`에 `startElementId`와 `endElementId`를 넣어 보내면 화살표에 그 두 필드가 그대로 저장되고 `start`·`end`는 생기지 않는다(실행 확인). `PUT /api/elements/<id>`에 `{"start": {"id": ...}, "end": {"id": ...}}`를 보내 맞췄다. 그 뒤 화살표의 양끝이 박스에서 조금 떨어져 다시 그려졌다. 비스듬한 화살표 옆의 라벨은 화살표가 받는 박스의 위쪽 가운데로 간다고 보고 자리를 잡는다. 박스 중심으로 계산했다가 라벨이 화살표와 겹쳤다. 스냅샷은 둘이다. `session25-before-must-draw`는 그리기 전이고, `session25-must-draw-v1`은 지어낸 주문·결제 시스템을 가·나·다 세 프레임(1960×720, x 4900, y 0·800·1600)으로 그린 것이다. 내보낸 PNG는 6880×2360이고 `sips -c 760 1980 --cropOffset 1 4900`(가), `--cropOffset 790 4900`(나), `--cropOffset 1590 4900`(다)로 잘랐다. 다크 모드는 그리지 않았다.
- 12-02 아홉째 세션. 세션 `1ff9cf`가 계속 살아 있었다. `start: {id}`와 `end: {id}`를 넣은 화살표를 `POST /api/elements/batch`로 보내면 박스에 묶여 그려졌다(302개, 실행 확인). 사람 타원(`label`이 든 도형)을 `DELETE /api/elements/<id>`로 지우고 다시 그리자 열려 있던 탭에 옛 글자 `고객`이 남았다. `preview_open`으로 탭을 다시 열자 사라졌다. 스냅샷은 둘이다. `session26-before-count-limit`은 그리기 전이고, `session26-count-limit-v1`은 지어낸 쇼핑몰(도메인 여섯, 박스 18개, 화살표 17개)을 두 프레임으로 그린 것이다. `n_a`(x 7000, y 0, 2700×1420)는 한 장에 모두 그린 그림이다. `n_b`(x 7000, y 1500, 4060×930)는 도메인을 접은 전체 그림(박스 10개)과 결제 도메인 확대 그림(박스 7개)이다. 내보낸 PNG는 11080×2470이고 `sips -c 1470 2740 --cropOffset 1 6990`(가), `-c 990 2240 --cropOffset 1490 6990`(나의 전체 그림), `-c 760 1760 --cropOffset 1600 9330`(나의 확대 그림)으로 잘랐다. 다크 모드는 그리지 않았다.
- 12-02 열한째 세션. 요소를 `DELETE /api/elements/<id>`로 지우고 같은 id로 다시 그리면 열린 탭에서 그림이 깨진다(화살표가 짧아지고, 라벨이 든 도형의 글자가 남고, 내보낸 PNG의 원점이 367px 밀렸다. 실행 확인, 원인은 확인하지 않았다). 탭을 새로 고칠 수 없을 때 되돌리는 법은 `DELETE /api/elements/clear` 뒤에 스냅샷의 요소를 `POST /api/elements/batch`로 다시 보내는 것이다(`draw/reset.mjs`. 1858개로 실행 확인. 묶인 화살표와 원통이 그대로 그려졌다). 캔버스를 비우는 호출이므로 되돌릴 스냅샷이 디스크에 있는 것을 먼저 확인한다. `POST /api/elements/sync`만 보내면 서버는 바뀌지만 열린 탭은 옛 장면을 그대로 들고 내보낸다. 화살촉은 `endArrowhead`에 `triangle`을 주면 채운 삼각형으로 그려진다(실행 확인). `triangle_outline`, `crowfoot_many`는 해 보지 않았다. 화살표에 중간 점을 주면(`points`에 셋 이상) 꺾인 화살표로 그려진다(실행 확인). 내보낸 PNG에서 프레임을 자르는 식은 `sips -c <높이+50> <너비+40> --cropOffset <y-18, 0 이하면 1> <x-20>`이다(`lib.mjs`의 `exportFrames`). 스냅샷은 일곱이다. `session28-before-sequence-arrows`, `-sequence-arrows-v1`·`-v2`, `-before-sequence-template`, `-sequence-template-v1`, `-before-kinds-a`, `-kinds-a-v1`이다. 다크 모드는 그리지 않았다.
- `open <주소>`는 cmux 안의 브라우저 창으로 열리고, 그 창에서는 `POST /api/export/image`가 30초 뒤 시간 초과로 끝난다. `open -a "Google Chrome" <주소>`로 연 탭에서는 내보내기가 된다(11-17 실행).
- 다크 모드는 Excalidraw가 캔버스 전체에 `invert(93%) hue-rotate(180deg)`를 씌운다. 흉내 낼 때는 내보낸 PNG에 `magick in.png -color-matrix "-0.86 0 0 0 0 0.93  0 -0.86 0 0 0 0.93  0 0 -0.86 0 0 0.93  0 0 0 1 0 0  0 0 0 0 1 0  0 0 0 0 0 1" -color-matrix "-0.574 1.430 0.144  0.426 0.430 0.144  0.426 1.430 -0.856" out.png`를 쓴다. 그 PNG를 `POST /api/files`로 올리고 `image` 요소(`fileId`)로 옆에 둔다. 어두운 채움 블록은 다크 모드에서 밝게 뒤집혀 "어두운 코드 블록"의 뜻이 사라진다.

### 막힌 것

없음. 참고 레포 폴더가 비면 `check-survey.mjs`가 알린다. 그때는 조사표의 커밋으로 바로 복제하고 사용자에게 알린다.
