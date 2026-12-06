# PR 06 검토 결과와 고친 기록

머지 전 검토 세 건이 `13b45f5`에서 실행으로 보인 결함을 원인 다섯(A~E)으로 묶어 고쳤다. 원인마다 검토자의 재현을 레포 검사로 옮기고, `13b45f5`에서 실패하는 것을 본 뒤 고치고, 통과하는 것을 봤다. 원인마다 커밋 하나에 고침과 검사가 같이 있다. 코드의 마지막 커밋은 `8429264`이고, 그 머리에서 CI 순서의 다섯 명령이 모두 통과한다(`unit.txt`). 남은 한계는 셋이다. 부품의 한 칸 앞으로/뒤로, 원통의 스타일 복사, 탭에서 원통의 채우기나 선 색을 투명으로 고르기다.

- 검토자 1: `t3-3b6beadb…/.scratch/interrogate/findings.md` (세 건)
- 검토자 2: `t3-7cca05c9…/.scratch/interrogate/findings.md`와 그 검증 `verified.md` (원인 A~D)
- 검토자 3: `t3-fe88b939…/.scratch/interrogate/findings.md` (3번이 원인 E, 나머지는 A~D와 같음)
- `13b45f5` 비교는 `git archive 13b45f5`를 세션 scratchpad에 풀어 빌드하고, 새 검사 파일을 복사해 돌렸다. 모든 실행은 Playwright 설정이나 `check-parts.mjs`가 직접 띄운 캔버스 서버(임시 HOME)에서 했다.
- "부하"는 바쁜 셸 반복 8개를 함께 돌린 상태다(1분 부하 평균 5.5~8.9).
- `07df7f5`는 D의 앞선 판이다. 지금 브랜치에는 없다. `8429264`는 거기서 탭의 "채우기 지우기" 처리를 뺀 판이다(아래 D). 두 판의 차이는 D의 탭 채우기 코드와 D의 브라우저 검사 하나다.

## 표

| 원인 | 검사 (파일 › 이름) | `13b45f5` | 고친 뒤 | 커밋 |
|---|---|---|---|---|
| C. 서버 변경의 보류가 막은 동기화를 돌려주지 않음 | stale-write › a move still waiting to sync when the agent draws / relabels a cylinder with a long label reaches the server without another input | ×5씩 10/10 실패 (서버의 A `[40,40]`) | ×5씩 10/10 통과, 부하 ×3 통과 (`07df7f5`) | `104a26c` |
| | stale-write › … when a viewport change overlaps the agent's write … (한 실행에 4회) | ×5 중 5 실행 실패 (4번은 1회째, 1번은 2회째에 잃음) | ×10 통과, 40회 (`104a26c`). 부하 ×3 통과 (`07df7f5`) | |
| | stale-write › after a long-label write and a cleared canvas, an agent drawing makes the tab send nothing | ×5 5/5 실패 (입력 없이 sync 1번, `userChangedIds []`) | ×5 5/5 통과 (`07df7f5`) | |
| | stale-write › a move made while an agent write waits for its font … | ×5 5/5 실패 (서버의 A `[40,40]`) | ×5 5/5 통과, 부하 ×3 통과 (`07df7f5`) | |
| E. 동기화 왕복 중 두 번째 부품 수정이 사용자 변경에서 빠짐 | stale-write › a cylinder the user moves again while its first sync is answered is protected | ×5 5/5 실패 (sync마다 `DB` 포함 여부 `[true, false]`). C를 고친 `104a26c`에서도 ×3 3/3 실패 | ×5 5/5 통과 (`d7670b7`), 부하 ×3 통과 (`07df7f5`) | `d7670b7` |
| | stale-write › a box the user moves again … (대조군) | 통과 | 통과 | |
| B. 몸체가 쌓는 순서를 바꿔도 기존 선은 제자리 | part-resize › the user sends the cylinder to the back and brings the queue to the front … | 실패: `the line right under db`, 받은 값 `undefined` | 통과 | `8e394fe` |
| | part-resize › the user duplicates the cylinder and the queue by Alt-drag and the queue by Ctrl+D … | 실패: `the line right under db`, 받은 값 `"q~deco"` | 통과 | |
| | check-parts › a sync that reorders bodies gets their lines moved back beside them | `not ok`: a cylinder line sits right under its body | `ok` | |
| A. 탭이 서버 장면을 받을 때 선을 다시 맞추지 않음 | part-resize › the agent draws a cylinder and a queue with long labels: the tab fits their lines to the grown bodies | 실패: 몸체 높이 90, 선 높이 80 | 통과 | `380b08b` |
| | part-resize › a line the server makes for a body the tab already shows goes right under the body | 실패: `the line right under db`가 다른 요소의 라벨 | 통과 | |
| D. 원통 몸체가 늘 투명해서 Excalidraw가 속이 빈 도형으로 다룸 | check-parts › the agent makes a cylinder's fill or stroke transparent | `not ok`: `update_element` 뒤 선이 `['#1971c2', '#a5d8ff']`, `['#1971c2', '#ffc9c9']` (바라는 값 `['#1971c2', 'transparent']`, `['transparent', '#ffc9c9']`) | `ok` | `8429264` |
| | part-resize › the user draws arrows into and out of a filled cylinder and selects it by its inside | 실패: 안쪽 클릭으로 선택되지 않음(0) | 통과 | |
| | part-resize › a filled cylinder shows the Fill controls, and the fill style the user picks reaches its line | 실패: Fill 칸이 없음 | 통과 | |
| D 옆 (검토자 3, 영향 작음) | check-parts › a part keeps its rectangle | `not ok`: `Element updated successfully!` | `ok` | `8429264` |

- 모든 검사는 `8429264`의 전체 실행(`unit.txt`)에도 들어 있다. `part-resize` › "an agent resize with the tab open fits the line without a tab sync"(PR 06의 게이트 4 검사)는 `8429264`에서 부하 ×40, `07df7f5`에서도 부하 ×40 모두 통과했다.
- 명령. 브라우저 검사는 `npx playwright test tests/browser/<파일> -g "<이름 일부>" [--repeat-each=N]`, 서버 검사는 `npm run build:server && node scripts/check-parts.mjs`다. 시점에 걸린 검사(C, E)는 고치기 전과 뒤 모두 반복 횟수를 줬다. B, A, D 검사는 시점과 무관해서 한 번씩 돌렸다.

## 원인마다

### C. 보류가 막은 동기화 (`104a26c`)

- 현상. 사용자가 상자를 옮긴 직후 에이전트가 긴 라벨의 부품을 그리거나 라벨을 바꾸면, 또는 쓰기와 `set_viewport`가 겹치면, 옮긴 자리가 서버에 가지 않는다. 에이전트의 다음 쓰기가 거절 없이 사용자 이동을 덮는다.
- 실행으로 본 원인. 쓰기의 보류만 막은 동기화를 돌려줬다. 탭의 선 맞춤이나 viewport 반영이 건 보류가 마지막에 풀리면 아무도 돌려주지 않았다. 고친 뒤 같은 검사가 반복에서 모두 통과한다.
- 고친 것. 모든 보류가 같은 `holdAutoSync`/`releaseAutoSync`를 쓰고, 마지막으로 풀리는 보류가 막힌 동기화를 돌려준다. 보류 중에 사용자가 고친 것(`collectUserChanges`가 직전 이후 바뀐 요소를 찾음)도 막힌 동기화로 친다. 서버 장면이 탭 장면을 대신하면(`replaces`) 막힌 표시를 지운다. 대기 중인 사용자 수정이 없으면 돌려주지 않는다.
- 글꼴 대기 중의 편집은 main에도 있는 경우다(검토자 2의 main 실행 3/3, 나는 main에서 돌리지 않았다). 이 고침으로 같이 풀렸다.
- 기존 게이트 3 검사(입력 없음, 클릭 뒤, 사용자가 두고 간 탭)는 C 고침에서 ×5 35/35, `07df7f5`에서 부하 ×3 통과했다.

### E. 동기화 왕복 중 두 번째 수정 (`d7670b7`)

- 현상. 사용자가 원통을 옮기고, 그 동기화의 응답이 오기 전에 한 번 더 옮긴다. 두 번째 동기화가 `userChangedIds`에 원통 없이 나가서, 그 사이에 그림을 읽은 에이전트의 쓰기가 200으로 통과한다. 평범한 상자는 409다.
- 실행으로 본 원인. C를 고친 뒤에도 3/3 실패했다. `onChange`의 부품 맞춤이 서버 장면용 함수로 반영되어, 끝에서 `serverNoncesRef`를 장면 전체로 덮었다. 고친 뒤 5/5 통과한다.
- 고친 것. 탭이 스스로 한 맞춤은 `applyOwnFit`으로 반영한다. 맞춤이 고친 요소 중 고치기 전 판이 서버가 가진 판이었던 것만 서버가 가진 것으로 적는다. 아직 보내지 않은 사용자 수정은 사용자 것으로 남는다. 부품을 위한 별도 표시는 더하지 않았다.

### B. 쌓는 순서 (`8e394fe`)

- 현상. 원통을 "맨 뒤로 보내기" 하면 라벨이 원통 채우기 뒤로 사라진다. 큐를 "맨 앞으로" 하거나 복제하면 세로줄이 사라지거나 겹친다.
- 실행으로 본 원인. 맨 뒤로 보낸 원통 바로 아래에 선이 없었다(`undefined`). 이미 있는 선은 몸체가 옮겨도 배열 자리를 지켰다.
- 고친 것. `planParts`가 원통 바로 아래(큐는 바로 위)에 자기 선이 없으면 그 선도 계획한다. Excalidraw는 라벨을 컨테이너 바로 뒤에 그리므로(`_renderStaticScene`, 소스로 봄) 몸체의 라벨은 건너뛰고 본다. 탭과 서버의 `fitParts`가 계획한 선을 모두 몸체 옆으로 옮긴다. 탭에서는 Excalidraw가 인덱스를 고친다.
- 남은 한계: 한 칸 뒤로/앞으로. 원통의 "뒤로 보내기"(Ctrl+[)와 큐의 "앞으로 가져오기"(Ctrl+])는 바로 옆의 자기 선만 넘는다. 맞춤이 선을 다시 몸체 옆에 두므로 아무것도 움직이지 않는다. Excalidraw의 `getTargetIndex`는 바로 옆 요소를 기준으로 한 칸을 정하고, 잠긴 요소를 건너뛰는 길이 없다(소스로 봄). scratchpad 탐침(커밋 안 함), 장면 `A < DB~deco < DB < Q < Q~deco < B`:

  | 동작 | `13b45f5` | `8429264` |
  |---|---|---|
  | DB 뒤로 보내기 | `A < DB < DB~deco < …` (선이 라벨을 덮음) | `A < DB~deco < DB < …` (그대로) |
  | DB 뒤로 보내기 한 번 더 | `DB < A < DB~deco < …` | 그대로 |
  | Q 앞으로 가져오기 | `… < Q~deco < Q < B` (세로줄이 가려짐) | 그대로 |

  원통의 앞으로 가져오기와 큐의 뒤로 보내기는 선을 넘지 않아서 된다(소스로 봄, 돌리지 않았다). 고치려면 맞춤이 "몸체가 자기 선만 넘었다"를 알아보고 Excalidraw의 한 칸 이동(프레임, 그룹 포함)을 흉내 내야 해서 작지 않다.

### A. 서버 장면의 맞춤 (`380b08b`)

- 현상. 에이전트가 원통이나 큐에 긴 라벨을 주면, 탭이 몸체를 키우지만 선은 옛 높이로 남는다. 라벨이 원통 밖으로 나오고 PNG도 같다. 서버가 이미 보이는 몸체에 선을 새로 만들면 그 선이 장면 끝에 붙어 라벨을 덮는다.
- 실행으로 본 원인. 입력이 없는 탭에서 몸체 90, 선 80이었다. 서버 장면을 반영하는 길에 맞춤이 없었다.
- 고친 것. `applyServerScene`이 장면을 변환한 뒤 `fitParts`를 돌린다. 끝에 붙은 선은 B의 배치가 몸체 옆으로 옮긴다. 탭이 키운 몸체와 맞춘 선은 서버가 가진 것으로 적혀 사용자 변경이 아니다. 서버의 선은 다음 동기화까지 옛 높이다. 서버의 몸체도 옛 높이라 서버 안에서는 맞다.
- PNG는 탭이 가진 장면을 내보내므로 같은 장면을 본다(소스로 봄). 긴 라벨의 PNG 픽셀은 재지 않았다.

### D. 투명한 원통 몸체 (`8429264`)

에이전트 경로를 먼저 고쳤다. 원통에 이름 붙여 준 색은 투명까지 그대로 선이 그리는 색(`customData.archdraw`)으로 간다(`withNamedColors`). `update_element`와 만들 때(`asPart`) 모두다.

그다음 가설을 실행으로 봤다. 기존 `assertParts`가 저장된 원통 몸체의 채우기를 `transparent`로 요구하므로, 보이지 않는 채우기는 탭 안에만 둔다. `BODY_HIT_FILL = 'rgba(255, 255, 255, 0)'`이다. Excalidraw의 `isTransparent`는 `#rgb0`, `#rrggbb00`, `transparent`만 투명으로 본다(소스로 봄). 선이 채우기를 보이는 원통 몸체만 탭의 맞춤에서 이 값을 갖고, 동기화로 보낼 때 `transparent`로 되돌린다.

scratchpad 탐침(커밋 안 함)의 결과다.

| 확인 | `13b45f5` | `8429264` |
|---|---|---|
| 채운 원통 안으로 끝나는 화살표 (라벨 있음, 없음) / 대조 상자 | 붙지 않음, 붙지 않음 / 붙음 | 붙음, 붙음 / 붙음 |
| 채운 원통 안에서 시작하는 화살표 (라벨 있음, 없음) / 대조 상자 | 붙지 않음, 붙지 않음 / 붙음 | 붙음, 붙음 / 붙음 |
| 라벨 없는 채운 원통 안쪽 클릭으로 선택 | 안 됨 | 됨 |
| 채우기가 투명인 원통(에이전트가 투명으로 그림) 안쪽 클릭으로 선택 | 안 됨 | 안 됨 (속이 빈 상자와 같다) |
| 스타일 패널의 Fill 칸 | 없음 | 있음. 해칭을 고르면 선이 해칭이 된다 |
| 저장된 몸체 채우기, 동기화로 보낸 몸체 채우기 | `transparent` | `transparent` |
| 바뀐 것 없는 클릭 뒤 동기화 | 0번 | 0번 |
| PNG 내보내기 (모든 seed 고정, 원통 셋) | 같은 빌드 두 번: 다른 픽셀 0 | 같은 빌드 두 번: 0. `13b45f5`와 비교: 다른 픽셀 0 |
| 저장된 모양의 원통을 클립보드 JSON으로 붙여넣기 | 선 채우기 `#a5d8ff` | 선 채우기 `#a5d8ff` |
| 탭에서 채우기를 투명으로 고름 | 선이 `#a5d8ff` 그대로 | 선이 `#a5d8ff` 그대로 (남은 한계) |

- seed를 고정하지 않으면 같은 빌드끼리도 PNG가 다르다(해칭 1937 픽셀, 단색 120 픽셀). 탭이 선마다 seed를 새로 뽑기 때문이다. 그래서 선의 seed를 동기화로 고정해 비교했다. PNG, 화살표, 클릭, 패널 탐침은 투명 고르기 처리를 더하기 전의 작업 트리에서 돌렸다. 그 채우기 코드는 `8429264`와 같다(타입 거절과 주석 위치만 다르다). 붙여넣기, 투명 원통 클릭, 투명 고르기, 해칭은 `8429264`에서 돌렸다. 화살표와 안쪽 클릭, Fill 칸은 `8429264`의 `part-resize` 검사로도 통과한다.
- 뺀 시도. `07df7f5`는 탭에서 "투명 몸체에 채운 색"을 사용자가 채우기를 지운 것으로 읽었다. 그 판에서 투명 고르기, 실행 취소, 다시 실행이 모두 맞게 됐다. 그러나 저장된 모양의 원통도 똑같이 생겼다. 붙여넣기 탐침에서 붙인 원통이 채우기를 잃었다(`customData`의 채우기 `transparent`, 선 채우기 `transparent`). `13b45f5`는 `#a5d8ff`를 지켰다. 둘을 싸게 가를 방법이 없어 그 처리를 뺐다. `export_scene` 파일을 Excalidraw 메뉴로 여는 경우도 같은 모양이라 같이 걸렸을 것이다(짐작, 돌리지 않았다).
- 남은 한계.
  - 탭에서 원통의 채우기나 선 색을 투명으로 고르면 아무 일도 없다. `13b45f5`와 같다. 에이전트는 `update_element`로 둘 다 할 수 있다.
  - 원통의 스타일을 복사해 상자에 붙이면 상자가 보이지 않게 된다. 저장값이 `13b45f5`와 같이 `["transparent","transparent"]`다(탐침, `07df7f5`. 이 경로가 지나는 코드는 `8429264`와 같다, 소스로 봄).
- 보이는 차이 하나. 채운 원통을 고르면 스타일 패널의 Background "현재 색" 칸이 투명 체크무늬 대신 빈 흰 칸으로 보인다(스크린숏으로 봄). 캔버스와 PNG에는 차이가 없다.
- 검토자 3의 덧붙인 항목. `update_element`로 부품 몸체의 `type`을 바꾸면 이제 거절한다(`… delete the element and create it again to change its type`). 전에는 200을 주고 선이 사라진 보이지 않는 도형이 남았다.

## 2차 검토(`3fcdc44`)와 고친 것

검토자는 Fable과 Gemini다. 위의 수정 셋이 새 결함을 만들었고, 셋 다 되돌리지 않고 손봤다. 되돌린 사본은 위의 결함을 되살렸다. 검토자의 재현을 아래 검사로 옮겼고, 고치기 전에 모두 실패하는 것을 봤다.

| 사용자가 겪는 것 | 원인 | 고친 것 | 검사 |
|---|---|---|---|
| 부품의 순서를 바꾼 뒤 실행 취소가 틀린 순서로 간다. 손대지 않은 그림의 쓰기가 거절된다. | 옮긴 선이 옛 순서 인덱스를 갖고 있어, 탭이 둘레 요소의 인덱스를 실행 취소 기록 밖에서 다시 매겼다(B). | 옮긴 선의 인덱스를 지운다. 탭은 `newLine`, 서버는 `fitParts`. | `part-resize` "changes a part's layer and undoes it", `stale-write` "sends a loose cylinder to the back while a sync is answered", `check-parts` "drops its old index" |
| 원통이 든 그룹이 갈라진다. | 선이 몸체의 그룹에 들지 않았다(B). | `decorationFor`가 몸체의 `groupIds`를 선에 주고 `fits`가 비교한다. | `part-resize` "moves and copies a group that holds a cylinder", `check-parts` "takes the groups of its body" |
| 탭 둘일 때, 손대지 않은 탭이 다른 탭의 수정을 덮는다. | 탭이 서버 장면을 스스로 반영한 것을 보류 중의 사용자 수정으로 셌다(C). | `applySceneUpdateWithoutAutoSync`가 반영한 장면을 본 것으로 적는다. | `stale-write` "arrives right before the other tab's sync" |
| 탭 전용 채우기 값이 SVG와 서버 저장소로 샌다. 알파가 0인 hex 색의 원통이 채운 것처럼 동작한다. | 값을 탭에서 서버로 보낼 때만 지웠다(D). | 탭이 이미지를 내보내기 전에 지운다. 서버는 쓰기마다 그 값을 `transparent`로 저장한다. 에이전트가 그 값을 색으로 대면 `transparent`로 적는다. 알파 0인 hex는 투명으로 본다. | `part-resize` "SVG export does not carry", "zero-alpha colour is hollow", `check-parts` "never reaches the store" |

실행. `npm run type-check`, `npm run type-check:frontend`, `npm run build`, `node scripts/check-pack-contents.mjs` 통과. `npm test`는 두 번 돌렸다. 첫 번째는 마지막 단계의 `npx tsc`가 `Abort trap: 6`으로 죽었고(검사 실패가 아니다), 두 번째는 통과했다. `npx playwright test`는 77개 통과. 새 브라우저 검사 여섯은 3회씩 18번 통과. `stale-write`의 새 검사 둘은 10회씩 20번 통과.

원인을 찾지 못한 실패 하나. `a22bf7f`에서 `part-resize`와 `stale-write` 두 파일을 돌렸을 때 기존 검사 "a cylinder the user resizes is protected"가 한 번 실패했다(409를 기대했고 200이 왔다). 그 검사는 그 전 전체 실행 둘과 그 뒤 단독 10회, `stale-write` 파일 3회 반복(102개 통과)에서 통과했다. 실패한 실행의 trace는 다음 실행이 지웠다. 이 수정 때문인지, 전부터 있던 시간 의존인지 가르지 못했다.

고친 뒤에도 남는 것.

- 원통 바로 아래의 요소를 한 칸 앞으로 올리면 아무 일도 일어나지 않는다. 원통 아래의 원통, 큐를 넘는 한 칸도 같다. 맨 앞으로와 맨 뒤로는 된다. (검증 실행, 여기서 다시 돌리지 않음)
- 한 가지 그룹 배치에서 한 칸 앞으로가 그룹 안의 순서를 뒤집는다. (검증 실행, 여기서 다시 돌리지 않음)
- Excalidraw 메뉴의 저장과 복사에는 탭 전용 채우기 값이 남는다. 그림은 같고, 서버는 받을 때 지운다. (검증 실행, 여기서 다시 돌리지 않음)
- 서버가 옮긴 선은 인덱스가 없다. `export_scene`이 그 선에 다른 요소와 같은 인덱스를 줄 수 있다. Excalidraw가 불러올 때 고친다고 본다. (짐작)

## 기존 검사

기존 검사의 단언은 하나도 고치지 않았다. 새 검사만 더했다. `assertParts`의 "저장된 원통 몸체는 `transparent`" 단언 때문에 D의 채우기를 탭 안에만 뒀다.

## `13b45f5`와 다르게 사용자가 겪는 것

- 에이전트 쓰기의 글꼴 대기 중이나 viewport 변경과 겹쳐 고친 것도 다른 입력 없이 서버로 간다. (실행)
- 맨 뒤로/맨 앞으로, Alt 끌기, Ctrl+D 뒤에도 선이 몸체 옆에 있다. 선이 장면 배열에서 자리를 옮기고 그 판이 올라간다. (실행)
- 원통의 한 칸 뒤로, 큐의 한 칸 앞으로는 이제 아무것도 하지 않는다. 전에는 움직이되 라벨이나 세로줄을 가렸다. (실행)
- 긴 라벨의 부품이 입력 없이 탭에서 맞게 그려진다. (실행)
- 채운 원통에 화살표가 안쪽에서도 붙고, 안쪽 클릭으로 고를 수 있고, Fill 칸이 보인다. Background 현재 색 칸이 빈 흰 칸으로 보인다. 채우기가 투명인 원통은 속이 빈 상자처럼 동작한다. (실행)
- 에이전트가 원통을 투명 채우기로 그리면 이제 속이 빈 원통이 된다. 전에는 흰색이었다. 투명 채우기와 투명 선 색으로 바꾸는 것도 된다. (실행)
- 부품의 `type` 변경은 거절된다. (실행)
- 사용자가 복제한 원통의 새 선은 서버가 가진 적이 없어서, 다음 동기화의 `userChangedIds`에 이름이 오른다. 복제본 몸체와 같은 그림이라 더 거절되는 쓰기는 없다고 본다. (소스로 봄, 짐작)

## 성능

`probe-plan.mjs`(탐침 장면, 요소 2731개, 51회). `13b45f5`: 부품 없음 중앙값 0.058 ms, 원통 67개 0.385 ms. `07df7f5`: 0.065 ms, 0.396 ms. 같은 수준이다. 탐침이 재는 `planParts`는 `07df7f5`와 `8429264`에서 같다. B가 `planParts`에 몸체 옆 확인을 더했다. 탭의 `fitParts`에 더한 채우기 확인은 재지 않았다.

## 확인하지 않은 것

- 실제 확인(`real-check.mjs`, 호스트가 그리는 흐름)은 `8429264`에서 다시 돌려 통과했다(`README.md`의 "실제").
- 다크 모드, 회전한 부품, 탭 둘에서의 부품(기존 탭 둘 검사 둘 외).
- main(`325f0a8`)에서는 새 검사를 돌리지 않았다. main 대비 판단은 검토자들의 main 실행을 따른다.
- 검토자 2의 7번(CLI `asPart` 입력)과 검증자가 뺀 항목(1′ 넓은 큐 라벨과 세로줄의 겹침 등)은 범위 밖이다. 2d(원통 Alt 끌기)와 2f(`DELETE …~deco`)는 B와 A 검사가 같이 덮는다.
