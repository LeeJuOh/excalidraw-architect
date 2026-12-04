# PR 05 증거

plan.md 05절의 단위·실제·성능 확인 기록이다. 이미지(`*.png`)는 커밋하지 않는다.

## 단위

`unit.txt`. 커밋 `66158b6`에서 CI 순서로 다섯 명령을 돌렸고 모두 종료 코드 0이다. Playwright는 `CANVAS_TEST_PORT=51950`으로 돌렸고 28개가 통과했다.

## 실제

`real-check.mjs`가 캔버스 세션에 그림 두 장(`주문 접수` 640x260, `결제 처리` 1000x380)을 넣고 헤드리스 Chromium 탭을 연다. 그다음 `ARCHDRAW_BIN=<repo>/dist/bin.js`로 Claude Code(`claude -p --model opus`)를 띄우고 "두 번째 그림만 PNG로 내보내 줘"라고 한다. 기본 모델(Fable)은 사용 한도에 걸려 첫 실행이 아무 일도 하지 않았다.

- `real-agent.txt`. 호스트가 부른 도구와 마지막 답이다. 호스트는 `export_to_image {"format":"png","frame":"pay","filePath":"exports/pay.png"}`를 불렀다.
- `real-result.json`. 만들어진 PNG는 1000x380이고, 둘째 그림 `결제 처리`의 크기와 같다.
- `real-second-drawing.png`(커밋 안 함). 둘째 그림의 박스 셋과 화살표 둘만 있다. 오른쪽 약 400 px가 빈 것은 시험 장면의 frame을 내용보다 넓게 잡았기 때문이다.
- `real-tab.png`(커밋 안 함). 내보내기 전 탭 화면이다.

## 성능

`probe-export.mjs`. 탐침 장면(스냅샷 `session31-q12-steps-v1`, 요소 2731개)을 서버에 넣고 헤드리스 Chromium 탭을 연 뒤 `POST /api/export/image`의 시간을 잰다. `tabMs`는 탭이 결과를 보낸 시각이다. 서버는 첫 결과 뒤 다른 탭을 3초 기다리므로 `totalMs`는 약 `tabMs + 3000`이다.

| 쪽 | 무엇 | 결과(5회) |
|---|---|---|
| main `b700b1b` | 캔버스 전체 PNG | 5회 모두 30초 시간 초과(`perf-main.txt`) |
| 브랜치 `66158b6` | 그림 `n_a` 한 장 PNG(멤버 168개, 가장 많음) | 5회 모두 성공. 3045~3056 ms, 중앙값 3054 ms. 탭 52~61 ms. PNG 2700x1420(`perf-branch.txt`) |

- 브랜치 시간의 대부분은 서버가 다른 탭을 기다리는 고정 3초다. 탭이 그림을 만드는 데는 약 0.06초가 걸린다.
- main의 시간 초과는 그리기가 느려서가 아니다. 탭은 1.6~2.7초 만에 결과를 만들었다. 그러나 결과 본문이 14.97 MB(base64 PNG를 담은 JSON)라 서버의 JSON 본문 제한 10 MB에 걸려 HTTP 413으로 거절된다. 탭은 이 거절을 서버에 알리지 않으므로 서버는 30초 타이머가 끝날 때까지 기다린다. 이 문제는 main에 이미 있고 이 PR은 고치지 않는다.
- 부하. main은 부하 평균 15(다른 세션이 돌던 때), 브랜치는 1.8에서 쟀다. main의 한계는 CPU가 아니라 본문 크기 제한이므로 부하 차이가 결론을 바꾸지 않는다.
- `perf-frame-n_a.png`(커밋 안 함). 브랜치가 내보낸 `n_a` 그림이다. 그 그림만 있다.
