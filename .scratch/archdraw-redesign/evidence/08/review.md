# 작업 08 리뷰

검토는 interrogate 방식이다. 검토자가 각자 worktree에서 `git diff origin/main..feat/skill-templates -- . ':!.scratch'`를 깨려고 했고, 실행으로 증명한 것만 보고했다. 맡긴 대화가 검토자의 탐침을 이 브랜치에서 다시 돌려 확인한 뒤 고쳤다.

검토자는 Fable 5.2, Opus 5.5, Gemini 4 Neon 셋으로 띄웠다. Fable과 Opus는 Claude 사용량 한도(12-06 18:20쯤, 19:10에 풀림)로 실패했다. 한도가 풀린 뒤 Opus만 다시 띄웠고 Fable 자리는 뺐다.

## Gemini 4 Neon (`2beac27`에서 시작, `802a05d`까지 봄)

기록은 `~/.t3/worktrees/excalidraw-architect/t3-844557cf-63e14f410b96fd55/.scratch/review-08/FINDINGS.md`다. CI 명령, 크기 탐침, Codex에서 요청 20개(스킬이 나서야 할 10개와 아닌 10개)는 모두 뜻대로였다. Claude Code는 사용량 한도로 돌리지 못했다.

| | 찾은 것 | 한 일 |
|---|---|---|
| 1 | `templates/timeline.md`의 `references/canvas-ops.md`가 그 파일에서 열리지 않는다(`guide://references/templates/references/canvas-ops.md`) | 고침(`0734a4f`). `../canvas-ops.md`. 검사에 "문서 경로는 그 파일에서 열려야 한다"를 더했다(`a3752fb`) |
| 2 | `templates/sequence.md`의 예시 라벨 `4. publish (async)`를 그대로 쓰면 범례가 `async`가 아니라 `see label`이 된다 | 고침(`0734a4f`). 예시를 `guide://canvas`의 두 줄 꼴로 바꿨다 |
| 3 | `canvas-ops.md`는 사용자가 고친 그림에 쓰면 거절된다고 하는데, `clear_canvas`와 `restore_snapshot`은 거절되지 않고 사용자의 수정을 지운다(서버 동작은 main과 같다) | 문서를 고침(`0734a4f`). 두 도구는 거절되지 않으니 사용자가 시킬 때만 부르라고 적었다. 서버는 고치지 않았다 |
| 4 | `templates/timeline.md`가 "기다림을 보일 때는 화살표를 쓴다"고 적어 `guide://canvas`("화살표 없음")와 어긋난다 | 고침(`0734a4f`) |
| 5 | `templates/system-structure.md`에 notation.md 5.1의 두 규칙(약자를 네모 안에, 범례에 뜻 한 줄)이 없고 범례 코드도 `OHS`를 모른다 | 고치지 않음. 두 규칙의 모양은 캔버스 규격에 있어야 하고 범례는 도구가 만든다. 08의 범위 밖이다 |
| 6 | `canvas-ops.md` 두 곳이 아직 "첫 턴에" 세션을 열라고 한다 | 고침(`0734a4f`) |
| 7 | 검사가 `disable-model-invocation: True`, 따옴표, 주석 붙은 꼴을 통과시킨다(main은 주석 붙은 꼴을 잡았다). 빈 템플릿 칸, 빈 디스크립션, 되살린 옛 파일의 표기 값, 지운 파일을 가리키는 링크도 통과시킨다 | 고침(`a3752fb`). 키 자체가 없어야 한다. 다섯 칸이 모두 비어 있지 않아야 한다. `references/` 아래 모든 파일에서 표기 값을 찾는다. 문서 경로가 열려야 한다. Gemini의 변형 25개를 다시 돌리니 새로 생긴 구멍은 모두 잡힌다. 남은 다섯(세 자리와 여덟 자리 색, `strokeWidth`, 배지 글자, `NEW`, `openai.yaml`의 색)은 main의 검사도 못 잡는 것이다 |

Gemini가 main에도 있다고 적은 것 가운데 문서만 고치면 되는 넷도 `0734a4f`에서 고쳤다. frame 예시에 꼭 있어야 하는 `x`, `y`가 없었다. 잠긴 요소는 고쳐지지 않는다고 적었는데 실제로는 고쳐진다. `link` 값은 `describe_scene`이 아니라 `elements` resource에 나온다. CLI `session end`에는 키가 필요하다. CLI `apply`가 근거 검사에 실패한 뒤에도 만든 요소를 남기는 것(서버 버그, main과 같다)은 고치지 않았다.
