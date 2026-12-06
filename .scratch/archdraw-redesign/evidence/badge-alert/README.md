# 배지의 넘침 알림 고치기 증거

브랜치 `fix/badge-alert`의 기록이다. `origin/main` `17ce7aa`(작업 07이 머지된 main) 위의 커밋 셋이다.

## 문제

`guide://canvas`(`docs/canvas-guide.md`)가 배지를 96x28 박스에 14 px 라벨로 그리라고 했다. 14 px 라벨 한 줄은 높이 19 px이고 위아래 여백 10 px가 붙어 29 px가 필요하다. 그래서 탭이 배지를 29 px로 키우고, 배지의 아래 끝이 가리키는 박스 안으로 1 px 들어간다. 겹침 검사는 이것을 `label_overflow`로 알린다. 박스와 묶지 않은 배지에는 `overlap`도 알린다. 알림은 맞지만 가이드대로 그린 에이전트가 고칠 수 없는 알림이다. 12-06 실험에서 틀린 알림 19건이 여기서 나왔다(`plan.md`의 "증명되지 않은 것").

## 커밋

| 커밋 | 바꾼 것 |
|---|---|
| `9c7dbb9` | `scripts/check-layout.mjs`에 검사 둘을 더했다. 가이드의 문장에서 배지 크기를 읽어 200x60 박스 위에 그리면 알림이 없어야 한다. 배지 크기 박스에 너무 긴 라벨을 넣으면 여전히 `label_overflow`가 나야 한다 |
| `ac64030` | `docs/canvas-guide.md`의 배지 크기를 96x30으로 바꿨다. `src/core/legend.ts`는 그 문장을 인용한 주석 한 줄만 바뀐다 |
| `e794173` | `scripts/check-legend.mjs`의 배지 견본을 96x28(y 92)에서 96x30(y 90)으로 바꿨다 |

## 검사가 고치기 전에 실패하고 고친 뒤 통과한다

- `9c7dbb9`에서 `npm run test:layout`은 종료 코드 1이다. `check-layout-before.txt`.

```
not ok - a badge drawn as the guide says, on a 200x60 box, reports nothing
  AssertionError [ERR_ASSERTION]: 96x28 badges, 14px label: {"grouped":[{"kind":"label_overflow","id":"g0-badge"}, …],"loose":[{"kind":"overlap","ids":["u0","u0-badge"]}, …, {"kind":"label_overflow","id":"u0-badge"}, …]}
```

- `ac64030`에서 같은 명령은 종료 코드 0이다(17개 통과). `check-layout-after.txt`.

## 기존 검사 `check-legend`의 한 줄을 바꾼 이유

통과시키려고 바꾼 것이 아니다. `ac64030`(가이드만 바꾸고 `check-legend`는 그대로 둔 커밋)에서 `npm run test:legend`가 종료 코드 0이다(29개 통과). `check-legend-without-fixture-edit.txt`. 범례는 배지를 라벨 글자로 찾고 크기를 보지 않는다. `e794173`은 견본 배지를 가이드의 새 크기에 맞춘 것이고 단언은 바꾸지 않았다. 배지 크기 96x28은 `docs/canvas-guide.md`에만 있었고 `notation.md`에는 없다. 그래서 견본이 따르는 규격은 이 브랜치가 바꾼 가이드 문장이다.

## 두 대안의 비교

탐침은 `badge-compare.spec.mjs`다(검사가 아니다. `tests/browser/`에 넣고 `npx playwright test`로 돌렸다). 200x60 박스 위에 배지를 묶은 것 하나와 묶지 않은 것 하나를 그리고, 쓰기 응답의 알림을 읽고, 실제 탭이 동기화한 뒤 배지의 크기와 배지 아래 끝이 박스 안으로 들어간 깊이를 읽는다.

| | 쓰기 응답의 알림 | 탭 동기화 뒤 배지 | 박스 안으로 | 뒤이은 쓰기의 알림(묶지 않은 배지) |
|---|---|---|---|---|
| 96x28, 검사 그대로(고치기 전) | `overlap` 1, `label_overflow` 2 | 96x29 | 1.0 px | `overlap` |
| 대안 가. 가이드를 96x30으로 | 없음 | 96x30 | 0.0 px | 없음 |
| 96x29 | 없음 | 96x29 | 0.0 px | 없음 |
| 대안 나. 96x28을 두고 검사를 1 px 느슨하게(`alt-loosen-check.patch`) | `overlap` 1 | 96x29 | 1.0 px | `overlap` |

- 출력은 `compare-guide-size.txt`(검사 그대로, 세 높이)와 `compare-loosen-check.txt`(검사를 느슨하게, 96x28)다.
- 대안 나는 `label_overflow`만 숨긴다. 탭은 여전히 배지를 29 px로 키우고, 배지가 박스 안으로 1 px 들어가고, 묶지 않은 배지의 `overlap`이 남는다. 그래서 대안 가를 골랐다.
- 29 px도 알림이 없다. 30 px를 고른 것은 수정을 맡았던 서브에이전트이고 이유는 기록에 없다. 이 대화는 그대로 뒀다(1 px 여유).

## CI 다섯 명령

`ci-summary.txt`와 `ci-*.txt`다. head는 `ci-head.txt`다.
