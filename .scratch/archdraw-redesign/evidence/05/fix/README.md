# PR 05 수정: 옆 그림의 라벨이 내보낸 이미지에 들어가는 결함

그림 하나를 내보내면 다른 그림의 박스나 화살표에 붙은 라벨 글자가 이미지에 들어갔다. 탭의 라벨은 `frameId`가 `null`이라 내보내기 필터가 라벨을 어느 그림에도 속하지 않은 요소로 보고 남겼다. 수정은 동기화가 이미 쓰는 `withLabelFrameIds`로 라벨에 박스의 그림을 준 뒤 고른다. 이미지(`*.png`)는 커밋하지 않는다.

## 재현 (고치기 전 `before-*`, 고친 뒤 `after-*`)

12-05 검토의 재현 스크립트 셋을 이 브랜치 빌드로 돌렸다. 원본은 고치지 않고 복사본을 돌렸다.

| 경우 | 출력 | 고치기 전 | 고친 뒤 |
|---|---|---|---|
| 그림 사이 화살표로 서버가 그림 A를 키움 (Fable `p5.mjs`) | `*-fable-p5.txt` | `"Order Domain Service": true` | `false` |
| 사용자가 그림 B를 끌어 겹침 (Opus `p6-agent-made.mjs`) | `*-opus-p6.txt` | `words: [ 'AlphaBox', 'BravoBox' ]` | `[ 'AlphaBox' ]` |
| 손으로 만든 장면 (Gemini `repro-1-other-frame-labels.mjs`) | `*-gemini-repro1.txt` | 다른 그림 라벨 `true`, 빈 곳 잉크 1659·1077 px | `false`, 0·0 px |

- `capture.mjs`. 새 브라우저 검사의 두 장면을 헤드리스 Chromium 탭에서 내보내고 PNG를 저장한다. 출력은 `*-capture.txt`다.
- PNG(커밋 안 함). `*-fable-frame-a.png`, `*-opus-frame-a.png`, `*-hand-made-*.png`. 고치기 전 Fable 그림에는 오른쪽 끝에 옆 그림 라벨의 "O"가 잘려 있고, 고친 뒤에는 없다. 그림 A의 라벨은 그대로 나온다.

## 단위

- `red-test.txt`. 새 검사 둘이 수정 전 빌드에서 실패한 출력이다. SVG 단언을 빼고 돌려 PNG 잉크 단언만으로도 실패하는 것(640 px, 690 px)을 확인했다.
- `unit.txt`. 수정 뒤 CI 순서의 다섯 명령이 모두 종료 코드 0이다. Playwright는 30개가 통과했다.
