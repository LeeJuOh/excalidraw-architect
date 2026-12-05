# PR 04 수정 증거 (12-05 검토 결함 1, 2, 3)

12-05 검토가 실행으로 보인 결함 셋을 고친 기록이다. 재현 스크립트는 검토 에이전트의 worktree에 있는 것을 고치지 않고 이 worktree의 `.scratch/interrogate/`에 복사해 돌렸다(스크립트는 `../..`를 레포로 본다). 경로는 `$TMPDIR/`, `<repo>/`로 바꿔 적었다.

- `before/`: 커밋 `57ce4d7`(수정 전 PR head)의 빌드로 돌린 재현과, 먼저 커밋한 실패 검사(`df7df23`)의 실행이다.
- `after/`: 수정 뒤 빌드로 같은 재현을 돌린 출력이다.
- `experiment/`: 결함 2를 작업 06의 `appliedSceneRef` 방식으로 고칠 수 있는지 본 실험이다.

## 결함 1. 파일로 내보내기를 그림을 읽은 것으로 셌다

- 전. `tools-probe.mjs "export_scene to a file, then"`: `refused: false`, A가 `[140,180]`에서 `[40,180]`으로 되돌아갔다. `repro-export-bypass.mjs`: MCP `writeAfterFileExportRefused:false`, CLI `updateExitCode 0`, `finalAX 40`.
- 수정. 파일로 내보낼 때는 그림 번호를 기억하지 않는다(`src/core/mcp-dispatch.ts`, `src/cli/commands/scene.ts`). 장면 JSON을 응답이나 stdout으로 돌려줄 때만 기억한다.
- 후. `refused: true`, A는 `[140,180]` 그대로다. MCP `writeAfterFileExportRefused:true`, CLI `updateExitCode 1`.
- 검사. `check-stale-write`의 `exportingToAFileIsNotReadingTheDrawing`(MCP, CLI).

## 결함 2. 탭이 스스로 다시 계산한 값을 사용자 수정으로 셌다

### 실험: 작업 06의 `appliedSceneRef`

탭이 스스로 반영한 장면과 같으면 동기화하지 않는 검사를 가져와 돌렸다(`experiment/`).

- 빈 곳 클릭 일곱 경우와 탭 문자가 든 자유 글자는 통과했다(`spec-with-port.txt`).
- 사용자가 그림 X의 박스를 옮기면, 탭이 다시 계산한 그림 Y도 사용자가 고친 것으로 세어져 Y에 대한 쓰기가 거절되었다(같은 파일, 실패 1개). 동기화를 막을 뿐이고, 한 번 동기화하면 모든 그림의 차이를 보내기 때문이다.
- 사용자가 박스를 옮기고 300 ms 뒤에 에이전트가 쓰면, 그 뒤 빈 곳을 눌러도 탭이 동기화하지 않아 이동이 사라졌다(`lost-move-clickafter-port.txt`: 클릭 뒤 동기화 0번, 다음 쓰기가 거절되지 않음). 수정 전 PR head는 그 클릭에 동기화해 다음 쓰기를 거절했다(`lost-move-clickafter-head.txt`). base보다 나빠지므로 이 방식은 쓰지 않았다.

### 수정

탭이 동기화마다 사용자가 바꾼 요소의 id(`userChangedIds`)를 함께 보낸다(`frontend/src/App.tsx`). 탭은 서버가 가진 요소의 `versionNonce`를 기억하고, 그것과 달라진 요소를 사용자가 바꾼 것으로 모은다. 서버 변경을 반영하기 전에 모으므로 아직 동기화하지 않은 수정도 남는다. 동기화가 성공하면 보낸 그대로인 요소만 지운다. 서버는 그 요소가 동기화 전이나 뒤에 속한 그림만 사용자가 고친 것으로 센다(`src/server.ts`, `src/core/drawing-revisions.ts`). 이 필드가 없는 동기화(예전 탭, 다른 클라이언트, 기존 검사의 가짜 탭)는 전처럼 내용이 바뀐 모든 그림을 센다.

- 전. `sweep.mjs`: 탭 문자 라벨, 탭 문자 자유 글자, 화살표가 연결된 자유 글자(y 20 → 64), 복제 뒤 원본 삭제가 거절되었다. `repro-false-positives.mjs`: 마름모(폭 140 → 142), 크기 없는 박스, 빈 라벨, 이미지가 모두 `nextAgentWriteRefused:true`.
- 후. `sweep.mjs` 42개 경우 `0 with a refusal`(`sweep-all.txt`), 추가 경우와 삭제 경우도 거절 0(`sweep-extra.txt`, `sweep-deletes.txt`). `repro-false-positives.mjs` 네 경우 모두 `nextAgentWriteRefused:false`.
- 검사. `tests/browser/stale-write.spec.mjs`: 실패하던 11개(빈 곳 클릭 여덟 경우, Sync 버튼만 누른 경우, 다른 그림을 고친 경우, 탭을 나중에 연 경우)가 통과한다. 거절이 남아야 하는 네 경우(박스 끌기, 라벨만 고치기, 에이전트 쓰기 직후 끌기, 동기화 대기 중 에이전트가 쓴 뒤 클릭)는 전후 모두 통과한다. `check-stale-write`의 `aSyncNamesTheElementsTheUserChanged`(이동, 삭제, 다른 그림으로 옮기기).
- 실제 탭. `tab-check.mjs`가 통과했다(`after/tab-check-result.json`: 1부 쓰기 12번 거절 0, 2부 사용자 수정 뒤 거절 1번, `describe_scene` 뒤 수락).

## 결함 3. 여러 요소를 쓰는 명령이 거절되고도 일부를 썼다

- 전. `partial-align.mjs`: 거절된 `align_elements` 뒤 고치지 않은 그림의 박스 B가 `[1240,80]`에서 `[1240,700]`으로, 거절된 `distribute_elements` 뒤 C가 `[1640,200]`에서 `[1640,390]`으로 옮겨졌다. `repro-partial-write.mjs`: 거절된 `group_elements` 뒤 A에 그룹 id가 붙었고, 거절된 `align_elements` 뒤 A가 x 40에서 580으로 갔고, 거절된 CLI `apply` 뒤 D가 만들어졌다.
- 수정. 여러 요소를 쓰는 명령은 요청 하나(`POST /api/elements/apply`)로 보낸다. 서버는 한 처리 안에서 닿는 그림을 모두 검사한 뒤에야 저장한다(`src/server.ts`). `align_elements`, `distribute_elements`, `group_elements`, `ungroup_elements`, `lock_elements`, `unlock_elements`(`src/core/geometry.ts`), CLI `apply`, `delete`(`src/cli/commands/elements.ts`)가 이 요청을 쓴다. 기존 단일 요소 경로는 같은 함수를 부른다.
- 후. 두 스크립트 모두 거절되고 아무것도 바뀌지 않았다. B는 `[1240,80]`, C는 `[1640,200]`, A는 x 40이고 그룹 id가 없으며, D는 만들어지지 않았다.
- 검사. `check-stale-write`의 `aRefusedCommandWritesNothing`(MCP 여섯 도구, CLI `apply`, `arrange align`).
- 남는 것. 검증 오류(frame 밖 요소, 근거 태그)는 거절이 아니므로, 명령 중간의 업데이트가 그 오류로 실패하면 앞부분은 쓰인 채 남는다. 수정 전과 같다.

## 실제 호스트

`real-check.mjs`를 커밋 `d0c05cf`로 다시 돌렸다(여섯째 실행, `after/host-result-run6.json`, `after/host-tool-calls-run6.txt`). 통과 조건 다섯 개가 모두 참이다.

- 2단계. 호스트는 같은 그림에 다섯 번 썼다(수정 셋, 화살표 삭제와 다시 그리기). 그동안 탭은 36번 동기화했고 거절은 0번이다.
- 3단계. 사용자가 A를 (40, 160)에서 (100, 240)으로 옮기고 라벨을 바꿨다. 둘째 그림 "정산"의 라벨 수정은 거절 없이 받아들여졌다. 이 끌기로 A는 "주문 흐름" frame 밖으로 나갔다(호스트가 `describe_scene`에서 알아챘다).
- 4단계. 새 MCP 프로세스의 B 라벨 수정은 `stale_drawing`으로 거절되었고, 호스트는 `describe_scene` 뒤 같은 쓰기를 다시 보내 성공했다. A는 사용자가 둔 자리와 라벨 그대로다.

## 단위

커밋 `d0c05cf`에서 CI 순서의 다섯 명령이 모두 종료 코드 0이다. `check-stale-write` 11개 경우와 Playwright 44개(기존 29개, 새 15개)가 통과했다.

## 성능

`perf-ab.jsonl`. `probe-sync.mjs`로 main(`425df53`)과 브랜치(`d0c05cf`)를 번갈아 다섯 쌍 쟀다. 부하는 두 쪽 모두 약 2.9였다.

- main 중앙값 6.73, 6.46, 6.90, 6.81, 6.36 ms(최댓값 6.90). 브랜치 6.67, 6.30, 6.47, 6.50, 6.11 ms(중앙값 6.47). 다섯 쌍 모두 브랜치가 빨랐다.
- 탐침은 `userChangedIds`를 보내지 않는다. 실제 탭은 사용자가 바꾼 요소의 id만 보내고, 서버는 id마다 요소 하나를 찾는다. 탭은 동기화마다 장면의 요소를 한 번 훑는다. 이 비용은 이 탐침이 재지 않는다.
