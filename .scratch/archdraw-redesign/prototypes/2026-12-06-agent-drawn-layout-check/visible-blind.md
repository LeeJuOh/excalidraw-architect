# Visible problems, judged from final.png before reading the alerts

Throwaway notes. One line per problem a person would see.

## p1-trivial
- V1. Arrow client -> API: two-line label "호출 / request" is about as wide as the 110 px gap; the arrowhead touches "request" (label crammed onto a short arrow).
- V2. Arrow API -> DB: same, "읽기 · 쓰기 / query" fills the gap, arrowhead touches "쓰기".
- No box overlap, no clipped box text.
- (Zoom crop crops/arrows-2x.png: the arrowheads do overlap the last glyphs of "request" and "쓰기".)

## p2-structure
- V1. order -> payment: "결제 요청" touches the arrowhead (two-line label fills the 100 px gap).
- V2. payment -> PG: "결제 승인" touches the arrowhead.
- V3. shipping -> carrier: "택배사 API" touches the arrowhead.
- (borderline, not counted) catalog -> ES "검색·색인", bus -> shipping "구독": crowded but not touching.
- AGENT · A badge sits flush on top of the 이벤트 버스 box: intended marker, not counted.
- No box overlap, no clipped text, no arrow through a box seen.

## p3-sequence
- V1. Message 5 label "5. 사진 업로드 (직접) / PUT uploadUrl": the 업로드 API lifeline runs through both lines of the label (crops/msg56.png).
- V2. Message 6 label "6. 업로드 완료 / 200 OK": the same lifeline runs through it.
- Badge AGENT · A flush on 팔로워 기기: intended, not counted.
- No box overlap, no clipped text.

## p4-state
- V1. 체험 중 -> 활성: label "체험 종료 / 카드 등록됨" fills the 120 px gap; arrowhead touches "등록됨" (crops/trial.png).
- (not counted: arrow-arrow crossing is not a listed kind) "90일 경과" line crosses the active <-> grace arrow near its head.
- Badge AGENT · A flush on 체험 중: intended, not counted.
- No box overlap, no clipped text, no arrow through a box.

## p5-branches
- V1. 서류 충분? -> 추가 서류 요청: label "불충분" is as wide as the ~60 px arrow; the arrowhead runs into the label, the shaft is gone (crops/insufficient.png).
- V2. 점수 구간? -> 자동 승인: same with "800 이상" (crops/800.png).
- V3. 소득 증빙 요청 -> 수동 심사: "재심사" touches the arrowhead.
- (borderline, not counted) vertical "충분", "600~799": label covers the short shaft but does not touch the head.
- Export has a ~1000 px blank area left of the frame: the tab holds something the server scene does not (server's leftmost element is the frame at x 0). Not a layout kind; noted only.
- No box overlap, no clipped text, no arrow through a box or text.

## p6-long-korean
- V1. 대사 불일치? -> 상계 작업: "일치" runs into the arrowhead (crops/match.png).
- All six long labels fit inside their (enlarged) boxes; no clipped or overflowing text, no overlap.
- Intermediate state (host-screenshot-1.png, after the first batch, which got NO alert): Korean words split across lines in 5 boxes: "환|율", "순|매출", "실|패", "작|업" (s6), "작|업" (m). The agent saw this in its screenshot and rewrote all seven labels with manual line breaks.

## p7-crossing
- No visible problem of a listed kind. Line crossings (order -> pricing over inventory -> notification) were asked for.
- Two antiparallel unlabeled arrows lie exactly on top of each other (order <-> notification, inventory <-> warehouse) and read as one double-headed arrow (crops/pair2x.png). Reads correctly; not counted.

## p8-nested
- V1. Replication arrow primary -> replica: label "복제 / async · WAL" fills the 120 px gap, the arrowhead touches "WAL", and the faint borders of region 서울 (right edge) and region 도쿄 (left edge) run through "async · WAL" (crops/repl2x.png).
- V2. player -> CDN: "HTTPS:443" touches the arrowhead (crops/top.png).
- V3. player -> LB: "TLS:443" touches the arrowhead.
- Badges RISK · A, RISK · B, AGENT · C flush on their boxes: intended, not counted.
- The four LB -> game server arrows cross region and AZ borders (boundaries, by design) and do not touch the "AZ · A/B", "region", or "cloud account" names.
- No box overlap, no clipped text.

# Second pass: final-scene alerts against the list above (written after reading alerts)

Unit: one alert entry. Final scene = findLayoutProblems on scene-later.json (equal to scene-at-exit.json in all runs).

| Run | Final alerts | Visible | Matched | False alert | Missed |
|---|---|---|---|---|---|
| p0-control | 2 | 2 | 2 | 0 | 0 |
| p1-trivial | 0 | 2 | 0 | 0 | 2 (A) |
| p2-structure | 0 | 3 | 0 | 0 | 3 (A) |
| p3-sequence | 3 | 2 | 0 | 3 (badge) | 2 (B) |
| p4-state | 2 | 1 | 0 | 2 (badge) | 1 (A) |
| p5-branches | 0 | 3 | 0 | 0 | 3 (A) |
| p6-long-korean | 0 | 1 | 0 | 0 | 1 (A) |
| p7-crossing | 0 | 0 | 0 | 0 | 0 |
| p8-nested | 11 | 3 | 2 entries = V1 | 8 (badge) + 1 (grew only) | 2 (A) |

- badge: a 28 px high badge box with a 14 px label. layoutBoxLabel gives 29 px (Nunito lineHeight 1.35: 18.9 + 10 padding), so label_overflow fires at grew > 0.5, and the 1 px growth makes the badge meet the box it sits on (overlap). Invisible in every PNG.
- grew only: ellipse np-player, 200x60 -> 76; nothing else looks wrong.
- A: label crowds its own arrowhead on a short arrow (guide grid gives 104 px arrows between adjacent columns). Not a kind the check has: arrow_label_overlap skips the label's own arrow.
- B: sequence lifelines are `line` elements; no check relates a `line` to text or labels (elementModel gives lines only a member box, used by outside_frame).
- Intermediate, not in the table: p6 first batch broke Korean words across lines in 5 boxes and got no alert (wrapText tokens split CJK per character, midword is set only for non-CJK tokens).

# Every draw-response alert, p1 to p8 (p0 excluded)

Intermediate states re-created with replay.mjs (same write inputs through the MCP stdio server into a fresh session with a tab; alerts came out identical in all four replays). Grades: seen = in a PNG (runs/<run>/replay/after-<n>.png, host-screenshot, or final.png); computed = layoutBoxLabel only.

| Run | Entries | True, seen | 28 px badge (1 px growth) | Box only grows | Arrow grazes corner (<= 2 px) | Not seen / ambiguous |
|---|---|---|---|---|---|---|
| p1 | 2 | 2 (label "request / response" over both boxes) | 0 | 0 | 0 | 0 |
| p2 | 5 | 2 (a12 label over kafka, shipping) | 3 | 0 | 0 | 0 |
| p3 | 3 | 0 | 3 | 0 | 0 | 0 |
| p4 | 16 | 10 (9 = three antiparallel pairs with garbled labels; 1 = legend AGENT box over "Claude가") | 5 | 1 (s_cancel_sched 60 -> 75) | 0 | 0 |
| p5 | 15 | 9 | 0 | 3 (ellipses 60 -> 76) | 2 (a10, a15 vs n_income) | 1 ambiguous (a15 vs n_auto hidden under the reject ellipse) |
| p6 | 0 | 0 | 0 | 0 | 0 | 0 |
| p7 | 1 | 0 | 0 | 1 computed (svc-warehouse 60 -> 75) | 0 | 0 |
| p8 | 16 | 6 (4 account border through "TLS:443", host-screenshot-1; 2 region borders through "async · WAL", final) | 8 | 1 (np-player 60 -> 76) | 0 | 1 not seen (text over moved account box) |
| Sum | 58 | 29 | 19 | 6 | 2 | 2 |

Arrow kinds only: 27 true seen, 2 false (corner graze), 1 ambiguous. Badge crops: runs/badge-crops/ (all 8 badges: label fits, badge flush, nothing visible).
