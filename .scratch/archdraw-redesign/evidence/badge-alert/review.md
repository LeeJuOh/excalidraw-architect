# 배지의 넘침 알림 고치기 리뷰

## 검토 (12-06, `590c0c9`)

세 모델이 각자 worktree에서 `git diff origin/main..fix/badge-alert -- docs src scripts`를 깨려고 했다(interrogate 방식, 실행으로 증명한 것만 보고). 셋 다 결함을 찾지 못했다. 같은 검토가 `fix/label-reflow`도 봤고 그 결과는 그 브랜치의 `evidence/label-reflow/review.md`에 있다.

| 검토자 | 결함 | 해 본 것 | 기록 |
|---|---|---|---|
| Fable 5.2 | 없음 | 격자 첫 줄, frame 안, 화살표 아래 둘째 줄, 원통·큐·타원 위에 배지 셋을 실제 탭에 그렸다. 쓰기 응답과 뒤이은 쓰기에 알림이 없고 탭에서 배지는 96x30 한 줄이다. main에서는 같은 시험 넷이 모두 실패한다(고치기 전 문제 그대로). `node dist/bin.js guide`가 내보내는 가이드도 96x30이다. 너무 긴 라벨은 여전히 `label_overflow`가 난다 | `~/.t3/worktrees/excalidraw-architect/t3-26be697d-594eb797366e9253/.scratch/review-fixes/FINDINGS.md` |
| Opus 5.5 | 없음 | 96x30 배지를 박스, 원통, 큐, 타원, 마름모, frame 첫 줄의 박스 위에 묶은 것과 묶지 않은 것으로 그렸다. 배지에 대한 `label_overflow`와 `overlap`이 없다. 96x28에서는 모든 대상에서 알림이 난다. `check-layout`과 `check-legend`가 통과한다 | `~/.t3/worktrees/excalidraw-architect/t3-410004d5-bcb90a3eabbd0568/.scratch/review-fixes/FINDINGS.md` |
| Gemini 4 Neon | 없음 | `guide://canvas`가 96x30과 14px를 내보낸다. 배지 78종(`AGENT`·`RISK`·`DEFECT` × `A`~`Z`)을 실제 Chromium에서 재니 가장 넓은 라벨이 78.37 px(한도 86 px)이고 커지거나 줄바꿈된 것이 없다. 15px, 16px, 두 줄, 너무 긴 라벨은 여전히 `label_overflow`가 난다 | `~/.t3/worktrees/excalidraw-architect/t3-db53054d-b8956d3c32dea9c6/.scratch/review-fixes/FINDINGS.md` |

- 뺀 것. 없다.
- 이 대화가 다시 돌린 것. 결함이 없어 다시 돌릴 재현이 없다. 검토자들의 기록은 각 worktree에 있고 커밋하지 않았다.
