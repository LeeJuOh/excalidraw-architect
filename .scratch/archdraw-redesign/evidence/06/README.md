# PR 06 증거 (main 위로 다시 올린 뒤)

PR #10(원통과 큐 부품)을 main `325f0a8` 위로 다시 올린 브랜치 `feat/parts-rebased`의 기록이다. 아래 절들은 검토 전 코드의 마지막 커밋 `86a7579`의 기록이다. "실제"와 "그림" 절만 `8429264`의 기록이다. 검토가 찾은 결함을 고친 뒤 코드의 마지막 커밋은 `8429264`이고, 그 기록은 `review.md`에 있다. 옛 브랜치 `feat/parts`(`df5fe10`)는 그대로 두었다. 이미지(`*.png`)는 커밋하지 않는다.

- `gates.txt`: 게이트마다 고치기 전과 뒤, 또는 막는 쪽을 뺀 변형의 실행 출력.
- `unit.txt`: CI 순서의 다섯 명령. 모두 종료 코드 0.
- `real/`: 실제 확인(`real-check.mjs`)의 지시, 호스트의 도구 응답, 단계별 결과.
- `perf-plan.txt`: `probe-plan.mjs`의 출력.
- `review.md`: 머지 전 검토가 찾은 결함(원인 A~E)과 고친 커밋, 남은 한계. `unit.txt`는 코드의 마지막 커밋 `8429264`의 실행이다.

## 커밋

- `0ef984a`, `7dfc81a`, `17cf4d7`, `de8f4f5`: PR #10의 코드 커밋 넷(`d6e4ff2`, `b1bc685`, `6a7fa05`, `8e90382`)을 차례로 다시 올렸다.
- `75f3cab`: 탭의 자동 동기화 검사를 하나로 합쳤다(게이트 4).
- `4ba44dc`: 실제 탭에서 원통과 낡은 쓰기를 확인하는 검사(게이트 1, 게이트 2의 탭 쪽).
- `1bd70fa`: 동기화 경로에서 서버가 선을 먼저 맞추고 그다음 그림을 잰다(게이트 2의 서버 쪽).
- `4e6f513`: 서버 변경의 보류가 대기 중이던 동기화 타이머를 지웠으면, 보류가 끝날 때 그 동기화를 돌려준다(게이트 3).
- `c6f61ce`: `/api/elements/apply`가 만든 요소를 저장한 모양으로 답한다.
- `e3e5fc3`: 동기화 재맞춤 검사가 부품이 없을 때 통과하지 않게 했다.
- `86a7579`: 서버가 부품 몸체를 선이 그리는 색으로 비교한다. 작업 04의 `src/core/drawing-revisions.ts`를 고쳤다.

옛 증거 커밋 `7247c46`, `df5fe10`은 다시 올리지 않았다. 그 스크립트 `real-check.mjs`, `probe-plan.mjs`만 가져와 새 커밋에서 다시 돌렸다. 11개 커밋 모두 `type-check`, `type-check:frontend`, `build`가 통과한다(`gates.txt` 끝).

`4e6f513`, `86a7579`는 이 rebase가 새로 더한 동작이다. 각각 커밋 하나에 고침과 그 검사가 같이 있어서 따로 뺄 수 있다.

## 충돌 해결

- `frontend/src/App.tsx`: main의 `serverNoncesRef`, `userChangedIdsRef`, `ownSyncIdsRef`와 06의 `appliedSceneRef`를 다시 올릴 때는 둘 다 두었다. 그다음 커밋에서 `appliedSceneRef`를 지웠다(아래).
- `package.json`: `test`에 `test:stale-write`와 `test:parts`를 둘 다 둔다.
- `src/core/layout-check.ts`: import를 합쳤다. 장식을 건너뛰는 줄은 main이 고친 `elementModel`에 그대로 있고, 쓰기 범위 검사(`problemsNear`)도 `elementModel`을 거친다.
- `src/server.ts`: main이 `writeUpdate`, `writeDelete`, `writeCreated`로 나눈 함수 안에 06의 `fitParts`와 `broadcastWrite`를 넣었다. 그래서 PUT뿐 아니라 `/api/elements/apply`의 정렬, 분배, 그룹, 잠금, CLI `apply`, `delete`도 선을 다시 맞춘다. 낡은 그림 검사(`refuseStaleWrite`)는 저장 전에, `revisionsAfterWrite`는 선을 맞춘 뒤에 온다.
- `src/core/mcp-dispatch.ts`, `GLOSSARY.md`: 자동 병합이다. 결과를 읽었다. `part` 필드가 `ElementSchema`에 있고, 용어 "부품"이 들어갔다.
- ADR: main은 0013까지다. 06의 `0016`을 그대로 둔다.

## 탭의 자동 동기화 검사 (게이트 4)

두 작업이 같은 경합(서버 장면을 반영한 뒤 React가 늦게 알린 변경을 탭이 사용자 수정처럼 동기화)을 각자 막았다. 04는 서버 변경을 반영하는 동안 동기화를 보류하고, 06은 탭이 스스로 둔 장면과 해시가 같으면 동기화하지 않았다.

- 둘 다 두면 main의 검사 둘이 실패했다. 에이전트 쓰기 뒤 클릭해도 대기 중인 이동을 보내지 않았고, 탭 둘인 경우도 같았다(`Expected: 409, Received: 200`).
- `appliedSceneRef`만 지우면 부하에서 06의 경합 검사가 40번 중 3번 실패했다(`Expected: 1, Received: 2`). 부하가 없으면 40번 모두 통과했다.
- 남긴 검사: `onChange`가 `collectUserChanges`를 부르고 `userChangedIdsRef`가 비어 있으면 돌아간다. 서버가 가진 nonce와 다른 요소도, 아직 보내지 않은 수정도 없다는 뜻이다. 부하에서 `75f3cab` 40번, `86a7579` 120번 모두 통과했다.

## 게이트

| 게이트 | 검사 | 실패한 쪽 | 통과한 쪽 |
|---|---|---|---|
| 1. 탭이 맞춘 선과 서버가 가진 nonce | `stale-write.spec` "a cylinder the user resizes is protected" | 맞춤 전에 표시하는 두 곳을 모두 뺀 변형: `Expected: 409, Received: 200` | 머리. 한 곳만 빼도 통과한다. |
| 2. 에이전트의 크기 변경은 사용자 수정이 아니다 | `stale-write.spec` "an agent resize and recolour ..." | 실패한 변형이 없다. 선 레코드에 위치가 없어서다. | 머리, `de8f4f5` |
| 2. 서버가 다시 맞춘 선 | `check-parts` "a line the server refits after a sync ..." | `afterSync` 다음 `fitParts`: 선이 없고 `userChangedIds`가 없는 동기화 뒤 쓰기가 거절됨 | `1bd70fa` |
| 3. 대기 중인 사용자 수정 | `stale-write.spec` "... reaches the server without another input" | main 0/10, `de8f4f5` 0/10, 고치기 전 머리 0/10 | `4e6f513` 10/10 |
| 3. 사용자가 두고 간 탭 | `stale-write.spec` "with two tabs, an agent write does not make the tab the user left alone ..." | 2차 고침(`cff790c`, 브랜치에서 뺌) 5/5 실패. main과 `1bd70fa`는 5/5 통과 | `4e6f513` 10/10 |
| 5. 서버 쪽 | `check-parts` 세 경우 | 장식 건너뛰기, `part` 필드, describe 거르기를 각각 뺀 변형 | 머리 |
| 더 찾은 것. CLI apply 응답 | `check-parts` "CLI apply answers a new part as stored" | 저장 전 모양 | `c6f61ce` |
| 더 찾은 것. 사용자가 고른 원통 색 | `stale-write.spec` "a cylinder colour the user picks is protected" | `Expected: 409, Received: 200` | `86a7579` |

게이트 3은 세 번 고쳤다.

1. 보류가 끝날 때 `userChangedIdsRef`가 비어 있지 않으면 `scheduleAutoSync`를 불렀다. 0/5로 실패했다. WebSocket 처리기가 첫 렌더의 클로저를 쥐고 있어서 그 안의 `excalidrawAPI` 상태가 null이고, `scheduleAutoSync`가 바로 돌아갔다.
2. `scheduleAutoSync`가 ref로 API를 읽게 했다(`cff790c`). 게이트 3은 통과했지만 탭 둘에서 main보다 나빠졌다. 다른 탭이 동기화하면 이 탭은 서버가 가진 것을 모른다고 보고 다음 서버 변경에서 모든 요소를 모은다. 그래서 사용자가 건드리지 않은 탭이 에이전트 쓰기 직후 옛 장면을 보내 다른 탭의 이동을 되돌렸다.
3. 보류가 대기 중이던 타이머를 지웠을 때만 표시해 두고, 한 쓰기의 마지막 보류가 끝날 때 그 동기화를 돌려준다(`4e6f513`). 세 검사(입력 없음, 클릭 뒤, 사용자가 두고 간 탭)를 10번씩 돌려 모두 통과했다. 2차를 담은 커밋과 그 뒤 커밋은 브랜치에서 빼고 1bd70fa 위에 다시 올렸다.

## 원래 PR #10과 달라진 동작

- 대기 중인 사용자 수정이 있으면 클릭 하나로도 동기화한다. PR #10은 요소가 바뀌지 않은 변경을 모두 무시했다.
- 사용자가 고친 직후 에이전트가 쓰면, 그 수정은 보류가 끝난 뒤 다른 입력 없이 서버로 간다. main도 PR #10도 다음 입력을 기다렸다.
- 바뀐 것이 없는 클릭이나 선택은 동기화하지 않는다. PR #10과 같고 main과 다르다. 그래서 main의 "사용자가 클릭만 한다" 검사는 동기화 없이 통과할 수 있다. 탭 문자 라벨 경우만 세었다(`af244c4` 빌드): main은 클릭 뒤 1번, 이 브랜치는 0번 동기화했다. 그 검사들은 고치지 않았다.
- 서버는 동기화 때 선을 맞춘 뒤 그림을 잰다. 원통 몸체는 선이 그리는 색으로 비교한다.
- main과 달리, 부품이 아닌 요소 하나만 만드는 batch와 apply는 `elements_batch_created` 대신 `element_created`를 보낸다(06의 `broadcastWrite`). 탭은 둘을 같은 경로로 반영한다.

## 실제

`real-check.mjs`를 코드의 마지막 커밋 `8429264`(증거 커밋 `3fcdc44` 위) 빌드로 다시 돌렸다. `real/`의 세 파일이 이 실행이다. 캔버스 세션과 헤드리스 Chromium 탭을 연 뒤 `ARCHDRAW_BIN=<worktree>/dist/bin.js`로 Claude Code(`claude -p --model opus`)에 `real/prompt.txt`를 준다. 호스트가 끝나면 스크립트가 사용자 대신 원통을 오른쪽 아래 핸들로 늘리고(+80, +160), 원통 아래 빈 곳에서 원통 아래쪽 가장자리로 화살표를 긋고, 새로 고친 뒤 탭을 거쳐 PNG를 내보낸다. 세션(`3fbeeb`)은 스크립트가 직접 만들고 끝냈다.

| 단계 | 본체 | 선 | 뚜껑 | 라벨 글자 | 원통에 붙은 화살표 |
|---|---|---|---|---|---|
| 에이전트가 그린 뒤 | 200x80 | 200x80, 잠김 | 16 | 16 | 2 |
| 늘린 뒤 | 280x240 | 280x240 | 16 | 16 | 2 |
| 사용자 화살표 뒤 | 280x240 | 280x240 | 16 | 16 | 3 |
| 새로 고친 뒤 | 280x240 | 280x240 | 16 | 16 | 3 |

- 통과 조건 셋을 모두 넘었다. 뚜껑과 라벨 크기가 그대로다. 에이전트의 화살표 둘(`orderapi → ordersdb`, `ordersdb → billing`)과 사용자의 화살표 하나가 새로 고친 뒤에도 본체에 붙어 있다. PNG(`export.png`, 커밋 안 함)도 탭과 같다.
- 호스트는 `session_attach`, `describe_scene`, `batch_create_elements`, `get_canvas_screenshot`만 불렀다. 원통은 `part: "cylinder"`, 200x80이고 겹침 알림(`layoutProblems`)은 비었다.
- `86a7579` 실행과 같은 모양이 남았다. 늘린 원통의 아래쪽은 frame 경계에서 잘리고, 범례 줄이 원통 라벨 근처를 지난다. 원통 오른쪽과 billing 사이가 50 px로 좁아져 읽기 화살표의 몸통이 그 라벨("주문 읽기 read")에 가려 보이지 않는다. 화살표는 붙어 있다.
- 사용자가 볼 그림은 `shots.mjs`가 만든다(아래 "그림").

## 그림

`shots.mjs <out dir>`가 임시 HOME으로 자기 캔버스 세션을 열고, 서버 HTTP API로 장면을 넣고, 실제 Chromium 탭에서 사용자 동작을 한 뒤 서버의 이미지 내보내기(탭이 그린다)로 PNG를 저장한다. UI 그림(스타일 패널, 다크 탭)은 탭 스크린숏이다. 내보낼 때마다 탭이 가진 장면을 `measured.json`에 적는다. 그림은 `shots/`에 두고 커밋하지 않는다.

- 탭이 둘 열려 있으면 내보내기가 두 탭에 가서 다른 탭의 장면이 나올 수 있다. 스크립트는 한 번에 탭 하나만 캔버스에 둔다. `POST /api/elements/sync`는 탭에 알리지 않으므로 장면을 지울 때는 `DELETE /api/elements/clear`를 쓴다.
- 헤드리스 Chromium의 `deviceScaleFactor: 2` 탭과, 장면을 연 직후의 탭 스크린숏에서는 라벨의 첫 글자와 끝 글자가 잘린다. 부품이 아닌 상자의 라벨도 똑같이 잘려서 이 PR의 결함으로 보지 않았다.

## 성능

`probe-plan.mjs`(탐침 장면, 요소 2731개, 51회): 부품이 없으면 중앙값 0.056 ms, 원통 67개면 0.381 ms다. PR #10 때 0.062, 0.379 ms와 같은 수준이다. 탐침은 `af244c4` 빌드에서 돌렸고, 탐침이 재는 `src/core/parts.ts`는 그 커밋과 `86a7579`에서 같다. `86a7579`가 투영 레코드에 더한 `partColors` 비용은 재지 않았다.

## 확인하지 않은 것

- 회전, 탭 둘에서의 부품(PR #10 때부터 남은 것). 다크 모드는 탭 스크린숏 그림만 있다(`shots/06c-*`). 서버 내보내기는 다크 탭에서도 밝은 PNG를 낸다. 부품의 긴 라벨은 검토 뒤 검사가 생겼다(`review.md`의 원인 A).
- 원통 색 검사는 스타일 패널의 빠른 선 색 단추 하나로만 돌렸다. 채우기 색과 큐의 색은 돌리지 않았다. 실행 취소는 원통 끌기 한 번만 돌렸다.
- 보류가 끝날 때 다른 보류나 탭의 맞춤이 아직 보류 수를 쥐고 있으면, 표시는 남고 그 수정은 다음 보류의 끝이나 다음 입력까지 기다린다(소스로만 봄, 돌리지 않았다).
