# 작업 07 리뷰

## 1차 검토 (`ed76dee`, 12-06)

검토자는 Fable 5.2, Opus 5.5, Gemini 4 Neon이다. 셋 다 `ed76dee`를 따로 만든 worktree에서 빌드해 실행으로 증명한 것만 보고했다. 찾은 것은 Fable 5, Opus 5, Gemini 13이고, 원인으로 묶으면 열하나다. 주 대화가 아래 "다시 돌림"에 적은 명령을 다시 돌려 같은 출력을 봤다.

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
| 가(서버 쪽) | `720d6d5` | 한 번의 맞춤이 만든 것과 고친 것을 `elements_batch_created` 하나로 보낸다. 탭은 id로 합친다. 지운 조각은 조각마다 `element_deleted`다(여럿을 지우는 메시지가 없다) | 실제 탭 `deleting a NEW box in the tab sends its legend change in one batch...`. `NEW` 박스 하나를 지우면 범례 메시지가 12개에서 3개(묶음 1, 지움 2)로 준다. 탭의 조각 자리가 서버와 같고, 다음 동기화의 `userChangedIds`에 범례가 없다 | 메시지마다 라벨이 밀리는 것은 그대로다(탭 쪽). 에이전트가 frame을 옮기면 구성원마다 메시지 하나가 나가는 것은 main 동작이라 두었다 |
| 다 | `4549a88`, `e7b0937` | 범위를 준 맞춤의 빠른 건너뛰기가 묶인 글자를 자기 `frameId`로 건너뛰지 않는다. 글자는 늘 박스의 그림에서 읽는다. `writeUpdate`는 맞춤이 지운 요소를 읽지 않는다. frame을 지우는 쓰기는 함께 지운 라벨의 박스가 있는 그림도 맞춘다 | `a label goes with its box into another drawing`(옮긴 뒤 옛 frame을 지우는 단계 포함, `fail-da2.txt`) | 라벨의 `frameId`는 옛 그림을 가리킨 채 남는다(main 동작). 그래서 옛 frame을 지우면 옮겨 간 박스의 라벨이 함께 지워진다(`frameMembers`가 라벨 자신의 `frameId`로 고른다. main도 같다). 범례는 이제 그 뒤를 따른다. 맞춤이 고치던 요소를 지우는 경로는 차 뒤로 API에서 닿을 곳을 찾지 못했다. 막아 둔 것이다 |
| 라 | `f240487` | 박스나 화살표가 없는 묶인 글자는 표시로도 아래 끝으로도 읽지 않는다 | `a label left without its box is not read` | 에이전트가 박스를 지워도 묶인 글자가 저장소에 남는 것은 main 동작이라 두었다 |
| 마 | `9c90cb6` | `clampFrameSize`와 `growFramesOf`가 범례 요소를 구성원으로 세지 않는다. 범례는 맞춤이 새 너비에 다시 놓는다 | `the agent can narrow a drawing with a legend`(800 → 300, 옮기며 290, 박스는 잘리지 않음) | |
| 바 | `60aa2e4` | 동기화가 부품을 맞춘 뒤, 범례를 맞추기 전에 사용자 수정을 읽는다 | `a frame the legend grows in a sync is not the user's change`(늘어난 frame은 사용자 수정이 아니고, 사용자가 옮긴 frame은 사용자 수정이다) | `userChangedIds`를 보내지 않는 이전 탭은 그대로다. 아(`43ba49c`) 뒤로 Gemini의 `false-stale-tab`은 서버가 마름모의 커짐을 미리 알아 이 경로에 닿지 않는다. 레포 검사는 서버가 미리 알 수 없게 키운 박스로 본다 |
| 사 | `ac9df6e` | 범례 줄이 frame을 넓히면 넓어진 너비로 한 번 더 놓는다 | `a narrow drawing synced unchanged changes nothing`(너비 100, 140, 180, 200과 서버가 크기를 정한 frame 둘, 방송과 저장 상태), `planning again on its own result plans nothing`(Fable의 `fuzz-plan` 2000개) | Opus의 탐침에서 고치기 전에 실패한 것은 140뿐이었다. 100, 180, 200은 그 표시로는 나지 않았다 |
| 아 | `43ba49c` | 아래 끝을 화면대로 잡는다. 돌린 요소는 돌린 뒤의 끝, `label`이 있는 박스는 `layoutBoxLabel`의 키운 높이, 화살표의 `label`은 `layoutArrowLabel`, 묶인 화살표 라벨은 화살표 앵커에 잰 높이의 절반을 더한다(라벨의 저장된 y는 탭이 밀어서 읽지 않는다). 앵커 계산은 `arrow-path.ts`로 옮겨 겹침 검사와 같이 쓴다 | `the legend goes under a turned box`, `... a diamond the tab grows`, `... an arrow label`, 실제 탭 `the legend is under a diamond the tab grows and under a long arrow label` | 위아래로 붙은 두 그림(Opus `stackedCover`)은 고치지 않았다 |
| 자 | `09590f4` | `async` 앞의 계약 번호(`①`~`⑳`)를 건너뛴다. 공백뿐인 라벨은 파선 칸을 만들지 않는다 | `a contract number before async still says async`, `a dashed arrow labelled with spaces has no entry` | `㉑` 이상은 모른다 |
| 차 | `1040077`, `e7b238e` | 캔버스 서버의 쓰기 경로 다섯(`POST /api/elements`, `PUT`, `DELETE`, `/batch`, `/apply`)이 `refuseLegendWrite` 하나를 부른다. 범례 요소를 고치기·지우기, 범례 id로 만들기, 범례 표시를 단 요소 만들기, 범례 요소에 묶거나 그것을 `containerId`로 하는 쓰기를 저장 전에 400으로 거절한다. 복원과 가져오기는 frame과 함께 오는 범례 요소(범례 표시를 잃고 범례 id만 남은 것도)를 빼고 넣는다(서버가 다시 그린다). 검색 끝점, `get_resource("elements")`, CLI `query`(이제 늘 검색 끝점을 쓴다)는 범례를 돌려주지 않는다. 범례 요소에 묶인 글자는 표시가 아니다 | `the agent works around the legend`, `the agent cannot write to the legend`, `a text bound to a legend element is no mark` | 부품의 선(`~deco`)은 main처럼 검색과 `get_resource`에 나오고, 에이전트가 옮기면 frame이 커진 채 남는다(Gemini `legend-bloat-frame`의 `h`) |
| 카 | `08a7956` | 내보내기(`expand-elements.ts`)가 글자의 `originalText`를 그대로 쓴다 | `a copy through a file keeps a wrapped mark` | |

### 방향과 다르게 고친 것

- 차. 서버는 복제를 복원·가져오기와 이렇게 가린다. 셋 다 `/batch`에 `copy: true`로 오지만, 범례 요소가 그 frame과 같은 요청에 오면(복원, 가져오기) 빼고, frame 없이 오면(복제) 거절한다. 규칙은 서버 한 곳에 있다.
- 차. CLI `query`는 이제 필터가 없어도 검색 끝점을 쓴다. 범례를 빼는 곳을 서버 한 곳으로 두려는 것이다.
- 아. 화살표의 앵커를 구하는 함수들을 `layout-check.ts`에서 `arrow-path.ts`로 옮겼다. `layout-check.ts`가 `legend.ts`를 읽으므로 거꾸로 읽을 수 없어서다.
- 다. frame을 지우는 쓰기의 맞춤 범위를 넓힌 것(`e7b0937`)은 표의 통과 조건 밖이다. 검토 중 "박스를 옮긴 뒤 옛 frame을 지우면"을 돌려 보다 찾았다.
- 차. "같은 id로 만들기"는 지금 있는 범례 요소의 id뿐 아니라 범례가 쓰는 id 꼴(`<frame>~legend`, `~legend~<kind>`, `~sample`) 전체를 막는다. 범례가 아직 없을 때 에이전트가 그 id를 쓰면 나중에 범례가 덮기 때문이다.
- 아. 묶인 화살표 라벨의 높이는 라벨의 저장된 y가 아니라 화살표 앵커에서 잰다. 저장된 y는 탭 버그(가)로 밀려 있다.

### 기존 검사를 바꾼 것

- `theAgentWorksAroundTheLegend`는 에이전트가 범례 조각을 고치고 지우면 서버가 다시 그리는 것을 `callOk`로 확인했다. 차가 그 쓰기를 거절하므로 쿼리에서 범례가 빠지는 확인으로 바꾸고, 거절은 새 검사 `the agent cannot write to the legend`로 옮겼다.
- `copiesRestoresAndImportsKeepOneLegendPerDrawing`은 범례 조각을 박스와 함께 복제했다. 차가 복제를 거절하므로 박스만 복제한다. 복원과 가져오기 단계는 그대로다.
- `check-legend.mjs`의 실패 출력을 4줄에서 12줄로 늘리고, `LEGEND_CASES`로 경우를 골라 돌리게 했다.

### 수정이 만든 새 문제를 찾았나

고친 뒤 검토자 셋의 재현 전체를 코드의 마지막 커밋 `e7b0937` 빌드로 다시 돌렸다(`fix1/after/`). 새로 깨진 것은 찾지 못했다. 검토 중 다의 범위가 frame 지우기에서 빠지는 것을 찾아 `e7b0937`로 고쳤다(위 표).

- Gemini `verify-all.mjs` 13개: `arrow-label-drift`의 밀림만 남았다(메시지 12 → 3, 밀림은 메시지마다 라벨 크기의 절반, 내보낸 그림에 라벨이 남는다). 나머지는 모두 요구대로다.
- Opus `probe4.mjs`: `stackedCover`만 남았다(고치지 않기로 한 것). `replay`는 묶음 메시지로도 탭 = 저장소다.
- Fable: `narrow-frame`, `agent-writes`, `fuzz-plan`은 통과. `probe`는 12개 중 7번(탭에서 frame 복제, main 버그)과 8번(전체 선택 뒤 Delete, 나)만 실패한다. `select-all`(나)과 `drift`(가의 탭 쪽)는 여전히 실패한다. 둘 다 실패하는 것이 맞다.

### CI와 성능

- CI 다섯 명령이 코드의 마지막 커밋 `e7b0937`에서 이 순서로 통과했다(`fix1/ci.txt`). 그 뒤 커밋은 `.scratch/` 아래 증거만 고쳤다.
- 성능은 `probe.mjs`로 수정 뒤(`e7b238e`)와 수정 전(`ed76dee`) 빌드를 번갈아 다섯 번씩 쟀다(`perf-fix1.jsonl`). 그 뒤 `e7b0937`은 frame을 지우는 쓰기만 바꿔서 두 탐침(`update`, `sync`)에 닿지 않는다. 다시 재지 않았다. 수정 뒤 중앙값은 `update` 1.43 ms(기록 1.41 대비 +1.4%), `sync` 7.95 ms(기록 7.87 대비 +1.0%)다. 10%를 넘지 않았다. 자세한 표는 `README.md`의 "성능".
