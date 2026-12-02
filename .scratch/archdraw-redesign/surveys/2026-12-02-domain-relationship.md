# 시스템 구조 그림: 도메인 사이의 관계 표기 조사

대상: 시스템 구조 그림에서 도메인 묶음을 넘는 화살표에 도메인 사이의 관계(DDD의 context map 패턴)를 적나.
조사: 2026-12-02 열째 세션. 에이전트가 로컬 위키·참고 레포를 직접 검색했고, 웹 원문은 web-fetch로 받았다.
상태: `design-refs.txt`의 레포를 도는 조사표가 아니라서 `check-survey.mjs`를 돌리지 않는다. [직접]은 에이전트가 원문 글이나 그림을 직접 본 것, [보고]는 web-fetch 보고만 본 것이다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다.

## 한 줄 결과

서비스·저장소 그림에 이 관계를 적는 곳은 찾지 못했다(0곳). 관계를 그리는 곳은 모두 bounded context만 그린 그림(context map)이다. 상류·하류는 호출 방향이 아니라 영향의 방향이고, 관계는 화살표 하나가 아니라 context 한 쌍에 붙는다.

## 근거

| 출처 | 종류 | 내용 | 어느 쪽 근거 | 확인 |
|---|---|---|---|---|
| Evans, DDD Reference (2015) 28쪽 | 저자 원전 | upstream-downstream: "A relationship between two groups in which the “upstream” group’s actions affect project success of the “downstream” group, but the actions of the downstream do not significantly affect projects upstream." | 상류·하류는 두 집단 사이 영향의 방향이다. 호출 방향을 말하지 않는다 | [직접] |
| 같은 문서 29쪽 Context Map | 저자 원전 | "Describe the points of contact between the models, outlining explicit translation for any communication, highlighting any sharing, isolation mechanisms, and levels of influence." | 모델이 맞닿는 곳에 번역·공유·격리·영향을 적는다(적는 쪽) | [직접] |
| 같은 문서 29쪽 | 저자 원전 | "These constraints manifest themselves primarily through non-technical channels that are sometimes hard to relate to the design decisions they are affecting." | 관계의 일부는 코드에 드러나지 않는다 | [직접] |
| 같은 문서 30, 32쪽 Partnership, Customer/Supplier | 저자 원전 | 두 패턴의 처방은 팀의 계획 조율이다("Institute a process for coordinated planning", "Negotiate and budget tasks for downstream requirements") | 이 둘은 코드에서 확인할 수 없다(에이전트 판단) | [직접] |
| 같은 문서 33쪽 Conformist | 저자 원전 | "Eliminate the complexity of translation between bounded contexts by slavishly adhering to the model of the upstream team." | 번역 없이 상류 모델을 그대로 쓴다. 번역 코드가 없다는 것은 코드에서 보인다(에이전트 판단) | [직접] |
| 같은 문서 34쪽 Anticorruption Layer | 저자 원전 | "As a downstream client, create an isolating layer to provide your system with functionality of the upstream system in terms of your own domain model." | 번역 계층은 하류 쪽 코드에 있다. 코드에서 확인할 수 있다(에이전트 판단) | [직접] |
| 같은 문서 35쪽 Open-host Service | 저자 원전 | "Define a protocol that gives access to your subsystem as a set of services." / "This places the provider of the service in the upstream position." | 공개 API를 내는 쪽이 상류다 | [직접] |
| 같은 문서 31, 36쪽 Shared Kernel, Published Language | 저자 원전 | 공유하는 모델·코드·DB 설계의 부분집합 / 문서화된 공용 언어 | 공유 코드와 공개 스키마는 코드에서 확인할 수 있다(에이전트 판단) | [직접] |
| contextmapper.org/docs/context-map | 도구 문서 | 약자: P, SK, U, D, C/S, OHS, PL, CF, ACL. "Upstream roles are defined by the Open Host Service (OHS) and Published Language (PL) patterns." "Downstream roles are Conformist (CF) and Anticorruption Layer (ACL)." | 표기의 출처 | [보고] |
| contextmapper.org/img/context-map-generator-insurance-sample.png | 도구가 만든 그림 | 타원은 bounded context다. 선에 화살촉이 없다. 선이 타원에 닿는 곳에 `U`·`D` 글자와 네모 안의 `OHS, PL`·`ACL`·`CF`가 있다. 대칭 관계는 선 가운데에 `Partnership`, `Shared Kernel`이라고 적는다. 서비스·DB는 없다 | 표기의 모양. context만 그린 그림이다 | [직접] |
| contextmapper.org/docs/context-map-generator | 도구 문서 | "The visualization of the generated Context Maps is inspired by the illustration style proposed by Vernon and Brandolini." 서비스·저장소·배포 그림과 합치는 말은 없다 | 합치는 선례 없음 | [보고] |
| github.com/ddd-crew/context-mapping (cheat sheet 그림) | 커뮤니티 자료 | 원은 bounded context, 초록 네모가 `OHS`·`CF`·`ACL`·`PL`·`SK`다. 팀 관계(Mutually Dependent, Free, Upstream/Downstream)를 패턴과 따로 둔다. Upstream/Downstream: "This influence can apply to code but also on less technical factors such as schedule or responsiveness to external requests." | 표기의 모양. 상류·하류는 팀 관계로 분류된다 | [직접] |
| 같은 레포 README | 커뮤니티 자료 | 지도가 답하는 질문: "which kind of influence does a certain team have on others?", "how does the model of a given system propagate through an application landscape?" / "Prefer small context maps for explicit questions." | 이 표기로 사람이 판단하는 것 | [보고] |
| Brandolini, Strategic DDD with Context Mapping (InfoQ 2009) | 저자 글 | "an upstream context will influence the downstream counterpart while the opposite might not be true." / "the interactivity and the direction of the communication (one way or bi-directional) is not relevant." | 상류·하류는 통신 방향과 무관하다. 글의 끝부분은 잘려서 읽지 못했다 | [보고] |
| Microsoft Azure, domain-analysis | 벤더 지침 | 그림에는 bounded context 사이에 실선만 긋는다("the solid lines that connect the bounded contexts represent places where two bounded contexts interact"). 패턴(Customer-Supplier, OHS·PL, ACL, Separate Ways)은 그림이 아니라 글 목록에 적는다 | 그림에는 적지 않고 글로 적는 방식 | [보고] |
| c4model.com/diagrams/notation, /container | 표기 저자 지침 | 화살표 라벨은 방향과 의도, 컨테이너 사이에는 기술·프로토콜. "bounded context", "context map", "upstream", "downstream"은 두 쪽에 없다 | C4에는 이 표기가 없다 | [보고] |
| 위키 `wiki/index.md`, `wiki/summaries/ddd-and-ai-coding-smolka.md`, `grill-with-docs-pocock.md` | 위키 | bounded context는 용어를 통일하는 범위라고만 쓴다. context map은 문서를 나누는 색인으로만 나온다. 관계 표기는 없다 | 찾지 못함 | [직접] |
| `design-refs.txt`의 19곳, `c4-model-skill`, `engineering-handbook` | 참고 레포 | `context map`, `anti-corruption`, `open host`, `conformist`, `shared kernel`, `customer/supplier`를 검색했다. 걸린 줄은 모두 다른 뜻이다(archify의 upstream/downstream은 그래프에서 닿는 범위, 나머지는 커널 공유 등) | 찾지 못함 | [직접] |

## 코드에서 확인할 수 있나 (에이전트 판단)

| 약자 | 뜻 | 코드에서 |
|---|---|---|
| ACL | 하류가 번역 계층을 둔다 | 확인 가능(번역 모듈, 어댑터) |
| CF | 하류가 상류 모델을 번역 없이 쓴다 | 번역 코드가 없다는 것은 보인다. 팀의 선택인지는 보이지 않는다 |
| OHS, PL | 상류가 공개 API·공개 스키마를 낸다 | 확인 가능(OpenAPI, 이벤트 스키마). 내부 API와의 구분은 약하다 |
| SK | 모델·코드·DB 설계 일부를 공유한다 | 확인 가능(공유 라이브러리, 같은 테이블) |
| U, D | 누구의 변경이 누구에게 영향을 주나 | 계약을 정의한 쪽으로 짐작한다. Evans의 정의는 팀 관계다 |
| P, C/S | 팀의 계획 조율 | 확인 불가 |

## 못 찾은 것

- 서비스·저장소 그림에 context map 표기를 겹쳐 그린 예나 지침.
- 같은 context 한 쌍에 통합 지점이 여럿일 때 패턴을 통합 지점마다 적는지에 대한 지침.
- Vernon의 원전(읽지 않았다).
