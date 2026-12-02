# 코드 구조 그림 조사

대상: 서비스 하나의 속에서 타입과 모듈이 어떻게 나뉘고 서로 의존하는지를 보이는 그림(UML의 Class, 의존 그래프, 레이어 그림). 박스에 적는 것, 관계의 종류를 가르는 법, 레이어의 자리, 멤버의 수, 개수 한도.
조사: 2026-12-02(열두째 세션). 에이전트가 직접 열었다. 서브에이전트는 쓰지 않았다. 연 파일은 `2026-12-01-system-structure.md`의 끝 절이 이 종류에 적어 둔 파일이다. 그 절에 파일이 없는 레포는 종류의 낱말을 레포마다 한 번 grep했다. [doc]은 문서, [code]는 코드, [img]는 이미지, [grep]은 grep 결과나 파일 이름만 본 것이다.
상태: 19곳 모두 행이 있다. 커밋은 이 세션에 `git rev-parse`로 다시 읽었고 `2026-12-02-sequence.md`와 같다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | 클래스 그림은 없다. `call_stack_diff`가 사용자 진입점에서 시작하는 옛 길과 새 길을 바뀌지 않은 노드까지 넣어 보인다. 선의 종류는 `call`, `queue`, `callback`, `rpc`다 | [doc] `packages/review/instructions/authoring.md:37`; [code] `packages/whiteboard-document/src/blocks/call_stack_diff.ts:31` |
| archify | `e3784882` | 타입의 종류(`class`, `abstract`, `interface`, `enum`, `record`)를 머리글의 `«interface»` 같은 표시와 색 계열로 가른다. 멤버는 설명에 필요한 것만 작성자가 고르고 없어도 된다. 가시성은 UML 기호(`+`, `#`, `~`, `-`)다. 관계는 여섯이다. 의존은 파선과 열린 화살촉, 연관은 실선과 열린 화살촉, 상속은 실선과 빈 삼각형, 구현은 파선과 빈 삼각형, 합성은 채운 마름모, 집합은 빈 마름모다. "kind owns the whole notation, so an implementation can never look like a call arrow" | [doc] `archify/renderers/class/README.md:28-30,32-38,40-47,51-61` |
| humanlayer-skills | `4d69d20f` | 컴포넌트 트리를 글자 트리로 그리고 상태와 모듈 경계를 주석으로 단다. 타입 사이의 관계 표기는 없다 | [doc] `plugins/show-me/skills/show-me/SKILL.md:29,43` |
| visual-explainer | `9d5f880b` | 없음 | [grep] `plugins/visual-explainer/references`에서 이 종류의 낱말 0건 |
| answer-me-with-html | `edccab07` | `interface Store`, `class SqlStore`, 멤버는 `+find(id: string): User`와 `-users: User[]`, 구현은 Mermaid식 구현 화살표(점선과 빈 삼각형)로 `SqlStore`에서 `Store`로 잇고 `implements`라고 적는다 | [doc] `site/presets/components/class.md:5-11` |
| effective-html | `5ce160a3` | "File names and implementation classes belong only when the question is specifically about code structure." 표기 규칙은 없다 | [doc] `skills/html/references/diagrams.md:38` |
| diagram-design | `f6db0dec` | 클래스 그림. 박스 하나를 가는 선으로 이름, 속성, 연산 세 칸까지 나눈다. 인터페이스는 이름 위에 `«interface»`, 추상 클래스는 기울임이다. 가시성은 `+`, `-`, `#`다. 상속은 실선과 빈 삼각형, 구현은 파선과 빈 삼각형, 합성은 채운 마름모, 집합은 빈 마름모, 연관은 실선과 열린 화살촉, 의존은 파선과 열린 화살촉이다. 클래스 7개, 관계 8개, 칸마다 멤버 5개까지다. getter와 setter는 적지 않는다. 의존 그래프. 의존 깊이로 줄을 나누고 아무도 기대지 않는 진입점을 맨 위에 둔다. 정상 의존은 아래로 가거나 같은 줄에서 옆으로 간다. 위로 가는 선은 순환 하나만 강조색 파선으로 그린다. 노드마다 자기에게 기대는 수(`4 in`)를 단다. 노드 9, 선 14, 줄 4까지이고 넘으면 잎 묶음을 수와 함께 하나로 접는다. 노드는 파일이 아니라 패키지·모듈·서비스다 | [doc] `skills/diagram-design/references/type-uml-class.md:18-24,30-37,47,53-57`, `skills/diagram-design/references/type-dependency.md:7,9,14,22-28,33,35` |
| excalidraw-diagram-skill | `8646fcc9` | 없음. 개념을 모양에 맞추는 패턴 표(fan-out, convergence, tree, timeline, cycle, cloud, assembly line, side-by-side, gap)에 이 종류가 없다 | [doc] `SKILL.md:180-192` |
| Understand-Anything | `b861852d` | 없음. 낱말은 코드 분석 설명에만 나온다. 그림 표기 지침이 아니다 | [grep] `understand-anything-plugin/agents`, `skills`의 일치 줄(예: `agents/tour-builder.md:260`, `skills/understand/frameworks/spring.md:58`) |
| pr-lens | `d94e0b07` | 없음. 문서의 절은 lanes, nodes, edges, flows, data model, stats, views, walkthrough다 | [grep] `packages/agent-skill/references/graph-document.md`의 절 제목과 이 종류의 낱말 0건 |
| drawio-skill | `65504951` | 클래스 박스는 제목, 속성, 메서드 세 칸이다. 상속은 빈 삼각형, 구현은 파선과 빈 삼각형, 합성은 채운 마름모, 집합은 빈 마름모다. 위에서 아래로 그리고 "Interfaces above implementations"다 | [doc] `skills/drawio-skill/references/diagram-types.md:21-31` |
| open-design | `59e4f2ae` | 없음. 낱말이 나온 곳은 랜딩 페이지와 영상 템플릿의 자산이다 | [grep] `skills`, `design-templates`에서 일치한 파일의 폴더 이름만 봤다 |
| anatomy | `1482e846` | 없음. 박스·화살표 그림을 금지한다 | [doc] `SKILL.md:29-39` (`2026-12-01-system-structure.md`에서 옮김) |
| system-design-101 | `b28380a4` | UML 클래스 그림 요약표 한 장과 글이다. 구성 요소로 Class, Attributes, Methods, Interfaces, Enumeration, Relationships를 든다. 그리는 규칙은 없다 | [doc] `data/guides/a-cheatsheet-for-uml-class-diagrams.md:14-40`. 그림은 외부 주소라 열지 않았다 |
| system-design-primer | `ae9bbd7b` | 없음. 일치한 줄은 목차와 학습 일정이다 | [grep] `README.md:116,135,184` |
| stack-diagram | `9175bde8` | 없음. 스택 구성 그림 전용이다 | [doc] `skills/stack-diagram/SKILL.md:35-37` |
| system-design-academy | `c6160c97` | 없음. README는 외부 글 링크 색인이다 | [grep] `README.md` (`2026-12-02-sequence.md`에서 옮김) |
| sketchy | `c246cd47` | structure는 "what is it made of?"에 쓴다. 구성 요소는 노드, 영역은 묶음이고 계층은 `dir down`으로 그린다. 관계 종류의 표기는 없다 | [doc] `skill/SKILL.md:127` |
| mellamopablo-skills | `72199a85` | 없음 | [grep] `skills/summarize-pr/SKILL.md`에서 이 종류의 낱말 0건 |

## 조사 대상 밖에서 같이 본 곳

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| UML | 해당 없음 | 구현(realization)과 의존(dependency)은 파선이다. 가시성 기호 `+`는 public이다 | 사전 지식. archify `class/README.md:56,59`와 diagram-design `type-uml-class.md:33,37`이 같은 표기를 쓴다 |

위키 색인에서 클래스 그림이나 레이어 그림의 표기를 말하는 글은 찾지 못했다(이 세션에 새로 찾지 않았고 열한째 세션의 결과를 옮겼다).

## 서로 다른 방식

- 구현과 의존의 선. 파선(archify, diagram-design, drawio-skill, answer-me-with-html의 점선 구현 화살표, UML). 실선으로 그리는 곳은 없다(0곳).
- 레이어의 자리. 기대는 쪽이 위이고 정상 의존이 아래로 간다(diagram-design의 의존 그래프). 인터페이스가 구현 위다(drawio-skill). 이 둘은 포트와 어댑터에서 방향이 반대다.
- 멤버의 수. 칸마다 5개까지(diagram-design), 필요한 것만 작성자가 고른다(archify), 정하지 않음(나머지).
- 멤버 앞의 `+`. 가시성 기호다(archify, diagram-design, answer-me-with-html). 우리 변경 표시의 `+`(추가)와 같은 글자다.
- 개수 한도. 클래스 7(diagram-design), 의존 그래프 노드 9(diagram-design), 없음(나머지).
