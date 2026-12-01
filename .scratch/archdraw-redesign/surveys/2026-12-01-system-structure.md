# 시스템 구조 그림 조사

대상: 서비스, 저장소, 큐, 외부 시스템과 그 사이 호출을 보이는 박스·화살표 그림(C4의 Context·Container 수준). 요소 종류를 어떻게 가르나, 경계, 화살표의 뜻과 라벨, 박스 안 글, 꼭 그릴 것과 개수 한도, 배치, 범례.
조사: 2026-12-01. 서브에이전트 셋이 읽었다. [img]는 서브에이전트의 이미지 확인, [doc]은 문서, [code]는 코드, [inf]는 추론.
상태: 19곳 모두 행이 있다. 서브에이전트 보고를 줄여 옮겼다. 에이전트가 직접 다시 연 줄은 넷이다. c4-model-skill `SKILL.md:90,95-97`, visual-explainer `diagrams.md:20-24`, diagram-design `SKILL.md:46,242`, whiteboard `whiteboard.d.ts:298-305`. 나머지는 다시 열지 않았다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | 모양이 종류다. `window` 클라이언트, `bars` 서비스·워커, `cylinder` DB, `drum` 캐시, `stack` 큐·토픽. 제3자는 파선 테두리. 테두리 색은 저장소 teal, 큐 violet, 논의 중 accent. 경계는 옅은 박스 `group`에 모서리 대문자 제목. 박스 글은 `title`과 `note`. 화살표 `dashed`는 "async: a reply, a stream, a background send". 라벨 12자 안팎. 열은 기본 3개("nine in three read"). 범례는 "Name only what the reader must decode" | [doc] `packages/review/instructions/whiteboard.d.ts:18-41,275-277,298-305,316,355-357,373-381`, `packages/review/instructions/animation.md:21,29,46,48`, `packages/review/instructions/authoring.md:29-33` |
| archify | `e3784882` | 모양은 모두 둥근 사각형. 종류 7개(`frontend`, `backend`, `database`, `cloud`, `security`, `messagebus`, `external`)마다 고정 색과 모서리 아이콘. 사용자 종류는 없다. 경계는 `region`·`security-group`만이고 실제 격리·소유일 때만 그린다. 박스 글은 label, sublabel(기술·포트), tag. 라벨에 "action, protocol, direction, async behavior". 개수 목표와 상한이 없다. 저장소는 소유 노드 위나 아래. 범례는 쓴 종류만 자동 | [doc] `archify/SKILL.md:36,62`, `archify/schemas/architecture.schema.json:7,14,79-86,110-112,128-134`, `DESIGN.md:4-17,102,125`, `archify/references/authoring-defaults.md:7-11,15-25,39`, `archify/references/authoring-contract.md:11,40-50,143-149`; [img] `docs/assets/archify-architecture.png` |
| humanlayer-skills | `4d69d20f` | 없음. 가까운 것은 rpi create-tdd의 "Discuss System Design" 절이다. services, endpoints, schemas, queues, stores, external systems가 맞물리는 모습을 Mermaid로 그리라고만 한다. 모양·색·화살표 규칙은 없다 | [doc] `plugins/rpi/skills/rpi/references/create-tdd/process.md:21-29`, `plugins/show-me/skills/show-me/SKILL.md:47-57,118,126` |
| visual-explainer | `9d5f880b` | "Shape says what a thing is". 서비스 rect, 저장소 cylinder, 큐는 구분선 든 rect, 선택적인 것은 dashed rect. 경계는 dashed rect에 좌상단 라벨. "solid = sync call · dashed = async or optional · thick glowing accent = the path this figure is about". 라벨은 동사 12자 안팎. 노드 글은 이름과 `sub` 한 줄. 약 12개를 넘으면 5~8개 개요와 둘째 그림. 강조는 key 노드 하나와 hot 경로 하나 | [doc] `plugins/visual-explainer/references/diagrams.md:9-24,29-31`, `plugins/visual-explainer/references/kit.md:24,45-47,72-88`, `plugins/visual-explainer/references/style-guide.md:18,22,40,46` |
| answer-me-with-html | `edccab07` | `flow` 텍스트만 쓰고 좌표는 dagre가 계산한다. 모양 4개(둥근, 사각, 마름모, cylinder DB). 큐·외부 전용 모양은 없다. `group` 박스. `->`는 실선, `-->`는 파선이고 뜻은 정하지 않았다. 선이 노드를 지나가면 경고한다. 개수 한도와 범례가 없다 | [doc] `skills/answer-me-with-html/SKILL.md:20,149,174,181`, `site/presets/components/flow.md:5-10`; [code] `src/components/flow.js:1,23-28,53-65,83,124` |
| effective-html | `5ce160a3` | 표기 규칙은 없고 원칙만 있다. "Avoid the automatic architecture wallpaper of identical rounded boxes". 경계는 "ownership, trust, deployment, or responsibility"일 때만. 위계는 색보다 위치·묶음·크기. "Use legends only when notation is not self-explanatory" | [doc] `skills/html-diagram/SKILL.md:14,29-33`, `skills/html/references/diagrams.md:11,33-40`; [img] `site/public/catalog/featured/workspaces-architecture-poster.jpg` |
| diagram-design | `f6db0dec` | 모양은 모두 둥근 사각형. 종류는 채움·테두리 역할(focal, backend, store, external, input, optional, security)과 왼쪽 위 타입 태그(`EXT`, `API`)로 가른다. 박스 글은 이름과 mono 기술 줄. 존 사각형 최대 3개. 화살표는 기본 muted, 주 경로 accent, optional·return·async는 점선. 라벨 "≤14 characters, all-caps". 노드 9, 화살표 12, 강조 2. 범례는 아래 가로 띠 | [doc] `skills/diagram-design/references/type-architecture.md:6-10,14,36,54-70,77-97,105`, `skills/diagram-design/references/primitives-core.md:45-50,89-98,114,121-129`, `skills/diagram-design/SKILL.md:46,242-250`; [img] `docs/screenshots/architecture.png` |
| excalidraw-diagram-skill | `8646fcc9` | 전용 템플릿 없음. 모양 규칙은 일반 개념용이다. 실제 시스템을 그릴 때는 "you MUST include evidence artifacts"(실제 요청·응답·JSON). 묶음은 "Section Boundaries". 범례와 개수 규칙이 없다 | [doc] `SKILL.md:44,49,106-111,135,333-345,401-405`, `references/color-palette.md:13-21,57` |
| Understand-Anything | `b861852d` | 손으로 그리는 템플릿 없음. 코드 지식 그래프다. 노드 type마다 색만 다르다. 묶음은 "3-10 logical architecture layers"이고 모든 파일을 한 계층에 넣는다. 엣지 type은 enum(calls, publishes, subscribes, reads_from, writes_to). 계층 색 범례 | [code] `understand-anything-plugin/packages/core/src/types.ts:2-21,54-85`, `understand-anything-plugin/packages/dashboard/src/components/CustomNode.tsx:8,16-21`; [doc] `understand-anything-plugin/agents/architecture-analyzer.md:14,361,383,396` |
| pr-lens | `d94e0b07` | 카드 모양은 같고 kind(service, queue, datastore, cache, external, ui)마다 아이콘 칩만 다르다. 카드 글은 제목과 mono subtitle. lane 3~4개 권장. 엣지 kind는 enum이고 선 모양은 delta와 emphasis만 바꾼다[inf]. 필수 필드는 node `id,label,kind,delta,lane`, edge `id,from,to,kind,delta`. 범례 없음[inf] | [doc] `packages/agent-skill/references/graph-document.md:44-50,71-73,92,114,237-244`; [code] `packages/schema/json-schema/graph-doc.schema.json:182,229,239,374,387`, `packages/renderer/src/svg/architecture.ts:109-150,223-229`, `packages/renderer/src/svg/icons.ts:44-120` |
| drawio-skill | `65504951` | C4 프리셋: 사람은 person 모양, 외부는 회색, DB는 원통. 라벨은 `Name`, `[Type: Tech]`, description 세 줄. 관계 라벨은 "protocol/action". Architecture 프리셋: 계층은 swimlane, DB는 초록 원통, 외부는 점선 회색. 큐 모양은 문서마다 다르다. 개수 한도 없음. 범례는 색 3개 이상일 때 | [doc] `skills/drawio-skill/references/diagram-types.md:46-73`, `skills/drawio-skill/references/xml-authoring.md:149-160,163-181,185-195`; [code] `skills/drawio-skill/scripts/c4.py:15-55,67-82`; [img] `assets/microservices-example.png` |
| open-design | `59e4f2ae` | 전용 지침 없음. 가까운 것은 계층 격자(`arch-diagram.html`, 화살표 없음)와 blueprint 덱(흰 박스에 이름과 회색 기술 줄, 정방향은 실선, 피드백은 빨간 점선, 범례 있음)이다 | [code] `design-templates/html-ppt/templates/single-page/arch-diagram.html:9-17,24-31`, `design-templates/html-ppt/templates/full-decks/knowledge-arch-blueprint/index.html:63-66,108-110,116,126-136` |
| anatomy | `1482e846` | 없음. 박스·화살표 그림을 금지한다("Don't draw boxes, arrows and labels"). 개념을 실물 기계에 빗대 그린다 | [doc] `SKILL.md:29-39,43,69,113,115` |
| system-design-101 | `b28380a4` | 그리는 규칙을 적은 글이 없다. 그림 한 장에 번호를 달고 본문이 번호 순서로 설명한다. 그림은 원격 URL이라 서브에이전트가 열지 못했다 | [doc] `data/guides/10-essential-components-of-a-production-web-application.md:4,14,16-25`, `data/guides/design-stock-exchange.md:14,18-28` |
| system-design-primer | `ae9bbd7b` | 글 규칙은 "Sketch the main components and connections"뿐이다. 그림은 종류마다 채움색이 다르고 저장소만 노란 원통이다. 화살표에 라벨이 없다. 시스템 경계가 없다. 범례는 한 장에만 있다 | [doc] `README.md:238-244`; [img] `solutions/system_design/twitter/twitter.png`, `solutions/system_design/scaling_aws/scaling_aws.png`, `solutions/system_design/web_crawler/web_crawler.png` |
| stack-diagram | `9175bde8` | 노드는 같은 흰 타일에 브랜드 로고, 아래에 이름과 소문자 역할(`http server`, `sqlite db`). 묶음은 런타임·벤더·저장소 단위, 중첩 1단. 선은 셋이다. 강조색 실선은 주요 요청 흐름, 중립 실선은 내부 연결, 파선은 개발·배포. 라벨은 1~2단어 mono(HTTPS, SQL). 범례는 이 세 선을 고정으로 보인다 | [doc] `skills/stack-diagram/SKILL.md:10,32-37,57,60,68`, `skills/stack-diagram/references/geometry.md:19-24,39-53`; [img] `docs/aws.png`, `docs/hero.png` |
| system-design-academy | `c6160c97` | 없음. README는 외부 글 링크 색인이다 | [doc] `README.md:106,185` |
| sketchy | `c246cd47` | 모양은 `(cylinder)` 저장소와 `(person)` 행위자 정도이고 큐는 사각형에 아이콘. 노드 3~12개, 라벨 1~4단어. 화살표는 데이터나 제어가 흐르는 방향. `-->` 파선의 뜻은 정하지 않았다. 묶음은 베이지 바탕 파선 둥근 사각형. 범례 없음 | [doc] `skill/SKILL.md:53-56,118-120,127-133`; [code] `src/patterns.ts:9,14-15,21-26,111-112`; [img] `docs/images/request.png` |
| mellamopablo-skills | `72199a85` | summarize-pr의 흐름 차트 규칙이다. "Charts show high-level systems, not code". 박스 모양은 템플릿이 정하고 에이전트는 `shape`, `color`를 쓰지 않는다. 화살표 라벨은 "the verb of a sentence from the source box to the target box, or the name of what moves". 파선은 legacy·fallback 경로. 주요 경로만 그린다 | [doc] `skills/summarize-pr/SKILL.md:205-230,377-379`; [code] `skills/summarize-pr/template.html:1251` |

## 조사 대상 밖에서 같이 본 곳

`design-refs.txt`에 없는 표준과 실제 설계 자료다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| c4-model-skill | `5b24dda0` | "Type is always explicit (Person, System, Container, Component, DB, Queue, Ext…)". 박스 글은 이름, 기술, 한 줄 책임이고 Container 수준에서 기술은 필수다. 화살표는 한 방향만("avoid `BiRel`"). 라벨은 의도를 담은 동사구이고 맨 "Uses", "Calls", "Reads"는 금지한다. 컨테이너 사이에는 프로토콜을 적는다. 동기와 비동기는 선 모양이 아니라 프로토콜과 동사로 말한다[inf]. 외부 시스템은 경계 밖. 제목과 범례가 필수다. 15~20개를 넘으면 나눈다 | [doc] `skills/c4-model/SKILL.md:12-19,80-97,101,115-123,149-174,223-228`, `skills/c4-model/level-template.md:1-5,17-37,48-53`, `skills/c4-model/review-checklist.md:9-35,41-48` |
| system-design-notes | `9d838872` | 글 규칙은 "Use box diagrams for key components"뿐이다. 그림은 서비스가 둥근 사각형, DB는 원통, 큐는 봉투 모양, 사용자는 사람 아이콘, 외부는 로고 박스다. 화살표에 번호 원을 단다. 경계는 실선 사각형, 파선 둥근 사각형, 세로 파선이 섞여 나온다. 범례와 제목이 없다 | [doc] `03. System Design Framework/Readme.md:43-44`; [img] `10. Notification System/images/improved-design.png`, `26. Payment System/images/payin-flow-high-level.png`, `12. Chat System/images/high-level-statefull-arch.png` |
| engineering-handbook | `730007f6` | Mermaid `flowchart`. 저장소는 `[(Redis)]` 원통, 큐는 `[[Kafka]]`. 묶음은 `subgraph`. 엣지 라벨은 "where the edge is not self-evident"일 때만. 노드 약 15개 이하. 그림마다 아래에 한 줄 캡션 | [doc] `STYLE_GUIDE.md:314-318,348-364,368`, `writing-guides/case-study-template.md:172-191,424-429` |

## 서로 다른 방식

- 요소 종류를 가르는 법. 모양(whiteboard, visual-explainer, drawio-skill, system-design-primer, engineering-handbook), 같은 박스에 색이나 아이콘(archify, pr-lens, stack-diagram, Understand-Anything), 같은 박스에 글자 태그(diagram-design, c4-model-skill의 "Type is always explicit"), 가르지 않음(mellamopablo-skills, humanlayer-skills).
- 동기와 비동기. 파선(whiteboard, visual-explainer, diagram-design), 선은 그대로 두고 프로토콜과 동사(c4-model-skill), 정하지 않음(나머지).
- 화살표 라벨. 의도 동사구와 프로토콜(c4-model-skill), 동사나 움직이는 것의 이름(mellamopablo-skills, visual-explainer), 프로토콜만(stack-diagram), 번호만 달고 본문에서 설명(system-design-primer, system-design-notes, system-design-101).
- 개수 한도. 9(diagram-design), 약 12(visual-explainer, sketchy), 약 15(engineering-handbook, Mermaid의 한도이고 더 큰 그림은 Excalidraw로 보낸다), 없음(archify). c4-model-skill의 15~20은 컨테이너 하나 안의 컴포넌트 수이고 그림의 한도가 아니다(`SKILL.md:225`, 12-02에 바로잡았다). c4-model-skill의 System Landscape는 시스템이 약 7~10개를 넘으면 도메인으로 나눈다(`supporting-diagrams.md:45`, 시스템 여러 개를 보는 그림의 수다).

## 다른 그림 종류의 지침이 있는 곳

다음 종류를 조사할 때 먼저 열 파일이다. 서브에이전트가 경로만 모았다.

- whiteboard: `packages/whiteboard-document/src/blocks/{sequence,flow_diagram,database_lens,call_stack_diff}.ts`, `packages/review/instructions/animations/{state-machine,request-timing,race-two-lanes,before-after-structure}/README.md`
- archify: `archify/schemas/{workflow,sequence,dataflow,lifecycle,erd,class,tree,timeline,waterfall}.schema.json`, `archify/renderers/*/README.md`, `archify/examples/production-deployment.architecture.json`
- visual-explainer: `plugins/visual-explainer/references/{diagrams,machines}.md`
- answer-me-with-html: `site/presets/components/{sequence,er,class,state,timeline,tree,api}.md`
- diagram-design: `skills/diagram-design/references/type-{uml-class,dependency,er,db-schema,deployment,sequence,flowchart,swimlane,state,timeline,gantt,data-flow}.md`
- pr-lens: `packages/renderer/src/svg/{dataflow,datamodel}.ts`
- drawio-skill: `skills/drawio-skill/references/diagram-types.md`, `skills/drawio-skill/scripts/{sqlerd,pyclasses,seqlayout,k8simports}.py`
- c4-model-skill: `skills/c4-model/supporting-diagrams.md`, `skills/c4-model/mermaid-c4-syntax.md:54-72,194-280`
- engineering-handbook: `STYLE_GUIDE.md:348-357`, `writing-guides/case-study-template.md:151,168,428`, `writing-guides/trade-off-template.md:195-202`
- sketchy: `skill/SKILL.md:91-103,128`
- system-design-101: `data/guides/a-cheatsheet-for-uml-class-diagrams.md`
