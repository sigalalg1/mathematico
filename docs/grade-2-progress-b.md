# Grade 2 progress: B05-B08 (multiplication and division)

Branch: `feature/grade2-b` (from `origin/main`). Local commits only. Scope: B05, B06, B07, B08. B01-B04, B09, B10 (base arithmetic, place value) and B11, B14 (length, time) are implemented on other branches.

Source: `docs/coverage/primary-coverage-audit.md` (B05-B07 NONE, B08 BASIC: Grade 4 times tables), `shvilim_topics_a_f.md` rows B05-B08 (status "not yet checked"). No book pages were available: **every range below is a product choice, not a curriculum requirement**, and all four rows are marked "needs verification".

## Status per ID

| ID | Topic | Previous status | What was done | Evidence | Remaining gaps | Readiness (Grade 2) | Needs verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B05 | Multiplication: meaning | NONE | Topic `grade2MultMeaning` (`/grade/2/multiplication-meaning`): a 4-step lesson and five activities: total from groups or an array (`g2MultGroups`), write the sentence for a picture (`g2MultSentence`), repeated addition and multiplication (`g2MultRepeated`), choose the picture for a sentence (`g2MultDraw`), jumps on a number line (`g2MultJumps`). | `src/grade2/b/mult.ts`, `visuals/Pictures.tsx`, tests `mult.test.ts` (10), `flow.test.tsx`, e2e `e2e/grade2b.spec.ts` | No word problems; no multiplication facts beyond a product of 50 here (the tables unit goes to 100); no commutativity lesson step (both orders are accepted when typed, and the swapped sentence is never offered as a wrong choice). | Ready for practice: yes. | Yes: the "3 x 4 is 3 groups of 4" reading order is a product choice (see decisions). |
| B06 | Division: meaning | NONE | Topic `grade2DivMeaning` (`/grade/2/division-meaning`): sharing equally (`g2DivShare`), grouping (`g2DivGroup`), the division sentence of a story (`g2DivSentence`). No remainders. | `src/grade2/b/div.ts`, tests `div.test.ts` (7) | Remainders not covered by design (see decisions). No division word problems with several steps. | Ready for practice: yes, without remainders. | Yes: whether Grade 2 includes remainders is unknown. |
| B07 | Multiplication and division together | NONE | Same topic: fact families (`g2FactFamily`: complete from an array, pick the true equation of the family, write a division of the family) and the missing number (`g2MissingFactor`: `3 x ? = 12`, `? x 4 = 20`, `20 / ? = 4`, `20 / 5 = ?`). | `div.ts`, `div.test.ts`, e2e full practice | Fact families use two different factors only (a square such as 3 x 3 has a smaller family and is skipped). | Ready for practice: yes. | Yes. |
| B08 | Tables 2, 4, 5, 10 | BASIC (Grade 4 tables drill) | Topic `grade2Tables` (`/grade/2/times-tables`): a 6-step lesson, multiplication facts (`g2TablesMultiply`), division facts from the same tables (`g2TablesDivide`), skip counting (`g2TablesSkip`). 0 and 1 are covered from the intermediate level. | `src/grade2/b/tables.ts`, tests `tables.test.ts` (5) | The Grade 4 drill was NOT reused: it fixes its factor lists, shuffles without a seeded source, has no pictures and offers a timed challenge, so it cannot be re-configured into this unit without editing it. The Grade 2 engine is new (pure, seeded). No timed practice, by design. | Ready for practice: yes. | Yes: the set of tables and the order of introduction are not verified. |

## Topics, routes and activities

| Topic id | Route | Hebrew name | Activities (route = topic + `/` + id) |
| --- | --- | --- | --- |
| `grade2MultMeaning` | `/grade/2/multiplication-meaning` | כפל: משמעות | `g2MultGroups`, `g2MultSentence`, `g2MultRepeated`, `g2MultDraw`, `g2MultJumps`; lesson at `/lesson` |
| `grade2DivMeaning` | `/grade/2/division-meaning` | חילוק וקשר לכפל | `g2DivShare`, `g2DivGroup`, `g2DivSentence`, `g2FactFamily`, `g2MissingFactor`; lesson at `/lesson` |
| `grade2Tables` | `/grade/2/times-tables` | לוחות הכפל | `g2TablesMultiply`, `g2TablesDivide`, `g2TablesSkip`; lesson at `/lesson` |

The lessons are not activities (not in `TOPIC_GAMES`, so they are not licensed or counted in the topic picker); the topic page lists the lesson first. Each lesson is 4-6 steps of one picture, one worked sentence and one short sentence, drawn with the same picture code as the practice.

## Levels, ranges, answer formats

Common: levels `basic / intermediate / hard`, default `basic`; question counts 5, 10, 20 (default 5); practice only (`supportsChallenge: false`); a wrong answer returns to the same question with a hint that never states the answer; each question has exactly one right answer and 4 distinct options. Choices are used on basic and intermediate; hard asks the child to type.

Typed answers: numbers accept spaces, leading zeros and Arabic-Indic digits. Typed sentences accept `x`, `X`, `*`, `·`, `×` for times and `:`, `/`, `÷` for divide, with or without `= result`; a multiplication is accepted in either factor order, a division only in its own order; the family division needs the whole equation. Text that is not a number sentence is refused kindly and nothing is recorded.

| Activity | basic | intermediate | hard |
| --- | --- | --- | --- |
| `g2MultGroups` | 2-5 groups of 2, 5 or 10, groups picture (max 50) | arrays 2-5 rows by 2, 3, 4, 5 or 10 | groups or arrays, 2-5 by 2-10, typed |
| `g2MultSentence` | groups, 2-5 by 2-5, choose `n x k` | arrays, 2-5 by 2-6, choose | groups, arrays or jumps, 2-5 by 2-10, typed sentence |
| `g2MultRepeated` | `4 + 4 + 4` with a picture, choose the multiplication | `3 x 5`, choose the repeated addition | `8 + 8 + 8 + 8`, type the multiplication |
| `g2MultDraw` | pick the groups picture | pick the array | groups, array or number line pictures (counts and sizes up to 6) |
| `g2MultJumps` | 2-5 jumps of 2, 5 or 10, all drawn, choose the landing | 3-6 jumps of 2-5 or 10, 2 drawn (max 50) | none drawn, typed |
| `g2DivShare` | plates already dealt, 2-5 plates, 2-5 each (max 25) | pile above empty plates, plates 2, 3, 4, 5 or 10 (max 50) | no picture, typed |
| `g2DivGroup` | items ringed in groups, max 25 | loose items, max 50 | no picture, typed |
| `g2DivSentence` | story with picture, max 25, choose | story only, max 50, choose | typed `12 / 3` |
| `g2FactFamily` | array and `a x b = ?` or `c / a = ?`, choose the number | `a x b = c` shown, choose the true equation of the family | type a division of the family |
| `g2MissingFactor` | tables 2, 5, 10 with array; `known x ? = c`, `c / known = ?` | tables 2, 4, 5, 10; the unknown in any of four places | same, typed |
| `g2TablesMultiply` | 1-5 times 2, 5 or 10, with an array | tables 2, 4, 5, 10 times 0-10, both orders (up to 10 x 10 = 100) | same, typed |
| `g2TablesDivide` | by 2, 5, 10, quotient 1-5, with an array | by 2, 4, 5, 10, quotient 1-10 | also `0 / 5`, typed |
| `g2TablesSkip` | tables 2, 5, 10 from the table number, one blank after the first | tables 2, 4, 5, 10 from any start, one blank anywhere | same, typed |

Division by 0 never appears. Products in B05-B07 stay at 50 or less; the tables unit reaches 100 (10 x 10).

## Decisions (not verified against a curriculum)

- Reading order: `3 x 4` means 3 groups (rows, jumps) of 4. Picture questions state the order on screen; typed sentences accept both orders because the values are equal; a choice question never offers the swapped sentence as a wrong option.
- No remainders in Grade 2 division (default of the task). Every dividend is a product of two whole numbers.
- Fact families need two different factors, so each family has four members.
- Story nouns are plural nouns without adjectives or pronouns, so Hebrew gender agreement is never needed.
- The Grade 4 multiplication-tables engine was not reused (reasons in B08 above); the new engine follows the Grade 1 pattern.

## Files

- Engine and UI: `src/grade2/b/` (`mult.ts`, `div.ts`, `tables.ts`, `sentence.ts`, `common.ts`, `types.ts`, `lessons.ts`, `registry.ts`, `routes.tsx`, `QuestionView.tsx`, `Grade2bHubPage.tsx`, `Grade2bActivityPage.tsx`, `Grade2bLessonPage.tsx`, `visuals/Pictures.tsx`, `grade2b.css`).
- Copy: `src/i18n/locales/{he,en}/fragments/grade2b.{common,mult,div,tables}.json` (identical keys, checked by `registry.test.ts`).
- Tests: `src/grade2/b/__tests__/` (41 tests), e2e `e2e/grade2b.spec.ts` (20 tests, primary build).
- Shared files touched (one-line additive spreads): `src/data/topics.ts`, `src/training/registry.ts`, `src/routes/primaryRoutes.tsx`, `src/pages/topicMotifs.tsx`.
