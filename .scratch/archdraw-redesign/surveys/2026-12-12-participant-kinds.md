# 시퀀스 그림의 참여자 종류

12-12. [시퀀스 그림의 참여자 박스 둘째 줄에 종류를 항상 적기로 했다](../research.md#정한-것). 종류 이름은 실제 역할에 맞게 정한다. 아래에서는 도구가 입력받는 분류와 사람이 보는 글을 구분한다.

## 표준과 도구

- [UML 2.5.1](https://www.omg.org/spec/UML/2.5.1) 17.3.4절에서 참여자의 세로선 위 상자에는 이름이나 모델에서 정의한 타입 등을 써서 대상을 식별한다. 타입은 생략할 수 있다. 서비스·DB·큐 같은 역할을 열거하지 않는다. OMG 원문 서버에서 해당 쪽을 직접 열 수 없어 [2.5.1 문서 사본 572~573쪽](https://www.scribd.com/document/372038506/formal-17-12-05)과 [OMG가 공개한 ISO/IEC 19505-2의 참여자 표기](https://www.omg.org/spec/UML/ISO/19505-2/PDF#page=525)를 대조했다.
- [C4 표기 권고](https://c4model.com/diagrams/notation)는 요소의 종류를 명시하라고 하며 사람·소프트웨어 시스템·컨테이너·컴포넌트를 예로 든다. [컨테이너](https://c4model.com/abstractions/container)는 애플리케이션이나 데이터 저장소다. [큐와 토픽](https://c4model.com/abstractions/queues-and-topics)도 컨테이너로 그리거나 관계선에 적을 수 있다. [동적 그림](https://c4model.com/diagrams/dynamic)에는 시스템·컨테이너·컴포넌트 사이의 동작을 그릴 수 있다.
- [PlantUML](https://plantuml.com/sequence-diagram)과 [Mermaid](https://mermaid.js.org/syntax/sequenceDiagram.html)는 기본 참여자, 행위자, 경계, 제어, 엔티티, 데이터베이스, 컬렉션, 큐 모양을 제공한다. 모양 선택과 표시 이름은 별개다.
- [위키](../../../wiki/summaries/svs-ood-object-oriented-design-uml-7.md)에서 연결한 [원문](../../../raw-articles/OOD%207%20-%20UML%20다이어그램을%20그릴%20줄%20알아도%20왜%20객체%20설계%20면접에서%20점수를%20못%20받는가.md#L129)은 객체와 행위자를 설명한다. 역할 이름의 목록은 없다.

## archdraw에 적용할 때

[캔버스 안내](../../../docs/canvas-guide.md#L121)에는 사람, 내부 서비스·스케줄러·작업, 외부 시스템, 저장소, 큐·토픽이 나온다. [둘째 줄의 예시](../../../docs/canvas-guide.md#L87)에서는 저장소의 종류가 데이터베이스일 때 DB를 쓴다. [박스 글자](../../../src/types.ts#L140)는 문자열이다. 예시의 브라우저 탭에 쓴 `client`(클라이언트)는 에이전트가 고른 표현이다.

**[12-12 사용자 결정](../research.md#정한-것).** C4의 종류 명시 원칙을 따르고, diagram-design의 예시처럼 실제 역할에 맞는 이름을 쓴다. 허용 목록은 고정하지 않는다. 예를 들어 같은 Redis라도 조회 결과를 잠시 저장하면 캐시, 사진 변환 요청을 쌓아 두면 큐라고 적는다.

## 실제로 확인한 차이

- [Archify 시퀀스 예제](../../../references/archify/archify/examples/async-job-roundtrip.sequence.json#L12)의 복사본을 메모리에서 [검증 함수](../../../references/archify/archify/renderers/shared/validator.mjs#L38)에 넣었다. 작업 처리기의 이름을 한국어로 바꾸거나 부제를 빼도 통과했다. 분류를 빼거나 작업 처리기·클라이언트·큐의 분류에 각각 `worker`·`client`·`queue`를 넣으면 거절했다. 예제가 쓴 분류는 각각 백엔드·외부·메시지 버스다.
- drawio-skill의 시퀀스 변환 함수에 작업 처리기 종류를 넣어도 출력 XML에는 이름만 들어갔다. [C4용 라벨](../../../references/drawio-skill/skills/drawio-skill/scripts/c4.py#L100)을 시퀀스 규칙으로 해석할 수 없다.
- pr-lens의 [문서](../../../references/pr-lens/packages/agent-skill/references/graph-document.md#L71)는 종류가 카드 모양도 정한다고 설명한다. 확인한 [시퀀스의 카드 그리기 코드](../../../references/pr-lens/packages/renderer/src/svg/dataflow.ts#L329)와 [공통 카드 코드](../../../references/pr-lens/packages/renderer/src/svg/architecture.ts#L107)는 사각형과 종류별 아이콘을 쓴다.

## 참고 레포

[조사 대상](../design-refs.txt) 19곳과 C4 Model Skill을 확인했다. 실행은 위 두 함수에 한정했다. 그 밖에는 문서·소스·예시를 읽었으며 목록이 없다는 판단은 확인한 파일 범위에 한한다.

| 레포 | 커밋 | 분류와 화면 표기 | 확인한 파일 |
|---|---|---|---|
| whiteboard | `7268eb21` | 시퀀스에서는 키로 참여자를 찾고 박스에 이름을 쓴다. | [`packages/whiteboard-document/src/blocks/sequence.ts:58-61,78-80`](../../../references/whiteboard/packages/whiteboard-document/src/blocks/sequence.ts#L58), [`packages/review/app/src/diagrams.tsx:692-711`](../../../references/whiteboard/packages/review/app/src/diagrams.tsx#L692) |
| archify | `e3784882` | 실행. 구조와 시퀀스가 7종을 공유한다. 프런트엔드·백엔드·데이터베이스·클라우드·보안·메시지 버스·외부다. 분류로 배경과 기본 기호를 정하고 이름과 선택 부제를 표시한다. | [`archify/schemas/common.schema.json:71-76`](../../../references/archify/archify/schemas/common.schema.json#L71), [`archify/schemas/sequence.schema.json:100-125`](../../../references/archify/archify/schemas/sequence.schema.json#L100), [`archify/schemas/architecture.schema.json:78-86`](../../../references/archify/archify/schemas/architecture.schema.json#L78), [`archify/renderers/sequence/render-sequence.mjs:932-952`](../../../references/archify/archify/renderers/sequence/render-sequence.mjs#L932) |
| humanlayer-skills | `4d69d20f` | 메시지 흐름 예시에서 사용자·화면·데몬은 이름으로 구분한다. | [`plugins/show-me/skills/show-me/SKILL.md:29-36,47-57`](../../../references/humanlayer-skills/plugins/show-me/skills/show-me/SKILL.md#L29) |
| visual-explainer | `9d5f880b` | 시퀀스 참여자마다 세로선 하나를 그린다. 공통 규칙에서 서비스·저장소·큐는 모양으로 구분한다. | [`plugins/visual-explainer/references/diagrams.md:25-31`](../../../references/visual-explainer/plugins/visual-explainer/references/diagrams.md#L25) |
| answer-me-with-html | `edccab07` | 참여자 이름으로 열을 정한다. 모든 참여자 박스에 같은 모양을 쓴다. | [`src/components/sequence.js:23-46,53,159-164`](../../../references/answer-me-with-html/src/components/sequence.js#L23) |
| effective-html | `5ce160a3` | 시간순 메시지에 시퀀스를 권한다. 참여자 종류를 정하지 않는다. | [`skills/html-diagram/SKILL.md:8-23`](../../../references/effective-html/skills/html-diagram/SKILL.md#L8) |
| diagram-design | `f6db0dec` | 종류를 작은 글자 표지로 붙인다. 콘텐츠 제공 예시에서는 외부·에지·원본·비동기, 인증에서는 앱·API·인증을 쓴다. | [`skills/diagram-design/SKILL.md:219`](../../../references/diagram-design/skills/diagram-design/SKILL.md#L219), [`skills/diagram-design/references/type-sequence.md:5-8`](../../../references/diagram-design/skills/diagram-design/references/type-sequence.md#L5), [`skills/diagram-design/assets/example-sequence.html:160-190`](../../../references/diagram-design/skills/diagram-design/assets/example-sequence.html#L160), [`skills/diagram-design/assets/example-sequence-oauth.html:176-198`](../../../references/diagram-design/skills/diagram-design/assets/example-sequence-oauth.html#L176) |
| excalidraw-diagram-skill | `8646fcc9` | 시간축으로 순서를 표현한다. 참여자 박스 규칙은 찾지 못했다. | [`SKILL.md:80,180-189`](../../../references/excalidraw-diagram-skill/SKILL.md#L80) |
| Understand-Anything | `b861852d` | 지식 그래프는 서비스·모듈·테이블 등 27종을 검사하고 이름 위에 종류를 쓴다. 시퀀스용 분류와는 구분한다. | [`understand-anything-plugin/packages/core/src/schema.ts:420-430,524-543,607-624`](../../../references/Understand-Anything/understand-anything-plugin/packages/core/src/schema.ts#L420), [`understand-anything-plugin/packages/dashboard/src/components/CustomNode.tsx:163-189`](../../../references/Understand-Anything/understand-anything-plugin/packages/dashboard/src/components/CustomNode.tsx#L163) |
| pr-lens | `d94e0b07` | 시퀀스의 각 열은 구조 그림 노드를 참조한다. 노드 종류는 서비스·앱·모듈·함수·라우트·작업·큐·데이터 저장소·캐시·외부·사용자 화면·설정·테스트·패키지·기타다. 아이콘과 이름을 표시한다. | [`packages/schema/src/graph.ts:30-46,66-74,231-236`](../../../references/pr-lens/packages/schema/src/graph.ts#L30), [`packages/renderer/src/svg/dataflow.ts:329-341`](../../../references/pr-lens/packages/renderer/src/svg/dataflow.ts#L329), [`packages/renderer/src/svg/architecture.ts:107-172`](../../../references/pr-lens/packages/renderer/src/svg/architecture.ts#L107) |
| drawio-skill | `65504951` | 실행. 시퀀스에서 사람 모양을 선택할 수 있다. 이름을 표시하며 별도 종류 값을 넣어도 글자에 추가하지 않는다. C4에서는 둘째 줄에 종류를 쓴다. | [`skills/drawio-skill/scripts/seqlayout.py:49-55,120-128`](../../../references/drawio-skill/skills/drawio-skill/scripts/seqlayout.py#L49), [`skills/drawio-skill/scripts/c4.py:100-107`](../../../references/drawio-skill/skills/drawio-skill/scripts/c4.py#L100) |
| open-design | `59e4f2ae` | 포스트잇 그림에 아이콘·제목·설명을 둔다. 시퀀스 참여자 목록은 찾지 못했다. | [`skills/frame-flowchart-sticky/SKILL.md:42-46,64`](../../../references/open-design/skills/frame-flowchart-sticky/SKILL.md#L42) |
| anatomy | `1482e846` | 개념을 실제 물건으로 나타낸다. 참여자 박스가 없다. | [`SKILL.md:29-43`](../../../references/anatomy/SKILL.md#L29) |
| system-design-101 | `b28380a4` | 게이트웨이·등록소·캐시 등은 마이크로서비스 구성 사례다. 참여자 표기 규칙은 없다. | [`data/guides/9-essential-components-of-a-production-microservice-application.md:16-50`](../../../references/system-design-101/data/guides/9-essential-components-of-a-production-microservice-application.md#L16) |
| system-design-primer | `ae9bbd7b` | 판매 순위 구조 그림은 서비스·캐시 등을 이름에 쓴다. 종류 칸은 없다. | [`README.md:341-345`](../../../references/system-design-primer/README.md#L341), [`images/MzExP06.png`](../../../references/system-design-primer/images/MzExP06.png) |
| stack-diagram | `9175bde8` | 기술 스택 그림의 로고와 묶음을 다룬다. 참여자 목록은 찾지 못했다. | [`skills/stack-diagram/SKILL.md:3,10,18-24`](../../../references/stack-diagram/skills/stack-diagram/SKILL.md#L3) |
| system-design-academy | `c6160c97` | 설계 사례와 기술 자료를 모은 외부 링크 색인이다. | [`README.md:20-47`](../../../references/system-design-academy/README.md#L20) |
| sketchy | `c246cd47` | 구조와 흐름 그림의 노드와 화살표를 다룬다. 시퀀스 참여자 규칙은 찾지 못했다. | [`skill/SKILL.md:91-103,125-130`](../../../references/sketchy/skill/SKILL.md#L91) |
| mellamopablo-skills | `72199a85` | 일반적인 이름을 쓴다. 흐름 그림의 노드 식별자와 표시 이름을 구분한다. | [`skills/summarize-pr/SKILL.md:205-220,375-380`](../../../references/mellamopablo-skills/skills/summarize-pr/SKILL.md#L205) |
| c4-model-skill | `5b24dda0` | 추가 확인. C4 그림에서 종류를 명시한다. DB·큐·외부 표기 변형이 있다. C4 동적 그림과 UML 시퀀스 그림을 구분한다. | [`skills/c4-model/SKILL.md:90-92`](../../../references/c4-model-skill/skills/c4-model/SKILL.md#L90), [`skills/c4-model/mermaid-c4-syntax.md:21-63`](../../../references/c4-model-skill/skills/c4-model/mermaid-c4-syntax.md#L21), [`skills/c4-model/supporting-diagrams.md:66-83`](../../../references/c4-model-skill/skills/c4-model/supporting-diagrams.md#L66) |
