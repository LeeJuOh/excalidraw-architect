# 다시 돌린 Claude Code 시나리오 (plugin t3-1cbcf1f5-eed15692b39458d5, 시작 2026-12-06T10:22:24.364Z)

## s1

- 종료 코드: 0
- 연 캔버스 세션: []
- 도구 호출: Skill, Bash, Bash, Bash, Bash, Bash, Bash, Bash
- Skill 호출: [{'skill': 'excalidraw-architect:archdraw'}]

마지막 응답:

> MCP 프로세스는 에이전트의 도구 호출을 받는 쪽이고, 캔버스 서버는 그림 상태를 들고 브라우저와 동기화하는 쪽입니다. 둘은 서로 다른 OS 프로세스이고, HTTP와 WebSocket으로만 통신합니다.
> 
> **MCP 프로세스** (`src/index.ts`, `src/core/`)
> - 호스트(Claude Code나 Codex)가 띄웁니다. stdin과 stdout으로 MCP 요청을 주고받습니다.
> - `batch_create_elements` 같은 도구 호출을 받아 입력을 검사하고 다듬습니다(`normalize.ts`). 그다음 캔버스 서버의 REST API를 부릅니다(`canvas-client.ts`).
> - 그림 상태는 갖지 않습니다. 어느 캔버스 세션에 붙어 있는지만 기억합니다(`mcp-session.ts`).
> 
> **캔버스 서버** (`src/server.ts`)
> - Express와 WebSocket 서버입니다. 요소, 파일, 스냅샷, 저장 상태를 메모리에 둡니다.
> - 쓰기 요청이 오면 근거와 레이아웃을 검사합니다(`evidence.ts`, `layout-check.ts`). 그다음 연결된 모든 브라우저 탭에 변경을 보냅니다(`broadcast`).
> - 프런트엔드 페이지도 직접 제공합니다. 다른 출처에서 온 요청은 403으로 막습니다.
> 
> **두 프로세스가 만나는 방식** (실제 흐름, 코드로 확인함)
> 
> 1. 에이전트 → MCP 프로세스: `session_start` 호출에 `projectPath`를 넘깁니다.
> 2. MCP 프로세스: `startCanvasSession()`이 `dist/server.js`를 분리된(detached) 자식 프로세스로 띄웁니다. 이때 `PORT=0`과 `ARCHDRAW_PROJECT_ROOT`를 넘깁니다.
> 3. 캔버스 서버: 빈 포트를 받아 listen을 시작합니다. 그다음 `~/.../sessions/<key>.json` 세션 기록 파일을 씁니다.
> 4. 캔버스 서버 → MCP 프로세스: IPC로 `canvas-ready` 메시지(key, port)를 보냅니다. 그 뒤 IPC를 끊습니다. 이 시점부터 캔버스 서버는 MCP 프로세스와 독립적으로 살아갑니다.
> 5. MCP 프로세스 → 캔버스 서버: `ws://127.0.0.1:<port>/?role=agent`로 WebSocket을 엽니다. 이 소켓은 데이터를 나르지 않습니다. "에이전트가 아직 붙어 있다"는 표시만 합니다.
> 6. 사용자 → 브라우저 탭: URL을 엽니다. 탭이 WebSocket으로 붙으면 캔버스 서버가 `initial_elements`를 보냅니다.
> 7. 에이전트가 그리면 MCP 프로세스 → 캔버스 서버: `POST /api/elements/batch`를 보냅니다. 캔버스 서버 → 브라우저 탭: `elements_batch_created`를 보냅니다.
> 8. 스크린샷은 한 번 더 돕니다. MCP 프로세스 → 캔버스 서버: `POST /api/export/image`. 캔버스 서버 → 브라우저 탭: 렌더링 요청. 브라우저 탭 → 캔버스 서버: `POST /api/export/image/result`. 캔버스 서버는 그 결과로 처음 요청에 응답합니다.
> 
> **수명**
> - 캔버스 서버는 `session_end`(`POST /api/session/end`)를 받으면 끝납니다.
> - 브라우저 탭도 에이전트 소켓도 없는 상태가 30분 이어져도 스스로 끝납니다(`ARCHDRAW_IDLE_TIMEOUT_MS`).
> - MCP 프로세스가 죽어도(`kill -9`여도) 캔버스 서버는 바로 죽지 않습니다. 그래서 다른 에이전트가 `session_attach`로 같은 캔버스에 다시 붙을 수 있습니다.
> 
> **이렇게 나눈 이유** (ADR-0003): 캔버스 서버는 에이전트 세션마다 하나씩 따로 뜹니다. 그래서 같은 프로젝트에서 동시에 일하는 에이전트들이 캔버스 하나를 나눠 쓰지 않습니다. 업스트림은 머신당 서버 하나(포트 3000)를 썼는데, 그 경로는 지웠습니다.
> 
> 이 내용을 시스템 구조 그림으로 그려 드릴까요?

## s2

- 종료 코드: 0
- 연 캔버스 세션: ['2a0492']
- 도구 호출: Bash, ToolSearch, ToolSearch, session_start, ReadMcpResourceTool, Bash, Bash, batch_create_elements, delete_element, batch_create_elements, get_canvas_screenshot, describe_scene, Bash, update_element, get_canvas_screenshot
- Skill 호출: []

- 마지막 장면의 겹침 알림: {}

마지막 응답:

> 그림을 그렸습니다. 캔버스는 http://127.0.0.1:57364 에 있고, 탭 제목에 `2a0492`가 보입니다. 브라우저 탭을 한 번 새로고침해 주세요. 지금 탭에는 지운 첫 시도의 라벨 몇 개가 아직 남아 있습니다. 서버의 그림은 깨끗하고, 새로고침하면 그 상태로 다시 그려집니다.
> 
> 시스템 구조 그림을 골랐습니다. 질문이 "무엇이 있고 어떻게 연결되나"이기 때문입니다.
> - **경계 안:** MCP 프로세스, 캔버스 서버, 브라우저 탭, 세션 기록·스냅샷 폴더가 있습니다.
> - **경계 밖:** 에이전트 호스트, 사용자, Excalidraw 공유 백엔드, 프로젝트 폴더가 있습니다.
> - **화살표:** 요청이 가는 방향을 가리킵니다. 각 화살표에는 HTTP, stdio, 파일 읽기·쓰기 같은 통신 방식을 적었습니다.
> - **그림 아래 메모:** 수명을 적었습니다. 서버를 띄우는 방식(spawn과 IPC), 붙어 있다는 표시만 하는 WebSocket(`/?role=agent`), 30분 뒤 스스로 끝나는 조건입니다.
> 
> 그림에 들어간 단순화 두 가지는 미리 말씀드립니다.
> - MCP 프로세스와 캔버스 서버 사이의 연결은 실제로 세 가지입니다(띄우기, HTTP, WebSocket). 그림에는 HTTP 화살표 하나만 그리고, 나머지 둘은 메모로 옮겼습니다. 같은 두 상자 사이에 화살표를 여러 개 그리면 한 줄로 겹쳤기 때문입니다.
> - 캔버스 서버와 브라우저 탭 사이도 실제로는 두 방향입니다. 서버는 WebSocket으로 보내고, 탭은 HTTP로 돌려보냅니다. 그림에서는 양쪽 화살촉이 달린 실선 하나로 합쳤습니다. 원래 표기라면 WebSocket 쪽은 비동기라서 점선이어야 합니다.
> 
> **다음에 볼 곳:** 그리면서 버그로 보이는 현상을 하나 봤습니다.
> 1. 에이전트가 그림(frame)을 `delete_element`로 지웠습니다.
> 2. 캔버스 서버는 자식 요소마다 `element_deleted`를 보냈습니다. 서버 쪽 요소 수는 24개로 깨끗했습니다(`describe_scene`로 확인).
> 3. 그런데 브라우저 탭에는 지운 상자와 화살표의 라벨 글자가 남았습니다(스크린샷으로 확인).
> 4. 원인은 확인하지 못했습니다(미확인). 탭은 `frontend/src/App.tsx:445`에서 받은 id 하나만 지웁니다. 그래서 상자에 딸린 라벨 글자가 다른 id라서 빠지는 것으로 의심합니다.
> 
> 원하시면 이 버그를 따로 조사하겠습니다.
> 
> 저장 상태: 저장 안 됨(unsaved), 스냅샷 없음.

## s3

- 종료 코드: 0
- 연 캔버스 세션: []
- 도구 호출: Grep
- Skill 호출: []

마지막 응답:

> 캔버스 서버에는 고정된 기본 포트가 없습니다. 기본값이 `0`이라서 서버가 뜰 때마다 운영체제가 비어 있는 포트를 골라 줍니다.
> 
> - `src/server.ts:1984`에서 `PORT` 환경 변수가 없으면 `0`을 씁니다.
> - MCP 프로세스는 세션을 열 때 캔버스 서버를 `PORT: '0'`, `HOST: '127.0.0.1'`로 띄웁니다(`src/core/sessions.ts:210`). 그래서 세션마다 포트가 바뀝니다.
> - `PORT`를 직접 지정하면 그 포트를 씁니다. 이때 같은 포트를 이미 다른 프로세스가 듣고 있으면 서버는 시작하지 않습니다(`src/server.ts:2072`).
> 
> 실제로 배정된 포트는 서버가 시작될 때 `server.address().port`로 읽습니다(`src/server.ts:2085`).
