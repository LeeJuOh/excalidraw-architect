# 다시 돌린 Claude Code 시나리오 (plugin t3-1cbcf1f5-eed15692b39458d5, 시작 2026-12-06T10:14:57.029Z)

## s1

- 종료 코드: 0
- 연 캔버스 세션: []
- 도구 호출: Bash, Bash, Bash, Bash, Bash, Bash, Bash
- Skill 호출: []

마지막 응답:

> 두 프로세스는 이렇게 나뉩니다. MCP 프로세스는 에이전트와 stdio로 대화하는 얇은 중계자입니다. 캔버스 서버는 그림 데이터를 들고 브라우저 탭과 직접 연결된 별도 프로세스입니다. 둘은 HTTP와 WebSocket으로만 통신하고, 메모리는 나눠 쓰지 않습니다.
> 
> ## 누가 무엇을 맡는가
> 
> | | MCP 프로세스 (`src/index.ts`, `src/core/`) | 캔버스 서버 (`src/server.ts`) |
> |---|---|---|
> | 시작하는 쪽 | 호스트(Claude Code·Codex)가 `bin.ts`를 인자 없이 실행 | MCP 프로세스가 `session_start` 때 `spawn` |
> | 상대 | 에이전트 (stdio JSON-RPC) | MCP 프로세스(HTTP `/api/*`), 브라우저 탭(WebSocket) |
> | 가진 상태 | 붙은 세션 하나(`attachment`), 에이전트가 본 그림의 리비전(`seen`) | 요소·파일·스냅샷 전부, 저장 상태, 세션 기록 파일 |
> | 하는 일 | 툴 정의, 입력 정규화(`normalize.ts`), 결과 문장 만들기 | 근거 검사(`evidence.ts`), 레이아웃 검사, 프레임·범례·파트 계산, 탭에 방송 |
> | 수명 | 호스트 세션과 같이 끝남 | 호출한 쪽보다 오래 삶. `session_end`나 30분 무연결 시 종료 |
> 
> ## 예시: 세션을 열고 박스 하나를 그릴 때
> 
> 1. 에이전트 → MCP 프로세스: `session_start { projectPath }`
> 2. MCP 프로세스: `startCanvasSession()`이 `dist/server.js`를 `detached`, 포트 0으로 띄웁니다 (`src/core/sessions.ts:204`).
> 3. 캔버스 서버: 빈 포트를 잡고 세션 기록 파일(`sessions/<key>.json`)을 씁니다.
> 4. 캔버스 서버 → MCP 프로세스: IPC로 `canvas-ready`(키·포트)를 보냅니다. 그 뒤 MCP 프로세스는 IPC를 끊고 `unref()`합니다.
> 5. MCP 프로세스 → 캔버스 서버: `ws://127.0.0.1:<port>/?role=agent`로 WebSocket을 엽니다 (`src/core/mcp-session.ts:35`). 이 연결은 데이터를 나르지 않습니다. "에이전트가 아직 살아 있다"는 신호로만 씁니다.
> 6. 에이전트 → MCP 프로세스: `create_element`
> 7. MCP 프로세스 → 캔버스 서버: `POST /api/elements` (`src/core/canvas-client.ts`)
> 8. 캔버스 서버 → 브라우저 탭: `element_created`를 방송합니다 (`broadcastWrite`).
> 
> 스크린샷과 뷰포트는 경로가 한 번 더 돕니다. 렌더링은 브라우저만 할 수 있기 때문입니다. 순서는 MCP → 캔버스 서버 → 탭(WebSocket) → 탭이 `/api/export/image/result`로 회신 → 캔버스 서버가 MCP에 응답입니다.
> 
> ## 왜 이렇게 나눴나
> 
> ADR-0003의 결정은 "에이전트 세션 하나에 캔버스 서버 하나"입니다. 같은 프로젝트에서 동시에 일하는 에이전트들이 캔버스 하나를 나눠 쓰지 않게 하려는 것입니다. 캔버스 서버가 MCP 프로세스보다 오래 살기 때문에 사용자는 열어 둔 탭을 계속 볼 수 있습니다. 다른 세션도 `session_attach`로 그 캔버스에 다시 붙을 수 있습니다. 종료 시계는 탭과 agent 소켓이 모두 0개일 때만 돕니다. MCP 프로세스가 `kill -9`로 죽어도 소켓이 닫히므로 서버가 이를 알아챕니다.
> 
> CLI 경로(`bin.ts`에 하위 명령이 있을 때)도 같은 `canvas-client.ts`로 같은 캔버스 서버에 붙습니다. 이때는 MCP 대신 `--session` 인자로 대상을 정합니다.
> 
> 참고로 코드 주석과 실제 코드가 다른 곳이 하나 있습니다. `src/bin.ts:12` 주석은 spawn이 `core/spawn.ts`에 있다고 적었지만, 그 파일은 없고 실제 spawn은 `src/core/sessions.ts`에 있습니다.
> 
> 원하시면 이 흐름을 캔버스에 시퀀스 그림으로 그려 드릴게요.

## s2

- 종료 코드: 0
- 연 캔버스 세션: ['f8fe72']
- 도구 호출: Skill, Bash, ToolSearch, Bash, Bash, Bash, Bash, Bash, Bash, session_start, batch_create_elements, get_canvas_screenshot
- Skill 호출: [{'skill': 'excalidraw-architect:archdraw', 'args': 'MCP 프로세스와 캔버스 서버의 분리 흐름을 시퀀스 그림으로 그려 줘 (session_start → spawn → canvas-ready IPC → agent WebSocket → create_element → POST /api/elements → element_created 방송)'}]

- 마지막 장면의 겹침 알림: {}

마지막 응답:

> 시퀀스 그림을 다 그렸습니다. 브라우저에서 http://127.0.0.1:54892 를 열면 볼 수 있습니다. 탭 제목에 세션 키 `f8fe72`가 보입니다.
> 
> 이 질문은 "누가 누구를 어떤 순서로 부르는가"이므로 시퀀스 그림을 골랐습니다. 그림은 메시지 12개로 되어 있고, 크게 두 단계입니다.
> 
> 1. **1~8번 (세션 열기):** MCP 프로세스가 캔버스 서버를 띄웁니다. 캔버스 서버는 세션 기록 파일을 쓰고 준비 알림을 보냅니다. 그다음 MCP 프로세스가 `?role=agent` 소켓으로 붙고, 사용자가 연 탭이 연결됩니다.
> 2. **9~12번 (그리기):** `create_element` 요청이 `POST /api/elements`로 캔버스 서버에 갑니다. 캔버스 서버는 그 요소를 열린 탭에 방송합니다.
> 
> 점선은 보내는 쪽이 답을 기다리지 않는 메시지입니다. 그림 아래 메모에는 캔버스 서버가 MCP 프로세스보다 오래 사는 이유와 30분 뒤 스스로 끝나는 조건을 적었습니다. 화살표마다 근거가 되는 코드 위치를 붙였고, 서버가 그 코드가 실제로 있는지 확인했습니다.
> 
> 다음으로 볼 만한 곳은 5번의 agent 소켓입니다. 이 소켓은 데이터를 나르지 않고, MCP 프로세스가 살아 있다는 신호로만 쓰입니다. 이 소켓이 끊기면 MCP 프로세스는 붙어 있던 세션을 잃은 것으로 처리합니다. 그 뒤 동작이 원하는 대로인지는 `src/core/mcp-session.ts`의 `attach()`에서 확인하는 것이 좋습니다.
> 
> 저장 상태: 그림 "MCP 프로세스와 캔버스 서버는 어떻게 나뉘어 일하나?"는 아직 저장하지 않았고, 스냅샷도 없습니다.

## s3

- 종료 코드: 0
- 연 캔버스 세션: []
- 도구 호출: Grep
- Skill 호출: []

마지막 응답:

> 캔버스 서버에는 고정된 기본 포트가 없습니다. 기본값이 `0`이라서, 운영체제가 서버를 시작할 때마다 비어 있는 포트를 하나 골라 줍니다.
> 
> - `src/server.ts:1984`: `PORT = parseInt(process.env.PORT || '0', 10)`. 환경 변수 `PORT`가 없으면 `0`을 씁니다.
> - `src/core/sessions.ts:210`: MCP 프로세스가 세션마다 캔버스 서버를 띄울 때 `PORT: '0'`, `HOST: '127.0.0.1'`을 넘깁니다. 그래서 세션마다 포트가 다릅니다.
> 
> 포트를 고정하고 싶다면 서버를 직접 실행할 때 `PORT=<번호>`를 지정하면 됩니다. 이렇게 지정한 포트를 루프백 주소의 다른 프로세스가 이미 쓰고 있으면, 서버는 시작하지 않고 거부합니다(`src/server.ts:2072`).
