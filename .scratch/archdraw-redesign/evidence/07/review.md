# 작업 07 리뷰

## 1차 검토 (`5d89285`, 12-06)

검토자는 Fable 5.2, Opus 5.5, Gemini 4 Neon이다. 셋 다 `5d89285`를 따로 만든 worktree에서 빌드해 실행으로 증명한 것만 보고했다. 찾은 것은 Fable 5, Opus 5, Gemini 13이고, 원인으로 묶으면 열하나다. 주 대화가 아래 "다시 돌림"에 적은 명령을 다시 돌려 같은 출력을 봤다.

재현 스크립트는 검토자의 worktree에 있다. 수정이 끝날 때까지 지우지 않는다.

- Fable: `/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-3fa14f15-1c3e99f6949211e6/.scratch/review-07/` (`FINDINGS.md`, `run.sh`)
- Opus: `/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-63e04797-017c7402e5891333/repro/`
- Gemini: `/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-ebb4cc9d-c9a744ea9acb5afd/.scratch/review-repro/verify-all.mjs`

### 원인별 결함

| 원인 | 사용자가 보는 것 | 찾은 검토자 | 재현 명령 | 다시 돌림 | main에도 있나 |
|---|---|---|---|---|---|
| 가. 탭이 서버 메시지 하나마다 화살표 라벨을 라벨 크기의 절반만큼 민다 | 탭에서 `NEW` 박스 하나를 지우면 서버가 범례 메시지 12개를 보내고, 내보낸 이미지에서 화살표 라벨이 빠진다 | Fable 5, Opus 3, Gemini 13 | Gemini `verify-all.mjs arrow-label-drift`, Fable `playwright ... drift` | 예 | 밀림은 있다. 범례가 메시지를 늘린다 |
| 나. 탭에서 전체 선택 뒤 Delete를 누르면 동기화가 멈춘다 | "캔버스를 불러오지 못했다" 띠가 뜨고 동기화 버튼이 꺼진다 | Fable 1 | Fable `playwright ... select-all` | 예 | main은 그 뒤 에이전트 쓰기 하나가 오면 멈춘다. 범례는 서버가 스스로 메시지를 보내 바로 멈춘다 |
| 다. 탭을 거친 라벨의 `frameId`가 박스를 다른 그림으로 옮긴 뒤에도 옛 그림으로 남는다 | 옮겨 간 그림을 에이전트가 고치면 범례가 사라진다. 그 뒤 범례 요소를 고치면 `TypeError`가 난다 | Gemini 1, 2 | `verify-all.mjs scope-move`, `scope-move-crash` | 예 | 라벨의 옛 `frameId`는 있다 |
| 라. 에이전트가 박스나 화살표를 지워도 묶인 글자가 남는다 | 지운 화살표의 `unknown:`이 범례에 남는다. 박스를 모두 지우면 없던 `example:`, `proposed`가 범례에 생긴다 | Gemini 3 | `verify-all.mjs orphan-label` | 예 | 남는 글자는 있다 |
| 마. 범례가 있는 그림은 에이전트가 너비를 줄일 수 없다 | `update_element {width}`가 성공으로 답하고 너비는 그대로다 | Opus 1, Gemini 6 | Opus `probe4.mjs shrink200 shrink200NoMark`, `verify-all.mjs narrow-frame-resize` | 예 | 아니요 |
| 바. 서버가 범례 때문에 늘린 frame 높이가 사용자 수정으로 세어진다 | 사용자가 frame을 옮겼다가 제자리에 돌려놓으면 에이전트의 다음 쓰기가 `stale_drawing`으로 거절된다 | Gemini 10 | `verify-all.mjs false-stale-tab` | 예 | 아니요 |
| 사. 범례 선의 길이를 frame이 늘기 전 너비로 계산한다 | 좁은 그림에서 바뀌지 않은 장면의 첫 동기화가 범례 선을 다시 쓰고 방송한다. 저장 상태가 `modified`가 된다 | Opus 2, Fable 4, Gemini 5 | `NW=140 probe4.mjs narrow`, `verify-all.mjs narrow-sync` | 예 | 아니요 |
| 아. 그림의 아래 끝을 낮게 잡는다 | 범례가 돌린 박스, 라벨로 커진 마름모, 여러 줄 화살표 라벨을 가린다. 위아래로 붙은 두 그림(간격 35 px 아래)에서는 아래 그림의 박스를 덮는다 | Opus 4, 5, Gemini 8 | `probe4.mjs rotatedSync stackedCover`, `verify-all.mjs overlap` | 예 | 아니요 |
| 자. `async` 찾기가 계약 번호를 모른다 | `① async · payment.paid`가 `see label`로 실린다. 공백뿐인 파선 라벨도 `see label`로 실린다 | Gemini 9 | `verify-all.mjs async-contract` | 예 | 아니요 |
| 차. 에이전트가 범례 요소를 쓸 수 있다 | 견본에 라벨을 붙이면 그림에 없는 표시가 범례에 실린다. 견본에 화살표를 묶으면 동기화마다 범례가 움직인다. 범례 요소를 옮기거나 복제하면 frame이 커진 채 남는다. `query_elements`가 범례 요소를 보통 요소로 돌려준다 | Fable 2, 3, Gemini 4, 7, 11 | `verify-all.mjs mutate-legend legend-bloat-frame query-leaks`, Fable `playwright ... probe` | 예(Gemini 것) | 부품의 선은 main에서도 같다 |
| 카. 내보냈다 가져오면 탭이 줄바꿈한 글자가 `originalText`를 덮는다 | 첫 줄이 줄바꿈된 `NEW` 박스의 복사본에서 범례의 `added`가 빠진다 | Gemini 12 | `verify-all.mjs export-import-wrap` | 예 | 덮는 동작은 있다 |

### 빼지 않은 것과 뺀 것

- 뺀 것은 없다. 세 검토자가 낸 23건 모두 다시 돌린 명령으로 설명된다(같은 원인끼리 묶었다).
- Fable 2, 3은 Fable의 명령으로는 다시 돌리지 않았다. 같은 원인(차)을 Gemini의 `mutate-legend`로 다시 봤다.
- Opus 3의 진단 패치는 다시 돌리지 않았다. 같은 원인(가)을 Fable과 Gemini의 명령으로 다시 봤다.

### 고친 법이 실행으로 확인된 것

- 가. Fable의 `label-drift.patch`(`frontend/src/utils/scene.ts`에서 화살표에 묶인 글자의 x, y를 변환 뒤에 되돌린다)를 넣은 빌드에서 세 번 모두 밀림이 0이었다(Fable 보고. 주 대화는 패치 빌드를 다시 만들지 않았다).

## 1차 수정 (12-06)

서버 쪽 원인 아홉(가의 서버 쪽, 다~차)과 카를 원인마다 커밋으로 고쳤다(다와 차는 뒤따른 커밋이 하나씩 더 있다). 가의 탭 쪽과 나는 다른 스레드가 `origin/main`에서 고친다. 원인마다 검토자의 재현을 레포 검사로 옮기고, 고치기 전에 그 검사가 실패하는 것을 봤다. 실패 출력은 `fix1/fail-*.txt`, 고치기 전 검토자 재현 전체는 `fix1/before/`, 고친 뒤는 `fix1/after/`다.

| 원인 | 커밋 | 고친 법 | 검사 | 남은 한계 |
|---|---|---|---|---|
| 가(서버 쪽) | `0341d2c` | 한 번의 맞춤이 만든 것과 고친 것을 `elements_batch_created` 하나로 보낸다. 탭은 id로 합친다. 지운 조각은 조각마다 `element_deleted`다(여럿을 지우는 메시지가 없다) | 실제 탭 `deleting a NEW box in the tab sends its legend change in one batch...`. `NEW` 박스 하나를 지우면 범례 메시지가 12개에서 3개(묶음 1, 지움 2)로 준다. 탭의 조각 자리가 서버와 같고, 다음 동기화의 `userChangedIds`에 범례가 없다 | 메시지마다 라벨이 밀리는 것은 그대로다(탭 쪽). 에이전트가 frame을 옮기면 구성원마다 메시지 하나가 나가는 것은 main 동작이라 두었다 |
| 다 | `722f292`, `9305e56` | 범위를 준 맞춤의 빠른 건너뛰기가 묶인 글자를 자기 `frameId`로 건너뛰지 않는다. 글자는 늘 박스의 그림에서 읽는다. `writeUpdate`는 맞춤이 지운 요소를 읽지 않는다. frame을 지우는 쓰기는 함께 지운 라벨의 박스가 있는 그림도 맞춘다 | `a label goes with its box into another drawing`(옮긴 뒤 옛 frame을 지우는 단계 포함, `fail-da2.txt`) | 라벨의 `frameId`는 옛 그림을 가리킨 채 남는다(main 동작). 그래서 옛 frame을 지우면 옮겨 간 박스의 라벨이 함께 지워진다(`frameMembers`가 라벨 자신의 `frameId`로 고른다. main도 같다). 범례는 이제 그 뒤를 따른다. 맞춤이 고치던 요소를 지우는 경로는 차 뒤로 API에서 닿을 곳을 찾지 못했다. 막아 둔 것이다 |
| 라 | `9ef6883` | 박스나 화살표가 없는 묶인 글자는 표시로도 아래 끝으로도 읽지 않는다 | `a label left without its box is not read` | 에이전트가 박스를 지워도 묶인 글자가 저장소에 남는 것은 main 동작이라 두었다 |
| 마 | `42a6cd8` | `clampFrameSize`와 `growFramesOf`가 범례 요소를 구성원으로 세지 않는다. 범례는 맞춤이 새 너비에 다시 놓는다 | `the agent can narrow a drawing with a legend`(800 → 300, 옮기며 290, 박스는 잘리지 않음) | |
| 바 | `87a12ac` | 동기화가 부품을 맞춘 뒤, 범례를 맞추기 전에 사용자 수정을 읽는다 | `a frame the legend grows in a sync is not the user's change`(늘어난 frame은 사용자 수정이 아니고, 사용자가 옮긴 frame은 사용자 수정이다) | `userChangedIds`를 보내지 않는 이전 탭은 그대로다. 아(`cc16f0f`) 뒤로 Gemini의 `false-stale-tab`은 서버가 마름모의 커짐을 미리 알아 이 경로에 닿지 않는다. 레포 검사는 서버가 미리 알 수 없게 키운 박스로 본다 |
| 사 | `6855446` | 범례 줄이 frame을 넓히면 넓어진 너비로 한 번 더 놓는다 | `a narrow drawing synced unchanged changes nothing`(너비 100, 140, 180, 200과 서버가 크기를 정한 frame 둘, 방송과 저장 상태), `planning again on its own result plans nothing`(Fable의 `fuzz-plan` 2000개) | Opus의 탐침에서 고치기 전에 실패한 것은 140뿐이었다. 100, 180, 200은 그 표시로는 나지 않았다 |
| 아 | `cc16f0f` | 아래 끝을 화면대로 잡는다. 돌린 요소는 돌린 뒤의 끝, `label`이 있는 박스는 `layoutBoxLabel`의 키운 높이, 화살표의 `label`은 `layoutArrowLabel`, 묶인 화살표 라벨은 화살표 앵커에 잰 높이의 절반을 더한다(라벨의 저장된 y는 탭이 밀어서 읽지 않는다). 앵커 계산은 `arrow-path.ts`로 옮겨 겹침 검사와 같이 쓴다 | `the legend goes under a turned box`, `... a diamond the tab grows`, `... an arrow label`, 실제 탭 `the legend is under a diamond the tab grows and under a long arrow label` | 위아래로 붙은 두 그림(Opus `stackedCover`)은 고치지 않았다 |
| 자 | `4c9ec91` | `async` 앞의 계약 번호(`①`~`⑳`)를 건너뛴다. 공백뿐인 라벨은 파선 칸을 만들지 않는다 | `a contract number before async still says async`, `a dashed arrow labelled with spaces has no entry` | `㉑` 이상은 모른다 |
| 차 | `c1989b8`, `72a136b` | 캔버스 서버의 쓰기 경로 다섯(`POST /api/elements`, `PUT`, `DELETE`, `/batch`, `/apply`)이 `refuseLegendWrite` 하나를 부른다. 범례 요소를 고치기·지우기, 범례 id로 만들기, 범례 표시를 단 요소 만들기, 범례 요소에 묶거나 그것을 `containerId`로 하는 쓰기를 저장 전에 400으로 거절한다. 복원과 가져오기는 frame과 함께 오는 범례 요소(범례 표시를 잃고 범례 id만 남은 것도)를 빼고 넣는다(서버가 다시 그린다). 검색 끝점, `get_resource("elements")`, CLI `query`(이제 늘 검색 끝점을 쓴다)는 범례를 돌려주지 않는다. 범례 요소에 묶인 글자는 표시가 아니다 | `the agent works around the legend`, `the agent cannot write to the legend`, `a text bound to a legend element is no mark` | 부품의 선(`~deco`)은 main처럼 검색과 `get_resource`에 나오고, 에이전트가 옮기면 frame이 커진 채 남는다(Gemini `legend-bloat-frame`의 `h`) |
| 카 | `5a234d0` | 내보내기(`expand-elements.ts`)가 글자의 `originalText`를 그대로 쓴다 | `a copy through a file keeps a wrapped mark` | |

### 방향과 다르게 고친 것

- 차. 서버는 복제를 복원·가져오기와 이렇게 가린다. 셋 다 `/batch`에 `copy: true`로 오지만, 범례 요소가 그 frame과 같은 요청에 오면(복원, 가져오기) 빼고, frame 없이 오면(복제) 거절한다. 규칙은 서버 한 곳에 있다.
- 차. CLI `query`는 이제 필터가 없어도 검색 끝점을 쓴다. 범례를 빼는 곳을 서버 한 곳으로 두려는 것이다.
- 아. 화살표의 앵커를 구하는 함수들을 `layout-check.ts`에서 `arrow-path.ts`로 옮겼다. `layout-check.ts`가 `legend.ts`를 읽으므로 거꾸로 읽을 수 없어서다.
- 다. frame을 지우는 쓰기의 맞춤 범위를 넓힌 것(`9305e56`)은 표의 통과 조건 밖이다. 검토 중 "박스를 옮긴 뒤 옛 frame을 지우면"을 돌려 보다 찾았다.
- 차. "같은 id로 만들기"는 지금 있는 범례 요소의 id뿐 아니라 범례가 쓰는 id 꼴(`<frame>~legend`, `~legend~<kind>`, `~sample`) 전체를 막는다. 범례가 아직 없을 때 에이전트가 그 id를 쓰면 나중에 범례가 덮기 때문이다.
- 아. 묶인 화살표 라벨의 높이는 라벨의 저장된 y가 아니라 화살표 앵커에서 잰다. 저장된 y는 탭 버그(가)로 밀려 있다.

### 기존 검사를 바꾼 것

- `theAgentWorksAroundTheLegend`는 에이전트가 범례 조각을 고치고 지우면 서버가 다시 그리는 것을 `callOk`로 확인했다. 차가 그 쓰기를 거절하므로 쿼리에서 범례가 빠지는 확인으로 바꾸고, 거절은 새 검사 `the agent cannot write to the legend`로 옮겼다.
- `copiesRestoresAndImportsKeepOneLegendPerDrawing`은 범례 조각을 박스와 함께 복제했다. 차가 복제를 거절하므로 박스만 복제한다. 복원과 가져오기 단계는 그대로다.
- `check-legend.mjs`의 실패 출력을 4줄에서 12줄로 늘리고, `LEGEND_CASES`로 경우를 골라 돌리게 했다.

### 수정이 만든 새 문제를 찾았나

고친 뒤 검토자 셋의 재현 전체를 코드의 마지막 커밋 `9305e56` 빌드로 다시 돌렸다(`fix1/after/`). 새로 깨진 것은 찾지 못했다. 검토 중 다의 범위가 frame 지우기에서 빠지는 것을 찾아 `9305e56`로 고쳤다(위 표).

- Gemini `verify-all.mjs` 13개: `arrow-label-drift`의 밀림만 남았다(메시지 12 → 3, 밀림은 메시지마다 라벨 크기의 절반, 내보낸 그림에 라벨이 남는다). 나머지는 모두 요구대로다.
- Opus `probe4.mjs`: `stackedCover`만 남았다(고치지 않기로 한 것). `replay`는 묶음 메시지로도 탭 = 저장소다.
- Fable: `narrow-frame`, `agent-writes`, `fuzz-plan`은 통과. `probe`는 12개 중 7번(탭에서 frame 복제, main 버그)과 8번(전체 선택 뒤 Delete, 나)만 실패한다. `select-all`(나)과 `drift`(가의 탭 쪽)는 여전히 실패한다. 둘 다 실패하는 것이 맞다.

### CI와 성능

- CI 다섯 명령이 코드의 마지막 커밋 `9305e56`에서 이 순서로 통과했다(`fix1/ci.txt`). 그 뒤 커밋은 `.scratch/` 아래 증거만 고쳤다.
- 성능은 `probe.mjs`로 수정 뒤(`72a136b`)와 수정 전(`5d89285`) 빌드를 번갈아 다섯 번씩 쟀다(`perf-fix1.jsonl`). 그 뒤 `9305e56`은 frame을 지우는 쓰기만 바꿔서 두 탐침(`update`, `sync`)에 닿지 않는다. 다시 재지 않았다. 수정 뒤 중앙값은 `update` 1.43 ms(기록 1.41 대비 +1.4%), `sync` 7.95 ms(기록 7.87 대비 +1.0%)다. 10%를 넘지 않았다. 자세한 표는 `README.md`의 "성능".

## 2차 검토 수정 (12-06)

2차 검토(Fable, Gemini, `1aa8c97`)가 찾은 결함 가운데 사용자가 겪는 넷(A~D)을 고쳤다. A와 B는 탭 브랜치 `fix/tab-scene-apply`에서 고쳤다(그 브랜치 `evidence/tab-scene-apply/README.md`의 "2차 검토 수정"). 이 브랜치는 그 위로 다시 얹었다(리베이스 전 브랜치는 `backup/feat-legend-1aa8c97`). C와 D는 이 브랜치에서 고쳤다. 결함마다 먼저 검토자의 명령으로 결함을 봤다. 고치기 전에 레포 검사를 커밋하고 그 검사가 실패하는 것을 봤다. 출력은 `fix2/`다. 검토자의 재현은 이 worktree의 `.scratch/review-07-r2/`(Fable)와 `.scratch/review-round2/`(Gemini)에 복사해 돌렸고 커밋하지 않는다.

### A. 동기화 전 에이전트 쓰기 뒤 가운데 맞춤 자유 글자가 옆으로 옮겨진다 (탭 브랜치)

- 처음 틀리는 곳. 탭의 병합 `{ ...element, ...incoming }`이 서버의 크기 없는 글자(x, y가 맞춤 기준점)에 탭이 잰 크기를 붙인다. `atAlignmentPoint`가 그 크기를 보고 x를 왼쪽 위로 읽는다. 서버도 글이 바뀐 자유 글자의 크기를 지우면서 x, y를 옛 왼쪽 위로 둔다.
- 고침. 탭 브랜치 `9d5553c`(검사 `38d80dd`). 탭은 크기 없이 온 글자에서 자기 크기를 버리고, 서버는 크기를 지울 때 x, y를 맞춤 기준점으로 옮긴다.
- 이 브랜치의 마지막 코드 커밋 `92a5599`에서(`fix2/fable-r2b.txt`, `fix2/gemini-browser.txt`, `fix2/fable-reach.txt`): `the recolour moved the title by 0.0 px in the open tab`, `B1b ... (shift=0.0)`, `B1a mtitle ... center=(500.0, 240.0)`. `origin/main`에서도 틀리던 `B1a` 가운데·오른쪽 맞춤(`center=500.0`, `right=800.0`), `B2 (shift=0.0)`, `B3 (shift=0.0)`, `E7 shift=0.0`, Fable `reach.mjs`(`the centre moved by 0.0 px`, 두 경우)도 같은 고침으로 맞다.

### B. 표시가 있는 그림에서 전체 선택, Delete, Undo 뒤 박스가 frame 밖에 남고 범례가 돌아오지 않는다 (탭 브랜치)

- 처음 틀리는 곳. 탭이 서버 메시지(이 브랜치에서는 서버가 지운 범례 조각의 `element_deleted`)마다 장면을 다시 만들면서 지운 frame의 자식의 `frameId`를 비우고, 그 장면을 Undo 기록 밖에서 넣는다. 범례 없이 에이전트 쓰기 하나만 있어도 `c7dcbdd`에서 같은 결과였다(탭 브랜치 `r2/undo-probe-c7dcbdd.txt`).
- 고침. 탭 브랜치 `18bc104`(검사 `df40d91`). 다시 만드는 장면에 탭의 지운 frame을 남기고, 동기화만 frame을 빼고 `frameId`를 비운다.
- 리베이스 직후(`72e97aa`, `fix2/b-fable-r2b-undo-rebased.txt`)와 `92a5599`(`fix2/fable-r2b.txt`)에서 Fable `r2b -g Undo`: `[marked] after Undo the server holds: f(frame, frame null), orders(rectangle, frame f), ..., billing(rectangle, frame f), ..., paid(arrow, frame f), ...`, `[marked] legend after Undo: [new]`. `within 300 ms`도 `[new]`다.
- 같은 고침으로 Gemini `B5a`, `B5b`, `B16`(`origin/main`에서도 동기화가 멈추던 것)이 `alertCount=0 syncDisabled=false errors=[]`다. `B6`의 Undo 뒤 박스도 `f:f`다.

### C. CLI와 REST로 보통 요소에 범례 표시를 쓰면 성공으로 답하고 그 요소가 사라진다

- 확인. 리베이스 직후 빌드에서 Fable `put-legend-mark`, `apply-legend-mark`가 `status 200, success true`, `f-billing in store: false`였고, `cli-update-legend-mark`가 `exit 0`, `f-billing in store: false`였다(`fix2/c-fable-probes-server-before.txt`, `fix2/c-fable-probe-cli-before.txt`). Gemini `P1a`~`P1c`도 `PUT status=200`, `B9`는 `put=200 alert=1 syncDisabled=true`였다(`fix2/cd-gemini-server-before.txt`, `fix2/c-gemini-b9-before.txt`).
- 처음 틀리는 곳. `src/server.ts`의 `legendWriteProblem`이 범례 표시(`customData.archdraw.legendOf`)를 만드는 요소에서만 보고, 고치는 요소의 본문에서는 보지 않는다. 쓰기가 저장되면 범례 맞춤이 그 요소를 범례 조각으로 읽어 지운다. 1차 수정의 "맞춤이 고치던 요소를 지우는 경로는 찾지 못했다"(위 표의 다)가 이 경로였다.
- 고침 `33f7381`. 고치기 본문에 범례 표시가 있으면 저장 전에 400으로 거절한다(`PUT`, `/apply`, CLI `update --set`이 모두 이 길이다).
- 검사 `f71c806`. `check-legend`의 `an update cannot give an element a legend mark`. 박스, frame, frame 밖 요소에 `PUT`, `/apply`, CLI `update --set`으로 표시를 쓰고, 모두 거절되며 저장소가 그대로인지 본다. 고치기 전(`fix2/c-check-before.txt`): `PUT f-billing: {"success":true,"layoutProblems":[],"revisions":{"f":2}}`, `200 !== 400`. 고친 뒤(`fix2/c-check-after.txt`): `ok - an update cannot give an element a legend mark`.
- 검토자 명령, `92a5599`(`fix2/fable-probes-server-c.txt`, `fix2/fable-probe-cli-c.txt`, `fix2/gemini-server.txt`, `fix2/gemini-browser.txt`): `PUT ... status 400, success false ... f-billing would get a legend mark`, `f-billing in store: true`; `apply ... status 400`, `f-billing in store: true`; `cli update ... exit 1`, `f-billing in store: true`; `P1a PUT status=400 ... stillInStoreAfterTouchF=true`, `P1b PUT status=400 ... hasFrame=true`, `P1c PUT status=400 ... hasBox=true`; `B9 put=400 alert=0 syncDisabled=false errors=[]`. (`P1b`의 `orphanChildren`은 frame `f`가 남아 있어도 `frameId: 'f'`인 요소를 모두 센다.)

### D. frame이 빠진 범례 조각이 든 스냅샷을 복원하면 캔버스를 지운 뒤 거절되어 0개가 된다

- 확인. 리베이스 직후 빌드에서 Gemini `P4a` `before=5, restore.ok=false, err=Error: f~legend~new is the id of a legend element ..., after=0`, `P4b` `import.ok=false, err=Error: ... copies a legend element`, `P4c` `before=2, restore.ok=false, err=Error: doc~legend is the id of a legend element ..., after=0`(`fix2/cd-gemini-server-before.txt`).
- 처음 틀리는 곳은 둘이다.
  1. `withoutCopiedLegends`가 범례 조각이 "frame과 함께 오는지"를 조각 자신의 `frameId`로 본다. `frameId`가 빠진 조각(P4a), 가져오기가 id를 바꾸며 `frameId`를 비운 조각(P4b)은 남아 거절된다.
  2. CLI `snapshot restore`와 MCP `restore_snapshot`이 캔버스를 먼저 지우고(`clearCanvas`) 쓴다. 쓰기가 거절되면 0개가 된다(P4c. id가 범례 id 꼴인 진짜 frame은 거절이 맞다).
- 고침 `92a5599`.
  1. frame을 가져오는 복사(복원, 가져오기)는 frame이 아닌 범례 요소를 모두 뺀다. frame은 범례 요소가 아니다. frame 없는 복사(복제)의 범례 요소는 전처럼 거절한다.
  2. 복원은 `/api/elements/batch`에 `replace: true`를 보내고, 캔버스 서버가 거절할 것을 모두 거른 뒤에 지운다.
- 검사 `bb5578e`. `check-legend`의 둘.
  - `a legend piece that lost its frame is left out of a restore and an import`(CLI 복원, MCP 복원, CLI 가져오기). 고치기 전(`fix2/d-check-before.txt`): `snapshot restore stray ... failed (1): Error: f~legend~new is the id of a legend element`. 고친 뒤: `ok`.
  - `a refused restore keeps the canvas`(CLI 복원과 MCP 복원이 `doc~legend`를 이유로 거절되고 저장소가 그대로다). 고치기 전: `AssertionError [ERR_ASSERTION]: the CLI restore kept the canvas`, 실제는 `[]`. 고친 뒤: `ok`.
- 검토자 명령, `92a5599`(`fix2/gemini-server.txt`): `P4c` `[HELD] ... restore.ok=false, err=Error: doc~legend is the id of a legend element ..., after=2`. `P4a`와 `P4b`는 `[ERROR] ... TypeError: Cannot read properties of undefined (reading 'trim')`이다. 복원과 가져오기가 성공하자 Gemini의 탐침이 실패 때만 있는 `stderr`를 읽는다. 그 읽기만 고치고 저장소에 frame 없는 범례 조각이 있는지 찍게 한 사본(`fix2/gemini-p4-guard.diff`)의 출력(`fix2/gemini-server-p4-guarded.txt`): `P4a ... restore.ok=true, err=undefined, after=5, legendWithoutFrame=[]`, `P4b import.ok=true, err=undefined, legendWithoutFrame=[]`, `P4c ... restore.ok=false ... after=2`.
- 한계. `replace` 복원이 거절 검사를 지난 뒤 저장 단계(`storeCreatedElements`의 frame 검사)에서 실패하면 캔버스는 비어 있다. 복원이 늘 먼저 지우던 `origin/main`과 같다.

### 바꾼 규칙

- 복제와 복원·가져오기를 가리는 기준을 "범례 조각이 자기 frame과 같은 요청에 오는가"에서 "요청이 frame을 가져오는가"로 바꿨다(위 "방향과 다르게 고친 것"의 차). 기존 검사 `the agent cannot write to the legend`의 "duplicate it with a box"(frame 없는 복제)는 그대로 거절되어 통과한다.
- 기존 검사는 바꾸지 않았다.

### 다시 돌린 것

- 1차 검토자의 재현(`fix1/after/`에 기록된 것)을 `92a5599`에서 다시 돌렸다(`fix2/first-round/`). Fable `narrow-frame`, `agent-writes`, `fuzz-plan`, Opus `narrow` 100·140·180·200은 기록과 같다. 달라진 것은 탭 쪽 고침 때문이다.
  - Fable `drift`는 통과한다(`arrow label moved by (0.0, 0.0)`).
  - Fable `select-all`은 넷 모두 통과한다.
  - Gemini `arrow-label-drift`는 `actualDelta: [ 0, 0 ]`이다.
  - Fable `probe`는 기록처럼 7번(탭에서 frame 복제, main 버그)과 8번이 실패한다. 8번은 2차 검토가 적은 대로 Delete 한 번에 박스가 남아서다(Excalidraw 동작).
  - Opus `probe4`는 모든 경우를 돌려 기록에 없던 `narrow` 단락이 앞에 붙었다. 나머지는 기록과 같다.
- CI 다섯 명령이 `92a5599`에서 모두 종료 코드 0이다(`fix2/ci-summary.txt`, Playwright 89 passed).

### 커밋 id

- 이 폴더의 `.md`가 적은 커밋 id를 이번 리베이스 뒤의 id로 바꿨다. 같은 제목의 커밋으로 맞췄다. 2차 검토는 넷(`e7b0937`, `720d6d5`, `e7b238e`, `09590f4`)을 적었지만, 실제로는 이 폴더가 적은 18개 모두가 그 전 리베이스 앞의 id였다(`origin/main` `5ffc899`는 그대로).
- 1차 검토, 1차 수정, 성능, 실제 확인의 실행은 같은 변경을 담은 리베이스 전 커밋에서 돌렸다. 출력 파일(`*.txt`, `*.jsonl`)은 돌릴 때의 id를 그대로 둔다.

### 맡긴 대화가 다시 돌린 것 (12-06, `924329d`의 빌드)

수정을 맡긴 대화가 이 worktree를 다시 빌드하고 두 검토자의 원래 파일을 고치지 않은 채 돌렸다(`diff -rq`로 원본과 같은 것을 확인).

- Gemini `server-probes.mjs`: `P1a`~`P1c`, `P4c`가 `[HELD]`다. `P4a`, `P4b`는 위에 적은 대로 탐침이 죽는다.
- Gemini 브라우저 탐침 32개: `B1a`, `B1b`, `B2`, `B3`, `E5`, `E7`이 이동 0.0이고 `B5a`, `B5b`, `B9`, `B16`, `E4`가 `errors=[]`다. `B6`의 Undo 뒤 박스는 `f:f`이고 범례 조각 셋이 돌아온다.
- Fable `r2b`(8개 통과), `reach.mjs`(`moved by 0.0 px`), `probes-server.mjs put-legend-mark apply-legend-mark`(`status 400`, `f-billing in store: true`).
- 달라진 것 하나. Gemini `P18`이 `[HELD]`에서 `[BROKEN] allowed=duplicate_elements`로 바뀌었다. frame과 그 범례 조각을 함께 복제하면(`duplicate_elements ['f', 'f~legend~new']`) 전에는 거절됐고 이제 frame만 복제된다. 범례 조각은 빠지고, 그림이 없는 범례 조각은 저장소에 남지 않는다(실행 확인). D의 "바꾼 규칙"이 낸 결과다. 범례 조각만 복제하면 전처럼 거절된다.
- 고치지 않은 것은 그대로 `[BROKEN]`이다: `P2a`~`P2c`, `P3`, `P5`, `P6`, `P7`~`P10`, `P14`, `P17`, `P20`, `P21`. PR 본문에 한계로 적는다.
