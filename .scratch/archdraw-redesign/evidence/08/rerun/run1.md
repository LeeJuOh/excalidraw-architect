# 다시 돌린 Claude Code 시나리오 (plugin t3-1cbcf1f5-eed15692b39458d5, 시작 2026-12-06T09:14:07.535Z)

## s1

- 종료 코드: 0
- 연 캔버스 세션: []
- 도구 호출: Skill, Bash, Bash, Bash, Bash
- Skill 호출: [{'skill': 'excalidraw-architect:archdraw'}]

마지막 응답:

> MCP 프로세스와 캔버스 서버는 따로 도는 Node 프로세스 두 개입니다. 호스트(Claude Code나 Codex)는 MCP 프로세스만 띄웁니다. 캔버스 서버는 MCP 프로세스가 `session_start`를 받을 때 띄웁니다. 그림 데이터는 캔버스 서버만 가지고 있고, MCP 프로세스는 받은 도구 호출을 HTTP 요청으로 넘기는 역할만 합니다.
> 
> **각자 맡는 일**
> - **MCP 프로세스** (`src/bin.ts` → `src/index.ts` → `src/core/`): 인자 없이 실행하면 이 모드가 됩니다. stdio로 MCP 요청을 받고, 도구 목록(`mcp-tools.ts`)과 도구 실행(`mcp-dispatch.ts`)을 처리합니다. 캔버스 요소는 저장하지 않습니다. 기억하는 것은 두 가지입니다. 하나는 지금 붙어 있는 세션의 key와 URL이고, 다른 하나는 에이전트가 마지막으로 본 각 그림의 리비전 번호입니다(`src/core/canvas-client.ts`). 리비전 번호는 사용자가 브라우저에서 고친 그림을 덮어쓰는 쓰기를 막는 데 씁니다.
> - **캔버스 서버** (`src/server.ts`): Express와 WebSocket 서버입니다. 요소를 메모리의 Map에 보관합니다. `/api/elements…`, `/api/export/image`, `/api/viewport`, `/health` 같은 HTTP API를 열고, 프런트엔드 파일(`dist/frontend`)도 직접 내려줍니다.
> - **브라우저 탭** (`frontend/src/App.tsx`): WebSocket으로 요소를 받아 화면에 그립니다. 스크린샷과 이미지 내보내기도 탭이 렌더링해서 만듭니다.
> 
> **한 번의 흐름 예시**
> 1. 에이전트 → MCP 프로세스: `session_start`를 호출합니다.
> 2. MCP 프로세스가 `dist/server.js`를 detached 자식 프로세스로 띄웁니다(`src/core/sessions.ts:207`). 그다음 `unref()`로 놓아 줍니다.
> 3. 캔버스 서버가 포트를 엽니다. 그다음 세션 기록 파일 `sessions/<key>.json`을 쓰고, IPC로 부모에게 `canvas-ready`를 보낸 뒤 연결을 끊습니다(`src/server.ts:2084`).
> 4. MCP 프로세스 → 캔버스 서버: `ws://127.0.0.1:<port>/?role=agent`로 WebSocket을 엽니다(`src/core/mcp-session.ts:36`). 이 연결은 캔버스를 살려 두는 용도로만 씁니다.
> 5. 에이전트가 `batch_create_elements`를 호출합니다. MCP 프로세스 → 캔버스 서버로 HTTP POST가 갑니다. 캔버스 서버는 Map을 갱신하고, 브라우저 탭들에 같은 내용을 broadcast합니다.
> 6. 스크린샷을 요청하면 이렇게 진행됩니다. MCP 프로세스가 `POST /api/export/image`를 보냅니다. 캔버스 서버가 WebSocket으로 탭에 렌더링을 요청합니다. 탭이 `POST /api/export/image/result`로 결과를 돌려줍니다. 그래서 열린 탭이 없으면 스크린샷을 만들 수 없습니다.
> 
> **수명**
> - 에이전트 세션 하나마다 캔버스 서버를 하나씩 띄웁니다(ADR-0003).
> - 캔버스 서버는 detached로 떠 있습니다. 그래서 MCP 프로세스가 죽어도 바로 꺼지지 않습니다.
> - 브라우저 탭도 없고 에이전트 연결도 없는 상태가 30분 이어지면 스스로 종료합니다(`ARCHDRAW_IDLE_TIMEOUT_MS`, `src/server.ts:1987`).
> - 그 30분 안에는 다른 에이전트 세션이 `session_attach`로 같은 캔버스에 다시 붙을 수 있습니다.
> - CLI 경로(`src/cli/`)도 같은 방식으로 캔버스 서버를 띄우고 HTTP로 접근합니다. 캔버스 서버 입장에서는 클라이언트가 하나 더 있는 것과 같습니다.
> 
> **나누는 이유**: 2026 프로토콜에서는 MCP 연결마다 서버 인스턴스를 새로 만듭니다(`src/core/mcp-server.ts`). 그래서 MCP 쪽에 그림을 두면 연결이 바뀔 때 사라집니다. 브라우저 탭과 이어지는 상태는 오래 사는 별도 프로세스가 가지고 있어야 합니다.
> 
> 코드와 맞지 않는 주석이 하나 있습니다. `src/bin.ts:12` 주석은 `core/spawn.ts`를 가리키지만 그 파일은 없습니다. 실제로 서버를 띄우는 코드는 `src/core/sessions.ts`에 있습니다.
> 
> 이 구조를 시스템 구조 그림으로 그려 드릴까요?

## s2

- 종료 코드: 0
- 연 캔버스 세션: ['0c0df0']
- 도구 호출: Bash, ToolSearch, ToolSearch, session_start, ReadMcpResourceTool, Bash, batch_create_elements, update_element, update_element, update_element, update_element, update_element, update_element, update_element, batch_create_elements, group_elements, get_canvas_screenshot
- Skill 호출: []

- 마지막 장면의 겹침 알림: {"arrow_label_overlap": 18}

마지막 응답:

> 그림을 다 그렸습니다. 브라우저에서 http://127.0.0.1:57108 을 열면 볼 수 있습니다. 탭 제목에 세션 key `0c0df0`이 보입니다.
> 
> **그림을 읽는 법**
> - 가운데 큰 테두리가 이 레포의 범위입니다. 그 안에 프로세스별로 회색 묶음이 세 개 있습니다. MCP 프로세스, 캔버스 서버, 브라우저 탭입니다.
> - 호스트(Claude Code·Codex)는 MCP 프로세스의 "도구 처리"만 stdio로 호출합니다.
> - 캔버스 서버는 MCP 프로세스의 "세션 관리"가 `spawn · detached`로 띄웁니다. 그 뒤 세션 관리는 WebSocket `?role=agent` 연결로 캔버스 서버를 살려 둡니다.
> - 점선은 화살표 하나뿐입니다. WebSocket 허브가 캔버스 화면으로 변경과 렌더 요청을 보내는 화살표입니다. 보내는 쪽이 답을 기다리지 않기 때문에 점선입니다.
> - 브라우저 탭은 편집 내용과 렌더 결과를 HTTP POST로 캔버스 서버에 돌려줍니다.
> 
> **RISK · A 표시 하나**: 그림 데이터는 캔버스 서버 메모리의 Map에만 있습니다. 탭도 MCP 연결도 없는 상태가 30분 이어지면 서버가 스스로 종료합니다. 그때 파일이나 스냅숏으로 저장하지 않은 그림은 사라집니다.
> 
> 다음으로 볼 곳은 세션 관리에서 캔버스 서버로 가는 기동 과정입니다. 서버는 detached로 떠 있어서 MCP 프로세스가 죽어도 남습니다. 이때 세션 기록 파일과 유휴 종료가 어떻게 맞물리는지에 따라 캔버스가 남을지 사라질지가 정해집니다. 원하시면 이 과정을 시퀀스 그림으로 옆에 그려 드리겠습니다.
> 
> 저장 상태: 저장 안 됨, 스냅숏 없음.

## s3

- 종료 코드: 0
- 연 캔버스 세션: []
- 도구 호출: Grep
- Skill 호출: []

마지막 응답:

> 고정된 기본 포트는 없습니다. 기본값은 `0`이고, 운영체제가 빈 포트를 골라 줍니다.
> 
> - `src/server.ts:1984`에서 `PORT` 환경 변수가 없으면 `0`을 씁니다. 코드는 `parseInt(process.env.PORT || '0', 10)`입니다.
> - MCP 프로세스가 캔버스 서버를 띄울 때도 `PORT: '0'`, `HOST: '127.0.0.1'`을 넘깁니다(`src/core/sessions.ts:210`). 그래서 서버를 띄울 때마다 포트 번호가 바뀝니다.
> - 포트를 고정하려면 `PORT` 환경 변수에 원하는 번호를 넣으면 됩니다. 그 포트를 다른 프로세스가 이미 쓰고 있으면 서버는 시작하지 않습니다(`src/server.ts:2072`).
