# 평가에 쓸 레포 후보 (2026-12-02, 열넷째 세션)

평가 과제("다음에 정할 내용"의 평가 항목)에 쓸 레포를 고르려고 후보를 훑었다. 디자인 참고 조사표가 아니므로 `check-survey.mjs` 대상이 아니다.

## 본 기준

평가 과제와 목표에서 뽑았다(에이전트가 정함).

1. DB, 비동기 메시지, 서비스 여럿이 있는가. 그림 종류 대부분이 이것을 요구한다.
2. 판단이 걸린 동작이 있는가(상태 전이, 실패와 보상).
3. 병합된 실제 PR이 있는가(리뷰, PR 작성 단계).
4. 배포 파일이 있는가(배포 구조 그림).
5. 저자가 쓴 아키텍처 문서나 그림이 있는가(에이전트가 그림을 대조할 기준).
6. 사용자가 구조를 아는가(틀린 곳 찾기). 사용자에게 묻지 않았다.

## 확인 방법

- 로컬 후보는 `git ls-files`의 경로 수와 `git rev-list --count`로 셌다.
- 외부 후보는 `gh api repos/<레포>`와 `git/trees/<브랜치>?recursive=1`의 경로 수, `search/issues`의 병합 PR 수로 셌다(2026-12-02).
- 테스트 열은 eShop과 opentelemetry-demo만 루트의 `tests/`·`test/` 폴더까지 다시 셌다. 나머지 행은 그 폴더를 빼고 센 수라 실제보다 적을 수 있다.
- 경로 이름을 정규식으로 센 수다. 파일 내용을 연 곳은 "연 파일"에 적었다. 나머지는 내용을 열지 않았다.

## 외부 후보

| 레포 | 언어 | 별 | 파일 | 병합 PR | Dockerfile | k8s·helm | terraform | 테스트 | 아키텍처 문서 | 연 파일 |
|---|---|---|---|---|---|---|---|---|---|---|
| dotnet/eShop (`f75cb1d`, MIT) | C# | 11053 | 1111 | 386(봇 제외 190) | 0 | 0 | 0 | 65 | README의 그림 1 | `README.md`, `src/Ordering.Domain/.../OrderStatus.cs`, `src/eShop.AppHost/AppHost.cs` |
| open-telemetry/opentelemetry-demo (Apache-2.0) | 여러 언어 | 3480 | 682 | 2577 | 31 | 0 | 0 | 36 | 0 | 폴더 목록만 |
| GoogleCloudPlatform/microservices-demo (Apache-2.0) | Go 외 | 21236 | 364 | 2341 | 13 | 101 | 8 | 11 | 4 | 없음 |
| GoogleCloudPlatform/bank-of-anthos (Apache-2.0) | Java, Python | 1476 | 449 | 1773 | 7 | 101 | 28 | 15 | 6 | `README.md`의 서비스 표 |
| microservices-patterns/ftgo-application (라이선스 불명) | Java | 3785 | 505 | 22 | 12 | 25 | 0 | 55 | 0 | 폴더 목록만 |
| ThreeDotsLabs/wild-workouts-go-ddd-example (MIT) | Go | 6511 | 226 | 21 | 4 | 0 | 13 | 17 | 10 | 폴더 목록만 |
| kgrzybek/modular-monolith-with-ddd (MIT, 마지막 push 2024-06) | C# | 14167 | 1321 | 104 | 3 | 0 | 0 | 165 | 49 | 없음 |
| spring-petclinic/spring-petclinic-microservices (Apache-2.0) | Java | 2249 | 243 | 148 | 3 | 38 | 0 | 23 | 4 | 없음 |
| ddd-by-examples/library (MIT) | Java | 6081 | 223 | 30 | 2 | 0 | 0 | 38 | 58 | 없음 |

eShop에서 연 것. `OrderStatus`는 여섯 값이다(Submitted, AwaitingValidation, StockConfirmed, Paid, Shipped, Cancelled). `AppHost.cs`는 Redis, RabbitMQ(`eventbus`), Postgres와 DB 넷(`catalogdb`, `identitydb`, `orderingdb`, `webhooksdb`)을 선언하고 서비스마다 `WithReference`로 잇는다. `AddAzureContainerAppEnvironment("aca")`가 있다. `src/IntegrationEventLogEF/Services/IntegrationEventLogService.cs`는 `SaveEventAsync`가 업무 트랜잭션(`UseTransaction`)에 이벤트를 같이 저장하고, 발행 뒤 `MarkEventAsPublishedAsync`·`MarkEventAsFailedAsync`로 상태를 바꾼다(메서드 이름과 그 줄만 봤다). `src/OrderProcessor/Services/GracePeriodManagerService.cs`는 경로만 봤다. 최근 병합 PR 제목 열둘을 봤고, #994 "Remove stored credit card data from checkout and ordering"의 변경 파일 목록을 열었다. ClientApp, Identity.API(마이그레이션 추가), Ordering.API, Ordering.Domain에 걸친 30개 이상의 파일이다(목록만 봤고 diff는 열지 않았다).

bank-of-anthos에서 연 것. README의 서비스 표는 서비스 여섯, PostgreSQL 둘(`ledger-db`, `accounts-db`), 부하 생성기 하나다. 큐는 표에 없다.

## 로컬 후보 (`references/`)

| 레포 | 언어 | 파일 | 커밋 | Dockerfile | k8s·helm | 마이그레이션 | 테스트 | 비고 |
|---|---|---|---|---|---|---|---|---|
| food-ordering-system (`f2c1609`, 라이선스 없음) | Java | 341 | 10 | 0 | 0 | 0 | 클래스 3 | SAGA, Outbox, Kafka 리스너 다섯을 코드로 확인. 변경은 브랜치 비교로만 얻는다 |
| t3code (`b8c2cfad6`, MIT) | TypeScript | 7768(`.repos/` 제외) | 9846 | 0 | 0 | 143 | 서버 483 | 병합 PR 15596. `docs/internals/` 34개와 `docs/orchestration-v2/`. 위키에 요약이 있다(`wiki/summaries/t3code.md`, 기준 커밋 `25769364`) |
| unleash (`0d1b3448e`) | TypeScript | 7117 | 16959 | 2 | 0 | 414 | 954 | 서비스 하나와 프런트. 내용은 열지 않았다 |
| rocketnotes (`e1638f4`) | — | 182 | 477 | 11 | 0 | 0 | 16 | CDK 관련 경로 2. 내용은 열지 않았다 |
| nango, dify, coder, litellm, agenta, paperclip, multica, emdash, OpenSandbox | — | 2757~18555 | 얕은 복제 | — | — | — | — | 크고 얕은 복제라 PR 이력을 로컬에서 볼 수 없다 |

위키의 `summaries/food-ordering-system.md`는 기준 커밋을 `14de8e688`(2026-11-27)로 적는다. `references/`와 `llm-wiki/raw/repos/`의 복제본은 둘 다 `f2c1609`(2026-05-28)다. 어긋난 이유는 확인하지 않았다.

## 기준별 판단 (에이전트 판단)

| 레포 | 1 DB·큐·서비스 | 2 동작 | 3 PR | 4 배포 | 5 저자 문서 |
|---|---|---|---|---|---|
| eShop | 있음 | 있음(주문 상태 여섯) | 있음 | 약함(`AppHost.cs`가 구성을 코드로 선언) | 그림 하나 |
| food-ordering-system | 있음 | 있음(SAGA 보상) | 없음(브랜치만) | 없음 | 없음 |
| opentelemetry-demo | 있음(Kafka, PostgreSQL 폴더) | 확인 안 함 | 있음 | Dockerfile만 | 레포에 없음 |
| bank-of-anthos | 큐 없음 | 확인 안 함 | 있음 | 가장 강함 | 그림 하나 |
| ftgo-application | 있음(경로 이름) | 확인 안 함 | 거의 없음 | 있음 | 책(레포 밖) |
| t3code | 서버 하나, SQLite | 위키 요약으로만 앎 | 가장 많음 | 서버 배포 파일 없음 | 가장 많음 |
