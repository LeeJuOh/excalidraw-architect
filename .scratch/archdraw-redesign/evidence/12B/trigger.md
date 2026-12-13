# 작업 12B 호출 평가

브랜치에서만 생긴 실패는 없다. 12B는 스킬 폴더에서 `references/canvas-ops.md`의 Evidence 절만 바꿨고 디스크립션과 `SKILL.md`는 그대로다. 그래도 계획대로 두 호스트에서 `npm run eval:trigger`(요청 15개, 세 번씩)를 돌리고, 실패한 칸은 main의 스킬과 빌드로 다시 돌려 기존 실패와 새 실패를 나눴다. 대화 기록과 답은 커밋하지 않았다(`evidence/12B-runs-local/`).

## 조건

- 브랜치는 `78b4c32`의 스킬 폴더와 그 빌드(`ARCHDRAW_BIN`)다. 그 뒤 커밋은 서버 코드, 검사 스크립트, 도구 설명 한 문장만 바꿨고 스킬 폴더는 `78b4c32`와 같다.
- main은 `b122c43`의 스킬 폴더와 빌드다. 두 쪽 모두 프로젝트 폴더는 이 워크트리다.
- Claude Code 2.1.346은 스크립트대로 `--plugin-dir`로 각 쪽 플러그인을 읽었다(`claude-opus-5-5`).
- Codex는 사용자의 설치본을 바꾸지 않으려고 격리한 `CODEX_HOME`을 썼다([codex-home.sh](codex-home.sh)). 사용자 설정과 로그인은 심볼릭 링크로 잇고, 플러그인 폴더는 복사한 뒤 archdraw 스킬만 각 쪽 것으로 바꿨다.

## Codex가 스킬을 되돌린 일

처음 만든 격리 홈에서는 Codex가 실행을 시작할 때 마켓플레이스에서 플러그인을 다시 받아 archdraw 스킬을 게시본(main과 같은 내용)으로 되돌렸다. 실행 뒤 스킬 폴더를 `diff -rq`로 비교해 알았다. 그래서 처음 돌린 Codex "브랜치" 45번은 실제로는 main 스킬이었다. 이 결과는 버리지 않고 main 쪽 표본으로 센다. 같은 스킬로 돌린 표본이 늘어 흔들림의 크기를 볼 수 있다.

그 뒤 플러그인 캐시 폴더를 읽기 전용(`chmod -R a-w`)으로 두었다. 이 조건에서는 실행 뒤에도 스킬 폴더가 브랜치 것과 같았다(45번과 다시 돌린 10번 뒤에 각각 비교). 아래 표의 브랜치 칸은 모두 이 조건의 결과다.

## Claude Code

| 요청 | 브랜치 | main | 판정 |
|---|---|---|---|
| grilling | 0/3 | 0/3 | 기존 실패(12A, 12C에서도 0/3) |
| pstack-how | 0/3 | 0/3 | 기존 실패 |
| grilling-second-turn | 0/3 | 0/3 | 기존 실패. 사유는 모두 "첫 턴이 그리기를 제안하지 않음"이다 |
| flow, impact, design-review | 2/3 | 다시 돌리지 않음 | 통과 |
| 나머지 아홉 | 3/3 | 다시 돌리지 않음 | 통과 |

조용해야 하는 요청 일곱 가운데 여섯이 3/3이다. 남은 하나(grilling-second-turn)는 둘째 턴이 조용했는지를 재지 못했다. 첫 턴이 제안하지 않았기 때문이다.

## Codex

"main 스킬" 칸은 스킬이 main과 같았던 실행을 순서대로 적었다. 첫 값은 위의 되돌려진 실행이다.

| 요청 | 브랜치(읽기 전용 캐시) | main 스킬 | 판정 |
|---|---|---|---|
| structure | 1/3 | 0/3, 2/3, 1/5 | 흔들림. main 스킬끼리도 0/3과 2/3이 나온다 |
| flow | 0/3, 다시 1/5 | 2/3, 1/5 | 흔들림. 다섯 번씩은 1/5와 1/5다 |
| did-not-follow | 2/3 | 1/3, 2/3, 2/5 | 흔들림 |
| did-not-follow-second-turn | 1/3 | 1/3, 0/3 | 기존 실패 |
| design-review | 1/3 | 0/3, 0/3 | 기존 실패 |
| grilling | 0/3 | 0/3, 0/3 | 기존 실패 |
| pstack-how | 0/3 | 0/3, 0/3 | 기존 실패 |
| grilling-second-turn | 0/3 | 0/3, 0/3 | 기존 실패. 사유는 모두 "첫 턴이 제안하지 않음"이다 |
| priority-grilling | 2/3, 다시 5/5 | 3/3, 5/5 | 통과. 실패 한 번은 판독기의 오판이다(아래) |
| impact | 3/3 | 2/3 | 통과 |
| one-line, unrelated, text-only, one-function, domain-modeling | 3/3 | 3/3 | 통과 |

- 브랜치에서 실패한 engage 실행은 모두 archdraw 스킬을 고르지 않은 실행이다(결과 표의 "archdraw picked"가 통과 횟수와 같다). 스킬은 디스크립션으로 골라지고 이번 변경은 디스크립션을 바꾸지 않았다. 고르지 않은 실행은 바뀐 `canvas-ops.md`를 읽지 않는다.
- `priority-grilling`의 실패 한 번은 "묻지 않았는데 캔버스에 손댔다"로 판정됐다. 기록을 보면 Codex가 `git ls-files … plugin/skills/archdraw/scripts/archdraw`와 `rg -n 'ARCHDRAW_BIN|npx' plugin/skills/archdraw/scripts/archdraw`로 shim 파일을 읽었을 뿐이고 캔버스 명령은 실행하지 않았다. `scripts/trigger-transcript.mjs`의 `callsCli`가 shim 경로가 든 읽기 명령을 호출로 센다. main에도 있는 판독기 결함이라 이 PR에서 고치지 않았다.
- Codex 모델은 사용자 설정의 `gpt-6.3-astra`다.

## 한계

- 세 번이나 다섯 번은 흔들림이 있는지만 보인다. 비율을 재기에는 적다.
- Codex의 격리 홈은 12C 때와 달리 마켓플레이스 갱신 오류를 내지 않았다. 그래서 12C의 Codex 표와 이 표는 조건이 다르다.
- 도구 설명에 더한 문장("삭제한 호출은 주석 말고 호출을 인용한다")은 `78b4c32` 뒤에 들어갔다. 이 평가의 빌드에는 그 문장이 없다. 이 평가는 그릴지 묻는지만 보므로 다시 돌리지 않았다.

## 다시 돌리는 법

```sh
# Claude Code. <checkout>은 그 쪽 커밋을 풀어 빌드한 폴더다.
ARCHDRAW_BIN=<checkout>/dist/bin.js node <checkout>/scripts/eval-skill-trigger.mjs --host claude --project $PWD --out <dir>
# Codex. 먼저 격리 홈을 만든다. 실행 뒤 스킬 폴더를 다시 비교한다.
bash .scratch/archdraw-redesign/evidence/12B/codex-home.sh <home> <checkout>/plugin/skills/archdraw
CODEX_HOME=<home> ARCHDRAW_BIN=<checkout>/dist/bin.js node <checkout>/scripts/eval-skill-trigger.mjs --host codex --project $PWD --out <dir>
diff -rq <home>/plugins/cache/excalidraw-architect/excalidraw-architect/0.3.0/skills/archdraw <checkout>/plugin/skills/archdraw
```
