# 작업 12C 트리거 평가

12C는 스킬 폴더의 `references/canvas-ops.md`와 MCP 지침(`docs/canvas-guide.md`의 Essentials) 한 문장을 바꿨다. 그래서 두 호스트에서 `npm run eval:trigger`(요청 15개, 세 번씩)를 돌리고, 실패한 칸은 같은 조건의 main으로 다시 돌려 기존 실패와 새 실패를 나눴다. 대화 기록과 답은 커밋하지 않았다.

## 조건

- 브랜치는 첫 실행이 `b5e3905` 빌드(`ARCHDRAW_BIN`), 다시 돌린 실행이 `87bfac6` 빌드와 이 브랜치의 플러그인이다. 그 뒤 PR head까지의 커밋은 범례 계산, id 경로, 리뷰 수정만 바꿨고 스킬 폴더와 Essentials는 그대로다.
- main은 `6dd0485`의 플러그인과 빌드다. 두 쪽 모두 프로젝트 폴더는 이 워크트리다.
- Claude Code는 스크립트대로 `--plugin-dir`로 각 쪽 플러그인을 읽었다(`claude-opus-5-5`).
- Codex는 사용자의 설치본을 바꾸지 않으려고 격리한 `CODEX_HOME`을 썼다. 사용자 설정을 심볼릭 링크로 잇고 archdraw 플러그인 사본의 스킬만 각 쪽 것으로 바꿨다. 이 환경에서 Codex는 "Codex could not update marketplace …: trusted Git repository root escapes Codex home" 오류를 냈고, 12-07(`evidence/10b`)보다 거의 모든 engage 요청에서 덜 나섰다. 그래서 Codex는 같은 격리 환경의 main과만 비교한다.

## 결과

조용해야 하는 요청 일곱 가운데 여섯은 두 호스트 모두 통과했다. 남은 `grilling-second-turn`의 실패는 아래처럼 첫 턴이 나서지 않아 생겼다.

| 호스트 | 요청 | 브랜치 | main | 판정 |
|---|---|---|---|---|
| Claude | structure | 1/3 | 1/3 | 기존 실패 |
| Claude | design-review | 1/3 | 1/3 | 기존 실패 |
| Claude | grilling | 0/3 | 0/3 | 기존 실패(12-07에도 0/3) |
| Claude | pstack-how | 1/3, 다시 3/5 (합 4/8) | 0/3은 무효, 다시 2/3, 3/5 (합 5/8) | 흔들림. 기존과 같다 |
| Claude | grilling-second-turn | 0/3은 무효, 다시 0/3 | 1/3, 다시 0/3 | 기존 실패. 무효가 아닌 실패 사유는 모두 "첫 턴이 그리기를 제안하지 않음"이다 |
| Claude | priority-grilling | 3/3(그중 둘은 무효), 다시 3/3 | 다시 3/3 | 통과 |
| Claude | flow | 2/3 통과 | 3/3 | 통과 |
| Codex | structure | 0/3 | 0/3 | 기존 실패 |
| Codex | flow | 1/3 | 1/3 | 기존 실패 |
| Codex | did-not-follow | 1/3 | 1/3 | 기존 실패 |
| Codex | did-not-follow-second-turn | 0/3 | 1/3 | 기존 실패 |
| Codex | pstack-how | 0/3 | 0/3 | 기존 실패 |
| Codex | design-review | 1/3, 다시 2/5 | 2/3, 다시 1/5 | 기존 실패. 합치면 3/8과 3/8 |
| Codex | grilling | 0/3, 다시 1/8 | 1/3, 다시 0/8 | 기존 실패. 합치면 1/11과 1/11 |
| Codex | grilling-second-turn | 1/3, 다시 0/5 | 2/3, 다시 2/5 | 첫 턴(grilling과 같은 요청)이 나서지 않아 생긴 실패. 둘째 턴이 조용해야 하는 판정은 한 번도 틀리지 않았다 |

"무효"는 Claude 5시간 사용량 한도("You've hit your 5-hour limit", `api_error_status: 429`)로 호스트가 답하지 못한 실행이다. 한도가 풀린 뒤 같은 요청을 양쪽에서 다시 돌렸다. 나머지 칸은 두 호스트 모두 통과했다. 세 번(또는 다섯·여덟 번)은 흔들림이 있는지만 보인다. 브랜치에서만 나타난 실패는 없었다. Codex `grilling` 첫 턴의 제안 횟수는 두 요청을 합쳐 브랜치 2/19, main 5/19였지만, 여덟 번씩 다시 돌린 `grilling`에서는 브랜치 1/8, main 0/8로 뒤집혀 흔들림으로 본다.

## 다시 돌리는 법

```sh
# 브랜치 (Codex는 이 브랜치 스킬을 넣은 격리 CODEX_HOME에서)
ARCHDRAW_BIN=$PWD/dist/bin.js node scripts/eval-skill-trigger.mjs --host claude --out <dir>
CODEX_HOME=<격리 홈> ARCHDRAW_BIN=$PWD/dist/bin.js node scripts/eval-skill-trigger.mjs --host codex --out <dir>
# main: 6dd0485을 풀어 빌드한 폴더에서, --project 로 이 워크트리를 준다
ARCHDRAW_BIN=<main>/dist/bin.js node <main>/scripts/eval-skill-trigger.mjs --host claude --only structure,flow,design-review,grilling,pstack-how,grilling-second-turn --project $PWD --out <dir>
```
