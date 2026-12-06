# 탭이 장면을 다시 만들 때 나는 버그 둘 (가, 나)

브랜치 `fix/tab-scene-apply`의 기록이다. 기준은 `origin/main` `5ffc899`다. 두 버그는 작업 07 리뷰(`feat/legend`의 `evidence/07/review.md`, 원인 "가"와 "나")에서 드러났고 `origin/main`에도 있다. 이미지(`*.png`)는 커밋하지 않는다.

## 커밋

- `cc3e3af`: 버그 가. `frontend/src/utils/scene.ts`, `tests/browser/label-position.spec.mjs`.
- `493dfb8`: 버그 나. `frontend/src/App.tsx`, `frontend/src/utils/scene.ts`, `tests/browser/select-all-delete.spec.mjs`.

## 버그 가. 화살표 라벨과 가운데 맞춤 글자가 서버 메시지마다 밀린다

- 원인. 탭은 서버 메시지마다 장면 전체를 `prepareServerScene`으로 다시 만든다. 이때 이미 놓인 글자도 Excalidraw의 `convertToExcalidrawElements`에 다시 넣는다. 이 변환은 글자를 다시 재고, x, y를 맞춤 기준점(가운데 맞춤이면 가운데)으로 읽어 크기의 절반을 뺀다. 놓인 글자의 x, y는 왼쪽 위다. 박스 라벨만 `recenterBoundShapeTextElements`가 되돌린다. 그래서 화살표 라벨과 사용자가 가운데로 맞춘 글자가 메시지 하나, 새로 고침 한 번마다 밀린다.
- 고친 법. 크기가 있는(이미 놓인) 글자는 변환에 맞춤 기준점을 넘긴다(`atAlignmentPoint`). 바뀌지 않은 글자는 같은 자리로 돌아오고, 에이전트가 고친 글자는 다시 재어 같은 가운데에 놓인다.
- 비교. 같은 두 검사를 네 빌드에서 돌렸다.
  - `label-before.txt`: `origin/main`. 쓰기 세 번 뒤 화살표 라벨 (-158.4, -56.7), 가운데 글자 (-147.2, 0.0). 새로 고침 뒤 더 밀린다.
  - `label-reviewer-patch.txt`: 검토자의 `label-drift.patch`(변환 뒤 화살표 라벨의 x, y를 되돌린다). 화살표 라벨은 0이다. 가운데 글자는 그대로 밀리고, 고친 화살표 라벨의 가운데가 37.8 px 옮겨진다.
  - `label-skip-laid-out.txt`: 크기가 있는 글자를 변환하지 않는 방식. 밀림은 0이다. 그러나 에이전트가 고친 화살표 라벨을 다시 재지 않는다(너비 105.6 그대로). 크기가 있다고 글자가 그 크기에 맞는 것은 아니다. 서버는 라벨(묶인 글자)의 글이 바뀌어도 크기를 지우지 않는다(`src/server.ts:540`의 `!updatedElement.containerId`). 자유 글자는 서버가 크기를 지우지만, 탭의 병합 `{ ...element, ...incoming }`이 탭의 옛 크기를 남긴다. 자유 글자 쪽은 따로 돌린 확인에서 봤다(제목 너비가 98.2에 머물렀다. 그 출력은 남기지 않았다).
  - `label-after.txt`: 고른 고침. 두 검사 모두 통과한다. `atAlignmentPoint`의 계산은 Excalidraw 0.18.1의 `getTextElementPositionOffsets`(dist `chunk-4FTI6OG3.js:15119`)와 같다. `right` 맞춤은 실행으로 확인하지 않았다.
- 한계. 내보내기 SVG 검사는 `origin/main`에서도 통과한다(쓰기 세 번으로는 라벨이 frame 밖으로 나가지 않는다). `origin/main`에서 실패하는 것은 좌표 검사다. 에이전트가 가운데 맞춤 자유 글자의 글을 고친 뒤 동기화 전에 탭을 새로 고치면, 그 글자는 크기 없이 오므로 여전히 크기의 절반만큼 밀린다고 코드에서 읽었다(실행으로 확인하지 않음). `origin/main`도 같다.

## 버그 나. 전체 선택 뒤 Delete를 누르면 다음 서버 메시지에 동기화가 멈춘다

- 처음 틀리는 곳은 탭이다(`select-all-before.txt`의 첫 두 줄). Excalidraw 0.18.1의 `deleteSelectedElements`는 선택된 frame과 그 안의 선택된 요소를 만나면 frame만 지운다. 박스와 화살표는 두 번째 Delete를 위해 선택된 채 남고, `frameId`는 지운 frame을 그대로 가리킨다. 탭은 지운 요소를 빼고 동기화하면서 이 `frameId`를 그대로 보낸다. 서버는 받은 대로 저장한다. 다음 서버 메시지에서 탭은 자기 장면을 같은 방식으로 꺼내 다시 만들고, `restoreElements`가 없는 frame의 `frameId`를 지운다. `assertScenePreserved`가 이를 `Scene restore changed frame membership`로 막고 동기화를 멈춘다.
- 박스 라벨이 첫 Delete에 지워지는 것은 탭의 라벨 `frameId`가 비어 있기 때문이다(`withLabelFrameIds`의 주석). 이 작업에서는 고치지 않았다.
- 고친 법. 탭이 동기화나 병합을 위해 자기 장면을 꺼내는 두 곳에서 `withoutDeletedFrames`를 쓴다. 지운 요소를 빼고, 남은 frame에 없는 `frameId`를 비운다. 탭의 장면 자체는 고치지 않는다.
- 비교. `undo-compare.txt`(`undo-probe.spec.mjs`를 `tests/browser/`에 복사해 돌린 출력).
  - 에이전트 쓰기 없이 Delete 뒤 Undo: `origin/main`과 고른 고침 모두 frame과 박스, 라벨이 frame 안으로 돌아온다.
  - 탭의 장면을 Delete 직후 다시 쓰는 방식: frame이 빈 채로 돌아온다(`billing:- orders:-`). 다시 쓰기가 Undo 기록 밖이기 때문이다. 그래서 고르지 않았다.
  - Delete, 에이전트 쓰기, Undo: `origin/main`은 동기화가 멈춘다. 고른 고침은 동기화가 이어지고 frame과 라벨이 돌아오지만, 박스는 frame 밖에 남는다.
- `select-all-after.txt`: 고친 뒤. 두 번째 검사(Delete 뒤 Undo)는 `origin/main`에서도 통과하는 회귀 방지 검사다. `select-all-before.txt`는 그 검사를 더하기 전에 돌렸다.
- 한계. Delete, 에이전트 쓰기, Undo 순서면 박스가 frame 밖에 남는다. 첫 Delete가 박스 라벨도 지우고, Delete 한 번으로 박스가 지워지지 않는 것은 그대로다(Excalidraw의 동작이다. 바꿀지는 정하지 않았다).

## 검토자의 재현 스크립트

`reviewer-specs-after.txt`: 검토자의 `drift.spec.mjs`(쓰기 1+2+3번)와 `select-all.spec.mjs`(남은 박스에 에이전트 PUT, 즉 `element_updated` 경로)를 마지막 빌드에서 돌린 출력이다. 다섯 모두 통과한다. 스크립트는 검토자의 worktree(`t3-3fa14f15…/.scratch/review-07/`)에 있고 여기에는 복사하지 않았다.

## CI 다섯 명령

`ci-summary.txt`에 종료 코드가 있다. 다섯 모두 0이다. 출력은 `ci-type-check.txt`, `ci-type-check-frontend.txt`, `ci-build.txt`, `ci-npm-test.txt`, `ci-playwright.txt`(81 passed)다.
