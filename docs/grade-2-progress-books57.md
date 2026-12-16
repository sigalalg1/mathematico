# Grade 2 progress: textbooks 5-7 gap closure (module books57)

Source gap map: shvilim-grade2-books5-7-gap-map.md (rows partial and missing, high priority first).
Module: `src/grade2/books57/` (ids `g2b57*`, topic ids `grade2Books57*`, routes `/grade/2/books57-*`).
All activities are practice only, 3 levels (basic, intermediate, hard), 5/10/20 questions, seeded RNG.
The exam composer discovers the module by convention (`registry.ts` exports `grade2Books57Activities`, `QuestionView.tsx` exports `Books57QuestionView`, key `<i18nPrefix>.prompt`).

Pages marked "verified" were read in the textbook PDFs (PDF page = printed page). Everything else is "needs verification".

## Topics and activities (26)

| Topic | Route | Activities |
|---|---|---|
| Facts to 20 | /grade/2/books57-facts20 | g2b57PartWhole, g2b57DiffTemplate, g2b57SubTerms, g2b57Bridge, g2b57AddTable, g2b57Halves |
| Numbers | /grade/2/books57-numbers | g2b57BetweenTens, g2b57Placement, g2b57LineTicks, g2b57BoardBig, g2b57Order |
| Operations | /grade/2/books57-ops | g2b57SubFrom100, g2b57JumpAdd, g2b57JumpSub, g2b57SplitAdd |
| Multiplication opening | /grade/2/books57-mult | g2b57EqualGroups, g2b57Array |
| Measurement and time | /grade/2/books57-measures | g2b57RulerOffset, g2b57LengthOrder, g2b57Segments, g2b57DrawSegment, g2b57SetHands, g2b57Clock24, g2b57DayParts, g2b57Elapsed, g2b57EventOrder |

## Rows per gap ID

| ID | Previous | What was done | Evidence | Remaining | Flag |
|---|---|---|---|---|---|
| 5-01 | missing | PartWhole (part-whole template, missing part) | book 5 pp 35-36 | none | verified 5 pp 35-36 |
| 5-02 | missing | SubTerms, DiffTemplate (minuend, subtrahend, difference) | book 5 pp 35-36 only partly | terms not confirmed on pp 10, 51 | needs verification (Hebrew terms) |
| 5-04 | missing | Bridge (9+6 by ten-frames, empty line jumps, split) | book 5 pp 35-36 | none | verified |
| 5-05 | partial | AddTable (5-8 by 8-10, compensation 10+4, 9+5, 8+6 at hard) | book 5 pp 35-36 | none | verified |
| 5-06 | partial | Halves/doubles (both, yes/no) | book 5 pp 35-36 | inverse form `13 = _ + 5` not built | partial |
| 5-08 | missing | BetweenTens (which two tens a number is between) | book 5 pp 74-75 | none | verified |
| 5-09 | partial | Order (ordering numbers) | book 5 pp 74-75 | ordering only | partial |
| 5-15 | partial | DiffTemplate (templates only) | book 5 pp 35-36 | word problems not added | partial |
| 5-19 | missing | RulerOffset (ruler not starting at 0) | book 5 pp 160-161 | none | verified |
| 6-01 | missing | EqualGroups (recognise equal groups, fix a set) | book 6 pp 5-6 | none | verified |
| 6-03 | partial | Placement, LineTicks (approximate position, scale marks) | book 7 pp 66-67 | none | needs verification of exact scales |
| 6-05 | partial | Array (rows and columns) | book 6 pp 37-38 not read | repeated addition only via arrays | partial, needs verification |
| 6-08 | missing | SubFrom100 (100 - x) | book 6 pp 109-110, book 7 pp 87-88 | none | verified |
| 6-09 | partial | LengthOrder (order by length) | book 6 pp 109-110 | ordering only | partial |
| 6-14 | missing | SetHands, DayParts, EventOrder | book 6 pp 164-165 | hands set by choosing a clock face | verified |
| 7-05 | missing | BoardBig (hundred board beyond 100 to 200 and 1000) | book 7 pp 66-67 | none | verified for 200; 1000 by the same pattern |
| 7-06 | missing | JumpAdd, JumpSub, SplitAdd (jump decomposition) | book 7 pp 75-76, 87-88 | book 7 p74 not read | partly verified |
| 7-07 | missing | Segments, DrawSegment (multi-segment line, segment of given length) | book 5 p170 not read | drawing done by choosing the end mark | needs verification |
| 7-12 | missing | Clock24, DayParts, Elapsed | book 7 pp 146-147 | pp 145 and 148 not read | verified 146-147 |

## Skipped or not covered

5-03, 5-07, 5-10, 5-16, 5-17, 5-18, 5-20 (meters), 5-21, 6-06, 6-10, 7-03, 7-04, 7-09 (lower priority or outside the stated scope).
Number names of non-round numbers: skipped per instruction (needs an owner decision on Hebrew gender).
Geometry, solids, money, pictograms, bar charts, perimeter: out of scope.

## Decisions

- Drawing and setting tasks (set the hands, draw a segment) are practised by choosing among rendered options.
- "Three ways" for 9+6: ten-frame counters, jumps on an empty number line, split `9 + 6 = 9 + 1 + 5`. Subtraction through ten appears at hard.
- Hebrew terms: minuend, subtrahend, difference, as in the books; flagged for verification.
- Day-part boundaries are a product choice (morning 7-10, noon 12-13, afternoon 15-16, evening 18-21, night 23 and 0-3). Borderline hours 6, 11, 14, 17, 22 are never asked.
- Hebrew copy is gender-neutral. Numerals are drawn left to right. Targets are at least 44px.
- At hard level answers are typed; at the other levels they are chosen.

## Shared files touched (one-line additive)

`src/data/topics.ts`, `src/training/registry.ts`, `src/pages/topicMotifs.tsx`, `src/routes/primaryRoutes.tsx`.

## Tests

Module: `src/grade2/books57/__tests__` (engines, registry, flow). E2E: `e2e/grade2books57.spec.ts` (full practice per activity, 390px no-overflow, 44px targets).
