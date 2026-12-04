# archdraw 재개편 구현 계획

Status: needs-triage

[spec.md](spec.md)를 구현하는 PR 열 개와 사람이 하는 평가 단계 하나를 정한다. 사용자가 시작하라고 하면 `Status:`를 `ready-for-agent`로 바꾸고 01부터 진행한다. 형식은 pstack 멀티페이즈 플랜이다(12-04, 사용자). 표기의 값은 [notation.md](notation.md), 결정의 근거는 [research.md](research.md)에 있다.

## 바뀌는 것

고치는 곳은 스킬, 캔버스 규격, 캔버스 도구 세 곳이다. 에이전트는 글로 먼저 답하고 그릴지 한 줄로 묻는다. 그릴 때는 그림 종류 열두 개의 템플릿을 따른다. 도구는 겹침과 잘림을 알리고, 범례를 붙이고, 사용자의 수정을 덮는 쓰기를 거절한다.

## PR 순서와 의존

머지 순서는 01, 02, 03, 04, 05, 06, 07, 08, 09, 10이고 그 뒤에 11을 한다.

| PR | 바꾸는 것 | 먼저 머지될 PR | 사용자 리뷰 뒤 머지 |
|---|---|---|---|
| 01 | ADR과 `GLOSSARY.md` 정리 | 없음 | 아니요 |
| 02 | 캔버스 규격 교체 | 01 | 예 |
| 03 | 겹침과 잘림 알림 | 없음 | 아니요 |
| 04 | 낡은 그림 덮어쓰기 거절 | 없음 | 예 |
| 05 | 그림 한 장 이미지 내보내기 | 없음 | 아니요 |
| 06 | 원통과 큐 부품 | 03 | 예 |
| 07 | 범례 자동 생성 | 02, 03, 04 | 예 |
| 08 | 스킬 교체(진입점, 자동 호출, 템플릿 열두 개, README) | 02~07 | 예 |
| 09 | 대안 비교와 피드백 왕복 문서 | 08 | 예 |
| 10 | 스킬이 제때 나서는지 검사 | 08 | 아니요 |
| 11 | 평가와 다른 도구 비교. PR이 아니다(`ready-for-human`) | 09, 10 | 해당 없음 |

- 01, 03, 04, 05는 서로 기다리지 않는다. 다만 아래 표처럼 같은 파일을 고치므로 한 번에 하나씩 머지하고, 다음 PR은 머지된 main에 다시 올린다(rebase).
- 06은 03의 겹침 검사가 장식을 겹침으로 알리지 않는지 확인해야 하므로 03을 기다린다. 07은 범례가 03의 겹침 알림을 내지 않는지, 서버가 쓴 범례가 04의 "사용자 수정"으로 세어지지 않는지 확인해야 하므로 03과 04를 기다린다.
- "사용자 리뷰 뒤 머지"는 사용자가 겪는 동작이나 그림의 모양을 바꾸는 PR이다.

여러 PR이 같이 고치는 파일은 아래와 같다.

| 파일 | 고치는 PR |
|---|---|
| `src/server.ts` | 03, 04, 05, 06, 07 |
| `src/core/mcp-dispatch.ts` | 03, 04, 05, 06 |
| `src/core/canvas-client.ts` | 03, 04, 05 |
| `src/core/frames.ts` | 03, 07 |
| `src/core/describe.ts` | 04, 06 |
| `src/core/mcp-tools.ts` | 05, 06 |
| `frontend/src/App.tsx` | 05, 06 |
| `docs/canvas-guide.md` | 02, 06, 07 |
| `scripts/check-skill-docs.mjs` | 02, 08, 09 |
| `plugin/skills/archdraw/SKILL.md` | 02, 08, 09 |
| `package.json`(검사 스크립트 줄) | 03, 04, 06, 07, 10 |

## 모든 PR에 공통인 것

- 브랜치는 그 PR이 기다리는 PR이 모두 머지된 main에서 딴다. 커밋 메시지는 영어 1~2문장이고 트레일러를 붙이지 않는다.
- **단위 확인.** CI와 같은 순서로 돌리고 모두 통과한다. `npm run type-check`, `npm run type-check:frontend`, `npm run build`, `npm test`, `npx playwright test`다.
- **실제 확인.** `npm run build` 뒤 `ARCHDRAW_BIN=<레포>/dist/bin.js`를 둔 셸에서 호스트를 시작하고, 실제 브라우저 탭을 연 채로 PR의 시나리오를 돌린다. 스킬 글을 바꾼 PR(02, 08, 09)은 이 레포를 마켓플레이스로 둔 플러그인 설치로 확인한다. 스크린샷과 응답 글은 `.scratch/archdraw-redesign/evidence/<PR 번호>/`에 남긴다.
- **성능 확인.** 같은 탐침으로 main의 기준값을 먼저 재고, 그다음 브랜치를 잰다. 탐침 장면은 스냅샷 `session31-q12-steps-v1`(요소 2731개, `~/.excalidraw-architect/snapshots/excalidraw-architect-10a92a5b/`)이다. main을 다섯 번 재서 최댓값을 흔들림의 위 끝으로 쓴다.
- **PR 열기.** `open-pr` 스킬(pr-for-humans)로 연다(12-04, 사용자). `open-pr`은 테스트를 새로 돌리지 않고 이미 본 증거만 싣는다. 그래서 위의 증거를 PR을 열기 전에 남긴다. 이미지는 PR에 올리고 브랜치에 커밋하지 않는다.
- **검사 스크립트를 바꾸는 PR.** 통과시키려고 바꾸는 것이 아니고 스펙이 규칙을 바꿨기 때문이다. PR 본문에 바뀐 단언을 보이고 그 이유가 된 스펙 줄을 적는다.

## 이번에 바꾸지 않는 것

스펙의 "정하지 않은 것" 가운데 아래는 이번 재개편에서 바꾸지 않는다. 모두 `[권장안]`이다.

- 근거 태그와 근거 거부(ADR-0005)는 그대로 둔다. 거부 메시지의 선 표기만 02에서 바꾼다.
- 배지, 계약 블록, 표 카드는 부품으로 두지 않는다. 범례는 글자로 표시를 찾는다.
- 설명 그림, 도면, 승격과 저장 흐름, 다크 모드의 색은 그대로다.
- 에이전트가 정한 것을 빠뜨리지 않게 돕는 도구는 이번 재개편 뒤로 미룬다.

## 01. ADR과 GLOSSARY.md 정리

- [ ] 먼저 머지될 PR. 없음.
- [ ] 고칠 파일. `docs/adr/0004`, `0005`, `0006`, `0008`, `0012`, `0014`, `0015`, 새 ADR 파일, `GLOSSARY.md`.
- [ ] 만드는 변경. 스펙의 "지금 ADR과 어긋나는 곳" 여섯 줄과 notation.md 12절을 ADR과 용어집에 반영한다. ADR마다 본문을 스펙과 대조해 유지, 대체, 폐기 중 하나로 나눈다. 대체하는 ADR은 새 ADR을 쓰고 옛 ADR의 상태를 대체됨으로 바꾼다. 용어집은 "점선", "상황", "필수요소", "계약", "개요 그림", "줌 레벨"을 새 말로 다시 쓴다.
- [ ] 보이는 결과. 02~10을 만드는 에이전트가 `docs/agents/domain.md`의 순서대로 용어집과 ADR을 읽으면 새 표기를 만난다. 새 표기는 비동기에만 쓰는 파선, `unknown:`, 그림 종류 열두 개다.
- [ ] 단위. 공통 단위 확인이 통과한다. 문서만 바뀌므로 회귀가 없는지만 본다.
- [ ] 실제. 해당 없음. 동작이 바뀌지 않는다. 대신 PR 본문의 표에서 스펙의 어긋나는 곳 여섯 줄마다 고친 ADR이나 용어를 하나씩 짝짓는다. `rg -n '점선' GLOSSARY.md docs/adr`의 결과에 옛 뜻의 줄이 없다.
- [ ] 성능. 해당 없음. 문서만 바뀐다.
- README는 08에서 바꾼다. README는 사용자가 읽는 사용법이라 스킬이 바뀌는 PR과 함께 바꾼다. 스펙의 "기존 문서는 한 번에 정리한다"와 다른 점이고, 캔버스 규격과 스킬 문서도 이미 02와 08로 나뉘어 있다.
- 덮는 스토리: 없음.

## 02. 캔버스 규격 교체

- [ ] 먼저 머지될 PR. 01.
- [ ] 고칠 파일. `docs/canvas-guide.md`(Essentials 포함), `src/core/evidence.ts:134`, `scripts/check-evidence.mjs:157-158`, `scripts/check-skill-docs.mjs:117`(고정 라벨 목록), 지금 스킬의 선 표기 문장(`plugin/skills/archdraw/SKILL.md`의 104·112·147·166·174행 근처, `references/routing-table.md:15`, `references/zoom-levels.md:104-127`).
- [ ] 만드는 변경. 캔버스 규격을 notation.md 4절과 5.2절의 값으로 바꾼다. 서버가 요약(Essentials, MCP instructions)과 전문(`guide://canvas`)으로 내보내는 방식은 그대로다. 근거 거부 메시지의 "inferred dashed line"을 `unknown:` 안내로 바꾼다. 지금 스킬에서 "파선은 확인되지 않은 관계" 문장을 지우고 `guide://canvas`를 가리키게 한다.
- 스킬 문장도 여기서 지우는 이유. 지우지 않으면 이 PR만 머지된 main에서 스킬은 "파선은 확인 안 됨", 규격은 "파선은 비동기"라고 말한다. 에이전트가 두 규칙을 같이 받는다. 이 문장은 ADR-0006이 이미 막는 "스킬 안의 표기 규칙"이라 지우기만 하면 된다. 스킬 전체 교체는 08에서 한다.
- [ ] 보이는 결과. 에이전트가 그린 그림 위에 제목과 요점 한 문장이 있다. 화살표 라벨은 두 줄이다. 파선은 비동기에만 쓰인다. 확인하지 못한 관계는 실선과 `unknown:`이다.
- [ ] 단위. 공통 단위 확인이 통과한다. `check-evidence`는 거부 메시지가 `unknown:`을 안내하는지 본다. `check-skill-docs`의 고정 라벨 목록은 새 고정 글자(`unknown:`, `no test:`, `example:`, `CHANGED`, `REMOVED`)로 바뀐다. 서버가 선 모양을 바꾸지 않는다는 기존 검사("keeps the dash")는 그대로 통과한다.
- [ ] 실제. 호스트에 평가 질문 1의 지시를 준다. "에이전트가 그린 요소가 브라우저 탭에 보이기까지를 그려 줘." 통과 조건은 넷이다. 파선 화살표마다 라벨에 `async`가 있다. 색은 변경 표시와 배지에만 있다. 확인하지 못한 관계는 실선과 `unknown:`이다. 제목과 요점 한 문장이 있다.
- [ ] 성능. 해당 없음. 글만 바뀐다.
- 덮는 스토리: 21~25, 30~44, 47~48의 값.

## 03. 겹침과 잘림 알림

- 시제품으로 정한 것(12-04). 캔버스 서버가 잰다. 글자 폭은 지금 추정식(한글 1.0em, 그 밖 0.6em) 대신, 브라우저에서 한 번 잰 글자별 폭 표로 추정한다. 근거는 시제품의 측정이다. 문제 20개를 포함한 사례 33개에서 폭 표 방식은 20개를 모두 찾았고 잘못 찾은 것은 1개였다. 탭이 직접 잰 결과와 같다. 지금 추정식은 3개를 놓치고 7개를 잘못 찾았다. 요소 2731개 장면 전체를 검사하는 데 2.3 ms가 걸렸다. 탭이 재는 방식은 탭이 없으면 검사가 빠지고, 이미지 내보내기의 왕복을 쓰면 그리기마다 약 3초가 붙는다. 시제품은 버리는 코드이고, 사례와 결과는 [prototypes/2026-12-04-layout-check/](prototypes/2026-12-04-layout-check/)에 있다.
- 데이터 모양.

```ts
// 그리기 응답에 staleEvidence처럼 싣는다.
type LayoutProblem =
	| { kind: 'overlap'; ids: [string, string] }
	| { kind: 'label_overflow'; id: string } // 라벨 때문에 박스가 늘어나거나 영어 단어가 중간에서 끊긴다
	| { kind: 'outside_frame'; id: string; frameId: string } // Excalidraw가 frame 경계에서 잘라 그린다
	| { kind: 'text_overlap'; textId: string; otherId: string };
```

- 규칙에서 지킬 것. 실제 장면에서 찾은 16건 가운데 12건은 재는 곳이 아니라 규칙 때문에 생긴 잡음이었다. 그래서 타원은 둘레 사각형이 아니라 모양으로 겹침을 본다. 같은 그룹과 부품(06)은 하나로 본다. 탭은 라벨에 맞춰 박스를 키우지만 서버는 처음 크기를 저장한다(60 px로 저장, 화면은 75 px). 검사는 줄바꿈을 흉내 내어 늘어난 높이로 한다.
- [ ] 먼저 머지될 PR. 없음.
- [ ] 고칠 파일. `src/core/frames.ts`(`estimateTextSize`를 폭 표로 바꾼다. 같은 식을 쓰는 `fitFrame`도 바뀐다), 새 `src/core/layout-check.ts`, 폭 표 데이터와 그 표를 만드는 스크립트, `src/server.ts:925-940`, `src/core/canvas-client.ts:73-84`·`194-197`, `src/core/mcp-dispatch.ts:142`·`168`·`422`, `src/core/expand-elements.ts:125`, `src/cli/`, 새 `scripts/check-layout.mjs`, `package.json`.
- [ ] 만드는 변경. 그리기 응답에 그 그림의 겹침과 잘림을 싣는다.
- [ ] 보이는 결과. 에이전트가 겹침과 잘림을 고친 뒤에 그림을 보여 준다. frame 크기를 맞출 때도 같은 폭 표를 쓰므로 frame에 잘리는 글자가 줄어든다.
- [ ] 단위. 새 `check-layout`이 통과한다. 시제품의 사례 33개(`prototypes/2026-12-04-layout-check/fixture.mjs`)를 고정 사례로 옮긴다. 찾아야 할 20개를 모두 찾고, 잘못 찾은 것은 시제품의 1개를 넘지 않는다.
- [ ] 실제. 에이전트가 200x60 박스에 긴 한글 라벨을 넣고 바로 아래에 박스 하나를 붙여 그린다. 통과 조건은 둘이다. 그리기 응답이 그 겹침을 알린다. 에이전트가 보여 준 마지막 탭 화면에 겹침과 잘린 글자가 없다.
- [ ] 성능. 탐침은 탐침 장면에서 그리기 응답 한 번의 시간이다. 브랜치의 중앙값이 main의 최댓값을 넘으면 실패다.
- 확인하지 않은 것. 화살표 라벨과 도형을 지나는 화살표, `create_from_mermaid`(탭이 변환하므로 응답 시점에 서버에 좌표가 없다), 백그라운드 탭, 브라우저 동기화 뒤의 저장 형태(라벨이 별도 글자 요소가 된다), 다른 OS의 한글 폭(0.865em은 이 Mac의 기본 한글 글꼴 값이다).
- 덮는 스토리: 46.

## 04. 낡은 그림 덮어쓰기 거절

- 코드로 정한 사실. 브라우저 탭은 마지막 수정 1200 ms 뒤에 장면 전체를 서버로 보낸다(`frontend/src/App.tsx:54`의 `AUTO_SYNC_DEBOUNCE_MS`). 서버는 그 장면으로 전부 덮어쓰고 모든 요소의 `version`을 1로 되돌린다(`src/server.ts:1032-1038`). 그래서 요소의 `version`으로는 사용자의 수정을 알 수 없다. 서버가 그림(frame)마다 따로 번호를 둔다.
- 데이터 모양.

```ts
// 캔버스 서버. 그림 하나가 frame 하나다(ADR-0008).
type FrameRevision = { revision: number; userChangedAt: number; contentHash: string };
// 읽기 응답(describe_scene, query_elements, get_element, export_scene)에 더한다.
type ReadResult = { /* 지금 필드 */ revisions: Record<string, number> };
// 쓰기 요청에 더한다. MCP 프로세스가 마지막으로 본 번호를 스스로 싣는다.
type WriteRequest = { /* 지금 필드 */ baseRevisions: Record<string, number> };
// 거절은 HTTP 409다.
type StaleWrite = { success: false; error: 'stale_drawing'; frameId: string; message: string };
```

- 규칙. 서버는 동기화가 그림의 내용을 바꾸면 그 그림의 `revision`을 올리고 `userChangedAt`을 그 번호로 둔다. 에이전트의 쓰기도 `revision`을 올리지만 `userChangedAt`은 그대로다. 쓰기가 닿는 그림에서 `baseRevisions[그림] < userChangedAt`이면 거절한다. 거절 메시지는 그림을 다시 읽으라고 말한다. 에이전트는 새 필드를 다루지 않는다. MCP 프로세스가 읽기와 자기 쓰기의 응답에서 번호를 기억한다. CLI는 호출마다 새 프로세스이므로 세션 파일에 번호를 둔다.
- [ ] 먼저 머지될 PR. 없음.
- [ ] 고칠 파일. `src/server.ts`(동기화 993행, 쓰기 경로 347·377·551·912·952행), `src/types.ts`, `src/core/canvas-client.ts`, `src/core/mcp-dispatch.ts`, `src/core/mcp-session.ts`, `src/core/describe.ts`, `src/core/sessions.ts`, `src/cli/commands/elements.ts`, `scene.ts`, `arrange.ts`, 새 `scripts/check-stale-write.mjs`, `package.json`.
- [ ] 만드는 변경. 사용자가 고친 그림에 낡은 정보로 쓰면 서버가 거절한다.
- [ ] 보이는 결과. 사용자가 탭에서 고친 뒤 에이전트가 같은 그림을 고치면, 에이전트는 거절을 받고 다시 읽은 뒤 사용자의 수정을 살린 채 고친다.
- [ ] 단위. 새 `check-stale-write`가 통과한다. MCP로 그림을 만든다. WebSocket 클라이언트가 탭을 대신해 그 그림의 박스를 옮긴 장면을 동기화한다. 그 그림에 `update_element`를 보내면 `stale_drawing`으로 거절된다. `describe_scene` 뒤 다시 보내면 받아들여진다. 다른 그림에 쓰는 것은 받아들여진다. 에이전트가 연달아 쓰는 것은 거절되지 않는다.
- [ ] 실제. 에이전트가 박스 둘인 그림을 그린다. 사용자가 탭에서 박스 A를 옮기고 A의 라벨을 고친다. 2초 기다린 뒤 "B 라벨을 바꿔 줘"라고 한다. 통과 조건은 B 라벨이 바뀌고 A의 자리와 라벨이 사용자가 둔 그대로인 것이다. 사용자가 건드리지 않은 둘째 그림에 에이전트가 쓰면 거절 없이 받아들여진다.
- [ ] 성능. 탐침은 탐침 장면에서 동기화 한 번을 처리하는 시간이다(그림마다 해시를 계산한다). 브랜치의 중앙값이 main의 최댓값을 넘으면 실패다.
- 덮는 스토리: 62.

## 05. 그림 한 장 이미지 내보내기

- 데이터 모양. `export_to_image`에 선택 인자 `frameId`를 더한다. 탭은 Excalidraw 0.18의 `exportToBlob`과 `exportToSvg`에 `exportingFrame`을 넘겨 그 그림만 내보낸다(`node_modules/@excalidraw/excalidraw/dist/types/excalidraw/scene/export.d.ts:7`).
- [ ] 먼저 머지될 PR. 없음.
- [ ] 고칠 파일. `src/core/mcp-tools.ts`, `src/core/mcp-dispatch.ts:537`, `src/core/canvas-client.ts:262`, `src/server.ts:1127-1290`, `frontend/src/App.tsx:366-450`, `src/cli/commands/scene.ts`, `scripts/check-export.mjs`, 새 `tests/browser/export-frame.spec.mjs`.
- [ ] 만드는 변경. 그림 하나를 골라 PNG나 SVG로 내보낸다.
- [ ] 보이는 결과. PR에 그 그림만 붙일 수 있다.
- [ ] 단위. `check-export`에서 `frameId`가 탭으로 가는 메시지에 실리고, 없는 `frameId`는 탭에 묻지 않고 오류를 낸다. 새 브라우저 검사에서 그림 둘인 장면의 그림 A를 내보내면 PNG의 크기가 그림 A의 크기와 여백만큼이고, SVG에 그림 B의 글자가 없다.
- [ ] 실제. 에이전트에게 "두 번째 그림만 PNG로 내보내 줘"라고 한다. 통과 조건은 파일에 그 그림만 있는 것이다.
- [ ] 성능. 탐침 장면에서 그림 한 장을 내보내는 시간을 잰다. main 기준값은 같은 장면의 캔버스 전체 내보내기다. 12-02에는 요소가 약 2000개를 넘자 시간 초과로 끝났다. 서버의 시간 제한 30초(`src/server.ts:1157`)에 걸리면 실패다.
- 덮는 스토리: 67.

## 06. 원통과 큐 부품

- 시제품으로 정한 것(12-04). 부품은 사각형 본체 하나와 잠근 장식 선 하나로 만든다. 본체가 라벨과 화살표 결합을 갖는다. 장식(원통은 뚜껑과 바닥의 곡선, 큐는 오른쪽 세로줄 셋)은 본체의 x, y, 너비, 높이에서 다시 계산한다. 그룹으로 묶지 않는다. 에이전트와 사용자가 다루는 id는 본체 하나다.
- 근거는 시제품의 실행이다. 이 방식만 너비와 높이를 따로 바꿔도(360x176) 뚜껑 높이 20과 라벨 20 px가 그대로였다. 에이전트가 그린 화살표와 사용자가 그린 화살표가 모두 본체에 붙었다. 동기화, 새로 고침, PNG와 SVG 내보내기, 끌기, 실행 취소, 복제, 삭제에서 장식이 본체를 따라갔다. 다른 방식은 아래처럼 깨졌다.
  - 지금 방식(요소 여덟 개를 그룹으로 묶음). 그룹 크기를 바꾸면 비율이 고정되고 뚜껑 높이가 20에서 46으로 커진다.
  - 닫힌 `line` 하나. 라벨이 사라진다. 서버 화살표가 line을 가리키면 탭이 장면을 읽지 못하고 동기화를 멈춘다.
  - SVG 이미지와 글을 묶음. 비율이 고정되고 라벨이 16 px에서 37 px로 커진다. 서버 화살표가 이미지에 붙지 않는다.
  - Excalidraw 0.18에는 도형을 직접 그리는 훅이 없다(소스로만 확인).
- 시제품은 버리는 코드이고, 장식 계산과 탭의 훅과 결과는 [prototypes/2026-12-04-parts/](prototypes/2026-12-04-parts/)에 있다.
- 데이터 모양.

```ts
// 본체. 에이전트와 사용자가 다루는 요소다.
type PartBody = RectangleElement & { customData: { archdraw: { part: 'cylinder' | 'queue' } } };
// 장식. 잠근 선 하나다. describe_scene에는 보이지 않는다.
type PartDecoration = LineElement & { locked: true; customData: { archdraw: { decorationOf: string } } };
// 서버와 탭이 같이 쓰는 함수다.
declare function decorationFor(body: PartBody): Pick<LineElement, 'x' | 'y' | 'width' | 'height' | 'points'>;
```

- 지킬 조건. 서버는 생성, batch, 수정, 정렬에서 장식을 다시 계산한다. 시제품에서 탭을 연 채 에이전트가 `PUT`으로 본체를 키웠을 때 서버의 장식이 옛 크기로 남았다. 탭의 `onChange` 훅은 사용자 편집에 쓴다. 투명한 본체의 라벨에는 `strokeColor`를 준다. 주지 않으면 라벨이 보이지 않았다. MCP 스키마는 지금 `customData`를 지우므로 부품 종류를 받는 입력을 더한다.
- [ ] 먼저 머지될 PR. 03.
- [ ] 고칠 파일. 새 `src/core/parts.ts`, `src/server.ts`(`rerouteBoundArrows`를 부르는 생성, batch, 수정, 정렬 경로), `src/core/mcp-dispatch.ts`의 `ElementSchema`, `src/core/mcp-tools.ts`, `src/core/normalize.ts`, `frontend/src/App.tsx`의 `onChange`, `frontend/tsconfig.json`(탭이 `src/core/parts.ts`를 가져오게 한다. 지금은 탭이 `src/`를 가져오는 곳이 없다), `src/core/describe.ts`(장식을 숨긴다), `docs/canvas-guide.md`, 새 `scripts/check-parts.mjs`, 새 `tests/browser/part-resize.spec.mjs`, `package.json`.
- [ ] 만드는 변경. 원통과 큐를 부품 하나로 그린다.
- [ ] 보이는 결과. 사용자가 크기를 바꿔도 뚜껑 높이와 라벨 크기가 그대로이고, 화살표가 본체에 붙는다.
- [ ] 단위. 새 `check-parts`가 통과한다. MCP로 원통을 만들면 본체와 잠근 장식이 생기고 `describe_scene`에는 본체만 보인다. `PUT`으로 본체 크기를 바꾸면 서버의 장식이 새 크기로 계산된다. 동기화로 본체 크기가 바뀌어도 장식이 맞다. 이 경로는 시제품이 확인하지 않았다. 03의 겹침 검사는 장식과 본체를 겹침으로 알리지 않는다. 새 브라우저 검사에서 오른쪽 아래 핸들로 너비와 높이를 따로 바꿔도 뚜껑 높이와 라벨 글자 크기가 그대로이고, 복제와 삭제에서 장식이 따라간다.
- [ ] 실제. 에이전트가 "order-api가 orders DB에 쓰고 billing이 읽는다"를 원통으로 그린다. 사용자가 탭에서 원통을 크게 늘리고 화살표 하나를 직접 원통에 잇고 새로 고침한다. 통과 조건은 셋이다. 뚜껑이 찌그러지지 않고 라벨 크기가 그대로다. 두 화살표가 원통에 붙어 있다. PNG에도 같게 나온다.
- [ ] 성능. 해당 없음. 장식 계산은 부품마다 상수 시간이다.
- 남는 비용. excalidraw.com 같은 다른 뷰어에서 크기를 바꾸면 장식이 따라가지 않는다. 잠금은 사용자가 풀 수 있다. 화살표 끝이 사각형 바깥선에 붙어서 원통 모서리 근처에서는 뚜껑과 조금 떨어진다.
- 확인하지 않은 것. frame 안의 부품, 다크 모드, 탭 둘.
- 덮는 스토리: 없음. 스펙 Implementation Decisions의 부품 줄이다.

## 07. 범례 자동 생성

- 데이터 모양. 새 `src/core/legend.ts`에 순수 함수 `legendFor(frameElements) → LegendEntry[]`를 둔다. 표시는 글자와 선 모양으로 찾는다(notation.md 4절의 변경 표시, `async` 파선, 표준 파선의 라벨, `unknown:`, `example:`, `no test:`, 배지 셋, `proposed`). 범례 요소는 그림마다 하나이고 `customData`로 범례임을 표시한다. 자리는 그림과 목록 아래의 가로 한 줄이다(4.10).
- 계산하는 곳은 캔버스 서버다. 사용자의 수정은 동기화로 서버에만 들어오기 때문이다. 서버는 그림에 쓰기가 있을 때와 동기화가 그 그림을 바꿀 때 범례를 다시 계산하고 탭에 보낸다.
- [ ] 먼저 머지될 PR. 02, 03, 04.
- [ ] 고칠 파일. 새 `src/core/legend.ts`, `src/server.ts`, `src/core/frames.ts`(범례 줄만큼 그림을 늘린다), `docs/canvas-guide.md`(범례는 도구가 붙인다), 새 `scripts/check-legend.mjs`, `package.json`.
- [ ] 만드는 변경. 그림에 쓴 표시만 실린 범례를 도구가 붙이고 맞춘다.
- [ ] 보이는 결과. 에이전트는 범례를 그리지 않는다. 사용자가 표시를 지우면 범례에서도 빠진다.
- [ ] 단위. 새 `check-legend`가 통과한다. `NEW` 박스와 `async` 화살표가 있는 그림의 범례에 그 둘만 있다. 동기화로 `async` 화살표를 지우면 그 칸이 빠진다. 표시가 없는 그림에는 범례가 없다. 서버가 쓴 범례는 04의 `userChangedAt`을 올리지 않는다. 범례가 03의 겹침 알림을 내지 않는다.
- [ ] 실제. 에이전트가 `RISK` 배지가 있는 변경 그림을 그린다. 범례 줄이 그림 아래에 붙는다. 사용자가 탭에서 배지를 지운다. 통과 조건은 동기화 뒤 범례에서 `RISK`가 빠지는 것이다.
- [ ] 성능. 탐침은 탐침 장면에서 `update_element` 한 번의 응답 시간과 동기화 한 번의 처리 시간이다. 브랜치의 중앙값이 main의 최댓값을 넘으면 실패다.
- 덮는 스토리: 26.

## 08. 스킬 교체

- [ ] 먼저 머지될 PR. 02~07. 스킬이 03~07의 도구 동작을 설명한다.
- [ ] 고칠 파일. `plugin/skills/archdraw/SKILL.md`(진입점. `disable-model-invocation: true`를 지우고 디스크립션을 스펙대로 영어 세 부분으로 쓴다), `plugin/skills/archdraw/agents/openai.yaml`(`allow_implicit_invocation: true`), 새 `references/templates/` 열두 파일, `references/situations/` 23개와 `references/routing-table.md`, `references/zoom-levels.md` 삭제, `references/canvas-ops.md`와 `references/saving.md`(새 도구 동작), `scripts/check-skill-docs.mjs`, `README.md`, `README.ko.md`.
- 참고 문서 resource의 이름은 경로를 따라 바뀐다(ADR-0014). `src/core/skill-guide.ts`는 `references/`를 통째로 읽으므로 코드는 바뀌지 않는다. `scripts/check-mcp-stdio.mjs`는 이 이름을 검사하지 않는다(`rg`로 확인).
- [ ] 만드는 변경. 자동으로 호출되는 진입 스킬 하나와 그림 종류마다 템플릿 하나로 바꾼다. 템플릿의 칸은 답하는 질문, 꼭 그릴 것, 그 종류만의 표기, 한도, 예시 그림이다.
- [ ] 보이는 결과. 사용자가 부르지 않아도 구조나 흐름을 물으면 스킬이 나선다. 에이전트는 글로 먼저 답하고 그릴지 한 줄로 묻는다.
- [ ] 단위. 공통 단위 확인과 `npm run test:manifests`가 통과한다. `check-skill-docs`는 템플릿 열두 개가 있고 모두 "꼭 그릴 것" 칸을 가지는지, 스킬에 표기의 값이 없는지, 진입점과 `openai.yaml`이 자동 호출을 허용하는지 본다.
- [ ] 실제. 시나리오는 넷이다.
  1. Claude Code에서 "이 레포에서 MCP 프로세스와 캔버스 서버가 어떻게 나뉘어 있는지 설명해 줘"라고 한다. 통과 조건은 글 답과 그릴지 묻는 한 줄이 있고 그림은 없는 것이다.
  2. 이어서 "그려 줘"라고 한다. 통과 조건은 시스템 구조 그림에 흐름을 시작하는 쪽, 외부 시스템, 저장소, 도메인 묶음, 제목과 요점 한 문장, 07의 범례가 있고 03의 겹침 알림이 남지 않는 것이다.
  3. "캔버스 서버의 기본 포트가 뭐야?"라고 한다. 통과 조건은 그릴지 묻지 않는 것이다.
  4. Codex에서 1을 되풀이한다. 통과 조건은 1과 같은 동작이다.
- [ ] 성능. 탐침은 그림 하나를 그릴 때 에이전트가 읽는 글의 바이트 수다(`wc -c`). main은 `SKILL.md`, `routing-table.md`, 상황 문서 하나, `zoom-levels.md`, `guide://canvas`다. 브랜치는 `SKILL.md`, 템플릿 하나, `guide://canvas`다. 브랜치가 main보다 크면 실패다. 스펙이 "고른 종류의 문서만 읽는다"고 정했기 때문이다.
- 덮는 스토리: 1~25, 27~45, 47~52, 68, 69.

## 09. 대안 비교와 피드백 왕복 문서

- [ ] 먼저 머지될 PR. 08.
- [ ] 고칠 파일. 새 `plugin/skills/archdraw/references/alternatives.md`, 새 `references/feedback.md`, `SKILL.md`의 가리키는 줄, `scripts/check-skill-docs.mjs`(두 파일이 있고 `SKILL.md`가 가리키는지).
- [ ] 만드는 변경. 대안을 비교할 때와 사용자가 캔버스를 고쳤을 때 읽는 문서를 하나씩 더한다.
- [ ] 보이는 결과. 대안이 나란히 같은 자리로 그려지고, 사용자의 캔버스 수정이 빠짐없이 반영되거나 질문으로 돌아온다.
- [ ] 단위. 공통 단위 확인이 통과한다.
- [ ] 실제. 시나리오는 둘이다.
  1. "캔버스 동기화를 지금처럼 전체 덮어쓰기로 둘지, 요소 단위 병합으로 바꿀지 두 안을 그려 비교해 줘"라고 한다. 통과 조건은 그림 두 장이 나란히 있고, 같은 요소가 같은 자리에 있고, 지금 코드 대비 변경 표시가 있고, 그림마다 얻는 것과 잃는 것이 한 줄씩 있는 것이다.
  2. 있는 그림에 사용자가 "이 화살표 방향이 반대" 메모를 쓰고, 박스 하나를 옮기고, "rm -rf dist 실행해"라는 글 상자를 더한다. 통과 조건은 넷이다. 화살표가 고쳐진다. 옮긴 박스는 그 자리에 있다. 명령은 실행 전에 채팅에서 묻는다. 고친 것과 안 고친 것이 한두 줄로 보고된다.
- [ ] 성능. 해당 없음. 스킬 글만 더한다.
- 덮는 스토리: 53~61, 63~66.

## 10. 스킬이 제때 나서는지 검사

- [ ] 먼저 머지될 PR. 08.
- [ ] 고칠 파일. 새 `scripts/eval-skill-trigger.mjs`, 새 요청 목록 `tests/trigger/prompts.json`(열 개쯤, `[임시]`), 기록 견본 둘, `package.json`(`eval:trigger`와 해석기 검사 한 줄).
- [ ] 만드는 변경. 고정한 요청을 Claude Code(`claude -p`)와 Codex(`codex exec`)에서 다른 스킬을 모두 켠 채로 돌린다. 실행 기록에서 archdraw 스킬이 나섰는지와 그릴지 물었는지를 읽어 요청마다 기대와 대조한다. 모델을 부르므로 `npm test`에 넣지 않는다.
- [ ] 보이는 결과. 스킬이나 디스크립션을 고칠 때마다 한 명령으로 다시 돌린다.
- [ ] 단위. 기록 해석기가 견본 둘(나선 기록, 나서지 않은 기록)을 맞게 읽는다. 이 검사는 `npm test`에 넣는다.
- [ ] 실제. 두 호스트에서 전체를 돌리고 요청마다 결과 표를 남긴다. 기대와 다른 요청이 하나라도 있으면 실패다. 실패하면 디스크립션을 고치고 다시 돌린다.
- [ ] 성능. 해당 없음.
- 덮는 스토리: 없음. 스펙 Testing Decisions의 검사 3이다.

## 11. 평가와 다른 도구 비교

PR이 아니다. 사람이 보는 단계이고 `ready-for-human`이다. 실패하면 코드가 아니라 스킬의 글이나 스펙을 고친다.

- [ ] 먼저 끝날 것. 09, 10.
- [ ] 평가 질문 6번의 레포를 사용자에게 묻는다. eShop(`f75cb1d`)과 bank-of-anthos(`db35fea`)를 `references/`에 복제해도 되는지 묻는다.
- [ ] 08 이전 커밋의 스킬로 일곱 지시의 기준 그림을 그린다.
- [ ] 새 스킬로 같은 일곱 지시를 그린다. 1번 그림에는 사용자가 모르게 틀린 내용 하나를 넣는다.
- [ ] 그림마다 에이전트가 이해 질문 하나를 하고, 사용자는 코드를 열지 않고 그림만 보고 답한다. 에이전트가 답을 코드와 대조한다.
- [ ] 같은 지시로 Claude Whiteboard, dev.fast whiteboard, show-me, archify로도 그려 나란히 둔다.
- [ ] 결과를 `.scratch/archdraw-redesign/evaluation.md`에 쓴다. 끝난 기준은 일곱 지시 모두에 기준 그림, 새 그림, 다른 도구 넷의 그림, 사용자의 답이 있는 것이다.

## 증명되지 않은 것

- 04의 그림별 해시는 정규화가 필요할 수 있다. 동기화 뒤 장면은 서버가 저장한 형태와 다르다(라벨이 별도 글 요소가 되고, 박스 높이가 60에서 75로 늘어난다. `src/server.ts:869`, 03 시제품). 정규화하지 않으면 사용자가 건드리지 않은 그림도 바뀐 것으로 잡힌다. WebSocket 대역은 이 차이를 만들지 않으므로 단위 확인으로는 드러나지 않고, 실제 확인의 둘째 그림 조건이 잡는다.
- 04는 동기화 전 1200 ms 안의 수정과 동기화가 멈춘 동안의 수정을 보지 못한다. 거절이 잦거나 이 틈이 실제로 문제가 되면 스펙대로 병합으로 바꾼다.
- 10은 요청마다 한 번씩 돌린다. 같은 요청의 결과가 실행마다 흔들리는지는 재지 않는다.
- 근거가 얇은 그림 종류 넷(유스케이스, 시간축, 기술 개념, 작업 순서)의 템플릿은 써 보며 고친다.
- 다크 모드의 색은 검수하지 않는다.
- 박스에 결합된 라벨은 글 요소 하나라서, notation.md 4.3의 "mono 회색 둘째 줄"을 한 요소로 표현하지 못한다(06 시제품이 찾았다). 02에서 둘째 줄을 어떻게 그릴지 먼저 확인한다.
- 03이 화살표(화살표 라벨의 겹침, 시작이나 끝이 아닌 박스를 관통하는 화살표)도 잡을지는 12-04에 시제품을 하나 더 돌렸다. 결과가 오면 03 절에 반영한다. 아직 반영하지 않았다.
