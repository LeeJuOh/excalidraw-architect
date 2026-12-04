# 시제품 기록

`plan.md`의 열린 질문을 정하려고 12-04에 돌린 버리는 시제품이다. 제품 코드가 아니다. 세션 임시 폴더에서 돌렸고, 결정의 근거가 되는 스크립트, 결과, 스크린샷만 여기로 복사했다. 스크립트 안의 경로는 그 임시 폴더를 가리키므로 그대로는 다시 돌지 않는다.

| 폴더 | 정한 것 | 계획의 절 |
|---|---|---|
| `2026-12-04-layout-check/` | 겹침과 잘림은 캔버스 서버가 글자별 폭 표(`widths.json`)로 잰다. 고정 사례는 `fixture.mjs`, 결과는 `fixture-result.json`, `big-result.json`, `width-error.json`이다 | 03 |
| `2026-12-04-layout-check/arrows/` | 화살표 검사 셋(라벨 겹침, 도형 관통, 글자 관통)을 넣는다. 규칙 여섯이면 실제 그림 99장의 알림이 0건이다. 사례와 정답은 `fixture-arrows.mjs`(맨 위에 판정 기준), 결과는 `fixture-result.json`, `real-result.json`, `naive-signatures.json`, 증거 화면은 `shots/`다. 이 폴더의 스크립트는 레포 경로를 직접 써서 그대로 다시 돈다(`node run-arrows.mjs`, `node real-arrows.mjs`, `node verify-zero.mjs`, `node minrules.mjs`) | 03 |
| `2026-12-04-parts/` | 원통과 큐는 사각형 본체와 본체에서 계산하는 잠근 장식 선이다. 장식 계산은 `parts.mjs`, 탭의 훅은 `App.tsx.hook.diff`, 결과는 `results.json`이다 | 06 |
| `2026-12-04-second-line/` | 박스와 화살표의 둘째 줄은 그 요소에 묶인 라벨의 둘째 줄로 쓴다. 지금 도구로는 mono 회색을 지키지 못한다. 결과는 `result.json`, 화면은 `shots/`다 | 02 |

`check-plan-stories.mjs`는 `plan.md`의 "덮는 스토리" 줄이 `spec.md`의 사용자 스토리를 모두 덮는지 본다. `node check-plan-stories.mjs ../plan.md ../spec.md`로 돌린다.
