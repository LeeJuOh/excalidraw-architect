# Codex 시나리오 4 응답 (codex exec, gpt-6.2-astra)

## 마지막 응답

**MCP 프로세스는 에이전트의 도구 호출을 받고, 캔버스 서버는 그림의 현재 상태를 보관합니다.** Codex나 Claude Code는 MCP 프로세스와 표준 입출력(`stdio`)으로 통신합니다. 사용자가 `session_start`로 받은 URL을 열면 브라우저 탭은 해당 캔버스 서버에 직접 연결됩니다. [MCP 진입점](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/src/index.ts:29) · [캔버스 세션 시작](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/src/core/mcp-session.ts:109)

예를 들어 에이전트가 사각형 두 개를 추가하면 다음 순서로 화면에 나타납니다.

1. **에이전트 → MCP 프로세스** — `batch_create_elements`를 호출합니다. MCP 프로세스가 인자를 검사하고 두 사각형의 데이터를 준비합니다. [도구 호출 처리](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/src/core/mcp-dispatch.ts:430)
2. **MCP 프로세스 → 캔버스 서버** — 현재 연결된 서버에 HTTP `POST /api/elements/batch`를 보냅니다. 서버가 두 사각형을 캔버스 상태에 반영합니다. [HTTP 요청](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/src/core/canvas-client.ts:422) · [서버 처리](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/src/server.ts:1252)
3. **캔버스 서버 → 브라우저 탭** — 서버가 연결된 탭들에 WebSocket으로 `elements_batch_created`를 보냅니다. 각 탭이 두 사각형을 화면에 그립니다. 사용자가 사각형을 옮기면 그 편집은 탭에서 서버로 `POST /api/elements/sync`를 통해 돌아갑니다. [서버 알림](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/src/server.ts:1246) · [탭의 수신 처리](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/frontend/src/App.tsx:450) · [편집 전송](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/frontend/src/App.tsx:771)

**실행 단위는 캔버스 세션 하나당 서버 프로세스 하나입니다.** 새 에이전트 세션에서 `session_start`를 호출하면 같은 프로젝트에 열린 캔버스가 있어도 별도 서버를 빈 로컬 포트에 띄웁니다. 기존 캔버스를 함께 쓰려면 `session_attach`에 그 세션의 키를 넘깁니다. 서버 수명도 독립적이라 MCP 프로세스가 끝나도 브라우저 탭이 연결돼 있으면 캔버스는 계속 살아 있습니다. [서버 생성](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/src/core/sessions.ts:200) · [기존 세션 연결](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/src/core/mcp-session.ts:140) · [자동 종료 조건](/Users/leejuo/.t3/worktrees/excalidraw-architect/t3-1cbcf1f5-eed15692b39458d5/src/server.ts:1995)

두 프로세스와 브라우저 탭의 연결을 시스템 구조 그림으로 그려 드릴까요?

## 실행한 명령

- `/bin/zsh -lc 'cat docs/agents/domain.md'`
- `/bin/zsh -lc 'cat <scratchpad>/codex-home/plugins/cache/excalidraw-architect/excalidraw-architect/0.2.0/skills/archdraw/SKILL.md'`
- `/bin/zsh -lc 'ls -la wiki'`
- `/bin/zsh -lc 'cat GLOSSARY.md'`
- `/bin/zsh -lc "rg -in 'excalidraw|archdraw' wiki/index.md | head -15"`
- `/bin/zsh -lc 'rg --files docs/adr'`
- `/bin/zsh -lc 'cat docs/adr/0003* docs/adr/0013*'`
- `/bin/zsh -lc "rg -n 'batch_created|elements_batch|batch_create|WebSocket|onChange' frontend/src/App.tsx"`
- `/bin/zsh -lc 'rg --files src | head -120'`
- `/bin/zsh -lc 'cat -n src/core/mcp-session.ts'`
- `/bin/zsh -lc "cat -n src/bin.ts src/index.ts | head -120; rg -n 'Stdio|dispatch|connect' src/core/mcp-server.ts"`
- `/bin/zsh -lc "rg -n 'elements/batch|elements_batch_created|elements/sync|batch_create_elements|new Map' src/server.ts src/core/{mcp-dispatch,mcp-tools,canvas-client,canvas-state}.ts frontend/src/App.tsx"`
- `/bin/zsh -lc "rg -n 'spawn|detached|unref|127.0.0.1|PORT|listen|idle' src/core/sessions.ts src/server.ts"`
- `/bin/zsh -lc "sed -n '430,460p' src/core/mcp-dispatch.ts; sed -n '1226,1252p;1302,1335p;1988,2007p' src/server.ts"`
- `/bin/zsh -lc "sed -n '430,465p' frontend/src/App.tsx; rg -n 'express.static|const elements|role.*agent' src/server.ts"`

MCP 도구 호출: 0건
