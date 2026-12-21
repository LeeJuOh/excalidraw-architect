# eShop PR #994 그림 하단 설명 검토 (12월 16일)

## 현재 규칙과 실제 그림

평가에 쓴 `f93069c6`과 로컬 `11-runs-local/contrast/3/A/scene.json`을 대조했다. 일곱 줄은 각각 별도의 `text` 요소다. 모두 `containerId`와 `groupIds`가 없다. 하나를 옮겨도 다른 줄이나 배지가 따라오지 않는다. 이 그림의 설명에는 접기 동작이 없다.

- [배지 이유](../../../../docs/canvas-guide.md#badges)는 판단 배지마다 필수다. 에이전트 결정, 위험, 결함 중 종류와 대상 이름, 코드로 확인한 사실을 같은 색으로 한 줄씩 쓴다. 단순 변경 표시는 해당하지 않는다. 그림에는 판단 배지를 세 개까지 붙이고 나머지는 아래 목록에 적는다.
- 위험은 틀리면 피해가 크거나 되돌리기 어려운 곳이다. 스키마·데이터 이전, 외부 인터페이스, 인증, 저장 상태, 되돌릴 수 없는 작업, 결제와 배포 경로를 확인하고 필요하면 더한다. [설계 기록](../../notation.md#48-근거-표시와-배지)은 이들을 항상 후보로 본다. 현재 캔버스 규격은 항상 적용한다고 써서 범위가 더 강하다. 이 그림에서는 두 저장소의 카드 정보 삭제를 표시했다.
- [일반 설명](../../../../docs/canvas-guide.md#step-numbers)은 특정 화살표 하나에 속하지 않는 내용을 한 항목에 한 줄씩 적는다. 예를 들어 여러 단계가 한 트랜잭션에 묶이는 범위다. 한 단계만 설명하는 말은 [그 화살표의 라벨](../../../../docs/canvas-guide.md#labels)에 쓴다. 이 그림의 변경 이유, 변경 전 동작, 입력 검증, 샘플 토큰, 함께 삭제한 항목은 의무적으로 채우는 다섯 칸이 아니다.

## 참고 자료 확인 범위

위키 색인과 공동 이해 도구 비교, 각 요약에서 관련 원문으로 이동했다. 아래는 로컬 복제본의 문서와 소스에서 확인한 내용이다. 제품을 실행하거나 이해도를 비교 실험하지 않았다.

| 자료와 검수 버전 | 확인한 파일과 근거 |
|---|---|
| dev.fast Whiteboard `7268eb21` | README.md 70–78, packages/review/instructions/authoring.md 24–40은 확인된 동기를 먼저 쓰게 한다. packages/review/app/src/software-map/SoftwareMap.tsx 650–655, 1049–1052, 1118–1126은 선택한 요소와 연결된 코드 변경을 별도 패널에 표시한다. |
| PR Lens `d94e0b07` | README.md 106–110, packages/agent-skill/manual.md 145, 175–180, 205, 214, 269–273, 299–310은 변경 동기와 선택한 단계의 상세 설명을 나눈다. packages/schema/src/graph.ts 516–567은 요청과 응답 예시를 담는 구조다. |
| Archify `e3784882` | archify/references/authoring-contract.md 143–149, archify/assets/template.html 5411–5428, archify/delta/architecture-delta.mjs 350, 791–796, 1309–1313을 확인했다. 선택 상세와 긴 변경 목록의 일부 접기를 지원한다. 구조 차이만 보고 위험을 추정하지 않는다. |
| Diagram Design `f6db0dec` | skills/diagram-design/references/type-architecture-delta.md 9–22, scripts/verify-architecture-delta.py 395–397, 543–557에서 변경 목록의 숨김과 누락을 거부한다. |
| Visual Explainer `9d5f880b` | README.md 11, plugins/visual-explainer/SKILL.md 44, references/style-guide.md 20은 개요를 먼저 보여 주고 원자료를 펼쳐 보도록 권하는 작성 지침이다. |
| [Thariq Shihipar의 글](https://thariqs.github.io/html-effectiveness/) | 로컬 원문 `raw-articles/The unreasonable effectiveness of HTML.md` 45–61, 139–145, 169–173에서 변경 동기를 먼저 설명하는 사례와 단계를 눌러 세부 동작을 읽는 사례를 확인했다. 효과를 검증한 실험은 아니다. |

## 그림 12종 공통 결정

1. 변경 표시는 박스와 화살표 모두 배지로 통일한다. 화살표에서는 바뀐 동작의 이름 바로 위에 붙인다. 라벨 없는 가로 화살표에서는 선 가운데 위에 붙인다. 이동과 크기 변경 때는 캔버스가 배지 위치를 맞춘다. 사용자가 박스 간격을 좁혀 배지가 박스와 겹치면 배지만 위로 올린다.

2. 하단 일반 설명은 기본 0줄이다. 생략하면 판단이 달라지는 내용만 남긴다. 변경 이유는 제목 아래 한 문장으로 쓴다. 이미 그림이나 계약 카드에서 읽히는 사실은 반복하지 않는다. 위험 근거 한 줄은 배지 가까이에 항상 보인다. 상세 근거는 캔버스에서만 펼쳐 본다. 기본은 접힌 상태다.

dev.fast Whiteboard의 `packages/review/instructions/authoring.md` 50–53행은 연속 산문을 세 문장으로 제한하고 불필요한 절은 생략한다. PR Lens의 `packages/agent-skill/manual.md` 205행은 변경 이유를 한 문장으로 쓰고 설명 한 문단이 필요하면 그림을 재구성한다. Archify의 `archify/references/authoring-contract.md` 11–13행은 연결의 의미가 사라질 때는 글을 보존한다. 일반 설명 0줄은 사용자와 정한 기본값이다. 효과는 아직 검증하지 않았다.

## 화살표 하나에 동작이 여럿일 때

12월 16일 사용자가 동작별 표시를 골랐다. 주문 생성은 그대로 두고 주문 취소만 추가한 캔버스 예시에서 연결 전체의 수정 배지만으로는 어느 동작이 바뀌었는지 알 수 없었다. 주문 취소 위에만 추가 배지를 붙이면 두 동작을 구별할 수 있다. 예시는 정지 화면에서 확인했다. 선 색과 이동 동작은 이번 결정에 포함하지 않았다.

- [PR Lens 위키](../../../../wiki/summaries/pr-lens.md)에서 출발해 로컬 `d94e0b07`의 `packages/schema/src/graph.ts:110-118`과 `packages/renderer/src/svg/architecture.ts:201-226`을 읽었다. 연결마다 변경 상태 하나와 선택적 라벨 하나를 둔다.
- Archify `e3784882`의 `archify/explainer/render.mjs:77`은 그림 아래 목록에서 변경 배지와 대상 식별자를 짝짓는다. 두 제품은 소스만 확인했다.
- [원문](../../../../raw-articles/Visualizing%20code%20helps%20a%20lot.md#inspecting-commits)은 전체 구조 안에서 변경 위치를 보는 것이 유용했다는 개인 경험이다. [C4 표기 지침](https://c4model.com/diagrams/notation)은 관계를 구체적으로 설명하라고 권한다. 동작별 배지 위치는 archdraw에서 정했다.

## 라벨 없는 화살표 검토 자료

[작업 순서 규격](../../../../docs/canvas-guide.md#notation-per-diagram-kind)은 화살표에 이름을 쓰지 않는다. 두 작업은 그대로이고 선행 조건만 추가된 예시로 선 가운데 위와 화살촉 위를 캔버스에서 비교했다. 12월 17일 사용자가 선 가운데 위를 골랐다. 화살촉 위의 배지는 도착하는 작업에 붙인 것으로 오해할 수 있다.

- [작업 계획 위키](../../../../wiki/summaries/anthropic-ai-native-sdlc-playbook.md)와 [Anthropic 원문](../../../../raw-articles/The%20AI-Native%20SDLC%20playbook%20%20Claude%20by%20Anthropic.md#order-of-work)은 구현 계획에 작업 순서를 명시한다. dev.fast Whiteboard `7268eb21`의 `packages/review/instructions/authoring.md:9-12`는 실제 의존 관계만 기록하도록 한다.
- [Stack Diagram 위키](../../../../wiki/summaries/stack-diagram.md)에서 연결선 표기를 확인했다. 로컬 `9175bde8`의 `skills/stack-diagram/references/geometry.md:50-51`은 가로선의 라벨을 가운데 위에 둔다. 배지에 이 배치를 적용하는 것은 archdraw의 제안이다. 두 참고 저장소는 작성 지침만 확인했다.

## 그림을 고칠 때 배지와 대상의 관계

12월 17일 사용자가 변경 배지를 대상의 일부로 정했다. 사용자가 그림을 직접 고쳐도 무엇이 바뀌었는지 알 수 있도록 캔버스가 배지 위치를 유지한다. 예를 들어 주문 서비스 박스를 옮겨 화살표가 길어져도 취소 배지는 주문 취소 위에 있어야 한다.

- [그림 편집 위키](../../../../wiki/comparisons/diagram-editing-feedback.md)는 사람이 고친 배치와 그림의 의미를 구별한다. [Claude Whiteboards 발표 원문](../../../../raw-articles/Claude%20Whiteboards,%20Claude%20Sheets,%20and%20Claude%20Data.md#claude-whiteboards)은 같은 보드에서 사람이 직접 편집하는 사용 장면을 소개한다. 배지 동작은 다루지 않는다.
- Excalidraw MCP `157aa23c`의 `src/server.ts:80-86`은 화살표에 라벨을 붙이도록 안내한다. drawio-skill `65504951`의 `skills/drawio-skill/scripts/diagram_ir.py:443-449`는 연결선에 라벨과 양 끝 대상을 함께 기록한다. 두 저장소에서 확인한 것은 라벨과 연결선의 관계다. 이동 시 변경 배지가 따라가는지 실행 검증하지 않았다.
- archdraw는 [화살표에 속한 글자](../../../../docs/canvas-guide.md#labels)를 화살표와 함께 옮긴다. [원통과 큐](../../../../docs/adr/0016-part-is-a-rectangle-and-a-derived-line.md)는 사용자가 크기를 바꿔도 한 요소로 보이게 한다.

## 짧은 화살표와 사용자가 정한 박스 위치

12월 17일에 사용자가 박스 간격을 좁힌 상황을 가정했다. 배지만 올리는 안과 오른쪽 박스를 밀어 간격을 넓히는 안을 캔버스에서 비교했다. 두 정지 화면에서 배지와 박스가 겹치지 않는 것을 확인했다. 사용자는 처음 그릴 때 배지 자리를 확보하고, 직접 좁힌 간격은 유지하며 배지만 올리는 안을 골랐다. 자동 배치 동작은 시험하지 않았다. [화살표 규격](../../../../docs/canvas-guide.md#arrows)의 최소 길이와 라벨이 선을 가리는 경우는 이번 결정에서 다루지 않았다.

- [현재 규격](../../../../docs/canvas-guide.md#essentials)은 기존 그림에 추가할 때 사람이 정한 위치를 우선한다. [그림 편집 위키](../../../../wiki/comparisons/diagram-editing-feedback.md)와 drawio-skill `65504951`의 `skills/drawio-skill/scripts/diagram_ir.py:1137-1146,1240-1249`에서 일치하는 요소의 배치를 보존하는 사례를 확인했다.
- [PR Lens 위키](../../../../wiki/summaries/pr-lens.md)에서 로컬 `d94e0b07`의 `packages/renderer/src/layout/labels.ts:399-423`과 `congestion.ts:38-77`을 확인했다. 라벨의 여러 위치를 평가하고 공간이 부족하면 간격을 넓혀 다시 배치한다. 두 레포는 소스만 읽었다.
- [Thariq Shihipar의 원문](../../../../raw-articles/The%20unreasonable%20effectiveness%20of%20HTML.md) 29, 129행은 배치를 직접 비교하고 그림을 손으로 고치는 사례를 소개한다. 자동으로 박스를 옮겨도 되는지는 다루지 않는다.

## 위험 근거 한 줄의 위치

12월 17일 사용자는 위험 근거 한 줄을 배지 근처에 항상 남기고 추가 근거만 접기로 했다. [평가 2번](../../evaluation.md#L89)에서는 사용자가 떨어진 근거를 찾지 못했다. [이전 시안](../../research.md#L1165)에서는 배지 바로 아래에 고정한 글이 화살표 라벨을 가렸다. [현행 규격](../../../../docs/canvas-guide.md#badges)은 아직 근거를 그림 아래에 모은다.

회원 탈퇴 예시에서 배지 옆 빈 공간과 그림 아래에 같은 위험 근거를 넣어 비교했다. 두 시안 모두 화살표의 글자가 보였다. 위치만 비교하려고 근거를 같은 크기의 검은 글자로 통일했다. 복잡한 그림에서 자동으로 자리를 찾는 동작은 검증하지 않았다.

- [공동 이해 도구 비교](../../../../wiki/comparisons/shared-understanding-reference-tools.md)에서 [effective-html](../../../../wiki/summaries/effective-html.md)로 이동했다. `5ce160a3`의 `skills/html-diagram/SKILL.md:23-31,44-46`은 함께 보여야 하는 내용을 정하고 글자와 연결선을 읽을 수 있게 하라고 권한다.
- [Thariq Shihipar 원문](../../../../raw-articles/The%20unreasonable%20effectiveness%20of%20HTML.md) 49–53행은 변경 내용에 여백 설명과 심각도 표시를 함께 쓰는 예시다. [Archify](../../../../wiki/summaries/archify.md) `e3784882`의 `archify/explainer/render.mjs:67,77`은 강조 문단과 그림을 별도 블록으로 출력한다. 두 레포는 지침과 소스만 확인했다. 배지 근처에 근거를 두는 편이 낫다는 판단은 archdraw 평가에서 나왔다.

채팅의 회원 탈퇴 시안에서 상세 근거를 열고 닫아도 위험 한 줄은 보이는 것을 확인했다. 캔버스에는 두 상태를 정지 그림으로 그렸다. 제품의 접기 기능은 미구현이다. [Thariq Shihipar 원문](../../../../raw-articles/The%20unreasonable%20effectiveness%20of%20HTML.md) 169–173행은 요약과 접히는 세부 단계를 함께 제시한다. Archify `e3784882`의 `archify/assets/template.html:5411-5428`은 선택한 대상의 상세 정보와 근거를 표시할 영역을 둔다.

## 공유 이미지에 남길 근거

**12월 17일 사용자 결정.** [개발 전 과정에서 빠르게 이해한다는 목적](../../research.md#L7)에 맞춰 PR에도 같은 그림을 쓴다. PR 전용 표기는 두지 않는다. 리뷰에 필요한 추가 설명은 PR 본문에 쓴다. 공유 이미지에는 위험의 핵심 한 줄만 남긴다. 캔버스에서 근거를 펼친 상태라도 상세 근거와 조작 버튼은 이미지에 넣지 않는다. 상세판 옵션은 두지 않는다.

- [Anthropic 플레이북 위키](../../../../wiki/summaries/anthropic-ai-native-sdlc-playbook.md)와 [원문](../../../../raw-articles/The%20AI-Native%20SDLC%20playbook%20%20Claude%20by%20Anthropic.md) 17, 25, 59–63행은 계획부터 운영까지 각 단계에서 사람이 검토하는 자료가 달라진다고 설명한다.
- [PR Lens 위키](../../../../wiki/summaries/pr-lens.md)와 로컬 `d94e0b07`의 `README.md:13-15,40-46`은 PR 안에서 변경 그림을 읽는 방식을 소개한다. Archify `e3784882`의 `README.md:291`은 설계와 PR 리뷰에 같은 변경 비교 기능을 소개한다. 두 사례는 문서로 확인했다.
- [Visual Explainer 위키](../../../../wiki/summaries/visual-explainer.md)와 로컬 `9d5f880b7`의 `plugins/visual-explainer/SKILL.md:28-30`, `plugins/visual-explainer/commands/diff-review.md:8-21`을 대조했다. 지침은 그림 하나에 요점 하나를 담고, 변경 리뷰에서는 동작 전후 그림과 위험 표를 별도로 제시한다. 실행 검증은 하지 않았다.

12월 17일 회원 탈퇴 예시를 두 장의 PNG로 내보냈다. 두 안 모두 대상과 복구 불가 문장을 남기고 조작 버튼을 제외했다. 한 안에만 실행 조건, 삭제 대상, 복구할 수 없는 이유와 가상의 코드 위치를 넣었다. 별도 프레임으로 만든 예시이며 실제 접기 상태와 내보내기의 연동은 검증하지 않았다.

- [Archify 위키](../../../../wiki/summaries/archify.md)와 로컬 `e3784882`의 `archify/references/viewer-runtime.md:12,36-44`를 대조했다. 기본 이미지에서 선택 상세를 제외하고, 특정 경로의 공유 이미지는 따로 제공한다. `archify/assets/template.html:5901-5922,6255-6266`에서 그림을 복제하고 일시적인 강조를 제거하는 코드를 확인했다.
- [Stack Diagram 위키](../../../../wiki/summaries/stack-diagram.md)와 로컬 `9175bde8`의 `skills/stack-diagram/scripts/render_png.py:66-72`에서 기본 그림 영역과 전체 페이지를 구분해 내보내는 코드를 확인했다. 두 도구는 실행하지 않았다.
- [Thariq Shihipar 원문](../../../../raw-articles/The%20unreasonable%20effectiveness%20of%20HTML.md) 129–133행과 169–173행은 문서에 붙일 그림과 접어서 읽는 설명의 사례를 각각 보여 준다. 정적 이미지의 기본값을 비교한 실험은 아니다.

## eShop PR #994에 적용한 예시

변경 이유와 되돌릴 수 없는 결과는 기본으로 보인다. 이 그림에서는 기존 카드 값을 복구할 수 없다는 사실이 위험의 핵심이다. 검증 길이는 요청 계약 카드에서, 변경 전 카드 번호를 가리던 위치는 주문 접수 단계에서 설명한다. 삭제 목록은 질문에 필요할 때만 추가한다.
