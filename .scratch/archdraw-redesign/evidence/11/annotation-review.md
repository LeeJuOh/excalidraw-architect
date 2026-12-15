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

## 그림 12종 공통 결정과 남은 질문

1. 변경 표시는 박스와 화살표 모두 배지로 통일한다. 화살표 라벨 위에 붙이는 안부터 살펴본다. 짧은 화살표와 라벨이 없는 화살표에서의 위치, 이동할 때 함께 움직이는 방식, 겹침 방지를 더 논의한다.

2. 하단 일반 설명은 기본 0줄이다. 생략하면 판단이 달라지는 내용만 남긴다. 변경 이유는 제목 아래 한 문장으로 쓴다. 이미 그림이나 계약 카드에서 읽히는 사실은 반복하지 않는다. 위험 배지의 근거 한 줄은 유지한다. 위험 설명의 위치, 상세 내용 접기와 이미지로 내보낼 때의 처리는 더 논의한다.

dev.fast Whiteboard의 `packages/review/instructions/authoring.md` 50–53행은 연속 산문을 세 문장으로 제한하고 불필요한 절은 생략한다. PR Lens의 `packages/agent-skill/manual.md` 205행은 변경 이유를 한 문장으로 쓰고 설명 한 문단이 필요하면 그림을 재구성한다. Archify의 `archify/references/authoring-contract.md` 11–13행은 연결의 의미가 사라질 때는 글을 보존한다. 일반 설명 0줄은 사용자와 정한 기본값이다. 효과는 아직 검증하지 않았다.

## eShop PR #994에 적용한 예시

변경 이유와 되돌릴 수 없는 결과는 기본으로 보인다. 이 그림에서는 기존 카드 값을 복구할 수 없다는 사실이 위험의 핵심이다. 검증 길이는 요청 계약 카드에서, 변경 전 카드 번호를 가리던 위치는 주문 접수 단계에서 설명한다. 삭제 목록은 질문에 필요할 때만 추가한다. 상세 내용을 선택해서 보는 방식은 후보이고 위험 설명을 접는 규칙을 정하지 않았다.
