# 작업 12D 호출 평가

브랜치에서만 생긴 실패는 없다(측정). 12D는 스킬 폴더의 템플릿 둘과 MCP 지침(Essentials)의 낱말 하나를 바꿨고 디스크립션은 바꾸지 않았다. 두 호스트에서 `npm run eval:trigger`(요청 15개, 세 번씩)를 돌리고, 실패한 칸은 같은 조건의 기준(`b122c43`)으로 다시 돌렸다. 대화 기록과 답은 커밋하지 않았다(로컬 `evidence/12D-runs-local/trigger-*`).

## 조건

- 브랜치 실행은 `5dad344`의 스킬 폴더와 빌드로 시작했다. 그 뒤 커밋은 캔버스 규격 본문, 구조 템플릿의 한 문장, 검사를 바꿨다. 다시 돌린 칸은 그때의 최신 스킬 폴더(`7eb98dd`)를 읽었다.
- 기준은 `git archive b122c43`으로 꺼낸 폴더와 그 빌드다. 프로젝트 폴더는 두 쪽 모두 이 워크트리다.
- Claude Code는 `--plugin-dir`로 각 쪽 플러그인을 읽었다(`--model opus`, 실제 `claude-opus-5-5`). 설치된 archdraw는 그 실행에서만 껐다.
- Codex(`gpt-6.3-astra`)는 `codex-home.sh`로 만든 별도 `CODEX_HOME`에서 돌렸다. 사용자 설정과 플러그인 캐시를 복사하고 archdraw 스킬만 각 쪽 것으로 바꿨다. 로그인, 사용자 지침, 사용자 스킬은 링크다. 사용자의 `~/.codex`는 바꾸지 않았다. 이 환경의 Codex는 12C 때처럼 나서는 비율이 전반적으로 낮아서, 같은 환경의 기준과만 비교한다.

## 결과

조용해야 하는 요청 일곱 가운데 여섯은 두 호스트 모두 통과했다. 남은 `grilling-second-turn`은 첫 턴이 그리기를 제안하지 않아 실패로 판정됐다. 기준도 같다.

| 호스트 | 요청 | 브랜치 | 기준 | 판정 |
|---|---|---|---|---|
| Claude | impact | 2/3 | 다시 돌리지 않음 | 통과 |
| Claude | grilling | 1/3, 다시 0/3 | 0/3 | 기존 실패(12A, 12C에도 0/3) |
| Claude | pstack-how | 0/2(한 번은 무효), 다시 2/3 | 0/3 | 흔들림. 기존과 같다 |
| Claude | domain-modeling | 세 번 무효, 다시 3/3 | 3/3 | 통과 |
| Claude | priority-grilling | 세 번 무효, 다시 3/3 | 3/3 | 통과 |
| Claude | grilling-second-turn | 세 번 무효, 다시 0/3 | 0/3 | 기존 실패. 사유는 모두 "앞 턴이 제안하지 않음"이다 |
| Codex | structure | 1/3 | 0/3 | 기존 실패 |
| Codex | flow | 1/3 | 1/3 | 기존 실패 |
| Codex | impact | 1/3, 다시 5/5 | 2/3, 다시 5/5 | 흔들림. 다시 돌린 다섯 번은 양쪽 모두 통과 |
| Codex | did-not-follow | 1/3 | 0/3 | 기존 실패 |
| Codex | did-not-follow-second-turn | 1/3 | 0/3 | 기존 실패 |
| Codex | design-review | 1/3 | 0/3 | 기존 실패 |
| Codex | grilling | 1/3 | 0/3 | 기존 실패 |
| Codex | pstack-how | 0/3 | 0/3 | 기존 실패 |
| Codex | grilling-second-turn | 0/3 | 0/3 | 기존 실패. 사유는 모두 "앞 턴이 제안하지 않음"이다 |

- "무효"는 Claude 5시간 사용량 한도("You've hit your 5-hour limit")로 호스트가 답하지 못한 실행이다. 한도가 풀린 뒤 같은 요청을 양쪽에서 다시 돌렸다.
- 표에 없는 칸은 두 호스트 모두 통과했다(Claude 9칸, Codex 6칸).
- 세 번이나 다섯 번은 흔들림이 있는지만 보인다. 비율을 재기에는 적다.

## 다시 돌리는 법

```sh
# 브랜치
ARCHDRAW_BIN=$PWD/dist/bin.js node scripts/eval-skill-trigger.mjs --host claude --out <dir>
bash .scratch/archdraw-redesign/evidence/12D/codex-home.sh <새 CODEX_HOME> $PWD/plugin/skills/archdraw
CODEX_HOME=<새 CODEX_HOME> ARCHDRAW_BIN=$PWD/dist/bin.js node scripts/eval-skill-trigger.mjs --host codex --out <dir>
# 기준: b122c43을 풀어 빌드한 폴더에서, --project로 이 워크트리를 준다
ARCHDRAW_BIN=<기준>/dist/bin.js node <기준>/scripts/eval-skill-trigger.mjs --host claude --only grilling,pstack-how,domain-modeling,priority-grilling,grilling-second-turn --project $PWD --out <dir>
```
