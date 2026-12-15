# Grade 3 progress: C01, C02, C05, C06 (multiplication and division facts and rules)

Branch: `feature/grade3-b` (from `origin/main`). Local commit only. Scope: C01, C02, C05, C06. C03/C04/C07/C08/C09/C12 (place value, addition and subtraction), C10/C11/C13/C16 (distributive property, division by one digit, gematria, time) and the geometry rows are on other branches or out of scope.

Source: `docs/coverage/primary-coverage-audit.md` (C01 BASIC: Grade 4 tables; C02 NONE; C05 NONE, exists only with negatives in Grade 7; C06 NONE, the Grade 4 topic is hidden and empty) and `shvilim_topics_a_f.md`. No Grade 3 textbook was available: **every range below is a product choice, not a curriculum requirement**, and all four rows are marked "needs verification".

## Status per ID

| ID | Topic | Previous status | What was done | Evidence | Remaining gaps | Readiness (Grade 3) | Needs verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C01 | Multiplication table 1-10 and division facts | BASIC (Grade 4 tables drill only) | Topic `grade3Tables` (`/grade/3/multiplication-tables`): a 6-step lesson and five activities: multiplication facts (`g3TablesMultiply`), division facts (`g3TablesDivide`), x0 / x1 / 0 ÷ n / n ÷ 1 / n ÷ n rules (`g3ZeroOne`), fact families (`g3FactFamily`), the missing number (`g3MissingFactor`). | `src/grade3/b/tables.ts`, `tables.test.ts` (7), `flow.test.tsx`, e2e `e2e/grade3b.spec.ts` | No timed fluency drill (practice only, by design; the Grade 4 drill stays as is). No division with remainder here (see C06). The multiplication-meaning pictures live in Grade 2. | Ready for practice: yes. | Yes: the set and order of tables per level is not verified. |
| C02 | Divisibility signs for 2, 5, 10 | NONE | Topic `grade3Divisibility` (`/grade/3/divisibility-signs`): a 5-step lesson and four activities: divisible or not (`g3DivisYesNo`), pick the divisible number, or on hard the one that is not (`g3DivisPick`), the missing last digit (`g3DivisDigit`), explain by the last digit (`g3DivisReason`). | `src/grade3/b/divis.ts`, `divis.test.ts` (7) | Only 2, 5, 10 (as specified); no signs for 3, 4, 9 (later grades). No "both 2 and 5" activity beyond the last lesson step. | Ready for practice: yes. | Yes: number ranges (two-digit, three-digit, up to 9,999) are a product choice. |
| C05 | Order of operations on natural numbers | NONE (Grade 7 has it with negatives) | Topic `grade3OrderOfOperations` (`/grade/3/order-of-operations`): a 6-step lesson and three activities: work out the expression (`g3OrderValue`), which operation comes first (`g3OrderFirst`), the result of the first step (`g3OrderStep`). Built on `signedNumbers/exprTree` (print, evaluate, parse, tree walking); the step walker is new and lives in `order.ts`. | `src/grade3/b/order.ts`, `order.test.ts` (8) | Step-by-step is the lesson plus the first-step activity; a wrong answer's hint names the first operation (never the answer). No full multi-line "write your solution" input. No powers, no nested brackets. | Ready for practice: yes. | Yes: whether Grade 3 includes brackets and the 3-operation expressions is a product choice. |
| C06 | Division with remainder | NONE (Grade 4 topic `divisionWithRemainder` is hidden and empty; not touched) | Topic `grade3Remainder` (`/grade/3/division-with-remainder`): a 5-step lesson and four activities: groups and what is left (`g3RemMeaning`), quotient and remainder (`g3RemDivide`), the check by multiplication (`g3RemCheck`), word problems (`g3RemStory`, hard also "how many bags are needed"). | `src/grade3/b/remainder.ts`, `visuals/Visual.tsx` (remainder picture), `remainder.test.ts` (6) | The check is the form `divisor x quotient + remainder = dividend` only. No long-division layout (that is another row). | Ready for practice: yes. | Yes: the ranges and the notation `q R r` are product choices. |

## Topics, routes and activities

| Topic id | Route | Hebrew name | Activities (route = topic + `/` + id) |
| --- | --- | --- | --- |
| `grade3Tables` | `/grade/3/multiplication-tables` | לוח הכפל והחילוק | `g3TablesMultiply`, `g3TablesDivide`, `g3ZeroOne`, `g3FactFamily`, `g3MissingFactor`; lesson at `/lesson` |
| `grade3Divisibility` | `/grade/3/divisibility-signs` | סימני התחלקות | `g3DivisYesNo`, `g3DivisPick`, `g3DivisDigit`, `g3DivisReason`; lesson at `/lesson` |
| `grade3OrderOfOperations` | `/grade/3/order-of-operations` | סדר פעולות | `g3OrderValue`, `g3OrderFirst`, `g3OrderStep`; lesson at `/lesson` |
| `grade3Remainder` | `/grade/3/division-with-remainder` | חילוק עם שארית | `g3RemMeaning`, `g3RemDivide`, `g3RemCheck`, `g3RemStory`; lesson at `/lesson` |

The lessons are not activities (not in `TOPIC_GAMES`, so they are not licensed or counted in the topic picker); each topic page lists the lesson first. Each lesson is 5-6 steps of one picture or strip, one worked sentence and one short text, drawn with the same code as the practice.

## Levels, ranges, answer formats

Common: levels `basic / intermediate / hard`, default `basic`; question counts 5, 10, 20 (default 5); practice only (`supportsChallenge: false`); a wrong answer returns to the same question with a hint that never states the answer; exactly one right choice among distinct options (4 options; 2 for yes/no; 3 for "which first"). Choices on basic and intermediate; hard asks the child to type (except where noted).

Typed answers: whole numbers accept spaces, leading zeros and Arabic-Indic digits. Quotient and remainder are two boxes (submitted as `q R r`); the same text is the shown answer on the results screen. Divisibility digits typed on hard accept every digit that works.

| Activity | basic | intermediate | hard |
| --- | --- | --- | --- |
| `g3TablesMultiply` | tables 2, 3, 4, 5, 10 by 1-10, array drawn while product ≤ 50 | 2-10 by 2-10 | 0-10 by 0-10, typed |
| `g3TablesDivide` | divisor 2, 3, 4, 5, 10, quotient 1-10, array while ≤ 50 | divisor 2-10, quotient 1-10 | quotient 0-10, typed |
| `g3ZeroOne` | `n x 0`, `n x 1` (either order), n 2-20 | also `0 ÷ n`, `n ÷ 1`, n 2-100 | also `n ÷ n`, n 2-1,000, typed |
| `g3FactFamily` | `a x b = c` shown (2-5), choose a family equation, array | same, factors 2-10 | use `a x b = c` to solve `c ÷ a` (or the reverse), typed |
| `g3MissingFactor` | `a x ? = c`, `? x b = c`, array | also `c ÷ ? = b`, `c ÷ a = ?` | also `? ÷ a = b`, typed |
| `g3DivisYesNo` | two-digit numbers | three-digit | 1,000-9,999 |
| `g3DivisPick` | one of four is divisible | same, three-digit | 1,000-9,999, sometimes "which is NOT divisible" |
| `g3DivisDigit` | `4?` choose a digit that works | `34?` | `345?`, typed |
| `g3DivisReason` | choose the last-digit reason (wrong reasons are statements that are false for that number) | three-digit | 1,000-9,999 |
| `g3OrderValue` | `a + b x c`, `a x b - c`, `a - b x c`, `a x b + c`; values ≤ 100 | also `÷`, `a x b + c x d`, one pair of brackets; values ≤ 200 | three operations, brackets, `a ÷ b x c`; values ≤ 500; typed |
| `g3OrderFirst` | four numbers, three operations, no brackets, one forced first step | also `÷` | also one pair of brackets |
| `g3OrderStep` | the result of the forced first step, choose | with `÷` and brackets | typed |
| `g3RemMeaning` | picture: groups of 2-5, with a remainder; "how many full groups" or "how many left" | groups of 2-9, sometimes none left | groups of 2-10, typed |
| `g3RemDivide` | divisor 2-5, quotient 1-5, picture, choose `q R r` | divisor 2-9, quotient 2-9, sometimes `R 0` | divisor 2-10, dividend ≤ 100, two boxes |
| `g3RemCheck` | choose `d x q + r = n` (never with `R 0`; wrong options are false statements) | same, larger numbers | fill the missing quotient, remainder or dividend of the check, typed |
| `g3RemStory` | bags: full bags or what is left, picture | same, up to 90 | also "how many bags are needed" (round up), typed |

Grade 3 safety (enforced by tests, every step of every generated expression): whole numbers only, no negative value at any step, every division exact, no division by zero, every value within the level limit (100 / 200 / 500). Remainder is always smaller than the divisor.

## Decisions (not verified against a curriculum)

- Tables are a new Grade 3 configuration, not an edit of the Grade 4 drill (it fixes its factor lists, has no pictures, offers a timed challenge). Small pure helpers (`pickDistractors`, `shuffled`, `parseWholeNumber`) and the picture components are imported from `src/grade2/b`; nothing in Grade 2 or Grade 4 was edited.
- Notation: `17 ÷ 5 = 3 R 2` (R for remainder) in answers; the Hebrew words "מנה" and "שארית" label the two boxes.
- Order of operations: equal rank goes left to right; the first-step questions only use expressions whose first operation is forced (two equal-rank multiplications such as `a x b + c x d` appear in the value activity only); "which first" has 3 options (the neighbouring pairs).
- Divisibility reasons: a wrong reason is offered only when it is false for the shown number, so exactly one explanation is right.
- Word problems use the Grade 2 plural item nouns (no gender agreement) and bags.
- Hint text never contains the answer; the order-of-operations value hint names the first operation (a step, not the result).

## Files

- Engines and UI: `src/grade3/b/` (`tables.ts`, `divis.ts`, `order.ts`, `remainder.ts`, `common.ts`, `types.ts`, `lessons.ts`, `registry.ts`, `routes.tsx`, `QuestionView.tsx`, `Grade3bHubPage.tsx`, `Grade3bActivityPage.tsx`, `Grade3bLessonPage.tsx`, `visuals/Visual.tsx`, `grade3b.css`).
- Copy: `src/i18n/locales/{he,en}/fragments/grade3b.{common,tables,divis,order,rem}.json` (identical keys, checked by `registry.test.ts`).
- Tests: `src/grade3/b/__tests__/` (46 tests), e2e `e2e/grade3b.spec.ts` (primary build).
- Shared files touched (one-line additive): `src/data/topics.ts`, `src/training/registry.ts`, `src/routes/primaryRoutes.tsx`, `src/pages/topicMotifs.tsx`.
