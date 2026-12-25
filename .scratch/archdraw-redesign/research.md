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
- 다른 스킬과의 역할 분담은 닫힘(12-02 열셋째 세션. 결정은 "정한 것"의 "누가 코드를 읽나"와 "그림을 언제 그리나"에 있다). 아래는 닫기 전 기록이다. 다른 스킬과의 역할 분담, 자동 호출 조건, 원칙·절차·템플릿의 구체적인 분리. 근거 수집은 pstack·mattpocock 스킬이 하고 archdraw는 그림과 피드백 왕복을 맡는 안을 에이전트가 제안했다. 합의하지 않았다.
- 평가 과제의 레포와 질문은 닫힘(12-02 열넷째 세션. 결정은 "정한 것"의 "평가에 쓸 레포"와 "평가 질문"에 있다). 아래는 닫기 전 기록이다. 그림을 보고 사용자가 오류를 짚거나 다음 설계를 결정할 수 있는지 확인할 평가 과제. 방향은 정했다. 이 레포와 구조를 아는 샘플 레포에 직접 쓴다. 레포·커밋·질문 3~5개를 고정하고, 스킬을 고칠 때마다 같은 조건으로 다시 그려 비교한다. 사용자가 모르게 그림에 틀린 내용 하나를 넣고, 사용자가 그것을 찾는지 본다. 그림과 코드의 일치는 에이전트가 대조한다. 이해 속도와 오류 발견은 사용자가 판단한다. 질문은 아직 쓰지 않았다. 도구와 스킬 구현을 마친 뒤 같은 레포·커밋에 같은 지시를 주고 다른 도구로도 그려 결과물을 나란히 비교한다(2026-11-13 사용자 결정). 비교 도구는 Claude Whiteboard, dev.fast whiteboard, show-me, archify다. Claude Whiteboard는 claude.ai의 Whiteboard Artifact 타입이며 주 참고의 dev.fast whiteboard와 다른 제품이다. 비교해서 볼 것은 그림의 디자인, 구조의 정확성, 사용자의 오류 발견이다. 각 도구가 Claude Code에서 실제로 도는지는 확인하지 않았다. 스펙 전에 현재 스킬로 기준 그림을 만들지도 정하지 않았다.
- 성공 기준에 이해 속도를 넣을지는 닫힘(12-02 열넷째 세션. 결정은 "정한 것"의 "이해를 무엇으로 확인하나"에 있다). 아래는 닫기 전 기록이다. 권장안은 넣는다이다(12-02 열셋째 세션. 에이전트가 정함, 보고함. 사용자가 판단하고 시간은 재지 않는다. 사용자의 답은 없다).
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

이 절은 다음 행동을 두고, 정한 것, 진행 방식, 캔버스 그리기는 각 제목 아래에 적은 파일에 둔다. "다음 행동"에서 끝난 일의 줄은 [progress-log.md](progress-log.md)의 맨 아래로 옮긴다. 이 절과 그 파일들의 결정은 모두 사용자가 고른 것이다. 예외는 "답 없음" 또는 "임시"로 적는다. 질문별 경위, 사용자 발언, 기각한 안은 커밋 `e6bef98`의 이 문서에 있다.

### 한눈에 (12-02)

사용자가 "기억 안 나"라고 하면 이 절을 먼저 말한다. 상세는 "해결하려는 문제"에 있다.

- 문제. 에이전트가 코드를 빨리 만들수록 사람이 그것을 이해하는 일이 병목이 된다. 사람은 전부 읽을 수 없는데 판단은 여전히 사람 몫이다.
- 목표. 에이전트가 캔버스에 아키텍처 그림을 그린다. 사용자는 그 그림으로 구조와 변경 이유를 빨리 파악하고, 틀린 곳을 짚고, 자기 의도를 전한다.
- 범위. 계획부터 배포와 운영까지 AI를 쓰는 개발 전 과정이다.
- 지금 하는 일. 스킬을 전면 재개편하는 스펙을 정한다. 스펙은 `spec.md`에 있고 사용자가 승인했다(12-03 셋째 세션). 구현 계획은 `plan.md`에 썼다(12-04, pstack 멀티페이즈 플랜). 구현 중이다. PR 01, 02, 03, 05가 머지됐다. 04(#11)와 06(#10)이 PR로 올라왔다. 12-05에 03·04·05를 interrogate로 검토했고 셋 다 결함이 나왔다. 같은 날 수정 스레드 셋을 띄웠고 수정 PR 셋(#12, #11, #13)이 모두 머지됐다(`origin/main` `325f0a8`). 12-06에 06(#10)도 머지됐다(`origin/main` `5ffc899`). 같은 날 탭 수정(#14)과 07(#15, 범례)도 머지됐다(`origin/main` `17ce7aa`).

| 단계 | 상태 |
|---|---|
| 1. 목표와 문제 정하기 | 끝남 |
| 2. 참고 레포와 위키 조사 | 끝남(11-15 최신화) |
| 3. 그림 부품 정하기(계약, 변경 표시, 근거 표시, 피드백 왕복, 이름, 글씨체) | 대부분 끝남 |
| 4. 기능 목록에 빠진 기능 찾기 | **끝남. 후보 아홉 개 중 가 하나를 닫았다(11-17). 아홉째 자는 11-19에 더했다. 11-19 셋째 세션에 "스스로 정한 것 표시"를 닫았다. 넷째 세션에 결함 지적의 자리, `RISK` 배지, 표시의 글자 규칙을 닫았다. 11-28에 배지 글자 셋(`AGENT`, `RISK`, `DEFECT`), 범례의 모양(그림 아래 가로 한 줄), 범례를 누가 만드나(도구)를 닫았다. 11-29에 배지의 색(종류마다 색)을 닫았다. 11-29 둘째 세션에 "틀리면 피해가 큰 곳 표시"의 남은 질문을 모두 닫았고 후보 나·다·라를 닫았다. 12-01에 질문 9를 닫았다(실행으로 확인한 것은 그림에 표시하지 않는다). 같은 날 질문 10도 닫았다(지어낸 값은 구조 그림에 넣지 않고, 예시가 필요하면 그림을 따로 그려 그림 전체에 표시 하나를 붙인다). 후보 마가 닫혔다. 질문 11(후보 바)도 닫았다(에이전트가 고친 곳은 캔버스에 표시하지 않고 채팅으로만 알린다). 재개 뒤 질문 12(후보 사)도 닫았다(동작을 묻는 질문에는 단계 번호와 단계 설명을 그림에 적는다). 질문 13(후보 아)도 닫았다(도구가 겹침과 잘림을 찾아 알리고, 모델은 보여 주기 전에 한 번 본다). 질문 14(후보 자)도 닫았다(그림 위에 제목과 요점 한 문장을 적는다). 후보 아홉 개가 모두 닫혀 이 단계는 끝났다** |
| 5. "다음에 정할 내용" 닫기 | **끝남(12-01 시작). 항목은 열한 개와 색·선의 뜻이다. 질문 15를 닫았다(확대해서 볼 때 전체 그림을 남기고 확대 그림을 옆에 붙인다). 질문 16도 닫았다(주제가 바뀌면 옛 그림을 두고 옆에 그린다. 지우는 것은 사용자가 시키거나 에이전트가 물은 뒤다). 질문 17(첫 버전의 그림 종류)은 답 없음이다. 12-01 셋째 세션에 에이전트의 추천이 세 번 바뀌었고 사용자는 고르지 않았다. 마지막에 물은 것은 "진입은 질문, 그림 종류는 여덟 개 템플릿, AI SDLC는 빠짐 검사표"라는 구조다("다음에 정할 내용"의 첫 항목). 그 뒤는 목록의 나머지다. 12-01 넷째 세션에 질문 17을 둘로 나눠 닫았다. 그림 종류의 틀은 세 층이고(진입은 질문, 종류마다 템플릿, AI SDLC는 빠짐 검사표), 종류는 열하나다. 열린 질문은 "사용자가 테스트가 충분한지 물을 때, 테스트가 없는 경우를 그림에 표시할까요?" 하나다. 물었고 답을 받지 못했다. 12-01 다섯째 세션에 그 질문을 닫았다(구현된 코드의 동작 그림에서, 사용자가 테스트를 물을 때만 `no test: <무엇>`을 붙인다). 템플릿에 "꼭 그릴 것"을 적는 것도 닫았다. 열한 종류의 템플릿을 시작했고 첫 종류는 시스템 구조다. 박스 종류는 모양과 글로 가르고 색을 쓰지 않는다고 닫았다. 지금 열린 질문은 "시스템 구조 그림에서 비동기 호출도 실선으로 그리고 라벨에 `async`라고 적을까요?" 하나다. 물었고 답을 받지 못했다. 이 칸 첫머리의 "열한 개"는 틀렸다. 다섯째 세션에 세어 보니 열다섯 항목과 색·선의 뜻이다. 12-01 여섯째 세션에 비동기 호출을 닫았다(검은 파선과 라벨의 `async`). 이 규칙은 큐의 화살표에도 예외 없이 쓴다. 화살표 라벨도 닫았다(말 한 줄과 계약 이름 한 줄). 지금 열린 질문은 "시스템 구조 그림에서 경계는 우리 시스템을 두르는 하나만 그릴까요?" 하나다. 물었고 답을 받지 못했다. 12-02 일곱째 세션에 경계를 닫았다(우리 시스템 경계 안에 도메인마다 묶음을 그린다. 레포·배포 단위·팀 경계는 그리지 않는다. 도메인이 하나뿐이거나 가를 수 없으면 묶음을 생략한다). 지금 열린 질문은 없다. 다음에 물을 것은 시스템 구조 그림의 "꼭 그릴 것"이다. 12-02 여덟째 세션에 꼭 그릴 것을 닫았다(그린 서비스에 직접 닿는 흐름을 시작하는 쪽, 외부 시스템, 저장소와 그 화살표). 경계 결정의 뜻도 바로잡았다(레포·배포 단위·팀 경계는 금지가 아니고, 지침에는 그릴 것만 적는다). 지금 열린 질문은 없다. 다음에 물을 것은 시스템 구조 그림의 개수 한도다. 12-02 아홉째 세션에 미룬 것 열둘의 권장안을 보고했고(에이전트가 정함) 개수 한도를 닫았다(박스가 약 12개를 넘으면 도메인을 박스 하나씩으로 접은 전체 그림을 그리고 볼 도메인만 옆에 펼친다). 시스템 구조 그림의 질문이 모두 닫혔다. 지금 열린 질문은 없다. 다음에 물을 것은 도메인을 넘는 화살표에 도메인 사이의 관계를 적을지이고, 그 뒤는 나머지 열 종류다. 12-02 열째 세션에 그것을 닫았다(도메인 묶음이 맞닿는 곳에 `상류`·`하류`와 패턴 약자 `OHS`·`PL`·`ACL`·`CF`를 적는다). 화살표 방향도 닫았다(요청이나 메시지가 가는 방향. 큐에서 컨슈머로 가는 화살표도 같다). 지금 열린 질문은 없다. 다음은 나머지 열 종류다. 12-02 열한째 세션에 나머지 열 종류의 첫 종류로 시퀀스 그림을 시작했다. 같은 세션에 사용자가 진행 방식을 바꿨다(그림 종류의 표기는 에이전트가 정해 보고한다). 시퀀스 그림은 권장안으로 끝냈다. 나머지 아홉 종류는 규칙 초안을 모두 적었고 세 종류(상태, 흐름·분기, 유스케이스)의 예시 그림을 그려 검수했다. 여섯 종류의 그림, 아홉 종류의 조사표, AI SDLC 대조, 마지막 보고가 남았다. 12-02 열두째 세션에 그 넷을 모두 마쳤다. 열한 종류의 템플릿이 권장안으로 정해졌다. 지금 열린 질문은 없다. 사용자가 결정할 것은 셋이다(역할 분담, 평가 방법, 스펙 초안 승인). 12-02 열셋째 세션에 역할 분담을 닫았다(에이전트는 대화 내용으로 그리고 빠진 부분은 코드에서 찾아 읽는다. 글로 먼저 답하고 그릴지 한 줄로 묻는다). 지금 열린 질문은 평가에 쓸 레포 하나다. 물었고 답 없음이다. 남은 것은 평가 방법과 스펙 초안 승인이다. 12-02 열넷째 세션에 평가 방법을 닫았다(평가 질문마다 맞는 레포를 쓴다. 평가 질문은 다섯이다. 이해는 사용자가 그림만 보고 질문 하나에 답하는 것으로 확인한다). 지금 열린 질문은 없다. 남은 것은 에이전트가 할 대조 하나(권장안 셋)와 스펙 초안 승인이다. 12-02 열다섯째 세션에 그 대조를 마쳤다(조사표 셋). 이 단계는 끝났다** |
| 6. 스펙 쓰기 | **끝남. 초안을 `spec.md`에 썼다(12-02 열다섯째 세션). 12-03에 시퀀스 그림의 그림 아래 목록을 닫았고, 스펙을 to-spec 틀로 다시 썼다(표기의 값은 `notation.md`). `Status: needs-triage`다. 12-03 둘째 세션에 범위 문구를 고쳤고(계획부터 배포와 운영까지) 작업 순서 그림을 열두째 종류로 더했다. 같은 세션에 만든 뒤의 확인 방법도 닫았다. `Status: ready-for-agent`로 바꿨다. 열린 질문은 없다. 12-03 셋째 세션에 사용자가 승인했다. 끝남** |
| 7. 기존 문서 정리 | 안 함 |
| 8. 구현, 다른 도구와 비교 | **지금(12-04 시작). `plan.md`의 작업 01~05 머지. 03·04·05의 결함 수정(#13, #11, #12)도 머지(12-05). 06(#10)도 12-06에 머지됐다(`origin/main` `5ffc899`). 07(#15)과 그 리뷰가 찾은 탭 결함의 수정(#14)도 12-06에 머지됐다(`origin/main` `17ce7aa`). 08(#17)도 12-06에 머지됐다(`origin/main` `71c7b6b`). 09(#18)도 12-07에 머지됐다(`origin/main` `81d7f47`). 10(#19)도 12-07에 머지됐다(`origin/main` `0c7fd33`). 10b(#20)도 12-08에 머지됐다(`origin/main` `9c4c302`). 그 뒤의 상태는 "다음 행동"의 가장 새 줄에 있다. 11은 12-08에 시작했고 1번과 2번 지시가 끝났다(3~7번 남음). 12-09에 표기와 간격을 고쳤고 PR #21로 머지한 뒤 0.3.0을 배포했다. 같은 날 색과 라벨 표기를 다시 묻고 있다("다음 행동"의 가장 새 줄)** |

### 다음 행동

**12-24 [0.6.0](https://github.com/LeeJuOh/excalidraw-architect/releases/tag/v0.6.0) 배포와 플러그인 업데이트를 마치고 사용자 요청으로 중단했다.** 다음은 [평가 1번](evidence/11/prompts.json)을 새로 그리는 일이다. 저장소 루트에서 `npm run build && NEW_COMMIT=v0.6.0 node .scratch/archdraw-redesign/evidence/11/run.mjs new 1`을 실행한다. 실행기 기본값은 0.5.0이다. `checks.json`에서 모델이 읽은 문서를 확인하고, 그림만 보고 탭 알림과 에이전트 성공 응답을 구별할 수 있는지 본다. 이어서 2·3번을 다시 평가하고, 남은 그림 문제를 다룬 뒤 4~7번을 평가한다. [이전 검증](evaluation.md#스킬-구조-개편-12월-24일)은 저장된 호출을 재생했다.

1. [스킬 진입점](../../plugin/skills/archdraw/SKILL.md)은 그림 12종 중 하나를 고른다. PR·브랜치·커밋 범위를 그릴 때만 [Git 대조 절차](../../plugin/skills/archdraw/references/changes.md)를 읽는다. 대안 비교, 피드백, 저장과 복원은 기존 문서를 쓴다.
2. [캔버스 규격](../../docs/canvas-guide.md)은 공통 규칙을 먼저 읽고 변경 표시와 계약은 필요할 때 읽는다. MCP와 CLI에서 같은 원문과 각 부분을 제공한다. [분량 검사](../../scripts/check-skill-docs.mjs)는 진입점, 가장 긴 템플릿, 규격 전체와 Git 대조 절차를 포함한다. 한도와 [ADR-0006](../../docs/adr/0006-canvas-guide-single-source-via-mcp.md)은 그대로다.
3. 색상과 스킬 개편을 포함한 `fb455bcc`를 PR 없이 원격 `main`에 반영했다. 타입 검사, 빌드, `npm test`, 패키지 검사와 브라우저 검사 125개가 통과했다. [npm 게시](https://github.com/LeeJuOh/excalidraw-architect/actions/runs/51557892600) 후 Claude Code와 Agy를 업데이트했다. Codex는 이미 0.6.0이었다. 설치된 플러그인 세 곳에서 서버를 실행해 모두 0.6.0임을 확인했다. Claude Code의 기존 세션은 재시작해야 한다.

**개편 전 상태.** 기준 커밋 `c3b92665`에는 색상 정책과 로컬 구현이 함께 있다. 당시 에이전트가 정책 동의를 구현 승인으로 잘못 해석했다. 이번 저장은 작업 보존 목적이다. 색상 작업에서 진입점은 그대로 두고 도구 사용법, 시퀀스 템플릿, 캔버스 규격, 서버 범례와 검사를 바꿨다. [검증 기록](evaluation.md#화살표-강조색-범례-12월-24일)에 빌드와 검사 결과가 있다. 평가 1~3번은 저장된 호출을 재생했다. 새 지침을 읽은 모델이 스스로 고른 색과 사람의 이해도는 미검증이다. 파선 강조색도 범례에서는 굵은 실선으로 나오고 파선의 뜻은 별도 항목에 나온다. 푸시·PR·배포는 하지 않았다.

**근거.** [pstack의 작업 분기](../../references/pstack/skills/poteto-mode/SKILL.md#playbooks) `f905b88`, [Matt Pocock의 지침 배치](../../references/mattpocock-skills/skills/productivity/writing-for-agents/SKILL.md#information-hierarchy) `5beb35b`, [Anthropic의 단계별 읽기](../../references/anthropics-skills/skills/skill-creator/SKILL.md#progressive-disclosure) `dbd4588`를 읽었다. [GPT-6.3](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.3-astra)과 [Opus 5.6](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6) 공식 가이드는 색상 구현 뒤에 확인했다. 한 번에 한 부분씩 바꾸고 같은 요청으로 결과를 비교하는 근거다. 아래는 이전 세션 기록이다.

**12-23 아홉째 멈춤(사용자 요청 `pause safely`). 색을 무엇에 쓸지 묻는 첫 질문에서 멈췄다. 다음은 그 답을 받는 일이다.** 경위, 만든 그림 셋, 읽은 참고 원문, 정하지 않은 것은 [색 규칙 묻기](evaluation.md#색-규칙-묻기-첫-질문에서-멈춤-12월-23일-정하지-않음)에 있다. 에이전트가 "박스가 두 종류 이상이면 분류 색을 꼭 쓴다"를 추천했고 사용자가 받아들이지 않았다. `[사용자]` "억지로 칠하면 알록달록이고 아예 색이없으면 파악이 힘들고 왜 파악이힘든지 어떻게하면 파악이쉬운지 고민안해? 분석안해? 참고안해? 우리 프로젝트 목표가먼데". 그 뒤 에이전트는 추천을 바꿨다. 색은 먼저 그림의 요점(요점 문장이 말하는 길 하나나 박스 한둘)을 짚는 데 쓰고, 분류 색은 의무로 두지 않는다. 물었고 답 없음이다. `notation.md`, `docs/canvas-guide.md`, 코드는 바꾸지 않았다. **재개하면** 첫째, 로컬 `evidence/11-runs-local/replay/color/focal-1-r6/final.png`를 다시 보이고 "색을 요점을 짚는 데 먼저 쓰는 방향이 맞습니까?" 하나만 짧게 묻는다. 둘째, 답이 "네"면 정하지 않은 것을 하나씩 묻는다(강조색 값, 변경 표시가 많은 PR 그림에서 요점을 짚는 법, 분류 색을 남길지). 묻기 전에 PR 그림(`new/3/r8`)에도 요점 색을 넣은 판을 `fills.mjs`로 만든다. 셋째, 답이 "아니오"면 사용자가 무엇을 파악하기 힘든지 그림의 한 곳을 짚어 달라고 한다. 넷째, 정한 뒤 `notation.md` 4.5와 `docs/canvas-guide.md`의 Colors 절을 고치고 1~3번을 다시 그려 센다. 그 뒤 사용자가 결정할 것은 여섯이다(색 값, 박스를 옮기면 화살표가 따라오지 않는 결함, 에이전트가 찾은 그림 문제 여섯, 사용자보다 먼저 그림을 볼 검수자, 로컬 커밋의 푸시와 배포, 평가 4~7번에 쓸 판). 질문은 "진행 방식"의 "12-23에 사용자가 짚은 것"을 따른다. 커밋은 로컬에만 있다. 아래는 앞 세션의 기록이다. **12-22 여덟째 멈춤(사용자 요청 `Pause safely`). 사용자가 1~3번 그림을 보고 색이 없다고 지적했다. 다음은 색 규칙을 그림으로 비교해 정하는 일이다.** `[사용자]` "아니 색을 아예 안쓰는건 별로아냐???". 센 결과, 추정한 원인, 추천은 [세 그림에 대한 사용자의 답](evaluation.md#세-그림에-대한-사용자의-답-색이-없다-12월-22일-정하지-않음)에 있다. 색 규칙과 코드는 아직 바꾸지 않았다. **재개하면** 첫째, 참고 레포가 박스 색에 무슨 뜻을 주는지 앞 조사표 `surveys/2026-11-14-color-font.md`와 `surveys/2026-12-01-system-structure.md`에서 본다. 사용자가 전에 이 방향을 말했다([progress-log.md L43](progress-log.md#L43)). 둘째, `evidence/11-runs-local/replay/final-3-r8`과 같은 그림에 박스가 하는 일마다 옅은 색을 넣은 것을 만들어 색 없는 것과 나란히 보이고, 어느 쪽인지 묻는다. 셋째, 답을 받은 뒤 `notation.md` 4.5와 `docs/canvas-guide.md`의 Colors 절을 고치고 다시 그려 색이 실제로 나오는지 센다. 넷째, 3번을 닫고 아래 일곱째 세션의 남은 순서로 간다. 커밋은 로컬에만 있다. 아래는 앞 세션의 기록이다. **12-22 일곱째 세션. 새로 그린 3번에서 문제 둘을 더 찾아 고쳤고, 사용자에게 1~3번 그림을 한 장씩 보였다. 다음은 세 장에 대한 사용자의 답이다.** 원인, 고친 것, 한계는 [새 그림에서 찾은 문제 고치기](evaluation.md#평가-3번의-새-그림에서-찾은-문제-고치기-12월-22일)에 있다. 보인 그림은 로컬 `evidence/11-runs-local/replay/`의 `final-1-r6`, `final-2-r5`, `final-3-r8`이다. **재개하면** 답을 `evaluation.md`에 적고, 지적이 있으면 그것부터 고친다. 지적이 없으면 3번을 닫고 [그림 문제 열 가지](evaluation.md#L136) 가운데 남은 것을 정한 뒤 평가 4~7번으로 간다. 고치지 않은 문제가 하나 있다. 탭이 동기화한 뒤 에이전트가 박스를 옮기면 화살표가 따라오지 않는다. 사용자에게 알렸고 고치라는 답은 아직 없다. 커밋은 로컬에만 있다. 아래 여섯째 멈춤의 할 일은 끝났고, "지킬 조건"은 그대로다. 거기 적힌 폴더 이름 `replay/1-r6`과 `2-r5`는 실제로 `replay/replay-1-r6`과 `replay-2-r5`다. **12-22 여섯째 멈춤(사용자 요청 `pause safely`). 평가 3번의 남은 문제 둘은 고쳤다. 다음은 새로 그린 3번 두 장을 눈으로 확인하고 세 장을 보이는 일이다.** 원인, 고친 것, 테스트, 재생 결과는 [평가 3번에 남은 문제 고치기](evaluation.md#평가-3번에-남은-문제-고치기-12월-22일)에 있다. 끝난 일은 다시 하지 않는다. **재개하면** 첫째, 로컬 `evidence/11-runs-local/new/3/r7`과 `r8`의 `final.png`를 원본 크기로 나눠 보고 `node ledger.mjs ../11-runs-local/new/3/r7 ../11-runs-local/new/3/r8`를 돌린다(둘 다 `2e4c6ab0`에서 정상 종료했고 제외 조건에 걸리지 않았다. 아직 그림을 보지 않았다). 볼 것은 옛 라벨, 짧은 화살표, 예전 지적이다. 예전 지적은 저장소 둘째 줄의 `DB 종류 · 테이블명`, 회색 묶음, 값이 바뀐 화살표의 `CHANGED` 하나, 위험 문장의 위치다. 둘째, 두 장이 깨끗하면 사용자에게 1~3번을 한 장씩, 모두 세 장만 보인다. 1번은 `11-runs-local/replay/1-r6/final.png`, 2번은 `11-runs-local/replay/2-r5/final.png`를 골라 두었다(에이전트가 눈으로 확인했다). 둘은 앞서 그린 실행의 호출을 고친 빌드로 다시 보낸 그림이다. 옛 `final.png`는 화살표가 짧은 옛 탭의 그림이라 보이지 않는다. 3번은 `r7`과 `r8` 중 나은 것을 고른다. 셋째, 결과를 `evaluation.md`의 같은 절에 적고 로컬에만 커밋한다. 두 장에 문제가 있으면 `evidence/11/replay.mjs`로 재현부터 한다. 넷째, 최종 보고에서 고치지 않은 문제 하나를 알린다. 탭이 동기화한 뒤 에이전트가 박스를 옮기면 화살표가 따라오지 않는다. **지킬 조건(사용자).** 스킬이 그림을 제안하는 기능과 호출 평가는 하지 않는다. 커밋은 로컬에만 하고 푸시와 PR은 사용자가 말하면 한다. 기존 검사나 ADR을 바꿔야 하면 먼저 말한다. 비교와 1차 검수는 에이전트가 한다. **검사를 빨리 도는 법.** 레포 루트에서 `node .scratch/archdraw-redesign/evidence/11-runs-local/replay/alltests.mjs <결과 폴더>`를 실행하면 빌드 뒤 `npm test`의 단계와 브라우저 테스트를 나눠 함께 돌린다(약 1분 40초). 아래는 앞 세션의 기록이고, 거기 적힌 원인은 추정이었다. **12-22 다섯째 멈춤(사용자 요청). 글 줄이기는 끝났고 평가 3번 그림에 문제 둘이 남았다. 다음은 그 둘을 고치고 3번을 다시 그리는 일이다.** 사용자가 절별 표를 보고 "응 그렇게 바꾸고 나머지도 고쳐"라고 확인했다. `[사용자]` 그림 하나에 읽는 글은 50,666바이트에서 23,141바이트가 됐다. 결과, 확인한 것, 남은 문제는 [글 줄이기 결과](evaluation.md#글-줄이기-결과-12월-22일)에 있다. 재개하면 첫째, 그림을 통째로 지운 뒤 라벨이 탭에 남는 것을 `frontend/src/App.tsx`의 `element_deleted` 처리에서 재현하고 고친다. 둘째, 짧은 화살표에서 라벨이 선을 가린 까닭을 `11-runs-local/new/3/r5`에서 찾는다. 셋째, 3번을 두 번 다시 그려 `evidence/11/ledger.mjs`와 눈으로 확인한다. 넷째, 사용자에게 요청마다 한 장씩, 모두 세 장을 보인다. 이 순서로 계속할지 물었고 답 대신 멈춤 요청을 받았다. 스킬이 그림을 제안하는 기능은 우선순위가 낮다. `[사용자]` "스킬이 그림을 제안하는 기능은 큰 우선순위가 아냐". 그래서 호출 평가의 실패와 Codex 호출 평가는 위 네 단계 뒤로 미룬다(에이전트). 코드와 규격 변경은 로컬 `main`의 `wip:` 커밋에만 있다. 푸시와 PR은 하지 않았다. 아래는 앞 세션의 기록이다.

**12-22 넷째 멈춤(사용자 요청). 다음은 스킬과 규격의 글을 어떻게 줄일지 사용자와 정하고 고치는 일이다(프로젝트의 문제 4번).** `[사용자]` "다음세션에서 어떻게 고칠지 정하고 고치자". 재개하면 `docs/canvas-guide.md`의 절마다, 그리고 `SKILL.md`의 절마다 뺄 것, 옮길 것, 남길 것을 표로 만들어 보인다. 사용자가 확인하면 바로 고친다. 측정한 크기, 참고, 추천한 방법 넷, 주의할 것은 [문제 4의 준비](evaluation.md#L170)에 있다. 추천한 방법은 사용자가 아직 고르지 않았다. 줄이기가 끝난 뒤의 순서는 문제 3번([안건 3의 준비](evaluation.md#L168), 아직 묻지 않았다), 그림 문제 열, 평가 4~7번이다. 줄인 뒤에는 4~7번에 0.5.0을 쓸지 줄인 판을 쓸지 다시 정해야 한다. 이번 세션에 규격과 코드는 바꾸지 않았다. 12월 22일의 기록 커밋은 모두 푸시하지 않았다. 아래는 앞 세션의 기록이고, 순서와 "전체를 정하기 전에는 고치지 않는다"는 이 문단이 이긴다. 셋째 세션에 프로젝트의 문제 1번과 2번을 닫았다("정한 것"의 안건 1과 안건 2). 그 앞은 둘째 멈춤의 기록이다. 안건 1을 "답 없음"으로 적은 것은 그때의 상태다. 사용자가 방향을 바꿨다. 그림 문제를 하나씩 고치는 것이 아니라 프로젝트 전체의 원인을 찾아 고친다. 순서는 프로젝트의 문제 넷, 그다음 그림 문제 열이다. 두 목록과 근거는 [3번 재평가](evaluation.md#L136)의 "에이전트가 찾은 문제"와 "프로젝트의 문제"에 있다. 안건 1은 "스킬이나 서버를 고친 뒤, 예전에 지적받은 문제가 다시 생기지 않았는지 무엇으로 확인할까요?"다. 추천은 지금까지 받은 지적을 자동 검사로 남기고, 고칠 때마다 실제 요청 세 건(평가 1~3번)을 다시 그려 그 검사를 돌리는 것이다(에이전트). 물었고 답 없음이다. 질문은 "진행 방식"의 "12-22에 사용자가 정한 질문의 틀" 다섯 칸으로 쓴다. 사용자가 이해하지 못하면 선택지를 캔버스에 그려 보인다. 문제마다 원인을 먼저 찾고, 사용자의 판단이 필요 없는 것은 묻지 않고 보고한다(에이전트가 말했고 사용자의 이의는 없었다). 전체를 정하고 사용자가 확인하기 전에는 규격과 코드를 고치지 않는다. 이번 세션의 기록 커밋도 푸시하지 않았다. 아래는 같은 날 첫 멈춤의 기록이다. 12월 21일에 사용자가 진행 방식을 바꿨다. 3번은 0.5.0(`4c3dd585`)으로 세 장을 다시 그려 비교한다. 4~7번의 새 스킬 그림과 서버도 0.5.0을 쓴다. 그림은 지금까지처럼 Opus가 그린다. `[사용자]`(12-21) 옛 스킬(`8274439`)과 도구만 쓰는 방식은 그대로 둔다. [3번 재평가](evaluation.md#L136)를 마쳤다. 사용자는 도구만 쓴 그림을 골랐다가 출처를 듣고 새 스킬 그림도 낫다고 했다. 지적은 넷이다. 저장소 박스의 `DB · PostgreSQL`, 사라진 회색 그룹, 화살표에 쌓인 `NEW`와 `REMOVED` 배지, 위험 설명의 위치다. 셋째 문제의 질문은 그림 문제 차례에 다시 묻는다. 값이 교체된 화살표를 `CHANGED` 배지 하나와 `카드 정보 → 결제 토큰` 글자로 표시할지다. 둘째 세션에도 물었고 사용자는 답하지 않았다. 질문은 한 번에 하나만, 짧게 한다. 사용자가 긴 설명을 여러 번 거절했다. 규격과 코드는 바꾸지 않았다. 4~7번은 요청받은 지시 하나씩 진행한다. 그 뒤에 원인 추적 시험과 다른 도구 비교가 남아 있다. 0.5.0 이전의 세 장(로컬 `evidence/11-runs-local/contrast/3/`)과 첫 답은 그대로 남겼다. 12월 22일의 기록 커밋은 푸시하지 않았다.

- 13A~13C는 PR #27, #28, #29로 머지했다. 12월 20일에 PR #26~#29를 묶어 [0.5.0](https://github.com/LeeJuOh/excalidraw-architect/releases/tag/v0.5.0)을 GitHub와 npm에 배포했다(`4c3dd585`). 12월 21일에 npm `latest`, 릴리스 태그, 배포 커밋의 CI와 npm 게시 워크플로 성공을 다시 조회했다. 다시 게시하지 않는다.
- 배포 직후 새 캐시에 게시본을 설치해 상세 펼침, 도면 저장, PNG와 SVG 내보내기를 확인했다. 그 기록은 `/tmp/archdraw-release-050.xLVo2F7n/`에만 있어 재부팅하면 사라진다. 설치 때 간접 의존성 `sliced@1.0.1`과 `uuid@9.0.1`에 지원 종료 경고가 나왔다.
- [13C 검토 기록](evidence/13C/review.md)의 첫 SVG 내보내기 지연은 원인을 확정하지 못했다. 단독 재측정 두 번에서는 재현되지 않았다.
- 12월 16일, 17일, 19일의 평가와 설계 기록 네 커밋은 로컬 `main`에만 있었다. 12월 21일에 `origin/main` 위로 옮겨 푸시했다. 겹친 [스펙 41번](spec.md)은 PR #29에서 검토한 문장을 남겼다. 옮기기 전 상태는 로컬 브랜치 `backup/main-before-rebase-435dd95`다.

**12-19, 다음 세션에서 [13A 변경 배지](plan.md#13a-바뀐-동작-위에-변경-배지-붙이기) 구현 시작.** 사용자는 [박스와 화살표 모두 변경 배지를 쓰는 시안](evaluation.md#L11)을 골랐다. 주문 생성과 취소 중 취소만 추가되는 사례를 먼저 검사한다. 기존 그림, 개선 시안, 확대 비교는 로컬 스냅샷 `2026-12-19_090455Z_payment-badge-comparison`에 보존했다. 정적 시안이며 제품 코드는 아직 바꾸지 않았다. 3번의 기존 세 그림 비교는 별도 요청까지 보류한다.

**12-17, 설계 논의에서 중단.** PR에도 같은 그림을 쓰고 추가 설명은 PR 본문에 쓴다. [공유 이미지](evidence/11/annotation-review.md#공유-이미지에-남길-근거)에는 위험 근거 한 줄만 남긴다. 사용자는 설계만 승인했다. 에이전트가 먼저 시작한 구현은 사용자 요청으로 되돌렸다. 재개하면 [공통 결정](evaluation.md#L7)을 짧게 정리하고 설계 논의를 이어간다. 구현은 별도 요청을 기다린다. [3번 평가](evaluation.md#L112)를 재개할 때는 eShop PR #994의 기존 세 그림을 출처를 가려 비교한다. 첫 답은 이미 기록했다. 4번은 별도 요청을 기다린다.

**12-15, 1번 재평가 완료.** 아래 12-12의 구현 작업은 완료했다. PR #26을 포함한 `main`(`f93069c6`)으로 [1번을 다시 비교](evaluation.md#L16)했고 사용자는 A(새 스킬)를 골랐다. 2번은 기존 결과를 유지한다. 다음은 [작업 11](plan.md#11-평가와-다른-도구-비교)의 3번이다. 3~7번은 사용자가 요청할 때 한 건씩 진행한다. 사용자 평가를 마친 뒤 원인 추적 시험, 다른 도구 비교 순으로 진행한다.

**12-12, 서른넷째 멈춤. 다음은 구현 브랜치를 만들고 PR 그림을 Git 변경 내역과 대조하는 절차를 스킬에 넣는 일이다.** PR 그림에서 캔버스 서버가 변경 전후 커밋을 구분해 코드 근거를 검사하기로 했다. 답을 기다리는 질문은 없다.

작업 11의 사용자 평가는 잠시 멈췄다. 0.3.0 배포 뒤 정한 표기와 PR 그림 검수 방식은 로컬 `main`의 문서에만 기록했다. 스킬과 서버에는 아직 반영하지 않았다.

1. 구현 브랜치를 만들고 [스킬](../../plugin/skills/archdraw/SKILL.md)에 PR 그림을 보여 주기 전 Git 변경 목록과 관련 파일의 변경 내용을 대조하는 절차를 넣는다. 코드 관계 자동 생성·검사와 요청별 파일 변경 이력은 보류한다.
2. [코드 근거 검사](../../src/core/evidence.ts#L66)에 PR의 변경 전후 커밋을 지원한다. 구현할 때 [근거 태그 지침](../../plugin/skills/archdraw/references/canvas-ops.md#L162)과 [ADR-0005](../../docs/adr/0005-server-checks-evidence-and-demotes.md)의 현재 파일 전용 규칙도 맞춘다. [재현한 사례](surveys/2026-12-12-removed-code-evidence.md#실제로-일어난-일)로 확인한다. 로컬에 커밋이 없으면 검증할 수 없다.
3. 12-09부터 정한 내용을 [스펙](spec.md)의 사용자 이야기 23·25·32, [표기 규칙](notation.md), [캔버스 안내](../../docs/canvas-guide.md), 범례와 템플릿에 반영하고 예시 그림으로 확인한다. 구성요소의 종류 목록과 종류별 색을 고정하지 않는다. 폴더 이름 끝에 `/`를 붙이는 안은 사용자 결정으로 취급하지 않는다.
4. 원인을 아는 그림 두 건으로 잘못 그린 이유를 추적할 수 있는지 시험한다. 그림과 대화 기록을 모으는 신고 기능은 별도로 결정한다.
5. [사용자 평가](evaluation.md) 1번을 컴퓨터에서 다시 하고 3~7번으로 넘어간다. 그 뒤 [다른 도구와 비교](plan.md#11-평가와-다른-도구-비교)한다.

[시퀀스](surveys/2026-12-02-sequence.md), [계약 카드와 라벨](surveys/2026-12-09-contract-card-gaps.md), [참여자 종류](surveys/2026-12-12-participant-kinds.md) 조사표에 `node scripts/check-survey.mjs <조사표 경로>`를 실행해 참고 레포별 기록을 확인했다. 비교 그림은 대화 안의 HTML에만 있다. 실제 캔버스에서는 아직 검수하지 않았다.

이전 진행 기록은 [progress-log.md](progress-log.md)에 있다. 지난 세션의 경위나 그때 사용자가 한 말을 확인할 때 읽는다. 그 안에 "답 없음"이나 "정하지 않음"이 든 줄이 41개 있다. 아직 열려 있는지는 옮길 때(12-25) 가려내지 않았다.

### 정한 것

[decisions.md](decisions.md)에 있다. 사용자에게 묻거나 추천하기 전에 이미 정한 것인지 확인할 때 읽는다. 새 결정도 그 파일에 적는다.

### 진행 방식

[process.md](process.md)에 있다. 사용자에게 질문하거나 보고하기 전에, 그리고 결정을 기록하기 전에 읽는다. 사용자가 짚은 잘못과 질문·추천·보고·기록의 틀이 있다.

### 캔버스 그리기

[canvas-drawing.md](canvas-drawing.md)에 있다. 이 레포의 캔버스에 예시나 평가 그림을 직접 그릴 때 읽는다.

### 막힌 것

없음. 참고 레포 폴더가 비면 `check-survey.mjs`가 알린다. 그때는 조사표의 커밋으로 바로 복제하고 사용자에게 알린다.
