# 종류별 색을 어디까지 정할까

2026-12-12. [기존 색 조사](2026-11-14-color-font.md)에서 확인한 종류별 채움색과, 색 목록에 없는 구성요소를 그리는 규칙은 별개다. [조사 대상](../design-refs.txt) 19곳과 Atlas, C4 Model Skill의 로컬 복제본을 봤다. 아래의 ‘없음’은 표시한 범위에서 관련 규칙을 찾지 못했다는 뜻이다.

## 같은 작업 처리기를 넣어 본 결과

1. **Archify에서 실행했다.** [예제](../../../references/archify/test/fixtures/architecture-first-draft/queue-luna.architecture.json#L54)는 작업 처리기와 게이트웨이를 모두 백엔드로 분류한다. [검증 함수](../../../references/archify/archify/renderers/shared/validator.mjs#L38)에 원본을 넣으면 통과했다. 메모리에서 작업 처리기의 분류만 `backend`에서 `worker`나 `scheduler`로 바꾸면 둘 다 거절했다. 실제 이름에는 이 제약이 없다.
2. **drawio-skill에서 실행했다.** [변환 함수](../../../references/drawio-skill/skills/drawio-skill/scripts/diagram_ir.py#L375)에 개별 스타일 없이 작업 처리기, 스케줄러, 서비스, 큐를 넣었다. `normalize_ir`는 네 종류를 보존했다. `ir_to_graph`는 앞 세 개에 같은 연파랑 사각형을, 큐에 노란 육각형을 지정했다. 작업 처리기와 스케줄러의 이름은 그대로였다.
3. **Atlas는 코드로 확인했다.** [기본 테마](../../../references/atlas/skills/atlas/viewer.html#L44)는 공통 배경을 쓰고 저장소에 민트색을 쓴다. [파스텔 테마](../../../references/atlas/skills/atlas/viewer.html#L208)는 상자가 속한 영역에 따라 색을 배정한다. 같은 종류도 영역에 따라 색이 달라질 수 있다.

실행한 범위는 입력 검증과 스타일 변환이다. 각 제품 화면이나 사용자의 이해 속도는 시험하지 않았다.

## 조사표

| 레포 | 커밋 | 색을 고르는 기준과 예외 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | C4 구조 그림은 공통 카드 위에 변경과 선택 상태를 표시한다. 애니메이션 카드에서는 저장소와 큐에 각각 청록과 보라 테두리를 권하고, 색을 생략하면 기본 테두리를 쓴다. | 코드 `packages/review/app/src/software-map/SoftwareMap.tsx:2359-2390,3359-3385`, 지침 `packages/review/instructions/animation.md:46-48`, 코드 `packages/review/src/animation-stage-kit.ts:247-253,320-323` |
| archify | `e3784882` | 시스템 구조 그림은 일곱 분류에 색을 배정한다. 세부 이름은 따로 쓴다. 목록 밖 분류는 입력 검사에서 거절한다. | 실행, 스키마 `archify/schemas/architecture.schema.json:78-83`, `archify/schemas/common.schema.json:71-75`, 예제 `test/fixtures/architecture-first-draft/queue-luna.architecture.json:25-28,54-57` |
| humanlayer-skills | `4d69d20f` | 제품 색을 따른다. 미등록 종류 규칙은 없음. | 지침 `plugins/show-me/skills/show-me/SKILL.md:118` |
| visual-explainer | `9d5f880b` | 종류는 모양, 중요 경로는 강조색으로 표현한다. 이름만으로 종류를 모르면 기호를 붙인다. | 지침 `plugins/visual-explainer/references/diagrams.md:27-31`, 코드 `plugins/visual-explainer/kit/kit.css:151-153` |
| answer-me-with-html | `edccab07` | 일반 상자는 바탕색을 쓰며 작성자가 특정 상자를 강조한다. | 코드 `src/components/flow.js:25-28,252`, `src/themes/base.css:352-354,365-368` |
| effective-html | `5ce160a3` | 주제에 맞게 색을 고르고 상태색을 강조색과 분리한다. 미등록 종류 규칙은 없음. | 지침 `skills/design-artifact/SKILL.md:44,48-53` |
| diagram-design | `f6db0dec` | 종류는 채움 농도와 선으로 구분한다. 주목할 대상에 강조색을 쓴다. | 지침 `skills/diagram-design/references/style-guide.md:65,201-211,224-228` |
| excalidraw-diagram-skill | `8646fcc9` | 맞는 분류가 없으면 기존 기본색이나 보조색을 사용한다. 이 자료의 기본색은 파랑이다. | 지침 `SKILL.md:349-359`, `references/color-palette.md:11-22` |
| Understand-Anything | `b861852d` | 화면에서 종류의 색을 찾지 못하면 파일 색을 쓴다. 별도로 계층 범례에는 순서대로 일곱 색을 돌려 쓴다. 입력 검사에서 유효하지 않은 노드는 제외하므로 새 종류를 임의로 넣을 수 있다는 의미는 아니다. | 코드 `understand-anything-plugin/packages/dashboard/src/components/CustomNode.tsx:7-36,100-108,154`, `understand-anything-plugin/packages/dashboard/src/components/LayerLegend.tsx:5-16,41-42`, `understand-anything-plugin/packages/core/src/schema.ts:608-620` |
| pr-lens | `d94e0b07` | 작성자가 분류하기 어려우면 기타를 고른다. 종류는 모양과 아이콘을 정한다. 카드의 색은 변경 상태를 따른다. | 지침 `packages/agent-skill/references/graph-document.md:71`, 코드 `packages/renderer/src/svg/architecture.ts:167` |
| drawio-skill | `65504951` | 종류는 유지하고 지정한 스타일이나 종류에 맞는 스타일이 없으면 기본 스타일을 쓴다. 종류 자체를 생략하면 추정한다. | 실행, 코드 `skills/drawio-skill/scripts/diagram_ir.py:28-38,67-86,375-386`, 지침 `skills/drawio-skill/references/style-presets.md:28-36` |
| open-design | `59e4f2ae` | 일반 화면에는 중립색과 강조색을 권한다. 포스트잇 그림은 네 색을 무작위로 배정한다. | 지침 `craft/color.md:17-19`, `skills/frame-flowchart-sticky/SKILL.md:43` |
| anatomy | `1482e846` | 명도로 구조를 구분하고 대상 하나를 강조한다. 미등록 종류 규칙은 없음. | 지침 `SKILL.md:113` |
| system-design-101 | `b28380a4` | 구성요소를 설명하는 본문에는 미등록 종류의 색 규칙이 없다. | 문서 `data/guides/9-essential-components-of-a-production-microservice-application.md:1-50` |
| system-design-primer | `ae9bbd7b` | 확인한 설계 예시 본문에는 미등록 종류의 색 규칙이 없다. | 문서 `README.md:341-351`, `solutions/system_design/sales_rank/README.md`, `solutions/system_design/scaling_aws/README.md` |
| stack-diagram | `9175bde8` | 주 경로를 강조한다. 일반 아이콘에는 글자색을 쓸 수 있다. | 지침 `skills/stack-diagram/SKILL.md:35,55,67-68`, 코드 `skills/stack-diagram/assets/template.html:20-29` |
| system-design-academy | `c6160c97` | 외부 자료 색인이다. 색 규칙은 없음. | 문서 `README.md:20-47` |
| sketchy | `c246cd47` | 모양을 생략하면 사각형을 쓴다. 강조를 지정하지 않으면 흰 바탕에 검은 선을 쓴다. | 코드 `viewer/src/render.ts:163-173`, `viewer/src/palette.ts:8-16,30-40` |
| mellamopablo-skills | `72199a85` | 일반 박스는 공통 스타일을 쓰고 보조 요소와 변경 상태를 색으로 구분한다. | 지침 `skills/summarize-pr/SKILL.md:378`, 코드 `skills/summarize-pr/template.html:9-17,423-437` |
| atlas | `67528a00` | 기본 테마는 공통 배경과 저장소 전용 색을 쓴다. 파스텔 테마는 영역별로 여덟 색을 돌려 쓴다. | 코드 `skills/atlas/viewer.html:19-24,44,58-63,208-209,333-335`, `skills/atlas/build.mjs:53` |
| c4-model-skill | `5b24dda0` | 개별 요소별로 색을 지정할 수 있다. 미등록 종류 규칙은 없음. | 문서 `skills/c4-model/mermaid-c4-syntax.md:123-131` |

## archdraw에서 정한 것

처음에는 자주 쓰는 역할에 기본색을 두고 목록에 없는 역할은 채우지 않는 안을 검토했다. 사용자는 그림마다 이해하려는 대상이 다르다는 점을 짚었다. 예를 들어 주문 서비스와 주문 DB는 책임 경계를 보여 줄 때 같은 색으로, 인프라 구성을 보여 줄 때 서로 다른 색으로 그릴 수 있다.

[12-12 사용자 결정](../research.md#정한-것)에 따라 에이전트가 그림의 목적에 맞춰 색의 의미를 정한다. 새 구성요소도 그 기준으로 표시한다. 연결된 그림에서는 의미를 유지하고 범례에 적는다. 변경 표시와 판단 배지의 색은 고정한다.
