# 작업 11 계획의 근거 (2026-12-08)

작업 11(평가와 다른 도구 비교)을 계획하려고 위키, 새 원문, 비교 도구, 평가 레포, 기준 스킬을 확인했다. 디자인 참고 조사표가 아니므로 `check-survey.mjs` 대상이 아니다. 진행 순서(아래 계획 안의 두 단계와 글 답 대조)는 12-08에 사용자가 골랐고 `plan.md` 11절에 반영했다. 나머지 결정은 답 없음이다. `spec.md`는 고치지 않았다.

## 지금 계획 (plan.md 11절, spec.md Testing 4)

- 지시 7개를 고정한 레포와 커밋에서 그린다. 08 이전 스킬(기준)과 새 스킬로 각각 그린다.
- 1번 그림에 사용자가 모르게 틀린 내용 하나를 넣는다. `[사용자]`
- 그림마다 에이전트가 이해 질문 하나를 하고, 사용자는 그림만 보고 답한다. 에이전트가 코드와 대조한다. `[사용자]`
- 같은 지시를 다른 도구 넷(Claude Whiteboard, dev.fast whiteboard, show-me, archify)으로도 그려 나란히 둔다. `[사용자]`, 성공 판단 방법(`research.md:754`)
- 끝난 기준은 지시 7개 모두에 기준 그림, 새 그림, 다른 도구 넷의 그림, 사용자의 답이 있는 것이다. 그림 수는 7 × 6 = 42장이다.

## 위키 (llm-wiki/wiki, 하위 에이전트가 읽고 세 곳을 이 대화가 원문과 대조함)

| 페이지 | 위키 갱신 / 원문 게시 | 주장 | 종류 | 작업 11에 주는 것 |
|---|---|---|---|---|
| `summaries/agent-evals-80-20-luhsnaa.md` | 12-01 / 11-02 | 산출물을 직접 읽고 pass/fail과 한 줄 메모를 남긴다. 다음 결정을 바꾸지 않는 점수는 버린다 | 저자 의견 | 그림마다 통과/실패와 한 줄 메모. 비교마다 어떤 결정에 쓰이는지 먼저 적는다 |
| `concepts/skill-evaluation.md` | 12-02 / 종합 | 고친 스킬은 고치기 전 버전과 같은 입력으로 비교한다. 평가자에게 어느 쪽인지 가린다. 스킬이 실제로 쓰이지 않은 실행은 뺀다 | 구현 사실 + 위키 해석 | 기준 대 새 스킬 비교 유지. 실행 기록에서 스킬 파일을 열었는지 확인 |
| `comparisons/shared-understanding-reference-tools.md:64` | 12-01 / 종합 | 설계 합의의 질문과 학습 질문을 섞으면 결정을 시험 문제로 만든다 | 위키 해석 | 4번(쿠폰 설계)과 7번(작업 순서)은 이해 질문보다 의도 전달을 보는 것이 맞다 |
| `concepts/comprehension-debt.md` | 12-01 / 종합 | 화면을 봄, 퀴즈 정답, 승인은 다른 신호다 | 위키 해석 | 맞게 답하면 "이 경로를 설명함"으로 적는다 |
| `summaries/learning-opportunities.md` | 12-01 / 08-19 | 질문 뒤에 힌트를 붙이지 않는다 | 구현 사실(효과 미검증) | 질문에 힌트를 붙이지 않는다 |
| `concepts/cognitive-surrender.md:27` | 11-17 / 종합 | 판별 기준은 "에이전트를 거쳐서라도 설명할 수 있나" | 저자 의견 | 그림만 보고 답하기는 실제 사용보다 엄격하다 |
| `concepts/agent-evaluation.md` | 12-01 / 종합 | openbench는 3~5회 실행의 중간 차이를 동률로 본다 | 실험 결과 | 한 번씩 그린 차이를 스킬의 효과로 말하지 않는다 |
| `comparisons/code-understanding-tools.md` | 12-01 / 커밋 기준 | 비교표는 효과 순위가 아니다. 도구마다 하는 일이 다르다 | 구현 사실(코드만 읽음) | 다른 도구 비교는 "무엇을 빌려 올지" 관찰이다 |
| `summaries/openqodex.md` | - | 심은 버그는 에이전트 리뷰어 대상이고 깨끗한 대조군과 같이 돌린다 | 구현 사실 | 사람에게 몰래 심는 방식의 근거는 위키에 없다 |

## 새 원문 (llm-wiki/raw/articles, 12-08에 추가된 54개 중 관련 10개를 읽음, 위키화 전)

| 글 | 저자, 게시일 | 주장 | 종류 | 작업 11에 주는 것 |
|---|---|---|---|---|
| Anatomy of an AI Software Factory `:100` | @akshay_pachaar, 12-07 | 자기 작업을 채점하는 에이전트는 후하다. 따로 둔 회의적인 에이전트가 정직하다 | 저자 의견(Anthropic 연구 인용) | 그린 세션이 대조를 맡지 않는다 |
| A Practical Guide to Evaluating Agent Traces `:247` | @wjayesh, 12-02 | 통과 판정에는 도구가 낸 증거 인용이 있어야 한다 | 실험 결과(LLM 판정자 일치율) | 대조 판정에 `파일:줄`을 단다. "판단 불가"도 받는다 |
| Post by @poteto on X 9 `:48` | @poteto, 12-04 | 실제로 연 파일을 기록에서 확인한다 | 의견과 절차 | 기준과 새 스킬이 각자 스킬 파일을 열었는지 확인 |
| How to get dangerously good with AI agents `:174` | @gregisenberg, 12-04 | 점수를 매기기보다 둘 중 고르기가 쉽다 | 저자 의견 | 비교는 "어느 그림으로 답하기 쉬운가, 왜"로 묻는다 |

> "Passing verdicts require tool evidence"
> 통과 판정에는 도구가 낸 증거가 있어야 한다.

> "Picking between two things is easier than scoring one"
> 하나에 점수를 매기기보다 둘 중 고르기가 쉽다.

나머지 여섯(The next hard problems in software engineering, Writing better documentation, The Two Frontiers of Intelligence, Fundamentals of event-driven architecture, @poteto 10, @ziwenxu_)은 작업 11과 관련이 없다. 사람이 그림만 보고 코드를 이해하는지 잰 글은 새 원문에도 위키에도 없다.

## 실행 준비 (하위 에이전트 조사, 표시한 곳은 이 대화가 확인함)

- 기준 커밋은 `8274439`다(PR 17의 base). `8274439..main`에 `src`, `frontend` 변경이 없다(이 대화가 확인). `docs/canvas-guide.md`는 대안 비교의 "얻는 것과 잃는 것" 자리만 바뀌었다(이 대화가 확인). 지시 7개에 대안 비교가 없으므로 main 빌드 하나로 두 스킬을 돌린다. 다른 것은 플러그인 폴더뿐이다.
- `dist/bin.js`는 12-06 15:37 빌드이고 서버 코드의 마지막 변경은 같은 날 17:20(`ac64030`)이다. 다시 빌드한다(이 대화가 확인).
- 기준 스킬은 `disable-model-invocation: true`라서 직접 불러야만 뜬다(이 대화가 확인).
- 돌리는 법(소스만 읽음, 실행하지 않음). `ARCHDRAW_BIN=<main>/dist/bin.js claude --plugin-dir <기준 worktree 또는 main>/plugin --settings '{"enabledPlugins":{"excalidraw-architect@excalidraw-architect":false}}'`. 설치된 플러그인의 스킬은 main과 10곳이 달라 쓰지 않는다.
- Codex로 기준 스킬을 돌리려면 별도 `CODEX_HOME`이 필요하다.
- 12-06 시제품의 그림 한 장 시간(측정, 시작 기록과 로그 시각의 차이). 코드를 읽지 않는 지시에서 2~4분이었다(p2 2분, p3 3분 17초, p4 2분 57초, p5 3분 34초). 코드를 읽는 지시의 시간은 재지 않았다.
- `prototypes/2026-12-06-agent-drawn-layout-check/run.mjs`는 archdraw 도구만 허용하고 끝나면 세션과 탭을 닫는다. 그림 내보내기에는 쓸 수 있지만, 사용자와 같이 고치는 단계에는 살아 있는 캔버스가 필요하다. 스킬 싣기와 실행 기록 읽기는 `scripts/eval-skill-trigger.mjs`에 있다.

### 평가 레포

| 레포 | 커밋 | 상태 |
|---|---|---|
| 이 레포 | 평가할 때 고정 | `origin/main` `9c4c302` |
| food-ordering-system | `f2c1609` | `references/`에 있음. 라이선스 파일 없음 |
| dotnet/eShop | `f75cb1d` | 복제 전. MIT, 약 27MB. PR #994(결제 토큰 참조로 바꿈, 파일 49개)의 스쿼시 커밋 `669682e`가 `f75cb1d`에 포함되어, 전체 기록을 복제해야 3번 지시를 그릴 수 있다 |
| GoogleCloudPlatform/bank-of-anthos | `db35fea` | 복제 전. Apache-2.0, 약 9.7MB |
| 6번 후보 pypi/warehouse | 미정 | Apache-2.0, 약 470MB. `docs/blog/posts`에 장애 보고서 4개(2024-07, 2025-04, 2025-07, 2026-04, 이 대화가 `gh api`로 확인). 2025-04-14 보고서에 시간축과 수정 PR #17957이 있다(하위 에이전트) |
| 6번 후보 rust-lang/docs.rs | 미정 | MIT, 22MB. 장애 기록이 다른 레포(blog.rust-lang.org)에 있다 |

### 비교 도구

| 도구 | 로컬 / 원격 | 그리는 법 | 결과물 | 막는 것 |
|---|---|---|---|---|
| dev.fast whiteboard (`references/whiteboard`) | `7268eb2` / `cd809b3`, MIT | 데스크톱 앱 설치 뒤 `whiteboard connect --yes claude` | 앱 캔버스. 파일 내보내기 미확인 | 앱 미설치. 사용 통계가 기본으로 켜짐(`DO_NOT_TRACK=1` 권장) |
| show-me (`references/humanlayer-skills`) | `4d69d20` = 원격, MIT | 이미 설치됨. 지시 뒤 `/show-me` | 채팅 글, Mermaid, 의사코드 | 없음. 이미지가 아니라 Mermaid를 따로 렌더해야 한다 |
| archify (`references/archify`) | `e378488` v3.2.0 / `686cfe3`(최신 릴리스 v3.3.5), Apache-2.0 | `npx skills add` 뒤 요청 | 단독 HTML, PNG | 로컬이 낡음 |
| Claude Whiteboard | claude.ai Artifact 타입 | Claude Code의 Artifact 도구 | claude.ai 보드 | 레포 구조가 claude.ai에 올라가지만 평가 레포가 모두 GitHub 공개라 새로 드러나는 정보가 없다(12-08 `gh repo view`로 확인). 이 세션의 Artifact 타입 목록에 Whiteboard가 있다(12-08 확인). Codex에서는 못 쓴다(추론) |

## 계획 안 (12-08, 진행 순서는 사용자가 고름)

12-08 대화에서 바뀐 것. 다른 도구 비교는 우리 스킬 평가 뒤에 새 스킬이 약했던 지시 2~3개에서만 한다. archdraw 없이 글로만 답하는 대조를 더한다(사용자가 "스킬 안 쓸 때는?"이라고 물었고 에이전트가 추천했다). 둘 다 사용자가 "오케이 그렇게 하자"로 골랐다. 근거는 위키 `summaries/uber-agent-skills-evaluation.md`, `summaries/lotte-verheyden-agent-skill-evaluation.md`의 "스킬이 있을 때와 없을 때로 다시 돌린다"(저자 의견)와, 그림이 긴 글보다 이해를 빠르게 한다는 프로젝트 전제를 직접 시험하는 비교가 이것뿐이라는 에이전트 추론이다. 캔버스 도구만 있고 스킬이 없는 대조는 옛 스킬 비교가 상당 부분 대신하므로 뺀다(추론).

1. 준비. main을 다시 빌드한다. 기준 스킬용 worktree를 `8274439`로 만든다. 승인을 받아 eShop(전체 기록), bank-of-anthos, 6번 레포를 `references/`에 복제한다.
2. 실행 스크립트. `run.mjs`와 `eval-skill-trigger.mjs`의 조각으로 지시 하나를 방식 하나로 돌려 결과(장면 JSON과 PNG, 또는 글 답)와 실행 기록을 `evidence/11/<방식>/<지시>/`에 남긴다. 레포 코드 읽기를 허용한다. 스킬을 고칠 때마다 다시 돌린다(spec Testing 4).
3. 시험 실행. 1번 지시를 기준 스킬로 돌려, 기준 스킬이 실제로 뜨고 스킬 파일을 여는지 기록으로 확인한다.
4. 결과 만들기. 지시 7개 × 방식 3개(새 스킬 그림, 기준 스킬 그림, 스킬 없이 캔버스 도구만 쓴 그림) = 21개, 한 번씩. 12-08 둘째 세션에 셋째 방식을 글 답에서 바꿨다(`research.md` "작업 11의 진행 순서"). Claude Code만 쓰고 두 스킬은 `/archdraw`로 직접 부른다.
5. 대조. 만들지 않은 새 세션이 결과마다 코드와 대조해 `파일:줄`로 맞는 곳과 틀린 곳을 적는다. 사용자 세션 전에 한다.
6. 사용자 세션. 지시 하나씩 한다. 지시마다 처음 보이는 결과 하나로 힌트 없는 질문 하나에 답한다. 처음 보일 것과 이름(A, B, C)은 그리기 전에 `evidence/11-runs-local/keys/`에 정한다(12-08 둘째 세션에 글 답이 빠져 다시 정함). 4번과 7번은 질문 대신 사용자가 그림에 바꿀 곳을 표시하고 에이전트가 반영하는지 본다. 1번은 새 스킬 그림에 틀린 내용 하나를 심어 먼저 보이고, 찾으면 캔버스에 표시하고 에이전트가 읽고 고친다. 답한 뒤 세 결과를 이름 없이 나란히 보이고 "어느 쪽으로 답하기 쉬운가, 왜"를 한 줄로 받는다(선호 메모).
7. 기록. `evaluation.md`에 지시마다 대조, 사용자 답, 통과/실패, 한 줄 메모를 쓴다. 숫자로 보고하지 않는다. 실패하면 스킬 글이나 스펙을 고친다.
8. 다른 도구. 새 스킬이 약했던 지시 2~3개만 Claude Whiteboard, dev.fast whiteboard, show-me, archify로 그려 "무엇을 가져올지" 적는다. dev.fast whiteboard 앱 설치와 archify 갱신은 이 단계에서 한다.

## 결정 분류

막는 승인(시작 전에 필요):
- eShop과 bank-of-anthos를 `references/`에 복제(약 37MB).
- 6번 지시의 레포(추천 pypi/warehouse, 약 470MB).
- dev.fast whiteboard 앱 설치는 8단계에서 묻는다. Claude Whiteboard 업로드는 레포가 모두 공개라 묻지 않는다.

사용자가 정한 것을 바꾸는 제안:
- 다른 도구 넷의 비교 범위. 지금은 지시 7개 모두(28장). 기준 대 새 스킬 비교는 "재개편을 유지할지, 어느 부분을 되돌릴지"라는 결정에 쓰이고 비용은 7장이다. 다른 도구 비교는 "무엇을 빌려 올지"에 쓰이고 비용은 28장, 업로드, 앱 설치다.
- 4번과 7번에서 이해 질문 대신 사용자가 그림에 바꿀 곳을 표시하고 에이전트가 반영하는지 보기.
- 이해 질문을 지시마다 처음 보이는 결과 하나에만 하기. 같은 지시의 두 번째 결과부터는 사용자가 이미 답을 안다.

에이전트가 채운 빈칸(권장안):
- Claude Code만 쓴다. 두 스킬 모두 `/archdraw`로 직접 부른다(작업 11은 그림을 보고, 스킬이 제때 나서는지는 작업 10과 10b가 봤다).
- 그린 세션은 대조하지 않는다. 대조에는 `파일:줄`을 단다.
- 질문에 힌트를 붙이지 않는다.
- 사용자는 표기를 설계했고 계획을 읽었으므로 가리기는 이름뿐이다. 기준 대 새 스킬 고르기는 선호 메모로 적고 증거로 쓰지 않는다.
- 12-07의 "너무 빡빡하게 안 해도 된다"는 작업 10에 한 말이다. 작업 11에 적용하는 것은 에이전트 추론이다.

## 남은 위험

- 09가 찾은 서버 문제(지운 화살표의 라벨이 남음, 화살표 끝을 `update`로 바꿔도 그대로)는 같이 고치는 단계에서 나올 수 있다. 평가 중에 고치지 않고 기록한다.
- 두 캔버스 세션을 동시에 띄울 때 데이터 폴더가 겹치는지 미확인이다. 그림은 차례로 그린다.
- Codex에 남은 검사 기록(rollout 파일 여섯과 DB 행)을 지울지 아직 묻지 않았다.
