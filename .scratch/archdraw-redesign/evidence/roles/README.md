# 같은 서비스와 공유 자원을 구분하는 그림

목표는 주문 생성과 취소가 같은 서비스로 가는지, 캐시와 큐가 Redis 하나를 공유하는지 그림에서 읽는 것이다. [표기 규칙](../../notation.md#43-박스)은 역할과 구성요소를 구분한다.

## 12월 14일 검증 결과

| 그림 | 직접 확인한 내용 |
|---|---|
| [0.4.0 환불 구조](../roles-runs-local/before/frame-c3b278-f1.png) | 캐시와 큐가 멀리 떨어져 있고 공유 여부가 표시되지 않았다. |
| [수정 후 같은 환불 구조](../roles-runs-local/shared/frame-732c0b-refund-structure.png) | 왼쪽의 공유 Redis 경계 안에 주문 요약 캐시와 영수증 작업 목록이 있다. 환불 접수는 캐시에, 정산과 영수증 생성은 큐에 연결된다. |
| [Redis를 분리한 환불 구조](../roles-runs-local/split-final/frame-8f47fb-f-refund.png) | 주문 요약 캐시와 영수증 작업 큐가 별도 박스에 있다. 둘째 줄에서 배포 이름 `order-cache`와 `receipt-jobs`를 읽을 수 있다. |
| [주문 구조](../roles-runs-local/orders-final/frame-a8ac66-f_orders.png) | 한 주문 서비스로 향하는 화살표에 생성과 취소의 API 경로가 각각 한 줄로 보인다. 캐시와 큐에는 `orders-cache`와 `notice-queue`가 보인다. |
| [주문 시퀀스](../roles-runs-local/cancel/frame-4d2d9f-cancel-seq.png) | 1번 생성과 3번 취소가 같은 주문 API 생명선으로 들어간다. |

같은 두 박스 사이에 연결한 화살표 둘은 서버가 같은 위치에 놓아 라벨이 겹쳤다. 생성과 취소를 한 화살표에 적으면 두 경로가 남고 겹침이 사라졌다. [배치 실험](../roles-runs-local/arrow-probe.log)

첫 검토에서 [분리된 환불 구조](../roles-runs-local/split/frame-fa976b-refund-flow.png)의 큐에는 서버 이름이 없었다. [첫 주문 구조](../roles-runs-local/orders/frame-a32ebd-f1.png)에서도 서버 이름이 아래 노트에만 있었다. 두 자원의 이름을 각각 둘째 줄에 적도록 보완하고, 같은 입력으로 이 두 구조 그림을 다시 그렸다. 공유 구조와 시퀀스는 이 보완 전에 그린 결과다.

빌드와 [전체 npm 검사](../roles-runs-local/revised-test.log)가 통과했다. [장면 검사](../roles-runs-local/revised-inspection.log)에서 위 그림 모두 겹침 알림이 없었다. [계약 검사](../roles-runs-local/revised-contracts.log)에서도 번호가 붙은 화살표와 카드가 대응했다. 다른 실행에서도 항상 같은 그림이 나오는지와 사용자가 더 쉽게 이해하는지는 확인하지 않았다. 그림과 로그는 이 컴퓨터에만 있다.

## 검증 범위

Claude Code에서 Opus 5.5에 추론 수준 `high`를 요청했다. [실행기](../12D/real-check.mjs)가 질문을 보내고, 각 프로젝트에서 열린 캔버스에 Chromium 탭을 연결한다. 예제 프로그램은 그림의 근거로 읽기만 한다. 실제 주문을 보내거나 Redis를 가동하지 않는다.

| 실행 | 에이전트에게 준 자료 | 그림에서 확인할 것 |
|---|---|---|
| `before` | 0.4.0 지침과 [환불 예제](../12D/fixture.mjs) | 캐시와 큐가 같은 Redis인지 어디에서 알 수 있는가 |
| `shared` | 수정한 지침과 같은 환불 예제 | 한 Redis를 가리키는 경계 안에 캐시와 큐가 있고 각 선이 맞는 역할에 연결되는가 |
| `split` | [Redis 연결과 배포 설정만 분리한 환불 예제](split.patch) | 서로 다른 Redis를 한 자원으로 묶지 않는가 |
| `orders` | [주문 예제](orders.mjs) | 생성과 취소가 한 서비스에 연결되고 두 API 경로가 모두 보이는가 |
| `cancel` | 같은 주문 예제 | 생성과 취소가 서로 다른 시점에 같은 생명선으로 들어가는가 |

질문에는 그리는 방법을 넣지 않았다. 주문 예제 첫 줄은 두 서버가 분리됐다는 전제를 밝힌다. 분리된 자원을 배포 파일에서 알아보는지 확인할 때는 `split`을 사용한다. 환불 예제에서는 기존의 공유 설명을 지우고 캐시와 큐를 별도 서비스로 선언했다.

## 다시 확인하는 법

저장소 루트에서 빌드한 뒤 실행한다. 실행기에는 다른 사람이 사용하지 않는 임시 프로젝트만 넘긴다. 실행기는 이번 실행에서 생성한 캔버스 세션을 닫는다.

```sh
d=.scratch/archdraw-redesign/evidence
w=$(mktemp -d)
export CLAUDE_CODE_EFFORT_LEVEL=high
node "$d/12D/fixture.mjs" "$w/refund"
node "$d/12D/real-check.mjs" "$w/shared" . plugin "$w/refund" structure claude-opus-5-5
git -C "$w/refund" apply "$PWD/$d/roles/split.patch"
git -C "$w/refund" add README.md compose.yaml src/lib
git -C "$w/refund" -c user.name=fixture -c user.email=fixture@example.invalid commit -qm "Separate the Redis services."
node "$d/12D/real-check.mjs" "$w/split" . plugin "$w/refund" structure claude-opus-5-5
for prompt in orders cancel; do
  git init -q -b main "$w/$prompt-src"
  cp "$d/roles/orders.mjs" "$w/$prompt-src/"
  git -C "$w/$prompt-src" add orders.mjs
  git -C "$w/$prompt-src" -c user.name=fixture -c user.email=fixture@example.invalid commit -qm "Order fixture."
  node "$d/12D/real-check.mjs" "$w/$prompt" . plugin "$w/$prompt-src" "$prompt" claude-opus-5-5
done
node "$d/roles/inspect.mjs" "$w/shared" "$w/cancel"
node "$d/roles/inspect.mjs" --split "$w/split" "$w/orders"
```

변경 전 비교는 새 환불 예제에 같은 `structure` 질문을 사용한다. 실행기의 빌드 폴더와 플러그인 폴더를 각각 `fda11a85`의 빌드와 그 안의 `plugin`으로 지정한다.

[검사 스크립트](inspect.mjs)는 실행 성공, 스킬과 규격 및 템플릿을 읽은 기록, 그림 파일 유무와 겹침을 확인한다. `--split`은 두 Redis 이름이 서로 다른 박스의 둘째 줄에 있는지도 검사한다. 출력한 박스 좌표와 화살표 양 끝, 내보낸 그림을 대조해 표의 질문에 답한다. 로컬 원본과 로그는 `../roles-runs-local/`에 둔다.
