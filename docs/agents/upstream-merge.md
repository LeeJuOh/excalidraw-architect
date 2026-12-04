# 업스트림 머지 후 정리

`upstream`(yctimlin)을 머지하면 이 포크에서 지운 것이 되살아날 수 있다. 머지 후 아래가 다시 생겼으면 지운다. 괄호는 지운 근거다.

- `.gitignore`의 `docs/` 무시 줄
- `read_diagram_guide` 툴과 `design-guide.ts` (ADR-0006)
- `docker.yml`·`Dockerfile*`·`docker-compose.yml`·`.dockerignore` (shim은 npm 게시본만 받으므로(ADR-0002) Docker 이미지를 받는 쪽이 없다)
- CLI `start`·`stop`·`status`와 `--url`·`EXPRESS_SERVER_URL`·`EXCALIDRAW_NO_AUTOSTART`·`src/core/pidfile.ts`·`src/core/spawn.ts`·MCP 연결 직후 캔버스 자동 시작·`npm run canvas`·`production` 스크립트·`vite.config.js`의 `server.proxy` (ADR-0003)
- `src/server.ts`의 `cors()` (다른 사이트가 캔버스 서버를 읽고 쓰지 못하게 한다. `npm run test:origin`이 검사한다)
- `sanitizeFilePath`·`ALLOWED_EXPORT_DIR`·`EXCALIDRAW_EXPORT_DIR` (경로 대신 파일 종류만 막는다. 부르는 에이전트는 이미 호스트의 파일 권한을 가진다)
- `src/server.ts` export 경로의 찍기 전 `initial_elements` 재방송 (탭을 다시 적재시켜 바인딩 화살표가 움직이고, 저장한 그림이 찍을 때마다 저장 후 수정됨이 된다. `npx playwright test`가 검사한다)
