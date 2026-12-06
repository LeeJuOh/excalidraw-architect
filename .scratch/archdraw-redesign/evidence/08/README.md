# 작업 08 증거 (스킬 교체)

**12-06에 `origin/main` `8274439`(배지 수정 PR #16이 머지된 main) 위로 다시 올렸다.** 이 폴더의 문서와 원본 출력은 다시 올리기 전의 커밋 id를 그대로 쓴다. 그 id로 실제로 돌린 기록이기 때문이다. 아래 표가 옛 id와 새 id다. 커밋 열다섯의 `git patch-id --stable`은 다시 올리기 전과 같다. main과 이 브랜치가 함께 고친 파일은 없다. 다시 올린 head에서 돌린 CI는 `ci-rebased/`다.

| 다시 올리기 전 | 다시 올린 뒤 |
|---|---|
| `1d96dcf` | `4cb3ba4` |
| `8b916ec` | `b8942f4` |
| `d5ef59d` | `86d6c59` |
| `6d19846` | `00591ce` |
| `380b857` | `587cf54` |
| `806a2a8` | `b11bc67` |
| `77589aa` | `3bdeaaf` |
| `7d34498` | `bb328a7` |
| `2beac27` | `54d8468` |
| `802a05d` | `1225f00` |
| `0734a4f` | `4900300` |
| `a3752fb` | `8745daf` |
| `eb6807f` | `c0eb36b` |
| `a0d6f06` | `04405df` |
| `c2975c3` | `58d0a89` |

브랜치 `feat/skill-templates`(`origin/main` `17ce7aa`에서 땄다)의 기록이다. 스킬과 문서의 마지막 커밋은 `7d34498`이고, 그 뒤 커밋은 이 폴더만 고친다. 실제 호스트 확인은 그 한 커밋 앞인 `806a2a8`에서 돌렸다(아래 "실제 확인 뒤에 고친 것"). 이미지(`*.png`), 호스트 대화 기록(`real/*/transcript.jsonl`, `codex/transcript.jsonl`), 실행 로그 일부(`real/*/stderr.txt`, `real/*/scene.json`)는 커밋하지 않고 디스크에 둔다.

## 끝난 기준

| 기준 | 결과 | 파일 |
|---|---|---|
| 1. CI 다섯 명령과 `test:manifests` | 통과. `806a2a8`과 `7d34498`에서 여섯 모두 종료 코드 0(Playwright 89개 통과). `check-pack-contents.mjs`(CI에서만 도는 묶음 검사)도 손으로 돌려 통과(22개 경로). 파일은 `7d34498`의 것이다 | `ci.txt`, `ci-*.txt`, `pack-contents.txt` |
| 2. 새 `check-skill-docs` 단언이 고치기 전에 실패 | 통과. 손대지 않은 스킬에서 첫 새 단언이 실패했다. 브랜치 사본을 한 곳씩 되돌린 11가지 경우가 모두 맞는 메시지로 실패하고, 되돌리지 않은 사본은 통과한다 | `check-before-untouched.txt`, `check-mutations.txt` |
| 3. 실제 호스트 1: 설명해 줘 (Claude Code) | 통과. 스킬이 스스로 나섰고(`Skill excalidraw-architect:archdraw`), 글로 답한 뒤 마지막 한 줄로 "이 구조를 시스템 구조 그림으로 그려 드릴까요?"라고 물었다. 캔버스 세션을 열지 않았다 | `real/answers.md` |
| 4. 실제 호스트 2: 그려 줘 (같은 대화) | 한 조건만 판단이 필요하다. 도메인 묶음 대신 프로세스 묶음 둘이 있고 상류·하류 표시는 없다. 나머지 조건(흐름을 시작하는 쪽, 외부 시스템, 저장소, 제목과 요점, 07의 범례, 겹침 알림 0건)은 통과. 아래 "시나리오 2" | `real/answers.md`, `real/s2-draw/layout.json`, `real/summary.json` |
| 5. 실제 호스트 3: 기본 포트 | 통과. 스킬을 부르지 않았고(`Grep` 한 번), 그릴지 묻지 않았다 | `real/answers.md` |
| 6. 실제 호스트 4: 설명해 줘 (Codex) | 통과. 브랜치의 `SKILL.md`를 읽고, 글로 답한 뒤 마지막 한 줄로 "두 프로세스와 브라우저 탭의 연결을 시스템 구조 그림으로 그려 드릴까요?"라고 물었다. MCP 도구 호출은 0건이다 | `codex/answer.md`, `codex/skill-sha256.txt` |
| 7. 크기 탐침 | 통과. main 48633바이트, 브랜치 32419바이트(`7d34498`, 시스템 구조 템플릿, 가장 큰 템플릿과 같다) | `size-probe.txt` |
| 8. 바꾼 검사 단언 목록 | 이 폴더 | `check-changes.md` |
| 9. ADR | 쓰지 않았다. 아래 "ADR" | |

## 커밋

- `1d96dcf`: 상황 문서 23개, `routing-table.md`, `zoom-levels.md`를 지웠다. 근거 태그와 그림 참조 규칙은 `canvas-ops.md`로 옮겼다. 검사에서 상황 23개와 줌 레벨 다섯 이름 단언을 뺐고, 묶음 검사에서 세 파일을 뺐다. 이 커밋에서는 `check-mcp-stdio.mjs`의 시험 준비 단언(`references/situations/`가 있다)이 실패한다. 다음 커밋이 `templates/`로 옮긴다.
- `8b916ec`: 템플릿 열두 개와 그 검사(다섯 칸, 꼭 그릴 것, 표기의 값 없음). `check-mcp-stdio.mjs`와 `check-pack-contents.mjs`를 `templates/`로 옮겼다.
- `d5ef59d`: 새 진입점 `SKILL.md`, `openai.yaml`의 `allow_implicit_invocation: true`, 저장 규칙을 `saving.md`로 옮김. 검사의 "수동 전용"을 "자동 호출 허용"으로 뒤집고, 종류 표와 템플릿의 대조를 더했다.
- `6d19846`: `canvas-ops.md`와 `saving.md`를 03~07의 도구 동작에 맞췄다(쓰기 응답의 겹침과 잘림, 사용자가 고친 그림에 쓰기 거절, 그림 한 장 이미지 내보내기, 원통과 큐 부품, 캔버스가 그리는 범례).
- `380b857`: `README.md`, `README.ko.md`, `package.json`의 설명과 생성된 매니페스트 셋.
- `806a2a8`: `GLOSSARY.md`에 그림 종류 열둘과 확대 그림.
- `7d34498`: 실제 확인 뒤의 검토가 찾은 빈 곳. 아래 "실제 확인 뒤에 고친 것".

## 실제 확인

### 호스트에 이 브랜치의 스킬을 싣는 법

- **Claude Code.** `claude -p --plugin-dir <worktree>/plugin --settings '{"enabledPlugins":{"excalidraw-architect@excalidraw-architect":false}}'`. 두 옵션 모두 그 실행에만 적용된다. 실행 기록의 첫 `init` 이벤트에서 `excalidraw-architect`는 `source: excalidraw-architect@inline`, `path: <worktree>/plugin` 하나뿐이다. 설치된 사본은 꺼져 있다. 스킬을 부른 결과에 `Base directory for this skill: <worktree>/plugin/skills/archdraw`가 있다. 시나리오 2는 `--resume <대화 id>`로 같은 대화를 이었고, 템플릿을 `cat plugin/skills/archdraw/references/templates/system-structure.md`(작업 폴더가 이 워크트리)로 읽었다.
- **Codex.** 임시 `CODEX_HOME`(스크래치 폴더)을 만들고, 이 워크트리를 로컬 마켓플레이스로 더해 플러그인을 설치했다. 사용자의 `~/.codex/config.toml`은 건드리지 않았다(`auth.json`만 심볼릭 링크로 빌렸다). Codex가 `cat <임시 CODEX_HOME>/plugins/cache/.../skills/archdraw/SKILL.md`로 읽은 파일의 sha256은 브랜치의 `SKILL.md`와 같다(`codex/skill-sha256.txt`).
- 프롬프트는 스킬 이름을 부르지 않았다. 모델은 Claude Code `opus`(Opus 5.5), Codex `gpt-6.2-astra`(사용자 설정의 기본값)다.

### 빌드

호스트가 띄운 서버(`ARCHDRAW_BIN`)는 버리는 병합 빌드다. 스크래치 폴더의 분리된 워크트리에서 세 머리를 병합했고 브랜치에는 커밋하지 않았다. 둘 다 충돌 없이 병합됐다.

| | 커밋 |
|---|---|
| `feat/skill-templates` | `806a2a8` |
| `fix/label-reflow` | `bd56958` (작업 지시 때의 `402dc8e` 위에 증거 커밋 하나가 더 붙어 있었다) |
| `fix/badge-alert` | `590c0c9` (작업 지시 때의 `e794173` 위에 증거 커밋 둘이 더 붙어 있었다) |
| 병합 결과 | `ec04c34` |

`real-check.mjs`가 Claude Code 세 시나리오를 돌렸다. 에이전트가 스스로 캔버스 세션을 열면 스크립트가 바로 헤드리스 Chromium 탭을 그 주소로 연다(07처럼 미리 세션을 열어 프롬프트로 알려 주지 않는다). Codex는 `codex-check.sh`로 돌렸다.

### 시나리오 2 (그려 줘)

| 조건 | 결과 |
|---|---|
| 시스템 구조 그림 | 예. 에이전트가 "질문이 무엇이 있고 어떻게 연결되나이므로 시스템 구조 그림"이라고 말했다 |
| 흐름을 시작하는 쪽 | 사용자(타원)와 에이전트 호스트 |
| 외부 시스템 | 에이전트 호스트(`external · Claude Code`, 회색 채움) |
| 저장소 | 그림 요소(`memory · elements Map`)와 세션 기록(`file · sessions/<key>.json`), 둘 다 원통 부품 |
| 묶음 | **판단 필요.** 시스템 경계(`archdraw · 이 레포의 코드`) 안에 "MCP 프로세스"와 "캔버스 서버 프로세스" 두 묶음이 있다. 도메인 묶음이 아니라 프로세스(배포 단위) 묶음이다. 상류·하류 표시는 없다. 내 해석으로는 질문이 프로세스의 나뉨을 묻고 이 레포의 도메인이 하나라서 템플릿의 예외("도메인이 하나거나 가를 수 없으면 묶음을 생략, 사용자가 배포 단위로 물으면 그렇게")에 든다. 다만 사용자는 "배포 단위로 묶어"라고 말하지 않았다. 통과 조건의 "도메인 묶음"을 그대로 읽으면 이 조건은 맞지 않는다 |
| 제목과 요점 한 문장 | 있다. 그 아래 정보 줄 `2026-12-06 · 806a2a8` |
| 07의 범례 | 있다. `async`, `check the code`(그림의 `RISK` 배지) |
| 겹침 알림이 남지 않음 | 예. 첫 쓰기의 응답이 20건을 알렸고, 에이전트가 그림을 지우고 칸을 넓혀 다시 그렸다. 두 번째 쓰기의 응답에는 알림이 없다. 마지막 장면 전체를 병합 빌드의 `layoutProblemsFor`로 다시 재도 0건이다(`real/s2-draw/layout.json`) |
| 보여 주기 전 화면 보기 | 했다. `get_canvas_screenshot`과 `describe_scene`을 부른 뒤 답했다 |

- 그림: `real/s2-draw/frame-f1.png`(그림 한 장 내보내기), `real/s2-draw/tab.png`(탭 화면, 다시 읽은 뒤).
- 눈으로 본 작은 흠. 오른쪽 끝의 짧은 화살표(사용자 → 브라우저 탭)의 라벨 "보고 고침 / browser"가 화살대 위에 얹혀 있다. 알림은 이것을 잡지 않는다(12-06 실험과 같은 종류).

- 시나리오 2의 첫 셸 명령은 템플릿을 읽은 뒤 `ARCHDRAW_BIN= plugin/skills/archdraw/scripts/archdraw guide`를 돌렸다. `ARCHDRAW_BIN`을 비웠으므로 npm 게시본의 옛 규격(파선 = 미확인, 범례를 그린다)이 나왔다. 그다음 MCP resource `guide://canvas`(이 브랜치의 규격)를 읽었고, 그림은 새 규격을 따랐다(비동기만 파선, 범례를 그리지 않음). 이때는 archdraw MCP 도구가 아직 실리지 않은 상태였다(Claude Code는 MCP 도구를 도구 검색 뒤에 싣는다). 그래서 `7d34498`에 "도구가 없다고 정하기 전에 `archdraw`를 검색하라"를 더했다.

## 실제 확인 뒤에 고친 것 (`7d34498`)

실제 확인을 돌린 뒤 검토에서 스토리 셋이 스킬에 없다는 것이 나와 `SKILL.md`에 더했다. 호스트 확인은 다시 돌리지 않았다. CI 여섯 명령, `check-skill-docs`의 실패 확인(`check-mutations.txt`), 크기 탐침은 `7d34498`에서 다시 돌렸다.

- 스토리 27, 28. 그림 안의 이름도 용어집 용어로 쓴다. 사용자가 그림에서 이름을 바꾸면 용어집에 넣을지 한 줄로 묻는다. 용어집이 없으면 그 이름은 이 대화에서만 쓴다고 한 번 알린다.
- 스토리 45. 사용자가 시킬 때만 옛 그림을 지금 코드와 대조해 달라진 곳을 변경 표시로 그린다.
- 스토리 44. 그림마다 날짜와 커밋의 정보 줄을 단다(규격에는 있었고 `SKILL.md`가 가리키지 않았다).
- 위의 도구 검색 한 줄.
- `canvas-ops.md`의 "부품의 선에 쓰면 거절된다"는 코드에서 확인되지 않아 뺐다. 서버는 그 선을 다시 그릴 뿐 거절하지 않는다.

## 크기 탐침

`size-probe.txt`(`7d34498`). main은 `SKILL.md` 16417 + `routing-table.md` 6075 + `situations/system-overview.md` 728 + `zoom-levels.md` 7591 + `docs/canvas-guide.md` 17822 = 48633바이트다. 브랜치는 `SKILL.md` 11197 + `templates/system-structure.md` 3400 + `docs/canvas-guide.md` 17822 = 32419바이트다. 가장 큰 템플릿도 시스템 구조라 같은 값이다. 브랜치의 `SKILL.md`는 `canvas-ops.md`를 그림마다 읽으라고 하지 않는다. 읽어도 46743바이트로 main보다 작다.

## 고른 것과 이유

- 템플릿의 칸 제목은 `## Question it answers`, `## Must draw`, `## Notation only this kind uses`, `## Limits`, `## Example drawing`이다. 검사가 이 다섯 줄을 순서대로 읽는다.
- 예시 그림은 좌표 없는 글 스케치다. 플러그인은 이미지를 싣지 않고, 좌표를 쓰면 "표기의 값 없음" 검사에 걸린다. 이름은 이 레포가 아니라 일반적인 쇼핑 예다(이 레포의 이름을 쓰면 틀릴 수 있다).
- 종류의 영어 이름은 `guide://canvas`의 표와 맞췄다. 다만 "배포 구조"와 "기술 개념"은 템플릿 제목을 `Deployment structure`, `Technical concept`로 두고, 표기 칸에서 규격의 `Deployment`, `Concept` 항목을 가리킨다.
- 캔버스 세션은 "처음 그릴 때" 연다(전에는 "첫 턴에"). 그러지 않으면 구조 질문마다 아무도 원하지 않은 URL이 나온다. 시나리오 1과 3에서 세션이 열리지 않았다.
- 저장 상태 줄은 `SKILL.md`에 남겼다(그림으로 답한 모든 턴에 필요하다). 저장 시점에 묻는 규칙, 세션 끝내기, 설명 그림과 도면(두 모드)은 `saving.md`로 옮겼다.
- 근거 태그와 그림 참조(`link`)는 서버가 아직 쓰므로(ADR-0005) `zoom-levels.md`에서 줄여 `canvas-ops.md`로 옮겼다.
- 시스템 구조의 도메인 관계(상류, 하류, `OHS`·`PL`·`ACL`·`CF`)는 템플릿에 개념의 말로 적었다. `guide://canvas`에 정해진 글자가 없어서다(아래 "범위 밖").
- `package.json`의 설명에 "zoom level"이 있어 고쳤다. 마켓플레이스 두 곳과 플러그인 매니페스트가 이 설명을 쓴다.

## ADR

쓰지 않았다. "자동 호출되는 진입 스킬과 종류마다 템플릿 하나"는 실제 대안(수동 호출, 상황 23개) 사이에서 고른 것이지만, 스킬 글이라 되돌리기 쉽고(기준 1 실패), 스펙과 이 PR이 이유를 보여 주므로 맥락 없이 놀랍지도 않다(기준 2 실패). 코드가 보여 주지 못하는 이유가 남지 않는다.

## 범위 밖에서 찾은 것 (고치지 않았다)

- `docs/canvas-guide.md`가 아직 에이전트가 범례를 그리는 것처럼 쓴다. 63행("6. At the bottom, under a thin line, the legend."), 83행(자유 글 목록에 the legend), 203행("The legend says it in one line."), 277~283행(`## Legend`: 가는 선, 견본, "never an arrow"), 359행(그리기 순서의 annotations에 the legend). Essentials의 "never draw one"과 어긋난다.
- `docs/canvas-guide.md`에 스펙 notation.md 5.1의 도메인 관계 표시(`상류`, `하류`, 패턴 약자)와 확대 그림을 잇는 선의 규칙이 없다. 그래서 템플릿은 개념만 말하고 글자는 정하지 않았다.
- 계획 08의 "`scripts/check-mcp-stdio.mjs`는 이 이름을 검사하지 않는다"는 틀렸다(370행). `scripts/check-pack-contents.mjs`도 지운 파일을 직접 읽었다. 둘 다 대상을 `templates/`로 옮겼다(`check-changes.md`).
- 시나리오 2에서 에이전트가 탭 결함 하나를 보고했다. 에이전트가 frame을 지우면 서버는 박스 id마다 `element_deleted`를 보내고, 탭은 그 id만 지워서 박스의 라벨 글 요소가 탭에 남는다(`frontend/src/App.tsx:442` 근처, 탭을 다시 읽으면 사라진다). 병합 빌드(`fix/label-reflow` 포함)에서 본 것이라 main에도 있는지는 모른다. 나는 재현하지 않았다(미확인). `real/s2-draw/tab.png`는 탭을 다시 읽은 뒤 찍어서 이 결함을 보여 주지 않는다.
- 이 세션에 연결된 설치본(0.2.0) MCP 서버의 지침은 "Every diagram gets a small legend"라고 한다. 게시본이 낡은 것이고 이 브랜치와는 관계없다.

## 호스트 설정의 상태

바꾸지 않았다. Claude Code는 실행마다 `--plugin-dir`과 `--settings`만 썼고, `~/.claude/settings.json`의 `enabledPlugins`에서 `excalidraw-architect@excalidraw-architect`는 그대로 `true`다(파일의 수정 시각 17:42는 이 확인이 시작된 17:51보다 앞이다). Codex는 임시 `CODEX_HOME`만 썼고 `~/.codex/config.toml`의 수정 시각은 12-02 그대로다. 확인이 연 캔버스 세션(`457f58`)은 끝냈다. 스크래치 폴더의 병합 워크트리와 임시 `CODEX_HOME`(`auth.json` 심볼릭 링크 포함)은 확인 뒤 지웠다.

## 구현 뒤 맡긴 대화가 한 것 (12-06)

구현 서브에이전트의 보고(위)를 받은 뒤, 일을 맡긴 대화가 확인하고 고친 것이다. 이 절이 위와 다르면 이 절이 맞다.

### Claude Code 시나리오를 다시 돌린 것

같은 `real-check.mjs`로 돌렸다. 호스트가 띄운 서버는 `feat/skill-templates`에 `fix/label-reflow`와 `fix/badge-alert`를 합친 버리는 빌드다. 기록은 `rerun/run1.md`, `run3.md`, `run4.md`다(둘째 실행은 시나리오 1 뒤에 Claude 사용량 한도로 끊겨서 뺐다).

| 실행 | 스킬 커밋 | 1. 설명해 줘 | 2. 그려 줘 | 3. 기본 포트 |
|---|---|---|---|---|
| 구현자 | `806a2a8` | 통과 | 시스템 구조 그림, 남은 알림 0건. 묶음은 프로세스 둘 | 통과 |
| `run1` | `2beac27` | 통과 | **실패.** 시스템 구조 그림, 남은 알림 18건(화살표 라벨이 묶음 테두리에 걸침)인 채로 보여 줬다 | 통과 |
| `run3` | `a3752fb` | 통과. 시퀀스 그림을 제안했다. Skill 도구는 부르지 않았다 | 시퀀스 그림, 남은 알림 0건. 통과 조건의 "시스템 구조 그림"이 아니다 | 통과 |
| `run4` | `a3752fb` | 통과 | 시스템 구조 그림. 첫 쓰기의 알림 30건을 보고 그림을 지우고 다시 그렸고, 다시 그린 쓰기의 알림은 0건이다. 묶음은 시스템 경계 하나다 | 통과 |

- `run1`의 원인. 쓰기 응답은 그 쓰기가 건드린 요소의 문제만 알린다(작업 03의 설계). 에이전트는 몇 개를 고친 뒤 마지막 쓰기의 빈 목록을 보고 다 고쳤다고 판단했다. `802a05d`가 `SKILL.md`에 이 점을 적었다. 그 뒤 두 실행(`run3`, `run4`)은 남은 알림이 없다.
- `run4`의 마지막 장면은 파일로 남지 않았다. 스크립트가 같은 때 돌던 다른 worktree의 캔버스 세션을 저장했기 때문이다. 알림 0건은 에이전트가 받은 쓰기 응답(그림 전체를 쓴 batch의 `"layoutProblems": []`)으로 본 것이다.
- 판정. 시나리오 1과 3은 네 번 모두 통과했다. 시나리오 2는 실행마다 다르다. 그림 종류가 한 번 달랐고(시퀀스), 도메인 묶음은 한 번도 없었다(이 레포는 도메인이 하나다). 남은 알림 0건은 `802a05d` 뒤 두 번 모두 맞았다.

### 리뷰가 찾아 고친 것

`review.md`에 있다. 문서 수정은 `0734a4f`, 검사 수정은 `a3752fb`다. `check-links-before.txt`는 새 링크 단언이 `timeline.md`의 깨진 링크에서 실패한 출력이다.

### 범위 밖에서 더 찾은 것 (고치지 않았다)

- **에이전트가 그림(frame)을 지우면 그 라벨이 탭에 남는다(main의 탭 버그).** 탭이 한 번도 동기화하지 않은 상태에서 에이전트가 frame을 지우면, 박스와 화살표는 탭에서 사라지고 라벨 글자는 남는다. 탭의 다음 동기화가 그 글자를 서버에 다시 쓴다. main의 탭 코드로 재현했다(`rerun/ghost-label-probe.spec.mjs`. 출력은 `after the tab's next sync the server holds 3: [["text","orders"],["text","billing"],["text","charge"]]`). 탭이 먼저 동기화했으면 남지 않는다. 구현자의 실행과 `run4`에서 에이전트가 첫 그림을 지우고 다시 그릴 때 이 일이 났다.
- `src/core/mcp-tools.ts:27`의 `session_start` 설명은 아직 "on the first turn"이라고 적는다. 스킬은 "처음 그릴 때"로 바꿨다.
- 도메인 관계 약자(`OHS`, `PL`, `ACL`, `CF`)를 네모 안에 적고 범례에 뜻을 푸는 규칙(notation.md 5.1)이 `docs/canvas-guide.md`와 범례 코드에 없다. 템플릿은 약자와 풀이만 적는다.

### 첫 커밋 하나는 `test:mcp`가 실패한다

`1d96dcf`(삭제)에서만 `check-mcp-stdio.mjs`의 시험 준비 단언이 실패하고 다음 커밋 `8b916ec`에서 통과한다. 증거 문서가 커밋 id를 가리켜서 두 커밋을 합치지 않았다.

### 마지막 커밋의 CI

`ci-final/`이다. `eb6807f`에서 돌렸고 코드와 스킬의 마지막 커밋은 `a3752fb`다(그 뒤 커밋은 이 폴더만 고친다). CI 순서의 명령 다섯과 `npm run test:manifests`가 종료 코드 0이고 `npx playwright test`는 89개가 통과했다. `check-pack-contents.mjs`도 통과했다(22개 경로). 그림 하나에 읽는 글은 이 커밋에서 32630바이트다(`SKILL.md` 11408, 시스템 구조 템플릿 3400, `docs/canvas-guide.md` 17822). main은 48633바이트다.
