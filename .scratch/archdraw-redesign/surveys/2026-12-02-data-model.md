# 데이터 모델 그림 조사

대상: 테이블이나 엔티티와 그 사이의 참조를 보이는 그림(ERD, DB 스키마). 테이블 박스, 관계선의 끝과 자리, 개수 표기, 강제되지 않는 참조, 묶음, 개수 한도.
조사: 2026-12-02(열두째 세션). 에이전트가 직접 열었다. 서브에이전트는 쓰지 않았다. 연 파일은 `2026-12-01-system-structure.md`의 끝 절이 이 종류에 적어 둔 파일이다. 그 절에 파일이 없는 레포는 종류의 낱말을 레포마다 한 번 grep했다. [doc]은 문서, [code]는 코드, [img]는 이미지, [grep]은 grep 결과나 파일 이름만 본 것이다.
상태: 19곳 모두 행이 있다. 커밋은 이 세션에 `git rev-parse`로 다시 읽었고 `2026-12-02-sequence.md`와 같다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다. 몇 곳이 같은 방식을 쓰는지로 추천을 정하지 않는다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | `database_lens`는 "a schema change to the data stores, and/or who reads/writes it"일 때 쓴다. 저장 방식은 `relational`과 `document`다. 테이블마다 읽기와 쓰기 동작을 든 use case를 붙인다 | [doc] `packages/review/instructions/authoring.md:33`; [code] `packages/whiteboard-document/src/blocks/database_lens.ts:49,51,71,93-101` |
| archify | `e3784882` | 관계는 양쪽 끝에 까마귀발 표기를 그린다. 양쪽의 최대 개수(`one`, `many`)는 꼭 적는다("a maximum the author never stated is a fact the diagram would be inventing"). 선택 관계는 동그라미를 더한다. `identifying: false`는 파선이다. 컬럼의 역할(PK, FK)은 배지이고 FK는 가리키는 `entity.attribute`를 꼭 적는다. 같은 도메인 태그의 테이블이 사각형으로 모이면 띠로 묶고 태그를 이름으로 단다. 개수 기호는 화살표 색이 아니라 흐린 글자색으로 그린다 | [doc] `archify/renderers/erd/README.md:40-47,49-60,118-126,151-159` |
| humanlayer-skills | `4d69d20f` | 없음. show-me가 두는 그림은 컴포넌트 트리, Mermaid(상호작용, 제어 흐름, 데이터 흐름), 상태·제어 흐름 변경의 diff 블록이다 | [doc] `plugins/show-me/skills/show-me/SKILL.md:29,47,98-107` |
| visual-explainer | `9d5f880b` | "Schema: one box per table with its key fields in mono, crow's-foot ends for many." | [doc] `plugins/visual-explainer/references/diagrams.md:25` |
| answer-me-with-html | `edccab07` | 엔티티 아래에 `id PK`, `email string UK`, `user_id FK -> User`처럼 필드를 적는다. `*User`는 강조다. 개수 표기는 없다 | [doc] `site/presets/components/er.md:5-21` |
| effective-html | `5ce160a3` | 없음. 질문별로 고르는 그림 표(위상, 시퀀스·타임라인·요청 추적, 처리 흐름, 상태, 계층, 비교 표)에 이 종류가 없다 | [doc] `skills/html/references/diagrams.md:9-16` |
| diagram-design | `f6db0dec` | ER과 DB 스키마를 나눈다. ER은 엔티티 수준이다. 선이 박스와 박스를 잇고 양쪽 끝에 `1`, `N`, `0..1`, `1..*`를 글자로 적는다. PK는 `#`, FK는 `→`를 앞에 붙인다. DB 스키마는 실제 테이블이다. 머리 띠에 `schema.table`과 사각 태그 `TABLE`, 줄마다 이름(왼쪽)과 SQL 타입(오른쪽), 넘치는 컬럼은 `+ N more columns`, 아래에 `INDEXES` 칸을 둔다. FK 선은 FK 컬럼 줄의 가운데에서 가리키는 컬럼 줄의 가운데로 간다. 기본이 아닌 스키마의 테이블은 파선 테두리로 묶는다. 강조는 지우는 FK(`ON DELETE CASCADE`) 하나와 그것이 닿는 테이블이다. 테이블 5, 테이블마다 줄 8, FK 선 6까지다. FK 선에는 `ON DELETE` 동작을 꼭 적는다 | [doc] `skills/diagram-design/references/type-er.md:5,8-15,18-19`, `skills/diagram-design/references/type-db-schema.md:11-14,18,22,26,32,36-41` |
| excalidraw-diagram-skill | `8646fcc9` | 없음. 개념을 모양에 맞추는 패턴 표(fan-out, convergence, tree, timeline, cycle, cloud, assembly line, side-by-side, gap)에 이 종류가 없다 | [doc] `SKILL.md:180-192` |
| Understand-Anything | `b861852d` | 없음. 낱말은 코드 분석 설명에만 나온다. 그림 표기 지침이 아니다 | [grep] `understand-anything-plugin/agents`, `skills`의 일치 줄(예: `agents/tour-builder.md:260`, `skills/understand/frameworks/spring.md:58`) |
| pr-lens | `d94e0b07` | 관계(`relation`)는 키를 가진 컬럼에서 가리키는 컬럼으로 간다. `enforced: false`는 아무도 강제하지 않는 참조(예: 저장소를 넘는 참조)이고 점선으로 그린다. 바뀐 키가 가리키는 그대로인 테이블은 `unchanged`로 넣는다. 변경이 닿지 않는 테이블은 뺀다 | [doc] `packages/agent-skill/references/graph-document.md:201,204` |
| drawio-skill | `65504951` | 테이블은 줄을 가진 컨테이너다. PK 줄은 굵게 쓰고 `PK`를 앞에 붙인다. FK 관계는 파선이고 양끝에 ER 화살촉(`ERmandOne`)을 단다. SQL DDL이 있으면 손으로 그리지 않고 `sqlerd.py`로 만든다. 위에서 아래로 놓는다 | [doc] `skills/drawio-skill/references/diagram-types.md:9-19` |
| open-design | `59e4f2ae` | 없음. 낱말이 나온 곳은 랜딩 페이지와 영상 템플릿의 자산이다 | [grep] `skills`, `design-templates`에서 일치한 파일의 폴더 이름만 봤다 |
| anatomy | `1482e846` | 없음. 박스·화살표 그림을 금지한다 | [doc] `SKILL.md:29-39` (`2026-12-01-system-structure.md`에서 옮김) |
| system-design-101 | `b28380a4` | 없음. 글 한 편에 그림 한 장을 붙인 설명 글 모음이다. 표기 지침이 없다 | [grep] `data/guides`에서 낱말이 든 파일 이름만 봤다 |
| system-design-primer | `ae9bbd7b` | 없음. 일치한 줄은 목차와 학습 일정이다 | [grep] `README.md:116,135,184` |
| stack-diagram | `9175bde8` | 없음. 스택 구성 그림 전용이다 | [doc] `skills/stack-diagram/SKILL.md:35-37` |
| system-design-academy | `c6160c97` | 없음. README는 외부 글 링크 색인이다 | [grep] `README.md` (`2026-12-02-sequence.md`에서 옮김) |
| sketchy | `c246cd47` | 없음. 그림은 structure, flow, comparison, metaphor, picture 다섯 가지와 정해진 모양(timeline, cycle, pyramid, funnel, mindmap, venn, matrix)이다 | [doc] `skill/SKILL.md:91-100,125-131` |
| mellamopablo-skills | `72199a85` | 없음 | [grep] `skills/summarize-pr/SKILL.md`에서 이 종류의 낱말 0건 |

위키 색인에서 ERD의 표기를 말하는 글은 찾지 못했다(이 세션에 새로 찾지 않았고 열한째 세션의 결과를 옮겼다).

## 서로 다른 방식

- 관계선의 자리. 컬럼 줄에서 컬럼 줄로(diagram-design의 DB 스키마, pr-lens), 박스에서 박스로(diagram-design의 ER).
- 개수 표기. 까마귀발(archify, visual-explainer, drawio-skill), 글자 `1`·`N`(diagram-design의 ER), 없음(answer-me-with-html, diagram-design의 DB 스키마).
- 파선의 뜻. FK 관계 전부(drawio-skill), non-identifying 관계(archify), 강제되지 않는 참조는 점선(pr-lens), 기본이 아닌 스키마의 묶음 테두리(diagram-design).
- 선의 라벨. `ON DELETE` 동작을 꼭 적는다(diagram-design). 나머지는 정하지 않았다.
- 묶음. 도메인 띠(archify), 스키마(diagram-design), 저장소(pr-lens. `2026-11-14-contract-block.md`에서 옮김).
- 개수 한도. 테이블 5와 줄 8(diagram-design), 없음(나머지).
