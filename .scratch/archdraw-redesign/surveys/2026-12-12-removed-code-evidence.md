# PR에서 사라진 호출은 어느 코드로 확인할까

2026-12-12. **사용자가 변경 전후 커밋을 구분하는 방식을 선택했다. 아직 구현하지 않았다.** PR에서 없앤 호출은 변경 전 코드에, 추가하거나 수정한 동작은 변경 후 코드에 연결한다. 에이전트가 실제 동작의 차이를 읽고, 캔버스 서버는 지정한 버전의 파일에서 인용문이 한 곳에 있는지 검사한다. 평소 작업 중인 그림은 지금 파일을 계속 쓴다.

에이전트는 [앞서 합의한 대로](../research.md#정한-것) PR 변경 목록과 관련 파일의 변경 내용을 읽고 그림의 누락을 보완한다. 이번에 정한 서버 검사는 그림을 다시 볼 때도 삭제된 호출의 근거를 확인하기 위한 것이다.

## 실제로 일어난 일

archdraw `a100c8a`, Node 24.22.1. 커밋 `06bba7f`가 스냅샷 복원 과정에서 별도로 캔버스를 비우던 호출을 없앴다. 사용자가 캔버스 비우기를 직접 요청할 때 쓰는 [다른 호출](../../../src/core/mcp-dispatch.ts#L479)은 남았다.

1. **Git에서 확인했다.** `git diff 7ee673f 06bba7f -- src/core/mcp-dispatch.ts`로 복원 처리부를 읽었다. 변경 전 628~629행은 `await clearCanvas();` 뒤에 `batchCreateElementsOnCanvas(snapshot.elements, { copy: true })`를 호출한다. 변경 후 [628행](../../../src/core/mcp-dispatch.ts#L628)은 `replace: true`를 함께 보낸다.
2. **서버에 직접 보냈다.** `npm run build:server` 후 별도 임시 홈에서 캔버스 세션을 시작했다. 박스 둘과 화살표 하나를 `POST /api/elements/batch`로 보냈다. 화살표에 변경 전 두 줄을 코드 근거로 붙이면 HTTP 400, 저장된 요소 0개였다. 인용문만 변경 후 한 줄로 바꾸면 HTTP 200, 저장된 요소 3개였다. [서버가 저장 전에 묶음 전체를 검사한다](../../../src/server.ts#L1034). 화면을 열어 본 실험은 아니다. 임시 세션은 종료했다.
3. **같은 인용문을 각 버전에서 검사했다.** 각 커밋의 해당 파일만 `git archive`로 임시 폴더에 꺼냈다. [기존 findEvidenceProblems](../../../src/core/evidence.ts#L98)에 그 폴더, 같은 경로와 아래 인용문을 넣었다. 현재 서버가 커밋을 선택해 주는 기능은 없다.

| 인용한 부분 | 변경 전 7ee673f | 변경 후 06bba7f 및 로컬 a100c8a |
|---|---|---|
| 복원 전 비우기와 이어지는 복원 호출 두 줄 | 통과 | 없음 |
| 변경 후 복원 호출 한 줄 | 없음 | 통과 |
| 비우기 호출 `await clearCanvas();`만 | 두 곳이라 거절 | **다른 기능인 479행에서 통과** |

4. **Archify도 실행했다.** [verifyRepositoryEvidence](../../../references/archify/archify/renderers/shared/repository-evidence.mjs#L155)에 이 레포의 주소, 각 커밋의 전체 식별자, 위 파일 628행을 넣었다. 전후 모두 통과했다. 두 버전 모두 그 줄이 존재한다. 파일 자체가 사라진 `src/core/pidfile.ts` 1행은 `bbf61d6`에서 통과하고 `40da346`에서 거절됐다. 로컬에 없는 커밋도 거절됐다. 확인한 범위는 파일과 줄의 존재다.

**해석.** 지금 파일에 남은 같은 이름의 호출만 인용하면 전혀 다른 동작을 근거로 삼아도 검사에 통과한다. 바뀌기 전 파일과 호출 주변 문맥이 모두 필요하다. 이전에 호출이 있었다는 사실만으로 기능의 삭제까지 입증할 수는 없다. 에이전트가 변경 후 이동·이름 변경·대체 여부를 확인해야 한다.

## 선택지와 추천

- **가. 에이전트가 대조하고 이전 코드 위치를 PR 설명에 남긴다.** [visual-explainer의 검수 지침](../../../references/visual-explainer/plugins/visual-explainer/commands/fact-check.md#L9)과 [summarize-pr의 삭제 줄 연결](../../../references/mellamopablo-skills/skills/summarize-pr/template.html#L949)을 참고한 안이다. 서버 변경이 없다. 그림만 따로 불러오면 근거를 잃는다. 삭제된 선에 대해서는 [모든 선에 근거 태그를 요구하는 지침](../../../plugin/skills/archdraw/references/canvas-ops.md#L164)에 예외가 필요하다.
- **나. 그림의 근거 태그에 인용한 버전을 남긴다. 추천.** [PR Lens의 변경 전후 구분](../../../references/pr-lens/packages/agent-skill/references/graph-document.md#L367)과 [dev.fast Whiteboard의 버전별 파일 읽기](../../../references/whiteboard/packages/review/src/review-api/local-data.ts#L1636)를 참고했다. PR에서 삭제한 호출은 비교 기준 커밋의 당시 경로와 인용문으로, 변경 후 동작은 PR 최종 커밋으로 확인한다. 도면만 남겨도 다시 확인할 수 있다. 서버에 지정한 커밋을 읽는 기능이 필요하다. 커밋이 없으면 확인할 수 없다고 알리고 다른 버전의 같은 문구로 대신하지 않는다.
- **다. 변경 전후 그림을 따로 보관한다.** [drawio-skill의 그림 비교](../../../references/drawio-skill/skills/drawio-skill/scripts/prdiff.py#L32)와 [Archify의 그림 단위 버전](../../../references/archify/archify/renderers/shared/repository-evidence.mjs#L164)에서 착안했다. 시점별 전체 구조를 비교할 때 유용하다. 호출 하나의 차이를 보려 해도 두 그림을 관리해야 하며, 과거 원문 확인은 별도로 필요하다.

구현할 때 [ADR-0005](../../../docs/adr/0005-server-checks-evidence-and-demotes.md)의 현재 파일 전용 원칙에 PR의 특정 버전을 설명할 때만 예외를 둔다. 기존의 인용문 일치 검사와 변경 전후 버전 구분을 함께 쓰는 것은 archdraw의 결정이다. 참고 레포에서 이 두 검사를 함께 수행하는 사례는 확인하지 못했다.

## 검수 범위와 출처

[위키 색인](../../../wiki/index.md)에서 [코드 이해 도구 비교](../../../wiki/comparisons/code-understanding-tools.md), [PR Lens](../../../wiki/summaries/pr-lens.md), [Archify](../../../wiki/summaries/archify.md), [Atlas](../../../wiki/summaries/atlas-codebase-map.md), [PR 검토 글](../../../wiki/summaries/summarize-pr-article.md)을 거쳐 원문을 읽었다. [지정 레포](../design-refs.txt) 19곳과 Atlas, GitDiagram을 확인했다. 아래 경로는 각 로컬 복제본 기준이다. ‘없음’은 읽은 범위에서 삭제 전 코드의 인용·대조 절차를 찾지 못했다는 뜻이다. 실행은 위에 명시한 항목에 한한다.

[GitHub의 리뷰 댓글 API](https://docs.github.com/en/rest/pulls/comments#create-a-review-comment-for-a-pull-request)는 삭제한 줄을 변경 전 쪽에 연결한다. [Git의 변경 비교 문서](https://git-scm.com/docs/git-diff)는 세 점 비교에서 두 커밋의 공통 조상을 시작점으로 쓴다고 설명한다. 실제 PR을 다룰 때는 그 PR이 비교한 두 버전을 확인한다. 직전 커밋 하나만 보면 여러 커밋에 걸친 삭제를 놓칠 수 있다.

| 레포 | 커밋 | 읽은 범위와 확인한 동작 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb211a76` | 구현. PR 공통 조상과 최종 커밋을 구하고 호출 경로와 호출 지점의 출처를 각 버전에서 읽는다. | `packages/review/src/review-api/pull-request.ts:216–244`, `packages/review/src/review-api/local-data.ts:1618–1674,1767–1783`, `packages/whiteboard-document/src/blocks/call_stack_diff.ts:13–56,76`, `packages/whiteboard-document/src/document.ts:548–574` |
| archify | `e37848822238` | 지침·구현·함수 실행. 그림에 고정한 커밋에서 파일과 줄 범위를 검사한다. | `archify/references/repository-authoring.md:15–23,35–48`, `archify/renderers/shared/repository-evidence.mjs:143–170,242–266,306–355` |
| humanlayer-skills | `4d69d20f6e9b` | 지침. 전체 변경과 주변 코드를 읽고 호출 트리의 차이를 그린다. 과거 인용 검사 없음. | `plugins/visual-pr/skills/visual-pr/SKILL.md:22–39`, `plugins/visual-pr/skills/visual-pr/references/show-me.md:84–95` |
| visual-explainer | `9d5f880b7e8e` | 지침. 에이전트가 화살표와 주장을 소스나 Git 기록과 대조한다. | `plugins/visual-explainer/commands/diff-review.md:8–18`, `plugins/visual-explainer/commands/fact-check.md:8–11` |
| answer-me-with-html | `edccab07c012` | 구현. 변경 전후의 줄 번호를 계산한다. 흐름 그림에서 삭제 표시를 지원한다. 과거 인용 검사 없음. | `src/code.js:91–122,139–154`, `src/diff.js:44–48,62–83`, `src/components/flow.js:66–77,185` |
| effective-html | `5ce160a3e76d` | 지침. 전후 배치를 유지하고 가정을 밝힌다. 과거 인용 검사 없음. | `skills/html-diagram/SKILL.md:27–35,42–48`, `skills/html-plan/SKILL.md:28–33` |
| diagram-design | `f6db0decea96` | 지침·구현. 예전 그림에서 사라진 요소의 삭제 표시와 설명을 검사한다. | `skills/diagram-design/references/type-architecture-delta.md:32,77,124`, `scripts/verify-architecture-delta.py:502–513,538–557` |
| excalidraw-diagram-skill | `8646fcc9f74f` | 지침·구현. 실제 이름과 예시를 권하고 그림 형식을 확인한다. 과거 인용 검사 없음. | `SKILL.md:49–78`, `references/render_excalidraw.py:25–33,87–104` |
| Understand-Anything | `b861852dda79` | 구현. 사라진 선언을 두 커밋의 파일과 대조한다. 호출문 삭제 판정은 확인하지 못했다. | `understand-anything-plugin/skills/understand/validate-incremental-symbols.mjs:213–281,317–374` |
| pr-lens | `d94e0b076e7c` | 지침·자료 형식. 보통 변경 후 버전을 가리키고 삭제한 요소는 변경 전 버전을 지정한다. 삭제한 함수 예시 두 건을 확인했다. | `packages/agent-skill/references/graph-document.md:364–367`, `packages/schema/src/primitives.ts:189–212`, `packages/schema/src/examples/postmark-refactor.ts:114–146`, `packages/cli/src/git.ts:45–59` |
| drawio-skill | `6550495129d9` | 구현. PR 비교에서 양쪽 그림을 읽는다. 별도 기능으로 과거 코드에서 의존성을 그린다. | `skills/drawio-skill/scripts/prdiff.py:32–64,92–116`, `skills/drawio-skill/scripts/drawiodiff.py:222–238`, `skills/drawio-skill/scripts/timelapse.py:68–98,233–251` |
| open-design | `59e4f2ae85de` | 구현. 자체 버전의 HTML을 읽고 댓글 위치를 보존한다. 과거 호출 인용 없음. | `apps/daemon/src/project-file-versions.ts:451–474,519–536`, `apps/web/src/comments/anchor.ts:56–81` |
| anatomy | `1482e8469b0a` | 구현. 예제 빌드 결과를 비교한다. 과거 호출 인용 없음. | `README.md:1–3`, `.github/workflows/ci.yml:67–76` |
| system-design-101 | `b28380a4710c` | 교육 자료. Git 명령 설명에 과거 호출 인용 절차 없음. | `README.md:17–23,251–255`, `data/guides/git-commands-cheat-sheet.md:22–30,54–60` |
| system-design-primer | `ae9bbd7b02d9` | 교육 자료. 설계 면접 절차에 과거 호출 인용 없음. | `README.md:12–20,226–260` |
| stack-diagram | `9175bde8449c` | 지침. 기술 목록과 렌더링 결과를 확인한다. 과거 호출 인용 없음. | `README.md:7–14`, `skills/stack-diagram/SKILL.md:18–35` |
| system-design-academy | `c6160c973a35` | 교육 자료. Git 명령 관련 외부 글을 소개한다. 자체 절차 없음. | `README.md:20–43,290–296` |
| sketchy | `c246cd470511` | 구현. 지정한 화살표를 그림에서 지운다. 과거 호출 인용 없음. | `README.md:3–13`, `src/scene/patch.ts:20–31,97–109` |
| mellamopablo-skills | `72199a8508b0` | 지침·구현. 삭제만 있는 변경은 PR 왼쪽 줄로 연결한다. 이동과 함수 추출을 별도로 대조한다. | `skills/summarize-pr/SKILL.md:156,327–328,383–385`, `skills/summarize-pr/template.html:936–954`, `skills/summarize-pr/scripts/check.mjs:154–197,292–311` |
| atlas | `67528a00599e` | 구현. 커밋과 첫 부모의 파일에서 의존성의 추가·삭제를 구한다. 참조 대상은 현재 파일 목록을 쓰므로 한계가 있다. | `skills/atlas/build.mjs:33–45,124–143,711–740,759–796`, `skills/atlas/viewer.html:697–741` |
| gitdiagram | `c609a294a166` | 구현. 파일 내용의 해시와 화살표의 근거 경로를 확인한다. PR에서 삭제한 호출의 대조 없음. | `src/server/generate/source-context.ts:147–154,193–217,301–328`, `src/server/generate/edge-evidence.ts:35–90` |
