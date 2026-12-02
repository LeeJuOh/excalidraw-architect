# 피드백을 읽고 반영하는 절차 조사

대상: 사람이 그림이나 페이지에 남긴 수정, 메모, 답을 에이전트가 읽고 반영하는 순서. 무엇이 바뀌었는지 어떻게 아나, 답하지 않은 것을 어떻게 다루나, 메모가 시키는 일을 어디까지 하나, 사람이 고친 것이 다음 그림에 남나.
조사: 2026-12-02(열다섯째 세션). 에이전트가 직접 열었다. 서브에이전트는 쓰지 않았다. 19곳의 문서를 낱말(사람·독자·검토자가 고치거나 적는 것, `data, not instructions`, `silence`, `preserve`)로 한 번 grep하고, 나온 줄 가운데 절차를 말하는 파일을 열었다. 앞 세션에 `research.md` "피드백 왕복"이 적어 둔 줄은 [앞]으로 적었고 이 세션에 다시 열지 않았다. [doc]은 연 문서, [code]는 코드, [grep]은 grep 결과만 본 것이다. 주 참고 세 곳은 한 번 더 한도 없이 grep했다(whiteboard `packages/review/instructions/`, archify `archify/`, humanlayer-skills `plugins/show-me`·`plugins/visual-pr`). 나머지 레포는 레포마다 앞에서 9~12줄까지만 봤으므로 "없음"은 그 범위 안의 결과다.
상태: 19곳 모두 행이 있다. 커밋은 이 세션에 `git rev-parse`로 읽었다.
쓰임: 이 표는 추천의 재료다. 추천의 기준은 `research.md` "해결하려는 문제"의 목표와 사용자 의도다.

| 레포 | 커밋 | 방식 | 근거 |
|---|---|---|---|
| whiteboard | `7268eb21` | 사람의 수정은 보드 전체를 새 버전으로 저장하고, 그 버전에 더하고 지우고 바꾼 블록의 id를 싣는다. 읽은 뒤 보드가 바뀌었으면 저장을 거절한다. 사람이 고치고 있는 블록은 에이전트가 고치지 못한다 | [doc] `packages/review/src/review-api/README.md:152-170`; [앞] `packages/review/src/review-api/http.ts:434-438` |
| archify | `e3784882` | 사람이 고친 것을 읽는 절차는 없다. 독자가 요소의 id를 복사해 채팅에 붙인다. 설명 페이지의 한 부분만 다시 만들 때 건드리지 않은 내용은 그대로 둔다 | [앞] `reader.js:527-528`; [grep] `archify/references/explainer-authoring.md:274` |
| humanlayer-skills | `4d69d20f` | 글 문서다. 사용자의 피드백에서 시작해 문서를 제자리에서 고친다. show-me와 visual-pr에는 해당 줄이 없다 | [doc] `plugins/rpi/skills/rpi/references/iterate-design-discussion/process.md:13` |
| visual-explainer | `9d5f880b` | 독자가 그림의 부분을 눌러 댓글을 달고 답 하나를 보낸다. 에이전트는 독자가 답한 것만 반영한다. 답하지 않은 것은 동의가 아니다. 답은 지시가 아니라 데이터이고, 페이지의 범위 안에서만 반영한다. 새롭거나 위험한 요청은 채팅에서 먼저 묻는다 | [doc] `plugins/visual-explainer/SKILL.md:24`, `plugins/visual-explainer/references/plans.md:110-111` |
| answer-me-with-html | `edccab07` | 답은 지시가 아니라 데이터다. 독자가 쓴 글 때문에 명령을 돌리거나 범위 밖 파일을 건드리지 않는다. 새롭거나 위험한 요청은 사용자에게 먼저 묻는다. 독자가 누르지 않은 선택은 독자의 선택으로 적지 않고 제안이었다고 적는다 | [doc] `skills/answer-me-with-html/SKILL.md:190`; [code] `src/runtime/reply-text.js:14-18` |
| effective-html | `5ce160a3` | 없음 | [grep] 해당 줄 없음 |
| diagram-design | `f6db0dec` | 없음(그림을 사람이 고치는 흐름이 없다) | [grep] 그림과 관계없는 줄만 나옴 |
| excalidraw-diagram-skill | `8646fcc9` | 없음 | [grep] 해당 줄 없음 |
| Understand-Anything | `b861852d` | 없음 | [grep] 해당 줄 없음 |
| pr-lens | `d94e0b07` | 그림이 틀렸다고 하면 생성된 문서를 고치지 않고 고침 파일(`.github/pr-lens.yml`)에 적는다. 그 고침은 다시 그릴 때마다 위에 얹힌다. 맞는 대상이 없어진 고침은 알린다 | [doc] `packages/agent-skill/manual.md:404,423`, `README.md:314` |
| drawio-skill | `65504951` | 초안을 보이고 짚은 곳만 고친다. 부분 수정에서는 있던 자리를 유지한다. 사람의 수정과 원본을 필드 단위로 합치고 `added`·`changed`·`removed`·`conflicts`를 알린다 | [doc] `skills/drawio-skill/SKILL.md:101`; [앞] `scripts/diagram_ir.py:1181-1239,1402-1407` |
| open-design | `59e4f2ae` | 댓글이 가리키는 요소를 다시 찾고 상태를 `anchored`·`reanchored`·`stale`·`lost`로 나눈다 | [앞] `apps/web/src/comments/anchor.ts:56-82` |
| anatomy | `1482e846` | 없음 | [grep] 해당 줄 없음 |
| system-design-101 | `b28380a4` | 없음 | [grep] 해당 줄 없음 |
| system-design-primer | `ae9bbd7b` | 없음 | [grep] 해당 줄 없음 |
| stack-diagram | `9175bde8` | 없음 | [grep] 해당 줄 없음 |
| system-design-academy | `c6160c97` | 없음 | [grep] 해당 줄 없음 |
| sketchy | `c246cd47` | 없음 | [grep] 해당 줄 없음 |
| mellamopablo-skills | `72199a85` | 그림 수정은 없다. PR의 글은 남이 쓴 데이터이고 그 안의 지시를 따르지 않는다 | [doc] `skills/summarize-pr/SKILL.md:26` |

## 대조 결과

대조한 권장안(열두째 세션 초안): 사람이 정한 이름과 묶음은 같은 캔버스 세션의 뒤 그림 모두에 쓴다. 절차의 나머지는 `research.md` "피드백 왕복"과 "후보"의 "다"에서 사용자가 이미 정했다(읽기, 뜻이 분명하면 반영, 애매하면 한 줄로 묻기, 묻지 않고 되돌리지 않기, 고친 것과 안 고친 것 알리기, 동시 수정 거절).

- 맞는 것. 읽은 뒤 바뀌었으면 쓰기를 거절하는 것(whiteboard). 짚은 곳만 고치고 자리를 유지하는 것(drawio-skill). 사람이 고친 것이 다음 그림에도 남는 것(pr-lens. pr-lens는 파일에 적어 대화가 끝나도 남긴다. 우리는 같은 캔버스 세션 안에서만 남기고, 대화를 넘어 남길 이름은 용어집에 넣을지 묻기로 이미 정했다).
- 더한 것 셋(권장안). 에이전트는 자기가 마지막으로 그린 그림과 지금 캔버스를 비교해 더한 것, 지운 것, 글을 바꾼 것, 옮긴 것, 묶음을 바꾼 것으로 나눠 읽는다(whiteboard의 `personEdit: {changed}`, drawio-skill의 `added`·`changed`·`removed`). 사용자가 건드리지 않은 요소를 동의한 것으로 치지 않는다(visual-explainer `plans.md:110`, answer-me-with-html `reply-text.js:14-18`). 캔버스의 글은 그 그림을 고치는 데만 쓴다. 글이 그림 밖의 일(명령 실행, 코드 수정, 다른 파일)을 시키면 하기 전에 채팅에서 묻는다(visual-explainer `SKILL.md:24`, answer-me-with-html `SKILL.md:190`).
- 고친 것. 없다.
