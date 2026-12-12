# 코드에서 연결 찾기와 그림의 화살표 대조

2026-12-12. [위키의 비교](../../../wiki/comparisons/code-understanding-tools.md)에서 원문으로 이동했다. 표는 로컬 복제본 25곳에서 확인한 범위다. 뒤쪽의 표현·교육 자료는 자동 검사를 보류하자는 근거로 세지 않는다. 실행한 항목은 따로 표시했다.

## 실제 화살표를 뒤집은 결과

archdraw `5e5929f`, Node 24.22.1. [서버](../../../src/server.ts#L61)가 [범례 모듈](../../../src/core/legend.ts#L478)을 직접 가져오고 [planLegends를 호출](../../../src/server.ts#L1157)한다.

1. TypeScript의 createSourceFile로 두 파일의 import 선언을 읽고 resolveModuleName으로 경로를 풀었다. 두 파일 사이에는 서버 → 범례만 있었다.
2. [archdraw의 인용 검사](../../../src/core/evidence.ts#L90)에 같은 호출문을 인용한 정방향과 역방향 화살표를 각각 넣었다. 둘 다 오류가 없었다. 없는 문구를 붙인 대조군은 거절했다.
3. [GitDiagram의 근거 보완 함수](../../../references/gitdiagram/src/server/generate/edge-evidence.ts#L55)에 1의 참조 목록과 양방향 화살표를 넣었다. 양쪽에 같은 서버 파일이 붙었다. 이 함수는 응답도 처리하므로 역방향을 허용한다. 두 도구의 전체 작성 과정을 실행한 결과는 아니다.
4. [Atlas 실험](../evidence/atlas/result.md#코드-연결)도 재실행했다. 모듈을 가져오는 관계, 함수를 호출하는 관계, 실행 중 메시지를 보내는 관계는 각각 따로 확인해야 한다.

## 외부 근거

- [우아한형제들 운영 사례](https://techblog.woowahan.com/26835/)에서 특정 계층의 의존 금지를 테스트로 강제했다. [원문 클립](../../../raw-articles/문서로만%20지키던%20아키텍처%20규칙,%20테스트%20코드로%20강제하기%20%20우아한형제들%20기술블로그.md#L86). [ArchUnit 공식 가이드 8.5절](https://www.archunit.org/userguide/html/000_Index.html)에서는 그림으로 허용한 패키지 의존성을 코드가 어겼는지 검사한다. 그림의 모든 선이 실제로 존재한다는 보장은 없다.
- [Schneider 외의 비교 연구](https://link.springer.com/article/10.1007/s10664-025-10686-2) 5절은 정적 분석 도구별 누락과 잘못 찾은 연결을 다룬다. 소규모·중규모 자바 중심 자료여서 이 레포의 정확도로 적용할 수 없다.
- [Lauren Tan의 글](../../../raw-articles/Post%20by%20@poteto%20on%20X%204.md#L12)은 모델과 구현이 달라질 수 있어 실제 실행도 확인한다는 경험이다. 도구 정확도를 비교한 글은 아니다.

## 로컬 참고 레포

| 레포 | 커밋 | 확인 범위 | 확인한 동작 | 레포 안 근거 |
|---|---|---|---|---|
| atlas | `67528a00599e` | 실행·소스 | 서버의 모듈 의존성 두 개는 찾았다. 이 레포의 HTTP와 WebSocket은 연결을 직접 넣어야 나타났다. | `skills/atlas/build.mjs:553–565,596–600` |
| gitdiagram | `c609a294a166` | 함수 실행·소스 | 양방향에 같은 근거 파일이 붙었다. 응답은 참조 방향과 반대일 수 있다. | `src/server/generate/edge-evidence.ts:55–90, src/server/generate/edge-evidence.test.ts:105–122` |
| codegraph | `69af19ace270` | 소스 | 메서드와 경로의 최상위 후보가 유일하면 연결한다. 소켓 이벤트도 추론으로 기록한다. | `src/resolution/tier-synthesizer.ts:438–460,864–890,1261–1286` |
| GitNexus | `0f3bad23b9ef` | 소스 | Next.js 요청 메서드를 모르면 같은 URL의 여러 라우트가 연결될 수 있다. | `gitnexus/src/core/ingestion/call-processor.ts:764–774,818–834` |
| code-review-graph | `343ab7cea29d` | 소스 | Spring 라우트와 이벤트의 발행자·수신자 관계를 추출한다. | `code_review_graph/parser.py:10834–10862, code_review_graph/event_resolver.py:89–108` |
| CodeWiki | `03d0a294ad58` | 소스 | 호출 그래프를 만든다. 문서 작성 경로에서는 저장 뒤 Mermaid 검사를 호출한다. | `codewiki/src/be/dependency_analyzer/ast_parser.py:50–78, codewiki/mcp/tools/doc_writer.py:98–102` |
| whiteboard | `7268eb211a76` | 소스 | 참여자 키와 출처 범위 중복을 검사한다. 호출 위치를 인용하라는 작성 지침이 있다. | `packages/whiteboard-document/src/blocks/sequence.ts:67–88` |
| archify | `e37848822238` | 문서·소스 | 에이전트가 호출부를 따라간다. 검사기는 고정 커밋의 파일과 줄 범위를 확인한다. | `archify/references/repository-authoring.md:30–41, archify/renderers/shared/repository-evidence.mjs:243–252,330–351` |
| humanlayer-skills | `4d69d20f6e9b` | 문서 | 변경 주변 코드를 읽어 에이전트가 시퀀스와 호출 트리를 그린다. | `plugins/visual-pr/skills/visual-pr/SKILL.md:24–35, plugins/show-me/skills/show-me/SKILL.md:47–59` |
| visual-explainer | `9d5f880b7e8e` | 문서·소스 | 상태 전이는 정해진 초기값과 이벤트로 탐색한다. 일반 화살표의 사실 확인은 에이전트에게 맡긴다. | `plugins/visual-explainer/kit/machine.mjs:61–68,84–123, plugins/visual-explainer/commands/fact-check.md:8–11` |
| answer-me-with-html | `edccab07c012` | 소스 | 선이 도형이나 글자를 침범하는지 검사한다. | `src/components/flow-check.js:16–30` |
| effective-html | `5ce160a3e76d` | 문서 | 질문에 맞는 관계 표현을 고르는 작성 지침이다. | `skills/html-diagram/SKILL.md:8–22` |
| diagram-design | `f6db0decea96` | 소스 | 기존 Mermaid와 전후 그림의 변경 표시를 비교한다. | `skills/diagram-design/scripts/mermaid_extract.py:195–196, scripts/verify-architecture-delta.py:493–557` |
| excalidraw-diagram-skill | `8646fcc9f74f` | 문서·소스 | 코드 예시는 작성 지침이다. 렌더러는 파일과 요소 배열을 확인한다. | `SKILL.md:49–78, references/render_excalidraw.py:25–33,72–104` |
| Understand-Anything | `b861852dda79` | 소스 | 갱신한 파일의 모듈 의존성만 다시 연결한다. 함수 호출을 이 방식으로 확인하지 않는다. | `understand-anything-plugin/skills/understand/finalize-incremental.mjs:285–315` |
| pr-lens | `d94e0b076e7c` | 소스 | 화살표 양끝의 노드가 문서에 있는지 확인한다. | `packages/schema/src/integrity.ts:56–81` |
| drawio-skill | `6550495129d9` | 소스 | 파이썬 모듈 의존성을 파일과 줄 번호가 붙은 화살표로 만든다. | `skills/drawio-skill/scripts/pyimports.py:149–182` |
| open-design | `59e4f2ae85de` | 문서 | 프롬프트로 그리는 외부 스킬 목록이다. | `skills/hand-drawn-diagrams/SKILL.md:20–32` |
| anatomy | `1482e8469b0a` | 문서 | 사물을 빗대어 개념을 설명하는 작성 지침이다. | `SKILL.md:29,115` |
| system-design-101 | `b28380a4710c` | 문서 | 설계 학습 자료다. | `README.md:17–21` |
| system-design-primer | `ae9bbd7b02d9` | 문서 | 설계 학습 자료다. | `README.md:14–18` |
| stack-diagram | `9175bde8449c` | 문서 | 선의 위치와 글자 겹침을 검토한다. | `skills/stack-diagram/SKILL.md:75–79,98` |
| system-design-academy | `c6160c973a35` | 문서 | 설계 사례와 학습 자료다. | `README.md:20–29` |
| sketchy | `c246cd470511` | 문서 | 코드를 읽고 관계를 정하는 주체는 에이전트다. | `README.md:3–5,57–61` |
| mellamopablo-skills | `72199a8508b0` | 문서·소스 | PR 정보를 수집한다. 그림의 식별자와 배치를 검사한다. | `skills/summarize-pr/SKILL.md:25–31, skills/summarize-pr/scripts/check.mjs:456–521` |
