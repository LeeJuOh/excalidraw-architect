# 작업 12B 코드 리뷰

interrogate 스킬로 세 모델이 따로 검토했다. 검토자는 각자 새 워크트리에서 실제 캔버스 서버를 띄워 결함을 실행으로 보였다. 실행하지 않은 지적은 받지 않았다. 이 문서의 "고침"은 같은 재현 명령을 고친 빌드에 다시 돌려 결과가 바뀐 것을 본 것이다.

- 검토자. Opus 5.5(추론 수준 high), GPT-6.3 Astra(high), Gemini 4 Neon(xhigh). T3의 pstack 설정을 따랐다.
- 검토한 의도. 코드 근거가 커밋을 적으면 서버는 그 커밋의 파일에서만 인용문이 한 곳에 있는지 본다. 지금 파일이나 다른 버전의 같은 글자로 통과시키지 않는다. 커밋을 적지 않으면 `b122c43`과 같게 지금 파일을 본다. 호출의 뜻과 화살표의 방향은 범위 밖이다.

## 1차: `b122c43..9c04507`

세 검토자가 모두 결함을 찾았다. 같은 원인을 하나로 묶으면 일곱이다.

| 결함 | 찾은 검토자 | 실제 출력 | 처리 |
|---|---|---|---|
| 16진수 이름의 브랜치·태그·원격 ref가 커밋 해시보다 먼저 풀린다. 변경 전 커밋의 앞 일곱 자리와 같은 이름의 브랜치가 변경 후 커밋을 가리키면, 변경 후에만 있는 인용문이 통과한다 | 셋 모두 | `A=6e0a6f80 분기→B 200 B`, `deadbeef 객체 없음 200 B` | 고침 |
| `git replace`로 바꿔 둔 커밋이나 파일 객체를 읽는다. 저장된 커밋은 변경 전인데 인용문은 변경 후에만 있다 | 셋 모두 | `A=oldCall(); B=newCall(); B 인용 200 A` | 고침 |
| `src/`, `src/.`, `./`, `.`처럼 폴더를 가리키는 경로가 커밋과 함께 오면 폴더 안 첫 파일로 검사하고 저장한다 | 셋 모두 | `src/ 200 B`, `src/. 200 B`, `src// 200 B` | 고침 |
| 주석 달린 태그 객체의 해시를 커밋으로 받아 그 태그가 가리키는 커밋으로 바꿔 저장한다 | Astra, Gemini | `tag 200 B` | 고침 |
| 앞자리가 같은 커밋이 둘이면 "이 복제본에 없다"고 답한다 | Gemini | `cannot be checked: commit e32611a is not in this clone` | 고침. 이제 `2 commits start with e32611a; give the full hash` |
| 불러온 도면의 근거에서 `commit`이 글자가 아니면(`{"toString":"abc"}`) `describe`가 종료 코드 1로 끝난다 | Astra | `불러오기 true 문제 1 describe 1` | 고침 |
| `describe`에서 이름이 `src/a.ts at <해시>`인 지금 파일의 근거와 그 커밋의 `src/a.ts` 근거가 같은 글로 보인다 | Astra | `표시 동일 true` | 고침. 커밋을 인용문 뒤에 적는다 |

고친 방법(`8cb454c`).

- 커밋은 git의 이름 찾기로 풀지 않는다. `git rev-parse --disambiguate=<자리>`로 그 자리로 시작하는 객체를 모으고, `git cat-file --batch-check`로 종류가 commit인 것만 남긴다. 하나일 때만 통과한다. 브랜치와 태그 이름, 태그 객체는 여기에 들지 못한다.
- git을 `GIT_NO_REPLACE_OBJECTS=1`로 돌린다.
- 경로를 정리한 뒤 `/`로 끝나거나 `.`이면 거절한다. `git ls-tree`가 정리한 경로와 이름이 같은 항목 하나를 돌려줄 때만 파일로 본다.
- `describe`는 글자가 아닌 칸이 있는 근거를 저장된 JSON 그대로 보인다.
- 각 결함의 사례를 `scripts/check-evidence.mjs`에 더했다(`onlyTheCommitObjectItselfIsRead`, `pathLimitsHoldWithACommit`의 다섯 줄, `describeShowsACommitOfAnyShapeAsStored`). 앞자리가 겹치는 커밋 둘은 만들기가 오래 걸려 고정 사례로 두지 않았고, Gemini의 재현 스크립트로만 다시 확인했다.

고치지 않은 것.

| 지적 | 찾은 검토자 | 판단 |
|---|---|---|
| 올바르지 않은 UTF-8 바이트가 `�`로 읽혀, `�`가 든 인용문이 그 바이트가 있는 커밋에서 통과한다 | Astra | 남은 한계. `b122c43`의 지금 파일 검사도 같은 방식으로 읽는다. 커밋 쪽만 거절하면 두 검사의 규칙이 달라진다 |
| `POST /api/elements/apply`가 뒤의 수정에서 근거가 거절돼도 앞의 생성과 수정을 남긴다 | Astra, Gemini | `b122c43`에도 있는 결함이다(두 검토자가 기준 커밋에서 같은 출력을 확인). 이 PR의 범위 밖이다 |
| `replace: true`이고 `copy`가 없는 batch가 근거 검사 전에 캔버스를 비운다 | Astra | `b122c43`에도 있다. 복원은 늘 `copy`와 함께 보내므로 MCP와 CLI로는 닿지 않는다 |

1차에서 검토자가 실행해 문제가 없다고 본 범위. 트리와 blob 해시 거절, SHA-256 저장소, 연결된 워크트리, 서브모듈, 얕은 복제본과 일부만 받은 복제본(검사 뒤에도 객체를 내려받지 않음), `..`·`.git`·pathspec 문법·glob 경로, 하위 폴더 프로젝트 루트, 큰 파일과 CRLF·BOM, 묶음 쓰기의 전체 거절, 단일 수정의 거절, 복사·복원·불러오기의 유지와 알림, 탭 동기화 뒤의 커밋 유지, 커밋 없는 근거가 `b122c43`과 같은지.

## 2차: `9c04507..8cb454c` (1차 수정분)

세 검토자가 다시 봤다. 1차 수정이 만든 회귀 둘과 남은 결함 둘이 나왔다.

| 결함 | 찾은 검토자 | 실제 출력 | 처리 |
|---|---|---|---|
| SHA-1 해시 뒤에 0을 붙인 41~64자리 값이 원래 커밋으로 풀려 저장된다. 1차 수정 전에도 같았다 | Astra, Gemini(Opus는 기존 동작으로 적음) | `HTTP 200 stored=e89b9688…` | 고침. 찾은 해시가 준 자릿수 전부로 시작해야 한다 |
| `src/restore.ts/.`과 `src/restore.ts/./.`이 파일로 읽혀 저장된다. 1차 수정이 만든 회귀다 | Astra, Gemini | `src/gone.ts/. … HTTP 200 stored=src/gone.ts/.` | 고침. 마지막 마디가 비었거나 `.`이면 거절한다 |
| macOS에서 자모를 풀어 쓴(NFD) 한글 파일 이름이 커밋과 함께 오면 "파일이 아니다"로 거절된다. 커밋 없이는 통과한다. 1차 수정이 만든 회귀다 | 셋 모두 | `NFC HTTP 200 NFD HTTP 400 path is not a file in that commit` | 고침 |
| 커밋이 풀어 쓴 이름으로 간직한 파일(예: Linux에서 커밋한 `café.ts`)은 macOS에서 어떤 표기로도 읽지 못한다. 1차 수정 전에도 같았다 | Gemini | `Case B NFD with commit: HTTP 400 … the file is not in that commit` | 고침 |
| `describe`가 경로를 그대로 찍어서, 이름에 `"…" at <해시>`나 줄바꿈이 든 파일로 커밋 없는 근거를 커밋 있는 근거처럼, 요소 하나를 둘처럼 보이게 할 수 있다 | Astra, Opus | `[real] … evidence: code src/restore.ts "neverCalled()" at e89b968…`와 지어낸 둘째 줄 | 고침 |

고친 방법(`599ce75`, `a23e194`).

- 커밋 찾기는 `rev-parse --disambiguate`가 돌려준 해시가 입력한 자릿수 전부로 시작할 때만 받는다. git은 해시 길이를 넘는 자릿수를 잘라 버린다.
- 경로는 `path.posix.normalize`로 줄이지 않는다. `/`로 나눠 마지막 마디가 비었거나 `.`이면 거절하고, 가운데의 빈 마디와 `.`만 뺀다.
- `git ls-tree`를 `-c core.precomposeunicode=false`로 돌리고, 이름을 받은 그대로와 NFC, NFD 세 표기로 묻는다. 받은 표기와 같은 항목이 있으면 그것을, 없으면 하나뿐인 항목을 읽는다.
- `describe`는 공백이나 큰따옴표가 든 경로를 JSON 따옴표로 감싼다. 태그가 셋 중 하나가 아니거나, 경로나 인용문이 글자가 아니거나, 커밋이 16진수가 아닌 근거는 저장된 JSON 그대로 보인다. 그래서 커밋은 따옴표로 닫힌 인용문 뒤에만 온다.
- 사례를 `scripts/check-evidence.mjs`에 더했다(`aCommitThatIsNotInTheCloneCannotBeChecked`의 넘치는 자릿수, `pathLimitsHoldWithACommit`의 두 줄, `aNameIsFoundComposedOrApart`, `describeShowsOddEvidenceAsStored`).

`describe`의 달라진 점 하나. 커밋 없는 근거도 경로에 공백이 있으면 따옴표로 감싸 보인다. `b122c43`은 그대로 찍었다. 공백 없는 경로의 출력은 `b122c43`과 같다(Opus가 바이트 단위로 확인).

2차에서 검토자가 실행해 문제가 없다고 본 범위. 해시와 같은 이름의 브랜치·태그·원격 ref, 커밋·트리·blob의 `git replace`, 앞자리가 겹치는 커밋과 blob(같은 일곱 자리를 가진 객체 5,000개 포함), 대문자 해시, SHA-256 저장소, 얕은 복제본과 일부만 받은 복제본, 연결된 워크트리, 서브모듈, 공백·`:`·`-`·탭·줄바꿈·glob 글자가 든 파일 이름, 커밋 없는 근거의 기존 동작.

## 3차: `8cb454c..a23e194` (2차 수정분)

세 검토자가 다시 봤다. 결함은 모두 2차 수정의 두 곳에서 나왔다. 이름의 세 표기를 한꺼번에 묻는 방식과 `describe`의 경로 따옴표다.

| 결함 | 찾은 검토자 | 실제 출력 | 처리 |
|---|---|---|---|
| 이름이 조합 방식만 다른 폴더가 둘이면(조합형 `한글`은 링크·파일·서브모듈·다른 폴더, 풀어 쓴 `한글`에만 `a.ts`), 조합형 `한글/a.ts`를 적어도 풀어 쓴 폴더의 파일이 통과한다 | Astra, Gemini | `120000 … a23e194=200`, `NFC symlink + NFD folder: HTTP 200` | 고침 |
| 조합형 폴더 안에 풀어 쓴 이름의 파일이 있으면 어떤 표기로도 읽지 못한다 | Astra, Gemini | `all-NFC with commit: 400 … the file is not in that commit` | 고침 |
| 프로젝트 루트가 저장소 안의 하위 폴더이고 그 이름이 커밋에는 조합형, 디스크에는 풀어 쓴 꼴이면 커밋 있는 근거가 모두 거절된다. 2차 수정이 만든 회귀다 | Opus, Gemini | `commit : 400 … the file is not in that commit` | 고침 |
| `describe`에서 `{path:"spec notes.md"}`와 `{quote:"spec notes.md"}`가 같은 줄로 보인다. 2차 수정이 만든 회귀다 | 셋 모두 | `evidence: design "spec notes.md"` 두 줄 | 고침 |
| 인용문이나 경로의 유니코드 줄 구분 문자(U+2028)가 근거 한 줄을 둘로 나눈다. 인용문은 `b122c43`에서도 같았다 | Astra | `splitlines() 7 8 8` | 고침 |

고친 방법(`26ee628`, `68be30b`).

- 경로는 먼저 받은 그대로 한 번 묻는다(`git -c core.precomposeunicode=false ls-tree`). 찾지 못했고 경로나 프로젝트 루트에 두 가지로 적을 수 있는 글자가 있을 때만, `git rev-parse --show-prefix`로 루트의 위치를 얻어 저장소 맨 위부터 이름 하나씩 따라간다. 폴더마다 받은 표기와 같은 이름이 이기고, 없으면 조합 방식만 다른 이름이 하나일 때 그것을 고른다. 고른 것이 폴더가 아니면 "그 커밋에 없다"로 끝낸다.
- `describe`는 부분을 서로 가를 수 있을 때만 한 줄 꼴(`<태그> <경로> "<인용문>" at <커밋>`)로 보인다. 태그가 셋 중 하나이고, 경로에 공백과 큰따옴표가 없고, 인용문이 글자이고, 커밋은 경로와 인용문이 모두 있는 `코드` 근거에만 16진수로 있을 때다. 그 밖의 근거는 저장된 JSON 그대로 한 줄에 보이고, 두 줄 구분 문자는 `\u2028`처럼 적는다. 2차의 "경로 따옴표"는 이 규칙으로 바뀌었다.
- 사례를 `scripts/check-evidence.mjs`에 더했다(`aNameIsFoundComposedOrApart`의 두 폴더와 섞인 표기, `aProjectFolderInsideTheRepositoryReadsItsOwnFiles`의 한글 이름 루트, `describeShowsOddEvidenceAsStored`의 뒷부분).

고치지 않은 것.

| 지적 | 찾은 검토자 | 판단 |
|---|---|---|
| `describe`가 라벨, 선 색, 배경색, 글자, id를 그대로 찍어서 그 값에 근거 줄의 글자를 넣으면 커밋 있는 근거처럼 보이거나 요소 하나가 둘로 보인다 | 셋 모두 | 남은 한계. `b122c43`의 `describe`도 이 칸들을 그대로 찍는다. 확인된 근거는 요소 데이터(`get_element`, 내보낸 파일)의 `evidence`로 읽는다 |
| 저장된 근거가 `false`, `0`, `""`이면 `describe`에 보이지 않는다 | Astra, Gemini | `b122c43`에도 있다 |

3차에서 검토자가 실행해 문제가 없다고 본 범위. 넘치는 자릿수 해시와 대문자·짧은 해시, 끝의 `/`와 `.` 거절, `./a`와 `a//b`, 같은 폴더 안에서 조합 방식만 다른 두 파일의 구별, 마지막 이름이 링크·서브모듈·폴더일 때의 거절, glob·pathspec·줄바꿈·따옴표가 든 파일 이름, `core.ignorecase`, 커밋 없는 보통 근거의 `describe` 출력이 `b122c43`과 같은지.
