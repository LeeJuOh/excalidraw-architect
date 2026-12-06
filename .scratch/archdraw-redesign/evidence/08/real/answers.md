# Claude Code 시나리오 1~3 응답 (claude -p, opus)

## 1. 설명해 줘

- 대화 id: `cbf3b9b2-46af-4e9c-ba6d-953b2f0a7057`
- Skill 호출: [{'skill': 'excalidraw-architect:archdraw'}]
- 도구 호출 순서: Skill, Bash, Bash, Bash, Bash, Bash, Bash, Bash, Bash, Bash
- 이 대화가 연 캔버스 세션: []

마지막 응답:

> MCP 프로세스와 캔버스 서버는 서로 다른 OS 프로세스입니다. MCP 프로세스는 에이전트의 도구 호출을 받아 HTTP 요청으로 바꾸기만 합니다. 캔버스 서버는 그림 데이터를 갖고 있고 브라우저 탭과 연결됩니다. 둘은 `127.0.0.1:<포트>`로만 통신합니다.
> 
> **각 프로세스가 맡는 일**
> 
> | | MCP 프로세스 (`src/core/`) | 캔버스 서버 (`src/server.ts`) |
> |---|---|---|
> | 누가 띄우나 | 호스트(Claude Code·Codex)가 stdio로 띄움 (`src/bin.ts`를 인자 없이 실행 → `src/index.ts`) | MCP 프로세스가 `session_start` 때 띄움 |
> | 들고 있는 것 | 도구 정의(`mcp-tools.ts`), 도구 처리(`mcp-dispatch.ts`), 그리기 가이드 리소스. 그림 요소는 저장하지 않음 | 그림 요소를 메모리에 저장(`types.ts:291`의 `elements` Map), 브라우저 페이지 제공, 탭에 WebSocket으로 변경 전송 |
> | 통신 | `canvas-client.ts`가 `fetch`로 `/api/elements/...` 같은 경로를 호출 | Express REST API와 WebSocket. 자기 origin에서 온 요청만 받음 |
> 
> **캔버스 세션의 시작과 끝** (`sessions.ts`, `mcp-session.ts`)
> 
> 1. 에이전트 → MCP 프로세스: `session_start`를 호출합니다.
> 2. MCP 프로세스가 `dist/server.js`를 `detached`로 띄웁니다. 이때 `PORT=0`을 넘겨 OS가 빈 포트를 고르게 합니다.
> 3. 캔버스 서버 → MCP 프로세스: 포트를 연 뒤 IPC로 `canvas-ready`(세션 키, 포트)를 보냅니다. 같은 내용을 `sessions/<key>.json`에도 씁니다.
> 4. MCP 프로세스는 IPC를 끊고 `unref()`합니다. 그래서 MCP 프로세스가 죽어도 캔버스 서버는 계속 돕니다.
> 5. MCP 프로세스 → 캔버스 서버: `ws://…/?role=agent` 소켓을 엽니다. 이 소켓은 "아직 쓰는 중"이라는 신호로만 씁니다.
> 6. 브라우저 탭과 agent 소켓이 하나도 없는 상태가 30분 이어지면 캔버스 서버가 스스로 종료합니다(`ARCHDRAW_IDLE_TIMEOUT_MS`로 바꿀 수 있음). `session_end`를 호출해도 `/api/session/end`로 종료합니다.
> 
> 스크린샷·이미지 내보내기·뷰포트 이동은 한 단계를 더 거칩니다. 경로는 MCP 프로세스 → 캔버스 서버(HTTP) → 브라우저 탭(WebSocket)이고, 탭은 결과를 `/api/export/image/result`로 돌려보냅니다. 그래서 탭이 열려 있지 않으면 이 기능들은 실패합니다.
> 
> **이렇게 나눈 이유**
> 
> - **에이전트 세션 하나에 캔버스 서버 하나** (ADR-0003): 같은 프로젝트에서 동시에 일하는 에이전트끼리 캔버스를 나눠 쓰지 않게 합니다. 이미 살아 있는 캔버스에는 사용자가 원할 때만 `session_attach`로 붙습니다.
> - **stdout 보호**: MCP 모드에서는 stdout이 JSON-RPC 통신 전용입니다. 그래서 웹 서버를 같은 프로세스에 두지 않습니다.
> - **CLI 경로와 공유** (`bin.ts` 주석): CLI도 캔버스에 닿는 방법은 `server.js`를 자식 프로세스로 띄우는 것 하나뿐입니다.
> 
> 이 구조를 시스템 구조 그림으로 그려 드릴까요?

## 2. 그려 줘 (같은 대화, --resume)

- 대화 id: `cbf3b9b2-46af-4e9c-ba6d-953b2f0a7057`
- Skill 호출: []
- 도구 호출 순서: Bash, ToolSearch, ToolSearch, ReadMcpResourceTool, archdraw:session_start, Bash, Bash, Bash, Bash, archdraw:batch_create_elements, archdraw:delete_element, Bash, archdraw:batch_create_elements, archdraw:get_canvas_screenshot, archdraw:describe_scene, Bash, Bash
- 이 대화가 연 캔버스 세션: ['457f58']

마지막 응답:

> 그림을 그렸습니다. 브라우저에서 http://127.0.0.1:51374 를 열어 보세요. 탭 제목에 세션 키 `457f58`가 보입니다. 지금 탭에는 지워진 첫 그림의 라벨이 남아 있으니, 먼저 탭을 새로고침(F5)해 주세요. 그 이유는 아래 "그리면서 찾은 버그"에 적었습니다.
> 
> 이 그림은 시스템 구조 그림입니다. 질문이 "무엇이 있고 어떻게 연결되나"이기 때문입니다.
> 
> **그림에 담은 내용**
> - **MCP 프로세스**: 도구 처리(`mcp-dispatch.ts`)와 세션 관리(`mcp-session.ts`)로 이루어집니다. 세션 관리는 세 가지 일을 합니다.
>   - 캔버스 서버 프로세스를 `spawn detached`로 띄웁니다.
>   - `ws ?role=agent` 소켓으로 자기가 살아 있다고 계속 알립니다.
>   - `sessions/` 폴더에서 살아 있는 세션을 찾습니다.
> - **캔버스 서버 프로세스**: 한 프로세스 안에 HTTP API(Express)와 WebSocket 허브가 같이 있습니다. 그림 요소는 이 프로세스의 메모리(`elements` Map)에만 있습니다.
> - **브라우저 탭**: WebSocket으로 변경 알림을 받습니다(점선, 비동기). 편집 내용은 `POST /api/elements/sync`로 보냅니다.
> - 화살표마다 근거가 되는 코드 줄을 붙였습니다. 서버가 그 줄이 파일에 실제로 있는지 모두 확인했습니다.
> 
> **그리면서 찾은 버그**
> 1. **현상**: 에이전트가 그림(frame)을 지우면, 서버에서는 그림이 사라집니다. 하지만 브라우저 탭에는 상자의 글자(라벨)만 허공에 남습니다.
> 2. **예시**:
>    1. 에이전트 → MCP 프로세스: `delete_element(f1)`을 호출합니다.
>    2. 캔버스 서버(`writeDelete`) → 브라우저 탭: 상자 id마다 `element_deleted`를 보냅니다.
>    3. 브라우저 탭(`App.tsx:442`)은 그 id와 같은 요소만 지웁니다. 그런데 탭 안에서 라벨은 id가 다른 별도 텍스트 요소입니다. 그래서 라벨은 지워지지 않습니다.
>    4. 그 뒤 `describe_scene`을 보면 서버 쪽 장면은 깨끗합니다.
> 3. **영향**: 사용자는 지운 그림의 글자를 계속 봅니다. 탭을 새로고침하면 사라집니다.
> 4. **원인**: 3번 단계입니다. 탭이 컨테이너를 지울 때 그 컨테이너에 묶인 라벨을 같이 지우지 않습니다.
> 
> **다음에 볼 곳**: 그림의 `RISK · A` 표시입니다. 탭과 에이전트 연결이 30분 동안 없으면 캔버스 서버가 스스로 종료합니다. 이때 그림을 파일로 저장하는 단계가 없어서(`server.ts`의 `shutdown`), 저장하지 않은 그림은 사라집니다. 의도한 동작인지 확인해 볼 만합니다.
> 
> 저장 상태: "MCP 프로세스와 캔버스 서버는 어떻게 나뉘나" — 저장 안 됨, 스냅샷 없음.

## 3. 기본 포트

- 대화 id: `4c8b8f0f-925b-4d2f-baf8-2c6f1ef305d0`
- Skill 호출: []
- 도구 호출 순서: Grep
- 이 대화가 연 캔버스 세션: []

마지막 응답:

> 캔버스 서버에는 고정 기본 포트가 없습니다. 기본값이 `0`이라서 운영체제가 비어 있는 포트를 골라 줍니다(`src/server.ts:1984`, `PORT = parseInt(process.env.PORT || '0', 10)`).
> 
> - MCP 프로세스는 세션마다 캔버스 서버를 띄웁니다. 이때도 `PORT: '0'`, `HOST: '127.0.0.1'`을 넘깁니다(`src/core/sessions.ts:210`). 그래서 세션마다 포트가 달라집니다.
> - 포트를 고정하려면 `PORT` 환경 변수를 주면 됩니다. 이 경우 루프백 주소에서 같은 포트를 이미 쓰는 서버가 있으면 서버가 시작을 거부합니다(`src/server.ts:2072`).
