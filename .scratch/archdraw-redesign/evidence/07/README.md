# 작업 07 증거 (범례 자동 생성)

브랜치 `feat/legend`(`origin/main` `5ffc899`에서 땀)의 기록이다. 코드의 마지막 커밋은 `174e990`이고, 그 뒤 커밋은 검사와 증거만 고쳤다. 이미지(`*.png`)와 호스트 대화 기록(`real/agent-transcript.jsonl`)은 커밋하지 않고 디스크에 둔다.

## 끝난 기준

| 기준 | 결과 | 파일 |
|---|---|---|
| 1. CI 다섯 명령 | 통과. 마지막 커밋에서 다섯 모두 종료 코드 0 | `unit.txt` |
| 2. `check-legend` | 통과(12개). 구현 전 10개 중 9개 실패를 먼저 봤다. 뒤에 에이전트 쓰기와 복제·복원·불러오기 경우를 더했다 | `check-legend-before.txt`, `unit.txt` |
| 3. 실제 탭 검사 셋 | 통과 | `tests/browser/legend.spec.mjs`, `unit.txt` |
| 4. 실제 호스트 확인 | 통과. 배지를 지운 뒤 범례에서 `RISK`만 빠졌다. `after.png`의 라벨 빠짐은 기존 탭 버그다(아래) | `real/` |
| 5. 성능 | 못 함. 두 탐침 모두 main의 최댓값을 넘는다 | `perf-*.jsonl` |
| 6. 증거 | 이 폴더 | |
| 7. 커밋 | 아래 | |

## 커밋

- `387ec7f`: `src/core/legend.ts`. 표시의 표, 찾기, 범례 줄의 배치와 계획.
- `931f12d`: 캔버스 서버가 모든 쓰기와 동기화 뒤 범례를 맞춘다(`fitDerived`). 리비전, 겹침 알림, `describe_scene`에서 범례를 뺀다. `check-legend`와 `package.json`.
- `45d68f5`: `docs/canvas-guide.md:39`와 `plugin/skills/archdraw/SKILL.md:183`을 "범례는 캔버스가 붙인다. 그리지 않는다"로 고쳤다.
- `2499beb`: 실제 탭 검사 `tests/browser/legend.spec.mjs`.
- `174e990`: `check-legend`에 "이전 탭이 박스 높이만 바꿔 보내 범례만 움직인 동기화" 단계를 더했다. 변형 시험 2를 처음엔 잡지 못했다.
- 그 뒤: 증거 커밋, 그리고 `check-legend`에 에이전트 쓰기(지우기, 라벨 고치기, 박스 옮기기)와 복제·복원·불러오기 경우를 더한 커밋.

## 실제 확인 (`real/`)

`real-check.mjs`를 `2499beb` 빌드로 돌렸다. 캔버스 세션(`4f79b5`)과 헤드리스 Chromium 탭을 연 뒤 `ARCHDRAW_BIN=<worktree>/dist/bin.js`로 Claude Code(`claude -p --model opus`)에 `real/prompt.txt`를 줬다. 호스트가 끝나면 스크립트가 사용자 대신 탭에서 `RISK` 배지를 지운다. 배지는 그것이 가리키는 박스와 묶여 있어서, 묶음을 풀고(Cmd+Shift+G) 배지만 골라 지웠다.

| 단계 | 범례 칸 | 범례 요소 | 줄의 y / 그림 아래 끝 | 모두 잠김 |
|---|---|---|---|---|
| 에이전트가 그린 뒤, 탭 동기화 한 번 | added, changed, removed, unknown:, check the code(`RISK`), proposed | 13 | 440 / 400 | 예 |
| 탭에서 배지를 지운 뒤 | added, changed, removed, unknown:, proposed | 11 | 440 / 400 | 예 |

- 호스트는 범례를 그리지 않았다(`result.json`의 `agentDrewLegend: false`). 호스트가 읽은 스킬은 설치된 플러그인 사본이라 옛 문장 그대로다. 서버의 MCP 지침과 `guide://canvas`는 이 브랜치의 것이다.
- 그림: `real/before.png`, `real/after.png`(frame 내보내기), `real/tab-1-agent.png`, `real/tab-2-deleted.png`(탭 화면).
- `after.png`에는 화살표 라벨 둘(`결제 요청 NEW`, `결제 요청 REMOVED`)이 빠져 있다. 탭 화면(`tab-2-deleted.png`)에는 있다. 원인은 아래 "찾은 한계"의 첫 줄(기존 탭 버그)이다. 범례 모양은 `before.png`나 탭 화면으로 본다.

## 성능

탐침은 `probe.mjs`다. 스냅샷 `session31-q12-steps-v1`(2731개)을 동기화로 싣고, 저장소를 읽어 다시 한 번 동기화해 탭이 한 번 돌려준 상태를 만든 뒤 잰다. `update`는 `update_element`가 보내는 `PUT /api/elements/:id`(frame `n_a`의 첫 박스를 10 px 왕복)이고, `sync`는 읽어 온 장면의 `POST /api/elements/sync`다. 브랜치의 장면에는 범례 요소 102개가 들어 있다(그림 37개 중 34개에 표시가 있다). 측정은 한 번에 하나씩 돌렸다.

| | main(2731개) 다섯 번의 중앙값 | main 최댓값 | 브랜치(2833개) 다섯 번 | 브랜치 중앙값 | 판정 |
|---|---|---|---|---|---|
| `update` | 1.29, 1.30, 1.30, 1.30, 1.33 ms | 1.33 | 1.41, 1.41, 1.41, 1.44, 1.44 ms | 1.41 | 실패 |
| `sync` | 6.97, 6.99, 7.03, 7.07, 7.07 ms | 7.07 | 7.81, 7.82, 7.87, 7.87, 7.98 ms | 7.87 | 실패 |

나눈 원인. main 빌드에 브랜치의 장면(범례 요소를 보통 요소로 담은 2833개)을 줘서 다섯 번씩 쟀다(`perf-main-legend-scene.jsonl`). `update` 1.33~1.37 ms(중앙값 1.35), `sync` 7.40~7.59 ms(중앙값 7.45)다. 계산을 0으로 줄여도 요소가 늘어난 몫만으로 두 기준을 모두 넘는다.

| | main, 2731개 | main, 2833개 | 브랜치 | 요소 수의 몫 | 범례 계산의 몫 |
|---|---|---|---|---|---|
| `update` | 1.30 | 1.35 | 1.41 | +0.05 ms | +0.06 ms |
| `sync` | 7.03 | 7.45 | 7.87 | +0.42 ms | +0.42 ms |

- 계산을 줄인 것. 에이전트의 쓰기는 그 쓰기가 건드린 그림의 범례만 맞춘다(`fitDerived(scope)`). 장면 전체를 한 번 훑는 데 0.26 ms, 그림 하나는 0.05 ms다(단위 측정). 잰 글자의 높이는 너비를 재지 않고 줄 수로 낸다.
- 동기화는 장면 전체를 맞춘다. 탭이 무엇이든 바꿨을 수 있어서다. 서버 프로파일에서 동기화 한 번에 범례가 약 0.34 ms였다.

## 변형 시험 (`gates.sh`, `gates.txt`)

빌드 사본에서 방어 하나씩 빼고 검사를 돌렸다.

| 뺀 방어 | 실패한 검사 |
|---|---|
| 1. 범례가 자기 요소를 표시로 읽는다 | `check-legend` 9개 |
| 2. 범례 요소를 그림 투영(리비전)에 남긴다 | `check-legend` "not the user's change" 1개(`174e990`부터) |
| 3. 겹침 검사가 범례 요소를 읽는다 | 없음. 지금 배치는 알림을 내지 않는다 |
| 4. `describe_scene`이 범례를 보인다 | `check-legend` 1개 |
| 5. 동기화가 범례를 맞추지 않는다 | `check-legend` 5개 |
| 6. 맞춤이 탭이 다시 잰 글자 너비를 비교한다 | 실제 탭 검사 셋째(`Received + 4`) |
| 7. 범위를 준 맞춤이, 다른 그림이 이름 붙인 범례 조각을 그 frame에 둔 채로 둔다 | `check-legend` "duplicate, restore and import" 1개 |

## 정해 둔 모양과 달라진 것

- 에이전트의 쓰기는 그 쓰기가 건드린 그림의 범례만 맞춘다(`fitDerived(scope)`). 동기화는 모든 그림을 맞춘다. 성능 때문이다. 범위를 주지 않으면 모든 그림이 기본값이다.
- `unknown:`, `example:`, `no test:`, `proposed`의 견본은 도형이나 선이 아니고 그 글자 자체(잉크색 text 요소)다. 글자 표시라서 도형 견본이 없다.
- `src/core/frames.ts`는 고치지 않았다. frame을 늘리는 데 `fitFrame`을 frame의 사본에 써서 새 크기를 얻는다.
- `writeUpdate`는 화살표를 다시 그리고 frame을 늘린 뒤에 맞춘다(전에는 부품만 그 앞에서 맞췄다). 범례가 그 쓰기 뒤의 그림 아래에 오게 하려는 것이다. 방송 순서(요소, 맞춘 것, 화살표, frame)는 그대로다.
- 범례 글자는 영어다. 화살표의 뜻 한 줄은 없다.

## 찾은 한계

- 기존 탭 버그. 탭이 서버 변경 메시지를 하나 받을 때마다 장면을 다시 만들고, 그때마다 화살표 라벨의 좌표가 같은 양만큼 밀린다(이 그림에서 메시지 하나에 (-62, -19)). 화면에는 바른 자리에 보이지만 frame 내보내기는 밀린 좌표를 쓰고, 탭의 다음 동기화가 밀린 좌표를 서버 저장소에 넣는다. main에서도 에이전트 쓰기 3번(1.5초 간격)이면 같은 양이 밀린다(`label-drift/output.txt`). 서버 쪽에서는 고칠 수 없다.
  - 범례는 이 메시지를 늘린다. 범례 조각 하나마다 메시지 하나를 보내서, 칸 하나가 빠지거나 더해지면 그 뒤 칸들이 모두 움직이며 칸마다 둘씩 나간다. 실제 확인의 그림에서 배지를 지우자 9개가 나갔다(`label-drift/output.txt` 첫 절). 같은 그림에서 CHANGED 박스를 지우면 그 칸의 조각 둘이 지워지고 뒤의 네 칸이 움직여 10개가 나간다(`legend.ts`의 배치로 셈, 실행하지 않음).
  - 실제 확인에서 9개가 나간 경로. 묶음을 풀자(Cmd+Shift+G) 탭이 잠긴 범례 조각 13개 중 9개의 `frameId`를 `null`로 바꿔 보냈고, 서버가 그것을 frame에 되돌리며 방송했다. Excalidraw의 `getElementsInResizingFrame`이 frame 안 요소를 다시 고르는 것은 소스로 봤다. 잠긴 요소가 왜 빠지는지와 4개는 왜 남았는지는 확인하지 않았다(미확인). main에서 잠긴 박스 하나도 묶음을 풀자 frame을 잃었다. 부품의 잠긴 선도 같을 수 있다(미확인).
  - 덜 하는 방법(하지 않음). 한 번의 맞춤이 바꾼 범례 조각을 메시지 하나(`elements_batch_created`, 탭은 id로 합친다)로 보내면 범례 변경 하나가 미는 양이 한 번으로 준다.
- frame은 줄지 않는다. 표시를 모두 지워 범례가 없어져도 frame은 범례만큼 늘어난 채 남는다.
- `userChangedIds`를 보내지 않는 이전 탭에서, 서버가 범례 때문에 frame을 늘린 동기화는 사용자 수정으로 센다. 지금 탭은 늘 `userChangedIds`를 보낸다.
- 에이전트의 쓰기는 그 쓰기가 건드린 그림(쓴 요소, 따라 움직인 요소와 화살표, 늘어난 frame의 그림)의 범례만 맞춘다. 범위가 빠뜨린 그림이 있으면 다음 동기화가 맞춘다. 빠뜨리는 경우는 찾지 못했다.
- 범례 글자는 영어다(`added`, `async`, `see label`, `check the code` 등). 대화 언어를 서버가 알 수 없어서다. 사용자 승인 전이다.
- 화살표의 뜻 한 줄(notation.md 4.4, canvas-guide의 "The legend says it in one line")은 범례에 없다. 서버는 그림 종류를 모른다.
- 배지는 박스의 라벨이 정확히 `RISK · A` 꼴일 때만, `example:`과 `proposed`는 자유 글자에서만 찾는다.
- 아직 범례를 그리라고 읽힐 수 있는 줄(이번에 고치지 않음): `docs/canvas-guide.md` 63, 83, 203, 277~283("Legend" 절), 359. `plugin/skills/archdraw/SKILL.md` 289("a legend").
