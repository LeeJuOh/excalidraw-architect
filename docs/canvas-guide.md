# Canvas guide

<!-- instructions:start -->
## Essentials

Bind every arrow between two shapes: pass `startElementId` / `endElementId`
and let the server route it. Boxes are 200x60. In a new diagram on empty
canvas give each node one (column, row) cell: `x = column * 440 + 40`,
`y = row * 260 + 160`, measured from that diagram's own top-left origin, with
one flow direction per diagram. Above the first row go a title (`x = 40`,
`y = 40`) and a one-sentence gist; for a change, the gist says why it is
needed. Body text is 16px or larger. A store is a rectangle with
`part: "cylinder"`, 200x80 with its `y` 10 less than the boxes in its row so
arrows stay level; a queue is a box with `part: "queue"`.

Place elements once, without nudging or automatic alignment. In an existing
diagram keep the user's placement and match the gaps beside the new
element's neighbour.

A box or an arrow carries its words in its own label, because a separate text
stays behind when the user moves the box: what it is or does, then its role
and code name or its contract — `"주문 알림\nservice · order-api"`,
`"결제 요청\nPOST /payments"`. The boxes of one domain or service stand on a
gray group with its name.

Set `change` on what changed and `risk` on what is costly if wrong; the canvas
draws the badges, so leave room above. Text is black. Dashed means
asynchronous: the sender does not wait for a reply, and the label says
`async`. A sequence diagram follows UML instead. A relationship you could not
confirm in code stays solid, and its label ends with `unknown: <what>`. The
canvas adds each diagram's legend.

Draw shapes with their labels first, then the arrows bound to them, then free
text.

Start with `guide://canvas/common`. The full guide is `guide://canvas`.
<!-- instructions:end -->

Read the chosen `guide://references/templates/<kind>.md`. For each drawing,
add the parts that apply. On the CLI use `scripts/archdraw guide <part>`.

- `guide://canvas/changes` for changes, including proposals and removals.
- `guide://canvas/contracts` for tables, topics, settings and names that
  hide the kind of contract, such as a WebSocket event or gRPC method.
  Read it for any new or changed contract and whenever the user asks about
  one or needs its fields. Otherwise an HTTP method and path need no card.

## Placing a new diagram

Pick an origin clear of what is already on the canvas. From top to bottom:

1. The title (22px) and the gist (16px).
2. One info line, 14px `#495057`: the date and commit the diagram was drawn
   from (`2026-12-04 · 3f1f574`), then `example: <situation>` or `proposed`
   when either applies.
3. The diagram.
4. Below it, 14px: the gain and loss lines of an alternative, then the reasons
   for `AGENT` and `DEFECT`, then the contract cards. The canvas adds the
   legend under them.

A box keeps its size whatever its name; a long name wraps. Widen one box only
after a screenshot shows it cannot be read. Past roughly twelve boxes, fold or
split the diagram and leave nothing out.

## Labels

- **Box.** Line 1 is a display name that says what the thing does. Line 2 is
  `role · code name`: `service · order-api`, `worker · refund-worker`, or just
  `external`. The role is the job it does in this system. Use the technology
  when the thing has no name of its own, or when the question is about it. Two
  boxes never share a line 2.
- **Store.** Line 2 is the kind of database and the table or collection:
  `PostgreSQL · orders`, `MongoDB · orders`. When the drawing uses several of
  its tables, it is the database's name, `MySQL · order-db`, and the arrows
  name the tables.
- **Arrow.** Line 1 says what the call does (`결제 요청`). Line 2 is the
  contract: `POST /payments`, or number and name for a contract with a card
  (`① orders`). Line 3, only when the reader needs it to judge that arrow, is
  one short line (`재고가 없으면 409`). An arrow has at least 80px of run.
  A contract's number and name stay on one line: past 12 lowercase letters,
  9 capitals or 8 Korean letters, put the two boxes two columns apart in one
  row and leave the cell between them empty.
- **Asynchronous arrow.** `async` takes line 2 and the contract line 3:
  `"환불 발행\nasync\n② refunds"`. When no call starts it, line 1 says what
  does: `스케줄러가 10초마다 발행`. A delivery property the reader must know is
  one English word after it: `async · idempotent`, `at-least-once`, `ordered`.
- **Step number.** Only when the user asks how something behaves:
  `1. 결제 요청`. A step is `1.`, a contract is `①`.
- **A term from the code** that the reader may not know is written by its
  meaning, with the code word in parentheses: `보상 끝남 (COMPENSATED)`.
- When the work spans repositories, each box has a third line,
  `repo · <name>`, and is 200x80.
- Outside a box a code name follows in parentheses:
  `주문 알림 (OrderEventPublisher)`. Code names, types and fields in free text
  use `fontFamily: "comic shanns"`.

## Shapes and groups

| Kind | Shape |
|---|---|
| Person | ellipse, 200x80 with its `y` 10 less than the boxes in its row |
| Service, scheduler, job, external system | box |
| Store | cylinder part |
| Queue, topic | queue part |
| Branch | diamond, 200x100 with its `y` 20 less than the boxes in its row |
| Start | filled 20px dot |
| End | 24px circle with a 12px filled circle centred in it, one group; arrows bind to the ring |
| Job in a use case | ellipse, 240x80 |
| Lifeline | thin `#adb5bd` line |
| `opt`, `alt`, `loop` | unfilled frame, a closed `line` of five points, its word and condition in 14px |

A stick figure is one group built on a 100x124 rectangle with a transparent
stroke that arrows bind to. From its top-left corner: the head a 24px circle
at (38, 4); lines (50, 28) to (50, 64), (32, 40) to (68, 40), (50, 64) to
(36, 88) and (50, 64) to (64, 88); the name the label of a transparent 100x34
rectangle at (0, 90).

An area — a domain, a service's inside, a zone, a layer, a lane, a shared
resource — is a group: a `#f1f3f5` rounded box (`roundness: { "type": 3 }`)
with a `#ced4da` border, created before its members, its name 14px `#868e96`
text inside its top-left corner.

## Colors

Choose colors for the question. Use `#1e1e1e` for box borders, words and
ordinary arrows. Leave boxes without a color meaning white.

- For behavior, highlight the path or outcome that answers the question.
  Choose distinct colors if comparing paths. Set arrow `strokeWidth` to 4
  on key steps and 2 elsewhere. Keep dashes and arrowheads. On changed
  arrows keep the change color and use width alone for emphasis.
- For structure, group domains, services and layers. Use light fills to
  distinguish roles when that helps, e.g. `#dbe4ff` and `#c3fae8`.

Name each light box fill and highlighted arrow stroke on the frame in
legend order, e.g. `"colors": {"#dbe4ff": "저장소", "#0c8599": "탭 알림"}`.
Use one meaning per color across linked drawings. Reserve change and
judgment colors for their marks. Change colors are `#2f9e44` new,
`#1971c2` changed and `#e03131` removed. The canvas lists only colors in use.

## Judgment badges

| Badge | Meaning | Stroke | Fill |
|---|---|---|---|
| `AGENT` | You decided it; the user did not say | `#7048e8` | `#e5dbff` |
| `RISK` | Costly if wrong or hard to undo | drawn by the canvas | |
| `DEFECT` | A defect you found in the code | `#c2255c` | `#ffdeeb` |

- `risk` is one consequence you verified in code:
  `"risk": "기존 카드 값은 복구할 수 없습니다"`. It has to stand alone in a
  shared image; conditions and code locations go in `riskDetail`. Schemas and
  migrations, external interfaces, authentication, stored state, payment and
  release paths, and actions that cannot be undone always get one.
- You draw `AGENT` and `DEFECT`. A badge is a 72x30 box with the badge as its
  14px label, its bottom-right corner on the target's top-right corner, in one
  `groupIds` entry with it. Below the diagram, one line in the badge's stroke
  color: the word, the target's name and a fact from the code.
- At most three on the diagram. The rest go under the reason lines as
  "others", and a decision with no element as "not in the diagram".

## Lines and marks

| Relationship | Line | Label |
|---|---|---|
| The sender waits for the reply | solid | |
| The sender does not wait, to and from a queue too | dashed | `async` |
| The kind's standard draws it dashed | dashed | says what it is (`implements`, `batch`, `no FK`) |
| Not confirmed in code | solid | last line `unknown: <what>` |

- `unknown: <what>` also marks a fact you could not confirm about a confirmed
  arrow; the line keeps its style. On an arrow it takes line 3, and line 4 on
  an asynchronous one, whose lower row then moves down 60.
- `example: <situation>` on the info line marks made-up values. A structure
  diagram never holds any.
- `no test: <what>` is the last line of a transition or branch without a test,
  only when the user asked about tests.

Write the marks and badge words exactly as shown, in English.

<!-- guide:changes -->
## Change marks

Set `change` on every box and arrow that changes, and on nothing else: `NEW`,
`CHANGED` or `REMOVED`. A removed element stays on the canvas, dashed at
`opacity: 60`. Use the change color for a whole-arrow change. Keep box
borders black.

- An arrow whose label names several operations lists only the changed ones:
  for `주문 생성 · 주문 취소`,
  `"change": [{"name": "주문 취소", "kind": "NEW"}]`.
- An arrow that carries a different value than before is one change: line 1
  says `카드 정보 → 결제 토큰` and gets one `CHANGED`.
- A changed type reads `amount: int → long`.
- A design not in the code yet uses the same marks and `proposed` on the info
  line, and its arrows keep the line they will have.

<!-- guide:contracts -->
## Contracts

A contract is the shape of something that crosses a boundary: an API, a
topic, a table, a setting. Number the contracts from `①` in the order the
arrows are read, and draw one card for each number under the diagram.

- A table or a topic always has a card, and so does any contract whose name
  does not show its kind, such as a queue key or a gRPC method.
- An HTTP API has a card only when its fields show. Fields show when the
  contract changed, when the user asked about it, or when the answer turns on
  them. Fold unchanged columns; list only the constraints that change or that
  the reader needs to judge.
- Every arrow writes the number and the full name of its card. An arrow with
  two contracts gives each a line.
- A field shows its type, and a value only where the type cannot decide it and
  only one found in code, tests or logs. Never the DDL or the entity code.
- Linked drawings keep one number for one contract.

A one-line card is a 310x36 `#f1f3f5` box with a black 1px border. Its number
and name are 14px Comic Shanns text 8 in from the left and 9 down; its kind
(`API`, `topic`, `table`, `config`) is the same text 72 before the right edge.
Past 24 letters of name the card is 480 wide, past 45 it is 640; a Korean
letter counts as two. Cards stand in number order, 20 apart, from the
diagram's left edge, with a new row 48 lower at its right edge.

A card with fields is a white box with that card as its top band, then the
sections `REQUEST` and `RESPONSE 200` with one field per row. A table row is
change sign, key (`PK`, `FK`, `UQ`), name, type, and `type?` allows NULL;
`+ N unchanged columns` folds the rest, and `CONSTRAINTS` comes last. A changed
row starts with `+`, `~` or `−` in its change color. All parts of a card share one `groupIds` entry.
