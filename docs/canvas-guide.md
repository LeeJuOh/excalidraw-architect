# Canvas guide

How to place and style elements on the archdraw canvas. This file is the only
source for these values: the server reads it at startup, sends the section
below as its MCP `instructions`, and serves the whole file as the resource
`guide://canvas`. Essentials holds the rules every drawing needs; the sections
after it add detail and state each rule and value once, so nothing in
Essentials is repeated below.

<!-- instructions:start -->
## Essentials

Bind every arrow between two shapes — pass `startElementId` / `endElementId`
and let the server route it. Never compute arrow coordinates by hand. Boxes are 200x60. When you
draw a new diagram on empty canvas, give each node a (column, row) cell and
place it with `x = column * 440 + 40`, `y = row * 260 + 160`, measured from that
diagram's own top-left origin — one node per cell, one flow direction per
diagram. The rows above the first cell hold a title (`x = 40`, `y = 40`) and,
under it, a one-sentence gist. For a change, say why it is needed. Set
`fillStyle: "solid"` on every filled shape and keep body text at 16px or larger.
A store is a rectangle with `part: "cylinder"`, 200x80 with its `y` 10 less
than the boxes in its row so arrows stay level; a queue is a box with
`part: "queue"`.

Place elements once. Skip arithmetic in prose, coordinate nudges and
automatic alignment or distribution. In an existing diagram, respect the
user's placement. Match the gaps beside the new element's neighbour.

A box or an arrow carries its words in its own label: what it is or does,
then its role and technology or its contract —
`"주문 알림\nservice · order-api"`, `"결제 요청\nPOST /payments"`. A separate
text element stays behind when the user moves the box.

Set `risk` on a box or arrow to keep a fact beside its risk badge.
Leave room for both. Text is black. Fills follow the frame's `colors`.
Changed boxes have a corner badge. Dashed means asynchronous:
the sender does not wait for a reply, and the label says `async`. A sequence
diagram follows UML instead. A
relationship you could not confirm in code stays solid, and its label gets the
line `unknown: <what>`. The canvas adds each diagram's legend itself; never
draw one.

Draw in this order: shapes with their labels, then arrows bound to them, then
standalone annotations.

For colors, sizes, marks and notation, see `guide://canvas`.
<!-- instructions:end -->

## Placing a new diagram

A canvas holds several diagrams side by side. Pick the origin of a new diagram
clear of what is already on the canvas.

A diagram reads from top to bottom:

1. The title and the gist.
2. One info line under the gist, 14px: the date and commit the diagram was
   drawn from (`2026-12-04 · 3f1f574`), then `example: <situation>` or
   `proposed` when either applies, joined by ` · `.
3. The diagram itself.
4. Below it, the gain and loss lines of an alternative, the reasons for
   `AGENT` and `DEFECT`, any essential notes, then the contract cards.
5. At the bottom, under a thin line, the legend.

A box keeps its size whatever the label says. Do not size a box to its name —
variable widths force a per-column width pass and that is exactly the
arithmetic the cell formula exists to avoid. A name that does not fit wraps on
the first pass; widen that one box only after a screenshot shows it is
unreadable. If the user asks for a wider box, resize that element and move only
the neighbours it now overlaps, by the gap.

Formalising a user's sketch counts as adding to an existing diagram: follow the
placement that is already there.

Past roughly twelve boxes, fold or split the diagram. Leave nothing out to stay
under the limit.

## Labels

Keep the name, role, contract and step explanation in the element's label.
Its lines share one font and one color. Use `risk` for the risk sentence.
Use free text for the title, gist, info line, gain and loss lines, notes,
card contents and reasons for `AGENT` and `DEFECT`.

- **Box.** Line 1 is a display name that says what the thing does. Line 2 is
  `role · technology or code name`: `service · order-api`, `DB · PostgreSQL`,
  `worker · refund-worker`, or just `external`. The role is the job the thing
  does in this system, in the word that fits it; there is no fixed list of
  roles. Every box of a system structure and every participant of a sequence
  has this line, also when its name or its shape already tells the role.
  Outside a box, a code name goes in parentheses after the display name:
  `주문 알림 (OrderEventPublisher)`.
- **System structure.** Draw each service once. Label its arrows with the
  operations. Two bound arrows between the same boxes overlap. For two
  synchronous calls from the same caller to the same service, use one
  arrow with both contracts (see Contracts):
  `"주문 생성 · 주문 취소\nPOST /orders\nDELETE /orders/:id"`.
  - When separate roles of a shared resource have different connections,
    enclose the role boxes in one group named for the resource (see Groups).
    For a single Redis used as both cache and queue, put `cache · Redis`
    and `queue · Redis` inside `공유 Redis`. Bind each arrow to the role it
    uses. The group name makes the sharing visible without a note.
  - For separate resources using the same technology, put each resource's
    own deployment or code name on line 2, e.g. `cache · session-redis`
    and `queue · jobs-redis`. A role or a queue key alone cannot identify
    the server. If the evidence leaves sharing unclear, keep the roles
    separate and say in the notes that sharing is unconfirmed.
- **Arrow.** Line 1 says what the call does (`결제 요청`). Line 2 is the
  contract: the name alone for an HTTP API (`POST /payments`), the number and
  the name for a contract that has a card (`① orders`, see Contracts). What
  explains that one step is line 3, one short line (`재고가 없으면 409`),
  and only what the reader needs to judge that arrow. It does not go in the
  notes.
- **Asynchronous arrow.** `async` takes line 2 for itself and the contract
  moves to line 3: `"환불 발행\nasync\n② refunds"`. A delivery property the
  reader has to know follows `async` as one English word, such as
  `idempotent`, `at-least-once`, `exactly-once`, `ordered` or `retry`:
  `async · idempotent`. One word, never a sentence. A sequence writes `async`
  its own way (its entry under Notation per diagram kind).
- Keep change marks out of the label. Give each operation its full name on
  line 1, separated by ` · `. See Change marks.
- A step number starts line 1 (`1. 결제 요청`) and a contract number starts
  the contract's line (`① orders`).
- `unknown: <what>` and `no test: <what>` are the label's last line. An arrow
  label has at most three lines, so on an arrow the mark takes the place of
  the explanation line. An asynchronous arrow is the one exception: its three
  lines are taken, so what you could not confirm about it is a fourth line
  (`unknown: 재시도 횟수`), and the arrow keeps its line.
- Only when the work spans repositories does a box get a third line,
  `repo · <name>`. Then every box in that diagram is 200x80.

## Sizes and text

- Shapes other than nodes: at least 120x60.
- Every shape has a label.
- Font size: the title 22, the gist 16, small text 14 or more.
- Font: Nunito (`fontFamily: "nunito"`) for names and prose, labels included;
  the server fills it in when you leave `fontFamily` out. Code names, types
  and contract fields in free text and in cards use the monospace font Comic
  Shanns (`fontFamily: "comic shanns"`). Never use the fonts Excalidraw marks
  old: Virgil, Helvetica, Cascadia.
- Leave 20px of padding inside a shape around its text.
- Same-role shapes keep identical dimensions.

## Shapes

A box's kind shows in its shape, and its second line says its role. Its fill
says what the drawing's `colors` give it, never its kind on its own.

| Kind | Shape |
|---|---|
| Person | ellipse, 200x80 with its `y` 10 less than the boxes in its row |
| Our service, scheduler, job | box (`scheduler · cron` for something that starts a flow on a timer) |
| External system | box (`external` on its second line) |
| Store | cylinder part |
| Queue, topic | queue part: a box with three bars at its right end |

An ellipse means a person in every kind of diagram but one: in a use case
diagram an ellipse is a job and a person is a stick figure.

A part is one element. Its id takes the label, the arrows, every update and
the delete, and its stroke and fill are given on it as on a box. The server
draws the cap or the bars as a locked line and redraws that line whenever the
part changes, so the cap keeps its height when the user resizes the part.
Never draw or address that line.

## Colors

A box has a black 1px border and black text (`#1e1e1e`), whatever its fill,
its change or its badge, and whether it is a success or a failure path; so do
the words of a badge and of an arrow. Color goes only on a box's fill, on a
badge's border and fill, on a changed arrow's line, on a badge's reason line
and on a changed field row of a card. To make one thing
stand out, use a thicker line (`strokeWidth: 2`), not a color.

| Use | Value |
|---|---|
| Ink: borders, words, arrows | `#1e1e1e` |
| A box whose fill means nothing | `#ffffff` |
| Group fill / border | `#f1f3f5` / `#ced4da` |
| Group name | `#868e96` |
| Info line, notes, legend text | `#495057` |
| Lifeline (sequence), thin rules | `#adb5bd`, `#dee2e6` |

### Fills

Decide for each drawing what its fills tell apart, from what the user wants to
see in it: business areas such as order and payment when the question is who
owns what, roles such as service and store when it is how the system is laid
out. No kind of box has a fixed fill, and a fill means nothing outside the
drawing that names it. Write the meanings on the frame, in the order the legend
should list them:

`{"type": "frame", "name": "주문과 결제", "colors": {"#dbe4ff": "주문", "#c3fae8": "결제"}}`

- Use light fills, so the black words stay readable: `#dbe4ff`, `#c3fae8`,
  `#e9fac8` and `#e9ecef` read well. Another light color is fine. Write each
  fill as `#rrggbb`, in `colors` and on the boxes alike.
- A box that belongs to none of the meanings stays white.
- The legend lists a fill only while a shape in the drawing has it. A fill
  missing from `colors` gets no entry. To change a meaning, update the frame's
  `colors`; `null` removes them.
- A drawing linked to another (a zoom-in, the next step) keeps its meanings:
  give it the same `colors`, then add its own. `describe_scene` shows each
  frame's `colors`.
- The ink, the group fill and the change and badge colors below are refused
  in `colors`. When the user asks for a color, choose one that is none of them.
  If the request clashes with their meaning, say why in one line and offer
  another.

### Change marks

Mark each element or field that changes; an unchanged one carries no mark. Do
not pick one status for a whole diagram.

| Change | Color | Badge fill | Mark | Field row |
|---|---|---|---|---|
| Added | `#2f9e44` | `#d3f9d8` | `NEW` | `+` |
| Changed | `#1971c2` | `#d0ebff` | `CHANGED` | `~` |
| Removed | `#e03131` | `#ffe3e3` | `REMOVED` | `−` |

These marks are fixed strings: write them exactly as shown, in English,
whatever language the conversation is in.

- Set `change` on every changed box and arrow. The canvas draws a locked
  badge for each change and keeps it in place when the target moves or
  changes size. Never draw a change badge by hand or omit one to save space.
  Each badge has a 14px label, the change border and the badge fill. Leave
  72x30 for `NEW` and 92x30 for `CHANGED` or `REMOVED`.
- A box keeps its black border, fill and label. Give it one mark, such as
  `"change": "CHANGED"`. Its badge sits above the top-left corner. Leave
  the top-right corner for a judgment badge.
- For an arrow with a label, list only the operations that changed. For
  `주문 생성 · 주문 취소`, if only cancellation is new, give
  `"change": [{"name": "주문 취소", "kind": "NEW"}]`. Each name must occur
  once on line 1. Omit the step number from the name. Keep the contract
  lines. The badge sits above that name.
  Leave room for the full names, badges and arrowheads. If the user moves
  boxes closer, only the badge moves up. If a badge cannot fit or its name
  breaks across lines, check the reported target and adjust that label or
  the space around it.
- Give an unlabelled horizontal arrow one mark. Its badge sits above the
  middle of the line. Use the change color on a line that changes as a
  whole. Keep the usual line color for a mix of operations.
- A removed element stays on the canvas, so the reader sees what goes away.
  A removed box has a black dashed border (`strokeStyle: "dashed"`) at
  `opacity: 60` and a `REMOVED` badge at full opacity. A removed arrow is
  red, dashed and at `opacity: 60`. Excalidraw has no strikethrough.
- A changed type is written `old → new` (`amount: int → long`).
- A design that is not in the code yet uses the same marks, and the info line
  says `proposed` once for the whole diagram.

### Badges

A judgment badge points the reader at something they must judge.

| Badge | Meaning | Stroke | Fill |
|---|---|---|---|
| `AGENT` | You decided it; the user did not say | `#7048e8` | `#e5dbff` |
| `RISK` | Costly if wrong or hard to undo; the user should check the code | `#e67700` | `#fff3bf` |
| `DEFECT` | A defect you found while reading the code | `#c2255c` | `#ffdeeb` |

- A badge is a 72x30 box with the badge as its 14px label, the word alone
  (`RISK`), in black.
- For `RISK`, set `risk` on the box or arrow to one fact you verified in code.
  State the consequence, for example `"risk": "기존 카드 값은 복구할 수 없습니다"`.
  The canvas draws the badge and the 14px sentence together. Both follow the
  target, even when it also has a change badge. Leave space above the top-right
  corner and to the right of the badge. The sentence can also go above or to
  the left. If the canvas reports `risk_badge_overlap`, make room inside the
  frame or shorten the sentence. Keep the consequence visible. Do not draw
  another badge or repeat the sentence below the diagram.
  Use `riskDetail` for supporting facts such as the condition, affected fields
  or code location. The reader can expand these beside the target in the
  current tab. Keep the consequence in `risk` so it stands alone in shared
  images. PNG and SVG omit the button and detail, even with the scene embedded.
- For `AGENT` and `DEFECT`, align the badge's bottom-right corner with the
  target's top-right corner. Give both the same `groupIds` entry. Below the
  diagram, write the badge word, target name and a fact from the code on one
  line in the badge's stroke color at 14px.
- At most three judgment badges on the diagram; change badges do not count.
  Badges past three go under the reason
  lines, under a heading "others", with their kind and where they are. A
  decision of yours with no element in the diagram goes last, under "not in
  the diagram", with `AGENT`.
- `RISK` always applies to schemas and migrations, external interfaces,
  authentication, stored state, actions that cannot be undone, and payment
  and release paths; add others when you judge them risky.
- One `AGENT` badge on the diagram covers domain groups you inferred.

## Arrows

- Each kind of diagram gives its arrows one meaning (the table under Notation
  per diagram kind). The legend says it in one line.
- An arrow between two boxes needs at least 80px of run. When it carries a
  label, its line has to show on both sides of the label, arrowhead included.
  The cell formula leaves 240px across, room for a label up to about 140px
  wide, and 200px down, room for three lines even between two diamonds. The
  canvas reports an arrow whose label hides its line; move its boxes apart or
  shorten the label.
- A four-line label down a column needs 60px more: add 60 to the `y` of the
  lower row and of every row under it.
- A contract's number and its name stay on one line, and the name is never
  shortened. A name longer than its arrow shows would hide the line or break
  after its number, so give the arrow room instead: put its two boxes in one
  row, two columns apart, and leave the cell between them empty. How long a
  name fits behind its number:

  | Arrow | Lowercase letters | Capitals | Korean letters |
  |---|---|---|---|
  | One cell long, or down a column | 12 | 9 | 8 |
  | Two columns apart in one row | 45 | 36 | 30 |
  | A sequence message between neighbouring lifelines | 30 | 24 | 20 |

  Count a name in mixed case as capitals. A name longer than the second row
  takes one more column. The lengths are for ordinary names, and wide
  letters such as `m` and `w` take more room, so the write's report and the
  picture decide: when the report says a label hides its line, or the
  picture shows a number alone at the end of a line, move the far box one
  column further.

### Line notation

| Relationship | Line | Label |
|---|---|---|
| The sender waits for the reply | solid | what it does, then the contract |
| The sender does not wait (asynchronous) — to and from a queue too | dashed | what it does, then `async`, then the contract |
| A line the diagram kind's standard draws dashed | dashed | the label says what it is (`implements`, `batch`, `no FK`, `return`) |
| Not confirmed in code | solid | its usual label, then `unknown: <what>` |

- Pick the line for each arrow by one question: does the sender wait for the
  reply? A sequence diagram is the exception: its messages are UML's three
  arrows (its entry under Notation per diagram kind).
- Every dashed arrow carries a label.
- Never use a dashed line for a guess. A plan's line that is not in the code
  yet stays solid and takes its change mark.
- A removed arrow is dashed as well; its red line and `REMOVED` tell it
  apart.
- Arrowheads: `endArrowhead: "arrow"` unless the diagram kind says otherwise.

## Marks

These are fixed strings too. Put one only where the user has to judge
something; what you ran or read in the code carries no mark.

| Mark | When | Where |
|---|---|---|
| `unknown: <what>` | A relationship you could not confirm in code | last line of that arrow's label; the line stays solid |
| `unknown: <what>` | A fact about a confirmed relationship that you could not confirm, such as how often a publish is retried | last line of that arrow's label; the arrow keeps the line it has: dashed for an asynchronous arrow, the message's own line in a sequence |
| `example: <situation>` | A diagram with made-up values | the info line. A structure diagram never holds made-up values: draw the example as its own diagram |
| `no test: <what>` | The user asked whether tests cover it, and the diagram shows implemented behavior | last line of the label of the transition or branch with no test |
| `proposed` | A design not in the code yet | the info line |

## Contracts

A contract is the shape of something that crosses a boundary: an API, a message
topic, a table, a setting.

- **A table or a topic always has a number and a card**, changed or not. Its
  arrow says the number and the name (`① refunds`), and its card under the
  diagram says the kind: the name alone does not tell a table `refunds` from
  a topic `refunds`. So does any other contract whose name does not show its
  kind, such as a queue key, a gRPC method or a setting.
- **An HTTP API that did not change** shows only its name on its arrow
  (`POST /refunds`), with no number and no card: the name says what it is.
- **Fields show** when the contract changed or was added, when the user asked
  about it, or when the question the drawing answers turns on its request or
  response fields. An HTTP API gets its number and its card then. Every other
  card stays one line.
- A contract has one number in a drawing: every arrow that uses it says the
  same number and the same name as its card, letter for letter. Number the
  contracts from `①` in the order the arrows are read. A card stands only
  for a number on this drawing's arrows. Drawings that go together (a
  zoom-in, the next phase of a sequence, a structure and its sequence) keep
  one number for one contract: the later drawing takes the numbers the
  earlier one gave and counts on from its highest.
- An arrow that uses two contracts gives each a line of its own, the second
  in place of the explanation line:
  `"주문 확인 뒤 환불 저장\n① orders\n② refunds"`. When that arrow needs
  `unknown:` or `no test:` as well, put its two boxes two columns apart in
  one row: there the two contracts share line 2 (`① orders · ② refunds`)
  and the mark is line 3. The two names and 6 letters more for what stands
  between them count as one name in the table under Arrows. An asynchronous
  arrow names one contract.
- A field shows its type. Add a value only where the type alone cannot decide
  it — a unit, the allowed values — and only a value found in code, tests or
  logs.

A one-line card is a `#f1f3f5` box, 310x36, with a black 1px border. Its number
and name are free text in 14px Comic Shanns that starts 8 in from the left
edge and 9 down from the top (`① refunds`), and its kind is free text at the
same height that starts 72 before the right edge: `API`, `topic`, `table`,
`config`, or another single word of at most 8 letters, 4 in Korean (`key`,
`gRPC`). Never shorten a name to fit a card.

Count the name and any type summary together. Count a Korean letter as two.
Use a width of 310 for up to 24 letters, 480 for up to 45, and 640 for up to
65. Leave at least 8px between the name and the kind. If the gap is smaller,
widen the card. Give the box and both texts the same `groupIds` entry so a
drag moves the whole card.

The cards stand under the diagram in number order, left to right, 20 apart,
the first at the diagram's left edge. Every card shows, however many there
are: when the next card would pass the diagram's right edge, start a new row
48 lower. Never split a diagram or fold cards because there are many.

A card with fields is a white box with a black 1px border, and the one-line
card is the band across its top. The name stays as the arrow says it, and a
short type summary may stand after it (`① POST /payments  PaymentRequest`).
Below the band come the sections `REQUEST` and `RESPONSE 200`, one field per
row, in Comic Shanns. A field row starts with its change sign and takes its
color. The card keeps its place in the order, and the row after it starts
under it. All of its elements share the card's `groupIds` entry.

A table or a setting is a table card. A row reads change sign, key chip (`PK`,
`FK`, `UQ`), name, type; `type?` allows NULL. Fold the unchanged columns into
one row, `+ N unchanged columns`. A `CONSTRAINTS` section lists only the
constraints that change or that the reader needs to judge. The card is the same
whatever the store. Never put the DDL or the entity code on the canvas.

## Groups

A group is a `#f1f3f5` rounded box (`roundness: { "type": 3 }`) with a
`#ced4da` border, drawn behind its members; its name is 14px `#868e96` text
inside its top-left corner. What a group means depends on the kind of diagram:
a domain, a layer, a zone, a system boundary, a lane, or a shared resource.

## Step numbers

When the user asks how something behaves, number the arrows (`1. 결제 요청`).
Explain a single step on its arrow as specified under Labels. Omit general
notes by default. Add one line only if leaving it out would change the
reader's judgment, such as the scope of a transaction across steps. Never
repeat the gist, diagram or contract cards. Put extra review context in
the pull request body. A diagram that only
answers what the structure is has no step numbers. A step number is `1.`; a
contract number is `①`.

## Legend

Under everything, a thin `#dee2e6` line, and under it one row: first a sample
of each fill the frame's `colors` name and a shape in the drawing has, with
its meaning, then a short sample of each mark the diagram uses, followed by
one or two words in free text, left to right. A change's sample looks like its
badge. A line sample is a short `line` element in that line's style, never an
arrow. Only the fills and marks this diagram uses. When the row is full,
continue on a second row in the same place.

## Notation per diagram kind

| Kind | Arrow means |
|---|---|
| Use case | who starts the job → the job |
| System structure | where a request or a message goes |
| Code structure | dependency: user → used |
| Data model | no arrows; relationship lines |
| Deployment | network path |
| Sequence | where a request or a message goes |
| Flow and branch | the next step |
| State | a transition |
| Timeline | none; the horizontal axis is time |
| Data flow | where the data moves |
| Concept | depends on the concept |
| Work order | the earlier job must finish before the later one starts |

- **Sequence.** UML notation, all in black. A participant stands at the top
  of its lifeline in the shape of its kind, with the two lines of any box:
  its name, then `role · technology or code name`. Reuse the participant's
  lifeline for every call to it, even when its role changes. Keep each
  message in its own time slot. A call the sender waits on is a solid line
  with a filled arrowhead (`endArrowhead: "triangle"`) and no kind word.
  An asynchronous message is a solid line with an open arrowhead and
  `async` before its contract on line 2: `async · ② payment.paid` when the
  contract has a card (the number, then the name), `async · POST /notify`
  when it has none. When the contract's name is within 8 letters of what the
  line holds (the table under Arrows), or the message carries a delivery
  property word, split it: `async` or `async · idempotent` on line 2, the
  number and the name on line 3. If the name is longer than the line holds,
  move the receiving lifeline one column further, so the number and the name
  never part. A response is a dashed
  line with an open arrowhead and `return` before what comes back
  (`return · 200 paymentId`). Draw only three responses: the last one back to
  the starter, one that causes a failure or a branch, and one that returns a
  value a later step uses. Lifelines are thin `#adb5bd` solid lines; nothing
  binds to a line, so messages are unbound horizontal arrows between
  lifelines. A branch or a loop is an unfilled frame with `opt`, `alt` or
  `loop` and the condition in brackets, 14px, inside its top-left corner
  (`opt [결제가 실패하면]`, `loop [최대 3회, 2초 간격]`). Each later section
  of an `alt` starts under a dashed divider with its own condition
  (`[아니면]`). Draw the frame as a closed `line` of five points, never a
  rectangle: the canvas would report every message inside a rectangle. No
  activation bars. `async`, `return` and the frame words get no legend entry.
- **State.** UML notation. A state is a rounded box
  (`roundness: { "type": 3 }`) whose second line is the stored value
  (`status = 'PAID'`). The start is a filled 20px dot. The end is a filled dot
  in a ring: a 24px circle with a 12px filled circle centred in it, the two in
  one group, and arrows bind to the ring. A state with no way out has an arrow
  to an end. A transition that can happen from any state is one line under
  the diagram.
- **Flow and branch.** UML activity notation. A step is a rounded box. A
  branch is a diamond, 200x100 with its `y` 20 less than the boxes in its row
  and a question short enough to stay on one line there, about 90px
  (`PG 승인?`, `retries left?`), with a condition on each outgoing arrow, at
  most three. The start and the ends are drawn as in a state diagram. Two or more
  actors get lanes.
- **Use case.** UML notation. A job the system does for someone is an
  ellipse, 240x80, named with a verb. A person is a stick figure with the
  name under it; an external system or a scheduler that starts a job stays a
  box. No `include` or `extend`. A stick figure is one group built on a
  100x124 rectangle with a transparent stroke, and arrows bind to that
  rectangle, never to the head or the name. Measured from the rectangle's
  top-left corner: the head is a 24px circle at (38, 4); the body is a line
  from (50, 28) to (50, 64); the arms a line from (32, 40) to (68, 40); the
  legs two lines from (50, 64) to (36, 88) and to (64, 88); the name, short
  enough to stay on one line there (about 90px), is the label of a 100x34
  rectangle with a transparent stroke at (0, 90).
- **Code structure.** The outer layer sits on top, so normal dependencies point
  down. The label word and the arrowhead tell the relationships apart: calls
  (solid, `arrow`), implements (dashed, `triangle_outline`), extends (solid,
  `triangle_outline`), owns (solid, `startArrowhead: "diamond"` at the owner).
  Only implements is dashed. List at most five public methods. A dependency
  that breaks the layer rule gets a `DEFECT` badge.
- **Data model.** Tables are table cards. A relationship line carries the
  counts at both ends as crow's feet (`crowfoot_one`, `crowfoot_many`,
  `crowfoot_one_or_many`) and its label is the delete rule. A reference the
  database does not enforce is dashed and labelled `no FK`. A NOT NULL column
  being added says in `CONSTRAINTS` how existing rows get a value.
- **Deployment.** A zone is a group named `kind · name` (`subnet · private`).
  A box's second line is `kind ×replicas · technology` (`pod ×3 · EKS`). An
  arrow's second line is `protocol:port`. One diagram per environment. A
  single point of failure gets a `RISK` badge.
- **Timeline.** Time runs left to right. One lane per actor; a span is a bar,
  an instant a dot. Working spans are white bars, waiting spans hatched
  (`fillStyle: "hachure"`). Every bar states its length; made-up lengths mean
  `example:` on the info line, measured ones get a source line. A changed bar
  is drawn at its new place with the changed mark, and its old place stays on
  the row below as removed.
- **Data flow.** An arrow's first line is the data's name, its second line the
  shape and sensitivity (`orders row · PII`). A batch move is dashed with
  `batch`. No branches or loops.
- **Concept.** No fixed shape: draw a shape that moves the way the concept
  does, with the real names and values from the system.
- **Work order.** A job is a box whose second line says where it changes code
  (`order-service · OrderService`). Draw left to right: a job with nothing
  before it goes in the leftmost column, and every other job goes one column
  right of the rightmost job it waits for, so jobs in one column can run in
  parallel. No arrow labels, no dates or durations. When the jobs form a
  single chain, do not draw it; answer with a numbered list. Mark only what
  changed since the plan the user last saw (`NEW`, `REMOVED`); no `proposed`.
  How each job is checked stays in the plan's text.

## Drawing order

Groups go before the shapes they hold. The standalone annotations are the
title, the gist, the info line, the gain and loss lines, the reasons for
`AGENT` and `DEFECT`, any essential notes and the cards. The canvas adds
the risk sentences and the legend.
