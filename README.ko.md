# excalidraw-architect

[English](README.md)

백엔드 개발자와 에이전트가 텍스트 대신 그림으로 아키텍처를 주고받게 해주는 Claude Code / Codex 플러그인입니다. 라이브 [Excalidraw](https://excalidraw.com) 캔버스 위에서 동작합니다.

캔버스는 [yctimlin/mcp_excalidraw](https://github.com/yctimlin/mcp_excalidraw)의 것을 씁니다. 에이전트가 그림을 그리고, 스크린샷으로 자기 그림을 확인하고, 사용자가 브라우저에서 고친 내용을 읽습니다. 이 포크가 더한 것은 **판단**입니다. 어떤 질문이든 박스-화살표 컴포넌트 그림으로 흐르지 않도록, **그림이 도움이 되는 때와 질문에 답하는 그림 종류**를 정하는 `archdraw` 스킬을 넣었습니다.

## 무엇이 다른가요

- **알아서 나서고, 그리기 전에 묻습니다.** 하는 일이 구조나 흐름에 달려 있으면 에이전트가 먼저 글로 답하고, 그릴지 한 줄로 묻습니다. 질문이든, 검토해 달라는 설계나 계획이든, 살펴볼 변경이든 같습니다. "그려 줘"라고 하면 바로 그립니다. "묻지 말고 그려"와 "글로만 답해"는 그 대화 동안 이어집니다. 한 줄로 답할 질문에는 묻지 않습니다.
- **그림 종류 열둘, 종류마다 템플릿 하나.** 유스케이스, 시스템 구조, 코드 구조, 데이터 모델, 배포 구조, 시퀀스, 흐름·분기, 상태, 시간축, 데이터 흐름, 기술 개념, 작업 순서 그림입니다. 템플릿마다 그 종류가 꼭 그릴 것을 적어 둡니다. 예를 들어 시스템 구조 그림에는 흐름을 시작하는 쪽, 외부 시스템, 저장소가 도메인별 묶음과 함께 늘 들어갑니다.
- **캔버스가 그림을 검사합니다.** 그리기 응답에 겹침과 잘린 글자가 실립니다. 에이전트는 그것을 고치고, 보여 주기 전에 스크린샷으로 그림을 직접 봅니다. 범례는 캔버스가 그림마다 붙입니다.
- **사용자의 수정이 이깁니다.** 사용자가 브라우저에서 그림을 고친 뒤 에이전트가 다시 읽지 않고 쓰면, 그 쓰기는 거절되고 사용자의 수정은 덮이지 않습니다. 사용자가 옮긴 박스는 그 자리에 남습니다.
- **더 깊게, 다른 주제로.** 한 부분을 더 물으면 전체 그림 옆에 확대 그림이 붙고, 다른 주제는 옛 그림 옆에 새 그림으로 그립니다. 그림 한 장만 이미지로 내보내 PR에 붙일 수 있습니다.
- **기본은 남기지 않습니다.** 그림은 설명용이고, "저장해"라고 말하면 도면으로 승격되어 레포에 export됩니다.

## 설치

채널은 넷, 스킬 폴더는 하나입니다. 플러그인 두 채널은 MCP 서버를 등록해 에이전트가 MCP 툴로 캔버스를 다루고, `npx skills add`는 스킬만 복사하므로 내장 CLI shim으로 폴백합니다. MCP 서버만 등록하는 방식은 어느 MCP 클라이언트에서나 되고, 서버가 같은 스킬을 MCP prompt `archdraw`로 줍니다.

| 채널 | 설치 | 부르는 법 |
|---|---|---|
| Claude Code 플러그인 | `/plugin marketplace add LeeJuOh/excalidraw-architect` 후 `/plugin install excalidraw-architect@excalidraw-architect` | `/excalidraw-architect:archdraw <그려줬으면 하는 것>` — 이름이 겹치지 않으면 `/archdraw` |
| Codex 플러그인 | `codex plugin marketplace add LeeJuOh/excalidraw-architect` 후 `codex plugin add excalidraw-architect@excalidraw-architect` (`~/.codex/plugins`에 폴더만 두는 방식은 인식되지 않음) | `$excalidraw-architect:archdraw` 또는 `/skills`에서 선택. ChatGPT 데스크톱 Codex에서는 `@excalidraw-architect` 플러그인 선택 |
| 그 외 Agent Skills 호스트 | `npx skills add LeeJuOh/excalidraw-architect --skill archdraw -g --agent <호스트> -y` | Codex는 `$archdraw`, Claude Code는 `/archdraw` |
| MCP 서버만 (Claude Desktop, Cursor 등 MCP 클라이언트) | stdio 명령 `npx -y excalidraw-architect@latest`를 등록. Claude Code에서는 `claude mcp add archdraw -- npx -y excalidraw-architect@latest` | MCP prompt `archdraw`를 부름. Claude Code에서는 `/mcp__archdraw__archdraw` |

`<호스트>`에는 `codex` 또는 `claude-code`를 넣으세요. 자동 감지는 실행 중인 에이전트 하나에만 설치할 수 있으므로 `--agent`를 명시합니다. `-g`는 모든 프로젝트에서 쓰는 전역 설치이며, 현재 프로젝트에만 설치할 때만 뺍니다.

`@latest`는 이 채널의 업데이트 방법입니다 — 업데이트할 플러그인이 없습니다.

스킬을 직접 부를 일은 드뭅니다. 하는 일이 구조나 흐름에 달려 있으면 에이전트가 스킬을 골라 글로 답하고 그릴지 묻습니다. 표의 방법으로 이름을 불러도 됩니다.

**첫 실행에는 인터넷이 필요합니다.** 캔버스 서버는 이 레포에 들어 있지 않고 처음 그릴 때 npm에서 받아옵니다(`npx -y excalidraw-architect@<버전>`). 그래서 첫 명령은 느리고, 네트워크가 없으면 실패합니다 — 인터넷을 막는 Codex 기본 샌드박스도 여기에 해당합니다.

서버 코드를 직접 고치는 중이라면 `npm run build` 후 `ARCHDRAW_BIN=<레포>/dist/bin.js`가 있는 셸에서 `claude`/`codex`를 시작하세요. MCP 경로와 CLI 폴백 모두 게시본 대신 그 빌드를 씁니다.

## 업스트림

[yctimlin/mcp_excalidraw](https://github.com/yctimlin/mcp_excalidraw) (MIT)의 포크입니다. 캔버스 서버·CLI·MCP 툴 사용법은 업스트림 README를 참고해 주세요. 원저작권 표기는 [LICENSE](LICENSE)에 그대로 유지합니다.

## 라이선스

MIT
