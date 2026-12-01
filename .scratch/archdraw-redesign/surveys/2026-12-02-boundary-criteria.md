# 시스템 구조 그림: 안쪽 묶음의 기준 조사

대상: 시스템 구조 그림에서 우리 시스템 경계 안의 박스를 무엇으로 묶나. 후보는 도메인(bounded context), 레포, 배포 단위, 팀, 묶음 없음이다.
조사: 2026-12-02. 서브에이전트 셋이 읽었다(로컬 위키·참고 레포, DDD·MSA 웹 원문, EDA·헥사고날·그림 표준 웹 원문). 사용자가 "ddd, msa, eda, 헥사고날 아키텍처 같은 자료들 찾아보고 베스트 프랙티스를 좀보고", "좋은 테크글, 공신력잇는글, 도서"라고 시켰다.
상태: `design-refs.txt`의 레포를 도는 조사표가 아니라서 `check-survey.mjs`를 돌리지 않는다. [직접]은 에이전트가 내려받은 원문에서 문장을 다시 찾은 것, [보고]는 서브에이전트 보고만 본 것이다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다.

## 한 줄 결과

한 기준을 정해 주는 표준은 없다. 원문들은 bounded context를 서비스·배포 단위·레포·팀과 같은 것으로 보지 않는다. 레포를 경계로 그리라는 지침은 한 곳도 없다. 배포 구조는 표준들이 다른 그림으로 나눈다.

## 근거

| 출처 | 종류 | 내용 | 어느 쪽 근거 | 확인 |
|---|---|---|---|---|
| Evans, DDD Reference (2015), domainlanguage.com PDF | 저자 원전 | "Explicitly set boundaries in terms of team organization, usage within specific parts of the application, and physical manifestations such as code bases and database schemas." | 도메인이 기준이고 팀·코드베이스·스키마는 그 경계가 드러나는 곳 | [직접] |
| 같은 문서 | 저자 원전 | "Draw a boundary around the entire mess and designate it a big ball of mud." | 도메인을 가를 수 없으면 묶음 없이 경계 하나 | [직접] |
| 같은 문서 | 저자 원전 | "Map the existing terrain. Take up transformations later." / "It is easy to get bogged down in an attempt to describe the context boundaries of models in systems where there simply are no boundaries." | DDD가 아닌 코드도 지금 모습대로 그린다. 없는 경계를 지어내지 않는다 | [직접] |
| Microsoft .NET microservices guide (2018), Newman 견해로 소개 | 벤더 지침 | "Sometimes, a BC could be composed of several physical services, but not vice versa." | 도메인 묶음 하나에 서비스 여럿. 서비스와 1:1이 아니다 | [보고] |
| Evans, InfoQ 2019 기사 | 기자 요약 | 마이크로서비스 = bounded context는 지나친 단순화. 서비스 여럿이 컨텍스트 하나일 수 있다 | 배포 단위로 묶기 반대 | [보고] |
| Newman, Building Microservices 5장 (2015) | 도서 | "understand what bounded contexts the monolith maps to" | 배포 단위 하나 안에 도메인 여럿 | [직접] |
| Brandolini, Team Topologies 미니북 (2023) | 저자 의견 | "Are Bounded Contexts teams? No" / 팀과 컨텍스트의 연결은 일시적 | 팀으로 묶기 반대 | [직접] |
| Kaiser, 같은 미니북 | 저자 의견 | 컨텍스트 하나는 한 팀, 한 팀은 컨텍스트 여럿 | 팀과 도메인은 다르다 | [보고] |
| c4model.com/abstractions/microservices | 표기 저자 지침 | 한 팀이 모두 가지면 "each microservice is modelled as a group of one or more containers". 팀이 나뉘면 서비스를 소프트웨어 시스템으로 올린다 | 묶음 = 서비스 하나와 그 DB. 기준은 소유 | [직접] |
| c4model.com/abstractions/software-system | 표기 저자 지침 | "Things that are not usually software systems in the C4 model include product domains, bounded contexts, …" | 도메인을 시스템 경계로 쓰기 반대(안쪽 묶음은 말하지 않는다) | [직접] |
| c4model.com/faq | 표기 저자 지침 | 복잡하면 bounded context 등으로 그림을 나눈다. 같은 추상 수준 유지 | 경계 대신 그림 나누기 | [보고] |
| c4model.com/diagrams/container, arc42 7절 | 표준 | 배포 정보는 배포 그림에 따로 | 배포 단위·인프라로 묶기 반대 | [보고] |
| `references/c4-model-skill/.../review-checklist.md:43` (`5b24dda`) | 참고 레포 | "Every Container is a process/runtime deployed independently" | 박스 하나가 이미 배포 단위 | [보고] |
| Kruchten, 4+1 View Model (1995) | 논문 | "Are the boxes representing running programs? Or chunks of source code? Or physical computers? Or merely logical groupings of functionality?" | 한 그림에 뜻을 섞지 않는다 | [직접] |
| UML 2.x Superstructure 부록 A | 표준 | 그림 종류 사이 경계는 엄격히 강제되지 않는다 | "기준 하나" 규칙의 반대 근거 | [보고] |
| Microsoft Azure domain-analysis (2026) | 벤더 지침 | 컨텍스트 맵에서 bounded context를 점선 영역으로 그린다 | 도메인 경계를 그림에 직접 그리기 | [보고] |
| `references/engineering-handbook/.../00-monolith-vs-microservices.md:177` (`730007f`) | 참고 레포 | Uber DOMA: 서비스 2,200개를 도메인 70개로 묶음 | 도메인으로 묶기 | [보고] |

## 이벤트와 헥사고날

| 출처 | 내용 | 확인 |
|---|---|---|
| c4model.com/abstractions/queues-and-topics | 브로커 전체를 박스 하나로 그리지 않는다. 토픽·큐마다 박스를 두거나 화살표에 "via"로 적는다. 토픽의 소유자는 질문으로 남긴다 | [보고] |
| Confluent 블로그 (2022) | "only one service–the data owner–may write to the topic or database." 토픽은 발행하는 쪽 것 | [보고] |
| `references/engineering-handbook/.../01-event-driven-architecture.md:98` | "Producer-owned … pragmatic default"(스키마 계약의 소유) | [보고] |
| Cockburn, Hexagonal architecture (2005) | 육각형은 애플리케이션 하나다. 시스템 수준 그림에 그린 1차 출처는 없다 | [보고] |

## 못 찾은 것

- 레포를 경계로 그리라거나 그리지 말라는 표준·지침. 모노레포를 다룬 1차 출처.
- 한 시스템 안에서 도메인별 경계를 그은 박스·화살표 그림의 실제 예(로컬).
- 컨텍스트 맵을 서비스·DB 그림과 같은 그림에 그릴지에 대한 지침.
- 경계를 몇 겹까지 겹쳐도 되는지의 수치 기준.
- 열지 못한 원문: Vernon, Tune(403), Cockburn 2024 책 PDF.

## 다음에 쓸 것

컨텍스트 사이의 관계 표기는 Context Mapper 문서에 있다(상류 U, 하류 D, OHS, PL, CF, ACL, SK, P). 도메인을 넘는 화살표에 이 관계를 적을지는 묻지 않았다.
