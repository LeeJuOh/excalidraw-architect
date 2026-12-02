# 배포 구조 그림 조사

대상: 소프트웨어가 실제로 어디에서 도는지를 보이는 그림(UML의 Deployment, C4의 Deployment, 네트워크 토폴로지). 구역, 실행 단위와 복제 수, 네트워크 경로의 라벨, 환경, 개수 한도.
조사: 2026-12-02(열두째 세션). 에이전트가 직접 열었다. 서브에이전트는 쓰지 않았다. 연 파일은 `2026-12-01-system-structure.md`의 끝 절이 이 종류에 적어 둔 파일이다. 그 절에 파일이 없는 레포는 종류의 낱말을 레포마다 한 번 grep했다. [doc]은 문서, [code]는 코드, [img]는 이미지, [grep]은 grep 결과나 파일 이름만 본 것이다.
상태: 19곳 모두 행이 있다. 커밋은 이 세션에 `git rev-parse`로 다시 읽었고 `2026-12-02-sequence.md`와 같다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | 없음. 블록 목록(`sequence`, `flow_diagram`, `database_lens`, `call_stack_diff`)과 애니메이션 예시 열 개에 이 종류가 없다 | [doc] `packages/review/instructions/authoring.md:31-37`; [grep] `packages/review/instructions/animations/`의 폴더 이름 |
| archify | `e3784882` | 없음. 배포 전용 렌더러가 없다. 예시 파일 `production-deployment.architecture.json`은 architecture 렌더러의 예시다 | [grep] `archify/renderers/`의 폴더 이름, `archify/examples/`의 파일 이름. 예시 파일은 열지 않았다 |
| humanlayer-skills | `4d69d20f` | 없음. show-me가 두는 그림은 컴포넌트 트리, Mermaid(상호작용, 제어 흐름, 데이터 흐름), 상태·제어 흐름 변경의 diff 블록이다 | [doc] `plugins/show-me/skills/show-me/SKILL.md:29,47,98-107` |
| visual-explainer | `9d5f880b` | "A boundary (process, network, trust zone) is a dashed `rect.ve-bnd` with a `text.ve-bnd-t` label in its top-left corner." 복제 수나 포트 규칙은 없다 | [doc] `plugins/visual-explainer/references/diagrams.md:23` |
| answer-me-with-html | `edccab07` | 없음. 프리셋은 flow, sequence, er, class, state, timeline, tree, api, table, kv, code, callout, annot, ask, limits다 | [grep] `site/presets/components/`의 파일 이름 |
| effective-html | `5ce160a3` | "Use boundaries to communicate ownership, trust, deployment, or responsibility, not as decoration." 표기 규칙은 없다 | [doc] `skills/html/references/diagrams.md:36` |
| diagram-design | `f6db0dec` | 세 겹이다. 구역(환경이나 네트워크 경계)은 파선 테두리의 큰 사각형이고 이름을 단다. 인프라 노드(host, VM, pod, managed service)는 구역 안의 박스다. 아티팩트 칩은 그 노드에 올라간 이미지나 서비스 이름과 버전이다. 복제 수는 노드 오른쪽 위의 배지(`x3`)이고 복제마다 노드를 그리지 않는다. 네트워크 경로의 라벨은 프로토콜과 포트(`HTTPS:443`, `TLS:5432`)다. 강조는 하나뿐인 장애 지점이나 새로 들어온 것 둘까지다. 구역 3, 노드 6, 칩 9, 경로 8까지이고 넘으면 환경마다 그림을 나눈다. 구역은 실제 경계여야 하고 두 환경을 한 그림에 섞지 않는다 | [doc] `skills/diagram-design/references/type-deployment.md:9-17,21-29,33-39` |
| excalidraw-diagram-skill | `8646fcc9` | 없음. 개념을 모양에 맞추는 패턴 표(fan-out, convergence, tree, timeline, cycle, cloud, assembly line, side-by-side, gap)에 이 종류가 없다 | [doc] `SKILL.md:180-192` |
| Understand-Anything | `b861852d` | 없음. 낱말은 코드 분석 설명에만 나온다. 그림 표기 지침이 아니다 | [grep] `understand-anything-plugin/agents`, `skills`의 일치 줄(예: `agents/tour-builder.md:260`, `skills/understand/frameworks/spring.md:58`) |
| pr-lens | `d94e0b07` | 없음. 문서의 절은 lanes, nodes, edges, flows, data model, stats, views, walkthrough다 | [grep] `packages/agent-skill/references/graph-document.md`의 절 제목과 이 종류의 낱말 0건 |
| drawio-skill | `65504951` | Network Topology. 구역(subnet, VLAN, DMZ)은 둥근 파선 컨테이너이고 라벨은 CIDR이나 구역 이름이다. 물리 링크는 화살촉 없는 굵은 선, 논리·VPN 링크는 파선이다. 위에서 아래로 Internet, edge, distribution, servers 순으로 놓고 링크에 CIDR이나 포트를 적는다. 장비는 종류별 도형(router, switch, firewall, load balancer)이다 | [doc] `skills/drawio-skill/references/diagram-types.md:161-181` |
| open-design | `59e4f2ae` | 없음. 낱말이 나온 곳은 랜딩 페이지와 영상 템플릿의 자산이다 | [grep] `skills`, `design-templates`에서 일치한 파일의 폴더 이름만 봤다 |
| anatomy | `1482e846` | 없음. 박스·화살표 그림을 금지한다 | [doc] `SKILL.md:29-39` (`2026-12-01-system-structure.md`에서 옮김) |
| system-design-101 | `b28380a4` | 없음. 글 한 편에 그림 한 장을 붙인 설명 글 모음이다. 표기 지침이 없다 | [grep] `data/guides`에서 낱말이 든 파일 이름만 봤다 |
| system-design-primer | `ae9bbd7b` | 없음. 일치한 줄은 목차와 학습 일정이다 | [grep] `README.md:116,135,184` |
| stack-diagram | `9175bde8` | 스택 구성 그림이다. 구역이나 복제 수 규칙은 없다. 강조색 실선은 주 요청·데이터 길이고, 회색 파선은 개발·배포 때의 관계(CI, git hook, IaC 배포)다. 클라우드 업체별 아이콘과 묶음 색을 쓰고 Kubernetes는 공식 커뮤니티 아이콘을 쓴다 | [doc] `skills/stack-diagram/SKILL.md:35-37,60-65` |
| system-design-academy | `c6160c97` | 없음. README는 외부 글 링크 색인이다 | [grep] `README.md` (`2026-12-02-sequence.md`에서 옮김) |
| sketchy | `c246cd47` | 없음. 그림은 structure, flow, comparison, metaphor, picture 다섯 가지와 정해진 모양(timeline, cycle, pyramid, funnel, mindmap, venn, matrix)이다 | [doc] `skill/SKILL.md:91-100,125-131` |
| mellamopablo-skills | `72199a85` | 없음 | [grep] `skills/summarize-pr/SKILL.md`에서 이 종류의 낱말 0건 |

## 조사 대상 밖에서 같이 본 곳

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| c4-model-skill | `5b24dda0` | "One Deployment diagram **per environment** (dev, staging, prod) if topologies differ." 노드의 `type`(Ubuntu 22.04, EKS cluster, Kubernetes pod)을 적는다. 배포 그림의 컨테이너는 Container 그림의 것과 이어져야 한다 | [doc] `skills/c4-model/supporting-diagrams.md:62-64` |

위키 색인에서 배포 그림의 표기를 말하는 글은 찾지 못했다(이 세션에 새로 찾지 않았고 열한째 세션의 결과를 옮겼다).

## 서로 다른 방식

- 구역의 테두리. 파선(diagram-design, visual-explainer, drawio-skill). 실선으로 그리는 곳은 없다(0곳).
- 복제 수. 노드의 배지 `x3`(diagram-design), 정하지 않음(나머지).
- 경로의 라벨. 프로토콜과 포트(diagram-design), CIDR이나 포트(drawio-skill), 정하지 않음(나머지).
- 환경. 환경마다 그림 하나(c4-model-skill, diagram-design).
- 실행 단위의 모양. 이름과 종류 태그를 단 박스(diagram-design, "Cloud-vendor icon soup"을 금지한다), 업체 아이콘(stack-diagram, drawio-skill).
- 개수 한도. 구역 3과 노드 6(diagram-design), 없음(나머지).
