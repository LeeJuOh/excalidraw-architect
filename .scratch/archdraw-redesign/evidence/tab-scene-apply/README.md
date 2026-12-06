# 탭이 장면을 다시 만들 때 나는 버그 둘 (가, 나)

브랜치 `fix/tab-scene-apply`의 기록이다. 기준은 `origin/main` `5ffc899`다. 두 버그는 작업 07 리뷰(`feat/legend`의 `evidence/07/review.md`, 원인 "가"와 "나")에서 드러났고 `origin/main`에도 있다. 이미지(`*.png`)는 커밋하지 않는다.

## 커밋

- `cc3e3af`: 버그 가. `frontend/src/utils/scene.ts`, `tests/browser/label-position.spec.mjs`.
- `493dfb8`: 버그 나. `frontend/src/App.tsx`, `frontend/src/utils/scene.ts`, `tests/browser/select-all-delete.spec.mjs`.
- 2차 검토 수정(아래 "2차 검토 수정"): `38d80dd`(가의 검사), `9d5553c`(가의 고침), `df40d91`(나의 검사), `18bc104`(나의 고침).

## 버그 가. 화살표 라벨과 가운데 맞춤 글자가 서버 메시지마다 밀린다

- 원인. 탭은 서버 메시지마다 장면 전체를 `prepareServerScene`으로 다시 만든다. 이때 이미 놓인 글자도 Excalidraw의 `convertToExcalidrawElements`에 다시 넣는다. 이 변환은 글자를 다시 재고, x, y를 맞춤 기준점(가운데 맞춤이면 가운데)으로 읽어 크기의 절반을 뺀다. 놓인 글자의 x, y는 왼쪽 위다. 박스 라벨만 `recenterBoundShapeTextElements`가 되돌린다. 그래서 화살표 라벨과 사용자가 가운데로 맞춘 글자가 메시지 하나, 새로 고침 한 번마다 밀린다.
- 고친 법. 크기가 있는(이미 놓인) 글자는 변환에 맞춤 기준점을 넘긴다(`atAlignmentPoint`). 바뀌지 않은 글자는 같은 자리로 돌아오고, 에이전트가 고친 글자는 다시 재어 같은 가운데에 놓인다.
- 비교. 같은 두 검사를 네 빌드에서 돌렸다.
  - `label-before.txt`: `origin/main`. 쓰기 세 번 뒤 화살표 라벨 (-158.4, -56.7), 가운데 글자 (-147.2, 0.0). 새로 고침 뒤 더 밀린다.
  - `label-reviewer-patch.txt`: 검토자의 `label-drift.patch`(변환 뒤 화살표 라벨의 x, y를 되돌린다). 화살표 라벨은 0이다. 가운데 글자는 그대로 밀리고, 고친 화살표 라벨의 가운데가 37.8 px 옮겨진다.
  - `label-skip-laid-out.txt`: 크기가 있는 글자를 변환하지 않는 방식. 밀림은 0이다. 그러나 에이전트가 고친 화살표 라벨을 다시 재지 않는다(너비 105.6 그대로). 크기가 있다고 글자가 그 크기에 맞는 것은 아니다. 서버는 라벨(묶인 글자)의 글이 바뀌어도 크기를 지우지 않는다(`src/server.ts:540`의 `!updatedElement.containerId`). 자유 글자는 서버가 크기를 지우지만, 탭의 병합 `{ ...element, ...incoming }`이 탭의 옛 크기를 남긴다. 자유 글자 쪽은 따로 돌린 확인에서 봤다(제목 너비가 98.2에 머물렀다. 그 출력은 남기지 않았다).
  - `label-after.txt`: 고른 고침. 두 검사 모두 통과한다. `atAlignmentPoint`의 계산은 Excalidraw 0.18.1의 `getTextElementPositionOffsets`(dist `chunk-4FTI6OG3.js:15119`)와 같다. `right` 맞춤은 실행으로 확인하지 않았다.
- 한계. 내보내기 SVG 검사는 `origin/main`에서도 통과한다(쓰기 세 번으로는 라벨이 frame 밖으로 나가지 않는다). `origin/main`에서 실패하는 것은 좌표 검사다. 에이전트가 가운데 맞춤 자유 글자의 글을 고친 뒤 동기화 전에 탭을 새로 고치면, 그 글자는 크기 없이 오므로 여전히 크기의 절반만큼 밀린다고 코드에서 읽었다(실행으로 확인하지 않음). `origin/main`도 같다. 2차 검토 수정의 `9d5553c`가 이 경우를 고쳤다(Gemini `B3` `shift=0.0`, 레포 검사 `rewrite back, reload, then sync`).

## 버그 나. 전체 선택 뒤 Delete를 누르면 다음 서버 메시지에 동기화가 멈춘다

- 처음 틀리는 곳은 탭이다(`select-all-before.txt`의 첫 두 줄). Excalidraw 0.18.1의 `deleteSelectedElements`는 선택된 frame과 그 안의 선택된 요소를 만나면 frame만 지운다. 박스와 화살표는 두 번째 Delete를 위해 선택된 채 남고, `frameId`는 지운 frame을 그대로 가리킨다. 탭은 지운 요소를 빼고 동기화하면서 이 `frameId`를 그대로 보낸다. 서버는 받은 대로 저장한다. 다음 서버 메시지에서 탭은 자기 장면을 같은 방식으로 꺼내 다시 만들고, `restoreElements`가 없는 frame의 `frameId`를 지운다. `assertScenePreserved`가 이를 `Scene restore changed frame membership`로 막고 동기화를 멈춘다.
- 박스 라벨이 첫 Delete에 지워지는 것은 탭의 라벨 `frameId`가 비어 있기 때문이다(`withLabelFrameIds`의 주석). 이 작업에서는 고치지 않았다.
- 고친 법. 탭이 동기화나 병합을 위해 자기 장면을 꺼내는 두 곳에서 `withoutDeletedFrames`를 쓴다. 지운 요소를 빼고, 남은 frame에 없는 `frameId`를 비운다. 탭의 장면 자체는 고치지 않는다.
- 비교. `undo-compare.txt`(`undo-probe.spec.mjs`를 `tests/browser/`에 복사해 돌린 출력).
  - 에이전트 쓰기 없이 Delete 뒤 Undo: `origin/main`과 고른 고침 모두 frame과 박스, 라벨이 frame 안으로 돌아온다.
  - 탭의 장면을 Delete 직후 다시 쓰는 방식: frame이 빈 채로 돌아온다(`billing:- orders:-`). 다시 쓰기가 Undo 기록 밖이기 때문이다. 그래서 고르지 않았다.
  - Delete, 에이전트 쓰기, Undo: `origin/main`은 동기화가 멈춘다. 고른 고침은 동기화가 이어지고 frame과 라벨이 돌아오지만, 박스는 frame 밖에 남는다. 2차 검토 수정의 `18bc104`가 고쳤다.
- `select-all-after.txt`: 고친 뒤. 두 번째 검사(Delete 뒤 Undo)는 `origin/main`에서도 통과하는 회귀 방지 검사다. `select-all-before.txt`는 그 검사를 더하기 전에 돌렸다.
- 한계. 첫 Delete가 박스 라벨도 지우고, Delete 한 번으로 박스가 지워지지 않는 것은 그대로다(Excalidraw의 동작이다. 바꿀지는 정하지 않았다).

## 2차 검토 수정 (12-06)

작업 07의 2차 검토(Fable, Gemini, `feat/legend` `1aa8c97`)가 이 브랜치의 결함 둘을 찾았다. 둘 다 `c7dcbdd`에서 먼저 실행으로 확인했다. 검토자의 재현은 이 worktree의 `.scratch/review-07-r2/`(Fable)와 `.scratch/review-round2/`(Gemini)에 복사해 돌렸고 커밋하지 않는다. 출력은 `r2/`에 있다.

### 가-2. 동기화 전 에이전트 쓰기 뒤 가운데·오른쪽 맞춤 글자가 옆으로 옮겨진다

- 확인한 원인. 서버는 크기가 없는 글자를 x, y가 맞춤 기준점인 채로 갖는다(에이전트가 `x: 500, textAlign: 'center'`로 만든 글자). 탭의 병합 `{ ...element, ...incoming }`이 서버의 x에 탭이 잰 크기를 붙이고, `atAlignmentPoint`가 크기가 있으니 x를 왼쪽 위로 읽어 너비의 절반을 더 민다. 처음 틀리는 곳은 이 병합이다. 또 서버는 자유 글자의 글이 바뀌면 크기를 지우지만(`src/server.ts`의 `writeUpdate`) x, y는 옛 글자의 왼쪽 위로 둔다. 크기 없는 x, y의 뜻이 둘이 된다.
- `c7dcbdd`에서 본 것(`r2/fable-r2b-c7dcbdd.txt`, `r2/gemini-c7dcbdd.txt`): Fable `r2b -g recolours` `moved the title by 49.1 px`, Gemini `B1b ... (shift=49.1)`, `B1a mtitle ... center=(537.1, 253.5)`, `B2 ... (shift=85.0)`, `B3 ... (shift=-49.1)`, `E7 ... shift=-137.2`.
- 고친 법(`9d5553c`). 탭은 서버가 크기 없이 보낸 글자를 합칠 때 탭의 크기를 버린다(`mergeServerElement`). 서버는 글이 바뀐 자유 글자의 크기를 지울 때 x, y를 맞춤 기준점으로 옮긴다(본문이 정한 축은 두고). 그래서 서버의 크기 없는 x, y는 늘 맞춤 기준점이다.
- 비교. 탭 쪽만 고치면(`r2/a-alt-tab-only.txt`) 기존 검사 `the agent rewrites the arrow label and the centred text`가 `centredText's centre moved by (-49.1, 0.0)`로 깨진다. 서버가 옛 왼쪽 위를 크기 없이 보내서다. 그래서 둘 다 고쳤다.
- 검사(`38d80dd`, 고치기 전 커밋). `tests/browser/label-position.spec.mjs`의 둘.
  - `the agent recolours texts and moves their frame before the tab syncs: each stays at the point the agent gave`. 고치기 전(`r2/a-check-before.txt`): `title centre x 569.1, want 520`, `right end x 910.6, want 820`, `middle centre y 253.5, want 240`. 고친 뒤(`r2/a-check-after.txt`): 넷 모두 `520.0`, `820.0`, `520.0`, `240.0`.
  - `the agent rewrites a centred text and recolours it before the tab syncs: it keeps its centre, and through a reload`. 고치기 전: `centre moved by 85.0`, `centre moved by -49.1`. 고친 뒤: 둘 다 `0.0`.
- 검토자 명령, 고친 뒤(`r2/a-fable-r2b-after.txt`, `r2/a-fable-reach-after.txt`, `r2/a-gemini-after.txt`): `the recolour moved the title by 0.0 px`, `reach.mjs` 두 경우 `the centre moved by 0.0 px`, `B1a` 셋 `center=500.0`, `right=800.0`, `center=(500.0, 240.0)`, `B1b (shift=0.0)`, `B2 (shift=0.0)`, `B3 (shift=0.0)`, `E7 shift=0.0`.
- 한계. 서버의 `elementBounds`와 내보내기는 크기 없는 글자의 x를 왼쪽 끝으로 읽는다. 에이전트가 만든 가운데 맞춤 글자는 전에도 그랬고, 이제 글을 고친 뒤 탭이 동기화하기 전의 글자도 그렇다. 탭이 동기화하면 크기가 생긴다.

### 나-2. 전체 선택, Delete, 에이전트 쓰기, Undo 뒤 박스가 frame 밖에 남는다

- 확인한 원인. 탭이 서버 메시지마다 장면을 다시 만들 때 `withoutDeletedFrames`로 꺼내 지운 frame의 자식의 `frameId`를 비우고, 그 장면을 `updateScene`으로 넣는다. Undo 기록 밖이다. Undo는 frame과 라벨을 되살리지만 Delete가 바꾸지 않은 박스의 `frameId`는 건드리지 않아 `null`로 남는다. 처음 틀리는 곳은 병합이 탭 자신의 장면을 바꾸는 이 단계다.
- `c7dcbdd`에서 본 것(`r2/undo-probe-c7dcbdd.txt`, 위 `undo-probe.spec.mjs`): `after Undo server: billing:- f:- later:- orders:- paid:- ...`.
- 고친 법(`18bc104`). 서버 메시지로 다시 만드는 장면에 탭의 지운 frame을 남긴다(`withDeletedFrames`). 자식은 Excalidraw가 둔 대로 그 frame을 가리킨다. 동기화만 `withoutDeletedFrames`로 frame을 빼고 `frameId`를 비운다. `assertScenePreserved`는 지운 frame도 frame으로 센다. 탭이 지운 frame을 서버가 보내면 서버의 것으로 되살린다(전과 같다).
- 검사(`df40d91`, 고치기 전 커밋). `tests/browser/select-all-delete.spec.mjs`의 `the user selects all, presses Delete, the agent draws a new box, then Undo: the frame comes back holding its boxes and arrow`. 고치기 전(`r2/b-check-before.txt`): `orders(rectangle, frameId null) ... billing(rectangle, frameId null) ... paid(arrow, frameId null)`, `Expected: "f" Received: null`. 고친 뒤(`r2/b-check-after.txt`): `orders(rectangle, frameId f) ... billing(rectangle, frameId f) ... paid(arrow, frameId f)`, `later(rectangle, frameId null)`.
- 같은 고침이 덮은 것(`r2/b-gemini-after.txt`). `c7dcbdd`과 `origin/main`에서 동기화가 멈추던 Gemini `B5a`, `B5b`, `B16`이 `alertCount=0 syncDisabled=false errors=[]`다. Fable `r2b`의 "Delete again" 넷도 통과한다(`r2/b-fable-r2b-after.txt`). 같은 파일의 `marked` Undo 둘과 `within 300 ms`가 실패하는 것은 범례 검사(`legend after Undo: []`)뿐이다. 이 브랜치에는 범례가 없다. 박스는 셋 다 `frame f`다.
- 한계. Delete 뒤 에이전트가 그 박스 자체를 고치면 서버의 박스는 `frameId: null`이다. 그 뒤 Undo가 그 박스를 frame에 되돌리는지는 돌려 보지 않았다.

### CI 다섯 명령 (`18bc104`)

다섯 모두 종료 코드 0이다(`r2/ci-summary.txt`, Playwright 84 passed). 출력은 `r2/ci-*.txt`다.

## 검토자의 재현 스크립트

`reviewer-specs-after.txt`: 검토자의 `drift.spec.mjs`(쓰기 1+2+3번)와 `select-all.spec.mjs`(남은 박스에 에이전트 PUT, 즉 `element_updated` 경로)를 마지막 빌드에서 돌린 출력이다. 다섯 모두 통과한다. 스크립트는 검토자의 worktree(`t3-3fa14f15…/.scratch/review-07/`)에 있고 여기에는 복사하지 않았다.

## CI 다섯 명령

`ci-summary.txt`에 종료 코드가 있다. 다섯 모두 0이다. 출력은 `ci-type-check.txt`, `ci-type-check-frontend.txt`, `ci-build.txt`, `ci-npm-test.txt`, `ci-playwright.txt`(81 passed)다.
