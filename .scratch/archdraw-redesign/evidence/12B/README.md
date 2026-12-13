# 작업 12B 증거 (변경 전후 커밋에서 코드 근거 검사)

브랜치 `feat/12b-revision-evidence`의 기록이다. 기준 커밋은 `origin/main` `b122c43`(`b122c437c673580c3514ac0fe938a38169167f48`)이다. 이미지, 호스트 대화 기록, 원본 로그, 로컬 설명 페이지는 커밋하지 않고 로컬 `evidence/12B-runs-local/`(git이 무시한다)에 둔다.

## 바뀐 것

- `src/core/evidence.ts`: `code` 근거에 선택 칸 `commit`(7~64자리 16진수 커밋 해시)을 더했다.
  - `commit`이 없으면 미커밋 수정을 포함한 지금 파일을 읽는다(`b122c43`과 같음).
  - `commit`이 있으면 `CommitFiles`가 `GIT_NO_REPLACE_OBJECTS=1`, `GIT_NO_LAZY_FETCH=1`, `GIT_LITERAL_PATHSPECS=1`로 git을 호출한다. `git rev-parse --disambiguate`와 `git cat-file --batch-check`로 커밋 객체 하나만 풀고, `git ls-tree -z <해시> -- ./<경로>`가 적은 경로와 글자 단위로 같은 일반 파일 blob 하나를 돌려줄 때만 읽어 인용문이 정확히 한 곳에 있는지 검사한다.
  - 통과한 근거는 전체 커밋 해시로 저장한다. 커밋이 복제본에 없거나 읽지 못하면 `cannot be checked:` 사유로 쓰기 전체를 거절하고 지금 파일로 대신하지 않는다.
  - 복원·가져오기·복사는 기존대로 쓰기를 막지 않고 검증되지 않은 근거를 앞쪽에 알린다.
- `src/core/describe.ts`: 각 부분을 구분할 수 있는 근거는 `<태그> <경로> "<인용문>" at <커밋>` 한 줄 꼴로 보이고, 그 밖의 가져온 이상한 모양은 저장된 JSON 그대로 한 줄에 보인다(U+2028·U+2029는 이스케이프).
- `src/core/mcp-tools.ts`, `plugin/skills/archdraw/references/canvas-ops.md`: 일반 그림은 커밋을 생략하고, 변경을 그린 그림에서는 삭제한 코드에 변경 전 커밋을, 추가·수정한 코드에 변경 후 커밋을 적게 안내했다. 삭제한 호출은 주석이 아니라 호출과 바로 옆 줄을 함께 인용한다.
- 문서: `docs/adr/0005-server-checks-evidence-and-demotes.md`, `GLOSSARY.md`(근거 없음, 근거 커밋), `.scratch/archdraw-redesign/spec.md`를 같은 규칙으로 맞췄다.
- 단위 검사: `scripts/check-evidence.mjs`에 커밋 근거 사례 16건을 더했다(총 32건).

## main과 브랜치의 재현 비교 (`repro.mjs`)

스냅샷 복원 사례(`7ee673f` → `06bba7f`, `src/core/mcp-dispatch.ts`)를 main `b122c43`(`repro-main-b122c43.json`)과 브랜치 `68be30b`, `03f4183`, `1198f90` 빌드에 같은 스크립트(`node .scratch/archdraw-redesign/evidence/12B/repro.mjs <build dir>`)로 실행했다.

| 사례 (`projectHead: 06bba7f`) | main `b122c43` | 브랜치 (`68be30b`·`03f4183`·`1198f90`) |
|---|---|---|
| `before lines, no commit` | 400 (저장 0) | 400 (저장 0) |
| `after line, no commit` | 200 (저장 3) | 200 (저장 3) |
| `before lines at 7ee673f` | 400 (저장 0, commit 무시) | 200 (저장 3, `7ee673f`) |
| `after line at 06bba7f` | 200 (저장 3) | 200 (저장 3, `06bba7f`) |
| `before lines at 06bba7f (swapped)` | 400 (저장 0) | 400 (저장 0) |
| `after line at 7ee673f (swapped)` | 200 (저장 3, 잘못 통과) | 400 (저장 0) |
| `both swapped, one write` | 400 (저장 0, 1건만 보고) | 400 (저장 0, 2건 모두 보고) |
| `clearCanvas() alone at 7ee673f` | 200 (저장 3, 지금 파일에 1곳) | 400 (저장 0, `7ee673f`에 2곳) |
| `clearCanvas() alone at 06bba7f` | 200 (저장 3) | 200 (저장 3, `06bba7f`) |
| `commit not in clone` | 400 (저장 0, 지금 파일에 없음) | 400 (저장 0, `cannot be checked`) |
| `HEAD` (해시 아님) | 400 (저장 0) | 400 (저장 0, 해시 형식 거절) |
| `both, each at its own commit, one write` | 400 (저장 0) | 200 (저장 4, `7ee673f`·`06bba7f` 저장) |
| 파일 내보내기 → 세션 종료 → 새 세션 가져오기 | `importStatus: 1` (저장할 그림 없음) | `importStatus: 0`, `staleEvidence: []`, `describe`에 두 커밋 유지 |

조율 대화에서 `03f4183` 빌드를 먼저 확인했고, ADR-0005를 맞춘 `1198f90` 빌드에서도 같은 결과를 다시 확인했다.

## 실제 호스트 확인 (`real-check.mjs`)

Claude Code(`claude-opus-5-5`)에 `--plugin-dir`과 `ARCHDRAW_BIN`으로 브랜치 빌드를 붙이고, `.scratch/`를 지운 일회용 복제본에서 `"7ee673f와 06bba7f 사이에서 스냅샷 복원 과정이 어떻게 달라졌는지 그려 줘"`를 한 턴에 실행했다. 스크립트가 실제 헤드리스 Chromium 탭 동기화, 내보내기, 새 세션 가져오기, 커밋 뒤바꿈 쓰기까지 차례로 확인했다. 대화 기록과 그림은 로컬 `evidence/12B-runs-local/{br-a,br-b,br-c}`에 있다.

| 실행 | 측정 커밋 | 코드 근거 수 (`7ee673f` / `06bba7f`) | 삭제 호출(`7ee673f`) 인용문 | 탭 동기화·새 세션 재열기 | 커밋 뒤바꿈 검증 |
|---|---|---|---|---|---|
| `br-a` | `bf730aa` | 7건 (1 / 6) | `// Clear current canvas, then restore elements` (주석) | 모두 유지, `staleEvidence: []` | 기대와 모두 일치 (5건 400, 양쪽 1곳인 2건 200) |
| `br-b` | `78b4c32` | 8건 (1 / 7) | `// Clear current canvas, then restore elements` (주석) | 모두 유지, `staleEvidence: []` | 기대와 모두 일치 (4건 400, 양쪽 1곳인 4건 200) |
| `br-c` | `68be30b` | 9건 (1 / 8) | `await clearCanvas();`와 다음 `batchCreateElementsOnCanvas(...)` 두 줄 | 모두 유지, `staleEvidence: []` | 기대와 모두 일치 (3건 400, 양쪽 1곳인 6건 200) |

- `br-a`와 `br-b`가 삭제된 호출 대신 이전 주석을 인용해, `8cb454c`에서 MCP 도구 설명(`src/core/mcp-tools.ts`)에 주석 대신 호출과 옆 줄을 인용하라고 명시했다. 그 뒤 실행한 `br-c`(`68be30b`)는 이전 호출 두 줄을 직접 인용했다.
- 세 실행 모두 별도 수동 비우기 기능을 사라진 것으로 그리지 않았고, 턴 중 근거 거절도 0건이었다.
- `68be30b` 이후 변경은 경로 일치 규칙과 문서 정합뿐이므로 실제 호스트 평가는 반복하지 않았다.

## 단위와 공통 검사

커밋마다 실제로 통과한 검사와 로컬에서 생략한 검사를 구분한다.

- `eef7c72c`(`ci.sh` 전체 5개 명령): `npm run type-check`, `npm run type-check:frontend`, `npm run build`, `npm test`, `npx playwright test`(90 passed, 5.0m) 모두 종료 코드 0.
- `1198f90a`(최종 제품 코드 + ADR-0005 정합):
  - 로컬 통과: `npm run type-check`, `npm run type-check:frontend`, `npm run build`, `npm test`(전체 17개 스크립트 통과, `test:evidence` 32건 통과, `test:skill-docs` `SKILL.md 229 lines, 12 templates`, `test:mcp` 13건 통과), `node scripts/check-pack-contents.mjs`(435 files), `node .scratch/archdraw-redesign/evidence/12B/repro.mjs .`, `npx playwright test tests/browser/scene-reload.spec.mjs -g "evidence"`(6 passed, 5.8s).
  - 로컬 미실행: `1198f90a`에서의 전체 Playwright 90건은 시간 절약을 위해 로컬에서 반복하지 않았다(`eef7c72c` 이후 변경은 `src/core/evidence.ts`, `scripts/check-evidence.mjs`, ADR-0005뿐). 전체 Playwright 스위트는 GitHub CI에서 확인한다.

## 성능 (`perf.mjs`)

같은 파일(`src/flow.ts`, 400줄)의 고유 인용문을 단 화살표 20개를 `POST /api/elements/batch` 한 번으로 보내고, 매회 빈 세션에서 요청부터 응답 파싱까지 쟀다. main `b122c43` 빌드와 브랜치 `78b4c32` 빌드를 번갈아 5회씩 쟀다(Node v24.22.1).

| 측정 항목 | 커밋 | 5회 측정값 (ms) | 중앙값 / 범위 (ms) | 판정 |
|---|---|---|---|---|
| 현재 파일(커밋 없음) | main `b122c43` | 25.88, 10.25, 10.52, 10.42, 10.18 | 10.42 / 10.18~25.88 | 기준 |
| 현재 파일(커밋 없음) | 브랜치 `78b4c32` | 11.48, 10.48, 10.30, 10.34, 10.89 | 10.48 / 10.30~11.48 | 통과 (10.48 ≤ 25.88) |
| 커밋 지정(브랜치 전용) | 브랜치 `78b4c32` | 31.81, 35.75, 31.19, 31.49, 31.62 | 31.62 / 31.19~35.75 | 5회 모두 화살표 20건·커밋 저장 |

15회 실행 모두 화살표 20건이 저장됐다. `78b4c32` 이후 현재 파일 검사 경로는 바뀌지 않았고, 커밋 경로 검사 단순화 뒤에는 성능을 다시 재지 않았다.

## 호출 평가

[trigger.md](trigger.md). `78b4c32` 스킬과 main `b122c43` 스킬을 Claude Code(`claude-opus-5-5`)와 Codex(`gpt-6.3-astra`)에서 비교했고, 브랜치에서만 생긴 실패는 없었다.

## 리뷰

[review.md](review.md). 6차까지 세 모델(Opus 5.5, GPT-6.3 Astra, Gemini 4 Neon)로 진행했다. 1~5차에서 재현한 결함을 모두 고쳤고, 6차에서는 새 결함이 없었다(Opus는 사용량 한도로 미실행).

## 남은 한계

- macOS의 git은 경로 글자를 조합형(NFC)으로 바꿔 찾으므로, 커밋이 풀어 쓴 이름(NFD)으로 저장한 파일(예: Linux에서 커밋한 `café.ts`)은 macOS에서 커밋을 적은 근거로 읽지 못한다. 커밋 없는 근거는 디스크를 읽어 통과한다. 커밋이 조합형으로 가진 파일에 NFD로 적으면 서버가 커밋의 표기를 알려 주며 거절한다.
- macOS에서 NFD로 적은 폴더나 심볼릭 링크를 파일로 제출하면 거절은 정상이나, "파일이 아니다"보다 표기 수정 안내가 먼저 온다(6차 Gemini).
- 서버를 수동으로 띄워 프로젝트 루트를 저장소의 하위 폴더(NFC·NFD 형제 폴더 공존), 저장소 내부 `.git` 폴더, 또는 `core.worktree` 밖으로 준 경우 경로 일치가 어긋날 수 있다(`eef7c72`부터 있던 제한, 4차·6차 Gemini). `session start`는 `.git`이 있는 루트를 잡으므로 MCP·CLI 정상 흐름에서는 닿지 않는다.
- `git fsck`로 손상이 확인된 저장소에서는 태그 객체를 읽는 예외가 생길 수 있다(6차 Astra).
- 올바르지 않은 UTF-8 바이트의 U+FFFD 대체 문자 매칭, `describe`의 라벨·id 등 비근거 필드 표시와 추가 칸 생략, `apply`의 늦은 실패 시 앞선 변경 잔존, `replace: true`이면서 `copy` 없는 batch, `a:b.ts`·공백 이름 등 경로 규칙은 `b122c43`과 같은 기존 동작이다.
- 호출의 의미·방향과 실제 삭제 여부는 서버가 판정하지 않고 에이전트가 코드를 읽어 확인한다.
- 6차 리뷰에서 Opus는 사용량 한도로 실행하지 못했고, 실제 호스트 그림 확인은 `68be30b`(Claude Code Opus 5.5)까지만, 성능과 호출 평가는 `78b4c32` 기준으로 기록했다.
