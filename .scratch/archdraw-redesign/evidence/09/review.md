# 작업 09 리뷰

interrogate 스킬의 방식으로 세 모델이 이 변경을 깨려고 했다. 대상은 `df8be86`(문서 둘, 검사, 증거 스크립트)이다. 각 리뷰어는 자기 체크아웃에서 돌렸고 브랜치의 추적 파일을 바꾸지 않았다. 호스트 시나리오는 리뷰어가 돌리지 않았다.

| 리뷰어 | 결과 | 보고서 (디스크에만) |
|---|---|---|
| Fable 5.2 (high) | 실행으로 보인 것 5, 인용으로만 보인 것 2. "머지를 막을 근거가 되는 것은 없다" | `~/.t3/worktrees/excalidraw-architect/t3-3f0b75c4-55439a1d68ce68aa/.scratch/review-09/FINDINGS.md` |
| Opus 5.5 (high) | 결함 5, 검사 구멍 1 | `~/.t3/worktrees/excalidraw-architect/t3-44e5dedf-fdd60bc32af12b57/.scratch/review-09/FINDINGS.md` |
| Gemini 4 Neon (xhigh) | 14 | `~/.t3/worktrees/excalidraw-architect/t3-9006e161-5bf7514f7a6f331b/.scratch/review-09/FINDINGS.md` |

Gemini는 첫 시도가 `NOT_FOUND (code 404): Requested entity was not found.`로 시작하지 못했다. 사용자가 다시 시키라고 해서 같은 설정으로 한 번 더 띄웠고 끝까지 돌았다.

아래의 "확인"은 이 대화가 그 명령을 직접 다시 돌렸는지다. 다시 돌리지 않은 것은 리뷰어의 출력을 읽고 받아들였다.

## 고친 것

| 찾은 것 | 누가 | 확인 | 고친 곳 |
|---|---|---|---|
| 둘째 그림에 첫 그림과 같은 요소 id를 쓰면 첫 그림의 요소가 사라지고 서버는 성공이라고 답한다 | Fable | 다시 돌림 | `alternatives.md` 21~23, `canvas-ops.md`의 "Custom ids" (`405cf6c`) |
| 화살표의 양 끝을 `update`로 바꾸면 성공 응답이 오고 방향은 그대로다. 지우고 다시 만들면 바뀐다 | Fable, Gemini | 다시 돌림 | `canvas-ops.md`의 "Refining what is already there", `feedback.md` 59~60 (`405cf6c`) |
| 선 모양, 화살촉, 흐림을 바꾼 것은 `describe`에 나오지 않고 분류에 자리가 없다 | Fable, Opus, Gemini | 리뷰어의 출력 | `feedback.md` 12~15, 29~31 (`405cf6c`, `3957efa`) |
| 사용자 메모가 박스에 닿아 있으면 쓰기 응답의 배치 알림이 그 메모를 지목한다 | Fable | 리뷰어의 출력 | `feedback.md` 71~74 (`405cf6c`) |
| 문서 검사가 절 밖의 줄도 통과시키고, 줄바꿈에 따라 실패하고, 빈 문서와 조건 없는 줄을 통과시킨다 | Fable, Opus, Gemini | 다시 돌림 (`check-mutations.txt`) | `scripts/check-skill-docs.mjs` (`405cf6c`, `3957efa`, `f643991`) |
| "코드와 어긋나는 지적"과 "뜻이 분명하면 고친다" 가운데 어느 쪽이 먼저인지 없다 | Fable, Opus | 인용 | `feedback.md` 50~60의 순서와 "first" (`405cf6c`). 사용자가 정할 것으로 PR에 올린다 |
| 얻는 것과 잃는 것의 자리가 규격의 순서와 글자로 어긋난다 | Fable, Gemini | 인용 | `docs/canvas-guide.md` 62에 자리를 넣고 `alternatives.md`는 규격을 가리킨다 (`405cf6c`). 줄이 frame 안에 있어야 한다는 것도 적었다 (`3957efa`) |
| "색은 변경만 뜻한다"가 배지의 색과 어긋난다 | Opus, Gemini | 인용 | `alternatives.md` 36~37 (`3957efa`) |
| "지금 코드 그대로인 안에는 표시가 없다"가 미확인 표시까지 뺀다 | Gemini | 인용 | `alternatives.md` 31~32 (`3957efa`) |
| 대안이 바꾸는 선에 코드 근거를 붙이면 서버가 거절한다. 문서는 더하는 선만 말한다 | Gemini | 리뷰어의 출력 | `alternatives.md` 33~35 (`3957efa`) |
| 작업 순서 그림은 "아직 코드에 없음" 표시를 붙이지 않는데 문서가 모든 안에 붙이라고 읽힌다 | Gemini | 인용 | `alternatives.md` 28~30이 규격을 따르게 했다 (`3957efa`) |
| 바라는 변경을 그릴 때 "아직 코드에 없음" 표시와 설계 근거 태그가 빠졌다 | Gemini | 인용 | `feedback.md` 54~56 (`3957efa`) |
| 박스를 다른 묶음 박스 안으로 끌어도 `describe`에는 좌표만 바뀐다. 분류대로면 "옮김"이 된다 | Gemini | 리뷰어의 출력 | `feedback.md` 23~28 (`3957efa`) |
| 탭이 처음 불러올 때 건드리지 않은 박스의 높이와 줄바꿈이 바뀐다 | Gemini | 이 대화의 탐침에서도 `stroke`와 크기가 바뀜 | `feedback.md` 33~36 (`3957efa`) |
| "기억하지 못하면 물어라"가 저장 파일과 스냅샷, 눈에 보이는 메모를 건너뛴다 | Gemini | 리뷰어의 출력 | `feedback.md` 40~44 (`3957efa`) |
| "사용자가 건드린 것을 표시하는 것이 없다"가 저장된 `updated` 값과 맞지 않는다 | Opus | 리뷰어의 출력 | `feedback.md` 16~17을 "설명에는 없다"로 고쳤다 (`3957efa`). `updated`로 찾는 절차는 넣지 않았다. 탭을 새로 고친 뒤의 값은 리뷰어도 돌리지 않았다 |
| 이름의 범위가 `feedback.md`(캔버스 세션)와 `SKILL.md`(이번 대화)에서 다르다 | Opus | 인용 | `feedback.md` 85~87을 "이번 대화"로 (`3957efa`) |
| 새 문서의 `canvas-ops.md` 참조가 링크 검사에서 빠진다 | Gemini | 다시 돌림 (`check-mutations.txt` 7번) | 마크다운 링크로 바꿨다 (`3957efa`) |
| 실행 스크립트. 거절된 쓰기를 세지 못함, 원통의 변경 색을 읽지 못함, 왼쪽으로 가는 화살표의 중간점, 묶음 박스를 장애물로 봄, 묶이지 않은 화살표의 방향 판정 | Gemini | 판 2의 충돌 시나리오가 실제로 돌지 않았다 | `real-check.mjs` (`e164b43`) |
| 피드백 시나리오가 코드와 어긋나는 경우를 지나가지 않는다 | Fable, Opus | 인용 | 시나리오 3을 더했다 (`333fd5e`, `e164b43`). 결과는 README |

## 고치지 않은 것

| 찾은 것 | 누가 | 이유 |
|---|---|---|
| 사용자가 고친 요소에 붙어 있던 코드 근거가 그대로 남는다 | Gemini | 서버가 근거를 id로 지킨다(main 동작). 문서로는 풀리지 않는다. README의 "범위 밖에서 찾은 것"에 적었다 |
| "기억하지 못할 때"의 규칙을 호스트에서 돌린 실행이 없다 | Fable | 돌리지 않았다. README에 적었다 |
| 실행 스크립트는 얻는 것과 잃는 것의 내용을 판정하지 않는다 | Fable | 사람이 읽는다고 README에 적었다 |
| `proposed`와 `NEW`를 문서에 베껴 써도 문서 검사가 통과한다 | Fable, Opus, Gemini | 이 변경 전부터 그렇다. 두 문서는 그 글자를 쓰지 않는다 |
| `describe`가 동기화 전의 화살표를 연결 목록에 넣지 않고, 묶인 라벨을 요소 수에 센다 | Fable, Gemini | main 동작 |

## 반영한 뒤의 재검토

계획의 규칙은 "검토 뒤에 더한 수정이 동작을 바꾸면 그 수정도 검토받는다"다. Gemini 4 Neon(xhigh)이 `df8be86..4c0163f`의 `plugin`, `docs`, `scripts`만 다시 봤다. 아홉을 보고했다. 보고서는 `~/.t3/worktrees/excalidraw-architect/t3-aa725ef2-77ef72f6cfe78a72/.scratch/review-09-r2/FINDINGS.md`다(디스크에만).

| 찾은 것 | 확인 | 한 일 |
|---|---|---|
| 탭이 동기화한 뒤 라벨이 있는 화살표를 지우고 다시 만들면 옛 라벨 글자가 남는다. `canvas-ops.md`가 화살표를 그렇게 고치라고 한다 | 판 3 run1의 에이전트가 같은 것을 보고했다 | `canvas-ops.md`에 "남은 라벨 글자가 화면에 보이면 그것도 지운다"를 적었다. 서버는 고치지 않았다(main 동작) |
| `apply` 한 번에 같은 id로 지우고 만들면 화살표가 없어지고 응답은 성공이다 | 다시 돌림 | `canvas-ops.md`에 "둘째 호출에서 다시 만든다"를 적었다 |
| 스냅샷은 MCP로 읽을 수 없고 저장 상태에 경로가 없다. 복원은 사용자의 수정을 지운다 | 리뷰어의 출력 | `feedback.md` 40~44에서 스냅샷을 빼고 저장 파일만 남겼다 |
| `update`가 화살표의 끝을 "바꾸지 않는다"는 문장이 `start`와 `end`를 보낼 때는 틀리다(저장은 되고 선은 그대로다) | 리뷰어의 출력 | 문장을 "화살표를 돌리거나 다시 묶지 못한다"로 고쳤다 |
| id를 다시 쓰면 "알림 없이 바뀐다"가 낡은 그림과 범례 id에서는 거절되고, 열린 탭은 옛 모양을 합친다 | 리뷰어의 출력 | 문장을 "이미 있는 id를 새 요소에 주지 않는다"로 고쳤다 |
| `describe`는 흐림도 찍지 않는다. 탭이 처음 불러올 때 선 색, 글의 크기, 1 px 이동이 생긴다 | 이 대화의 탐침에서도 `stroke`와 크기가 생김 | `feedback.md` 12~15, 33~36 |
| 규격의 다른 두 목록(자유 글, 따로 놓는 주석)에 얻는 것과 잃는 것이 없다 | 인용 | `docs/canvas-guide.md`의 두 목록에 넣었다 |
| "사용자 것을 지목한 배치 알림은 둔다"가 `SKILL.md`의 "알림을 모두 고친다"와 어긋난다 | 인용 | `feedback.md` 71~74에 "남겨도 되는 알림은 이것 하나다"를 적고 옮긴 것도 넣었다 |
| 문서 검사가 `when .`을 통과시키고, 절이 파일 끝이면 절을 찾지 못한다 | 다시 돌림 (`check-mutations.txt` 4b) | `scripts/check-skill-docs.mjs`. 링크 글자를 바꾸거나 번호 목록이 아닌 꼴을 실패시키는 것은 그대로 뒀다. 검사가 꼴 하나를 정한다 |

이 표의 수정(`3f8f498`)은 다시 검토받지 않았다. 문서 검사의 변형, CI 다섯 명령, 피드백 시나리오의 호스트 실행(판 4)으로 확인했다.
