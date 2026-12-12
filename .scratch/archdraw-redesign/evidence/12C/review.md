# 작업 12C 리뷰

interrogate 스킬의 적대 리뷰다. 검토자는 실행 직전에 다시 읽은 T3용 pstack 모델 설정 파일(`~/.agents/pstack-models/t3.md`)의 `interrogate reviewers: opus high, gpt-6.3-astra high, gemini-4-neon xhigh`이다(사용자가 12-12에 Fable 자리를 Astra로 바꿨다). 검토자마다 T3 `delegate_task`로 별도 워크트리를 받았고, 파일을 고치지 말라고 지시했다.

## 1차 (`a9a8f22`, 변경 전체 `6dd0485..a9a8f22`)

| 자리 | 요청한 모델과 수준 | 실제 | 결과 |
|---|---|---|---|
| Opus | `claude-opus-5-5`, effort high, fast | T3 기록상 `claude-opus-5-5`, effort high. 보고 끝에는 스스로 "reasoning effort low"라고 적었다 | 결함 3건 |
| Astra | `gpt-6.3-astra`, reasoningEffort high | `gpt-6.3-astra` high | 결함 6건, 기준 버전에도 있는 문제 4건 |
| Gemini | `gemini-4-neon`, thought_level xhigh | 실행되지 않음. "You have reached your Antigravity quota for this period"(12시간 뒤 초기화) | 없음. 설정대로 같은 모델을 다시 시도하지 않고 두 자리로 진행했다 |

### 확인한 결함과 처리

검토자의 재현을 그대로 믿지 않고, 결함마다 검사를 새로 써서 수정 전 빌드(`a9a8f22`)에서 실패를 먼저 봤다(`review-checks-before-fix.txt`). 모두 `b5e3905`에서 고쳤고 그 검사가 통과한다.

| # | 결함 | 찾은 자리 | 고친 법 | 검사 |
|---|---|---|---|---|
| 1 | 파일 불러오기, 복원, 탭 동기화로 들어온 frame의 `colors`는 검사를 거치지 않아, 변경 배지 색이나 여러 줄 뜻이 범례에 실렸다. REST로 `customData`를 직접 써도 같았다 | Opus, Astra | 범례가 쓰기와 같은 규칙(`meaningProblem`)으로 뜻을 걸러 싣는다 | `colors no write would take get no entry` |
| 2 | `\r`, U+2028이 든 뜻이 한 줄 검사를 통과했고, 실제 탭은 두 줄로 그렸다 | Opus, Astra | Excalidraw가 줄을 바꾸는 문자를 모두 거절한다 | `colors ... are refused`에 두 경우 추가 |
| 3 | 글자가 초록인 옛 박스의 테두리를 검정으로 바꾸면 글자가 초록으로 남았다(main도 같다) | Opus | 테두리 색을 바꾸면 탭이 이미 검정으로 그리는 경우를 빼고 글자를 검정으로 맞춘다 | `a border turned black takes the words along` |
| 4 | `POST /api/elements/apply`에서 `colors`가 틀리면 400을 답하면서도 앞의 생성과 수정을 저장했다 | Astra | 저장 전에 모든 수정의 `colors`를 검사한다 | `a refused apply stores nothing` |
| 5 | 범례 id 판별식이 숫자가 든 접미사를 모두 범례로 봐서, 사용자의 `f~legend~v2` 요소가 복원에서 사라졌다 | Astra | 표시 종류와 `fill-<16진 6자리>`만 범례 id로 본다 | `an element named like a legend piece comes back with a restore` |
| 6 | 저장 파일이 객체 키를 정렬해서, 파일로 왕복하면 범례의 색 순서가 바뀌었다 | Astra | 뜻을 `[색, 뜻]` 목록으로 저장한다. 도구 입력은 객체 그대로다 | `the fills keep their order through a file` |
| 7 | 불투명도 0인 박스의 채움도 범례에 남았다 | Astra | 불투명도 0인 도형은 채움을 보이지 않는 것으로 센다 | `a box at opacity 0 shows no fill` |

### 기준 버전에도 있는 문제 (고치지 않음)

Astra가 main에서도 재현했다. 이번 범위 밖이라 PR의 남은 한계로 적는다.

- 사용자가 실제 탭에서 화살표나 박스의 선 색을 바꾸면 Excalidraw가 글자 색도 같이 바꾼다. 서버는 사용자의 수정을 되돌리지 않는다.
- REST로 라벨의 `strokeColor`를 직접 주면 그 색을 지킨다. MCP 도구는 라벨 색을 받지 않는다.
- 동기화 뒤 같은 글자와 새 선 색을 함께 보내면 저장소에 라벨이 둘 남는다(탭과 내보내기는 하나).
- 이름이 `NEW`인 일반 박스(상태 이름 등)도 범례에 `added`로 실린다. 박스 라벨 끝의 `NEW`를 읽는 옛 그림 호환 때문이다.

## 2차 (수정분 `a9a8f22..b5e3905`)

| 자리 | 요청한 모델과 수준 | 실제 | 결과 |
|---|---|---|---|
| Opus | `claude-opus-5-5`, effort high, fast | T3 기록상 high. 보고에는 스스로 "추론 수준 low"라고 적었다 | 1차 수정 일곱 가운데 1·3·4가 일부 경우에 깨짐, describe 문제 1건 |
| Astra | `gpt-6.3-astra` high | 같음 | 결함 4건 |
| Gemini | — | 1차의 사용량 한도로 다시 시도하지 않았다 | 없음 |

수정 전 커밋 `b5e3905`에서 새 검사가 실패하는 것을 먼저 봤다(`review2-checks-before-fix.txt`). `d81a4c6`에서 고쳤다.

| # | 결함 | 찾은 자리 | 고친 법 |
|---|---|---|---|
| 1 | 복원·동기화로 들어온 공백뿐인 뜻이 이름 없는 범례 칸을 만들었다 | Opus, Astra | 저장된 뜻도 공백을 지운 뒤 쓰기와 같은 규칙으로 거른다(`meaningsOf`) |
| 2 | `describe_scene`이 범례가 거르는 뜻(변경 색, 여러 줄)을 그대로 보였다. 에이전트가 옮겨 쓰면 거절된다 | Opus, Astra | `describe_scene`도 `meaningsOf`를 쓴다 |
| 3 | `apply`에서 frame을 사각형으로 바꾸며 `colors`를 주면 앞의 생성이 저장된 뒤 거절됐고, 반대로 사각형을 frame으로 바꾸며 주면 거절됐다 | Opus, Astra | 사전 검사가 앞선 수정이 남기는 종류로 검사한다 |
| 4 | 테두리 색과 라벨 글자를 함께 보내면 색 글자가 남았다 | Opus, Astra | 테두리 색을 바꾸면 글자를 함께 보내도 검정으로 맞춘다 |

받아들이지 않은 것.

- 객체 형식 `{"#dbe4ff": "주문"}`으로 저장한 그림을 읽지 못한다(Astra). 그 형식은 이 브랜치의 중간 커밋 `a9a8f22`만 썼고 배포된 적이 없다. 버릴 중간 형식을 위한 호환 코드는 넣지 않는다.
- `isLegendId`가 `f~legend~custom`처럼 영문자와 하이픈만 있는 사용자 id를 범례로 본다(Opus, Astra). main도 같다. 기준 버전 문제로 남긴다.
- `apply`에서 `colors`가 아닌 다른 이유로 수정이 실패해도 앞의 생성이 남는다(Opus). main도 같다.

## 3차 (수정분 `b5e3905..d81a4c6`)

| 자리 | 요청한 모델과 수준 | 실제 | 결과 |
|---|---|---|---|
| Opus | `claude-opus-5-5`, effort high, fast | 실패. "Claude API rate limit reached"(5시간 사용량 한도). 설정대로 다시 시도하지 않았다 | 없음 |
| Astra | `gpt-6.3-astra` high | 같음 | 2차 수정 넷은 모두 버팀. 결함 2건, 기준 버전에도 있는 문제 1건 |
| Gemini | — | 사용량 한도 | 없음 |

검토자가 한 자리만 남아 "두 자리 이상" 조건을 지키지 못했다. 목록에 없는 모델로 바꾸지 않았다.

수정 전 커밋 `d81a4c6`에서 실패를 먼저 봤다(`review3-checks-before-fix.txt`). 첫 수정 뒤 다시 돌려 둘째 결함의 실패도 봤다. `7c60e8c`에서 고쳤다.

| # | 결함 | 고친 법 | 검사 |
|---|---|---|---|
| 1 | 박스를 `#dbe4ffff`(같은 색의 불투명 8자리)로 채우면 뜻 `#dbe4ff`를 쓰는 것으로 보지 않았다 | 범례가 채움을 칠하는 색으로 읽는다. 소문자로 바꾸고 `#rgb`와 불투명 `#rrggbbff`를 `#rrggbb`로 쓴다 | `fills are read as the colour they paint` |
| 2 | 원통의 `customData.archdraw.backgroundColor`가 숫자인 파일을 불러오면 범례 계산이 예외를 던져, 그 쓰기와 이후 쓰기가 변경을 저장한 채 400을 답했다 | 문자열이 아닌 채움은 건너뛴다 | 같은 검사 |

받아들이지 않은 것. `apply`가 생성한 뒤 `colors`가 아닌 다른 늦은 검사(그림 안 박스를 frame으로 바꾸는 중첩 frame)에 실패하면 앞의 생성이 남는다. 2차 수정 전에는 이 입력이 `colors` 검사에서 우연히 먼저 거절됐다. main도 모든 늦은 검사에서 같다. `apply` 전체를 한 번에 되돌리는 일은 12C 범위 밖이다.

## 4차 (수정분 `d81a4c6..7c60e8c`)

Astra(`gpt-6.3-astra` high)만 실행했다. Opus는 Claude 사용량 한도, Gemini는 Antigravity 사용량 한도였다. 3차 수정 둘은 버텼다(불투명 8자리 색, 숫자 채움의 원통 복원과 그 뒤 쓰기).

| # | 결함 | 고친 법 | 검사 |
|---|---|---|---|
| 1 | 박스를 `#DEFf`(불투명 4자리)나 `rgb(195, 250, 232)`로 채우면 탭은 같은 색을 칠하지만 범례에서 빠졌다 | `paintOf`가 `#rgb`, `#rgbf`, `#rrggbb`, `#rrggbbff`, 불투명 `rgb()`·`rgba(..., 1)`을 소문자 `#rrggbb`로 쓴다 | `fills are read as the colour they paint`에 추가 |

수정 전 커밋 `7c60e8c`에서 실패를 먼저 봤다(`review4-checks-before-fix.txt`). `fffcff6`에서 고쳤다. 색 이름(`lightblue`), `hsl()`, 반투명 채움은 맞추지 않는다. 규격이 채움을 `#rrggbb`로 쓰게 하고, 탭의 색 고르기도 `#rrggbb`를 쓴다.

## 5차 (수정분 `7c60e8c..fffcff6`)

Astra(`gpt-6.3-astra` high)만 실행했다. 4차 수정(`#DEFf`, 쉼표를 쓴 정수 `rgb()`)은 버텼다. 두 건을 재현했고 둘 다 받아들이지 않았다. 코드는 바꾸지 않았다.

- 공백으로 쓴 `rgb(195 250 232)`, `rgba(195 250 232 / 1)`, 소수점 `rgb(195.0, …)`은 범례에서 빠진다. 리뷰마다 다른 CSS 색 표기가 나와 표기를 더 늘리지 않기로 했다. 에이전트와 탭이 쓰는 표기는 `#rrggbb`다. 규격의 Fills 절에 "채움은 `colors`와 박스 모두 `#rrggbb`로 쓴다"를 더했다. 남은 한계로 적는다.
- main에서 만든 id가 `<frame>~legend~fill-c3fae8`인 박스는 브랜치에서 복원하면 빠지고, 동기화 뒤 그 색에 뜻을 주면 범례 글자로 덮인다. main이 `~legend~<표시 종류>` id를 범례 몫으로 잡아 두듯, 이번 변경은 `fill-<16진 6자리>`를 더 잡았다. 에이전트와 탭은 이런 id를 만들지 않는다. 남은 한계로 적는다.

## 6차 (성능 수정 `87bfac6..9acbae4`)

최종 성능 측정에서 `sync`가 기준을 넘어 `9acbae4`에서 "frame이 뜻을 가질 때만 채움을 모은다"로 고쳤다. 동작은 바꾸지 않으려 한 수정이지만 코드가 바뀌어 Astra(`gpt-6.3-astra` high)에게 검토받았다.

| # | 결함 | 고친 법 | 검사 |
|---|---|---|---|
| 1 | 같은 `id`의 frame이 둘인 저장소(본문의 id가 경로와 다른 수정이 남김)에서, 뜻 없는 frame을 먼저 읽으면 그 뒤의 박스 채움을 건너뛰어 뜻 있는 채움이 범례에서 빠졌다. `87bfac6`에서는 남았다 | 그림의 기록을 처음 만들 때 저장소가 그 id로 가진 frame(`get(id)`)의 뜻으로 정한다. 요소 순서와 상관없다 | `fills are read as the colour they paint`의 마지막 단계 |

`9acbae4` 빌드에서 실패를 먼저 봤다(`review6-checks-before-fix.txt`). `cf040f6`에서 고쳤다. 범례 계산만 따로 재면 main 0.309 ms, 브랜치 0.309 ms다(`bench-plan-legends.txt`).

Astra는 기준 버전 문제도 하나 알렸다. `canvas-client.ts`가 요청 경로에서 id의 `#` 뒤를 잃어, 위의 같은 id 두 frame이 생긴다. 12C 범위 밖이라 남은 한계로 적는다.

## 7차 (`9acbae4..cf040f6`)

Astra(`gpt-6.3-astra` high)만 실행했다. 결함 1건을 재현했다. 프레임의 저장 키와 `id`가 다르면(경로 `v`에 본문 `id: "v#2"`로 수정한 경우) 채움 수집 여부는 저장 키로, 범례의 frame은 `id`로 정해져 다음 동기화까지 뜻이 빠졌다.

6차와 7차 결함의 뿌리는 저장 키와 요소 id가 어긋나는 상태였다. 그 상태를 만드는 기존 결함 둘을 `800bf42`에서 고쳤다(main에도 있다).

| # | 원인 | 고친 법 | 검사 |
|---|---|---|---|
| 1 | MCP와 CLI 클라이언트가 id를 요청 경로에 그대로 넣어, `update_element`로 `orders#v2`를 고치면 `PUT /api/elements/orders`가 갔다 | 모든 요소 경로의 id를 `encodeURIComponent`로 감싼다(`elementPath`) | `fills are read as the colour they paint`: MCP로 `v#2`를 고치면 `v#2`가 바뀐다 |
| 2 | `PUT /api/elements/:id`가 `{ id, ...body }`를 읽어 본문의 `id`가 경로를 이겼고, `writeUpdate`가 옛 키에 새 id를 저장했다 | 경로 id가 이기고, 수정은 요소 id를 바꾸지 않는다 | 같은 검사: 본문 `id`가 다른 PUT 뒤에도 frame id가 그대로다 |

`cf040f6` 빌드에서 실패를 먼저 봤다(`review7-checks-before-fix.txt`).

## 8차 (`cf040f6..800bf42`)

Astra(`gpt-6.3-astra` high)만 실행했다. 결함 1건을 재현했다. `prepareElementUpdate`가 `{ id, ...rest }`를 만들어, CLI의 `--set` 본문에 든 `id`가 호출자가 지정한 id를 덮었다. `update 'orders#v2' --set '{"id":"billing",...}'`가 `billing`의 범례를 바꾸고 성공을 답했다. `cf040f6`에서는 거절됐다.

`e8dabac`에서 `{ ...rest, id }`로 고쳤다. 수정은 언제나 호출자가 지정한 요소에 간다. `800bf42` 빌드에서 실패를 먼저 봤다(`review8-checks-before-fix.txt`).

Astra는 기준 버전 문제도 알렸다. id가 `clear`, `search`처럼 경로 이름과 같은 요소는 id로 읽거나 지울 수 없다. `clear`를 지우면 캔버스 전체가 지워진다. 12C 범위 밖이라 남은 한계로 적는다.

## 9차 (`800bf42..e8dabac`)

Astra(`gpt-6.3-astra` high)만 실행했다. 새 결함은 없었다. CLI와 MCP 각각 id 35종, 본문 `id` 8종에서 지정한 요소만 바뀌었다. `npm test`와 Playwright 90개가 통과했다. 기준 버전 문제로 id가 `.`, `..`인 요소의 수정 실패와 `--example` id의 CLI 종료값 2를 알렸다. 12C 범위 밖이다.

## 10차 (Opus, `d81a4c6..e8dabac`)

3~9차를 Astra 한 자리만 본 것을 메우려고, Claude 사용량 한도가 풀린 뒤 Opus(`claude-opus-5-5`, effort high 요청)에게 같은 범위를 다시 맡겼다. 보고 끝에는 스스로 "reasoning effort 15"라고 적었다. 결함은 없었다.

- `npm test`, Playwright 90개가 통과했다. 성능은 `update` main 1.63 ms(1.60~1.70), 브랜치 1.60 ms, `sync` main 8.92 ms(8.82~9.03), 브랜치 8.86 ms로 기준 안이었다.
- 경로 문자가 든 id 8종으로 MCP의 수정, 읽기, 삭제, 잠금, 복제가 모두 지정한 요소에만 닿았다. CLI `apply`의 본문 `id`도 무시됐다.
- frame 이동, `colors: null`과 복원, 탭에서 박스를 frame 밖으로 끌었다 되돌리는 동기화, 여러 채움 표기, 반투명 채움, frame 삭제에서 범례가 의도대로 따라갔다.
- 틀린 `colors` 8종을 네 경로로 보내 모두 거절됐고 저장소가 그대로였다. 깨진 `customData`를 복원·동기화한 뒤에도 쓰기가 성공했다.

## 리뷰를 마친 상태

마지막 코드 커밋 `e8dabac`의 변경은 9차(Astra)와 10차(Opus)에서 검토했고 새 결함이 없다. 1·2차와 10차는 두 자리, 3~9차는 Claude(Opus)와 Antigravity(Gemini) 사용량 한도로 Astra 한 자리였다. Gemini는 한 번도 실행되지 않았다. 목록에 없는 모델로 바꾸지 않았다. 재현해 고친 결함은 17건이다(1차 7, 2차 4, 3차 2, 4차 1, 6차 1, 7차 1, 8차 1). 받아들이지 않은 지적과 기준 버전 문제는 각 차수에 적었다. Opus는 요청한 high와 달리 보고에 low 또는 15라고 적었다. T3 기록은 세 번 모두 effort high다.
