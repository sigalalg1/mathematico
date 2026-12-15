# Grade 3 progress: C10, C11, C13, C16 (distributive property, division by one digit, gematria, time)

Branch: `feature/grade3-c`. Local commits only. Scope: C10, C11, C13, C16. C01-C09, C12 are on other Grade 3 branches; geometry (C14, C15, C17, C18) is out of scope.

Source: `docs/coverage/primary-coverage-audit.md` (C10, C11, C13, C16 all NONE) and `shvilim_topics_a_f.md` (status "not yet checked"). The owner has no Grade 3 textbook yet: **every range, template and word list below is a product choice, not a curriculum requirement**, and all four rows are marked "needs verification".

## Status per ID

| ID | Topic | Previous status | What was done | Evidence | Remaining gaps | Readiness (Grade 3) | Needs verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C10 | Distributive property (פילוג) | NONE | Topic `grade3Distributive` (`/grade/3/distributive`): a 4-step lesson and three activities: split and solve with typed products and total (`g3DistSteps`), the missing number in a split (`g3DistMissing`), choose the split that matches the rectangle (`g3DistChoose`). The area model is drawn from the same split data as every expression and answer. | `src/grade3/c/distributive.ts`, `visuals/Pictures.tsx` (`AreaModel`), tests `distributive.test.ts` (8), `flow.test.tsx`, e2e `e2e/grade3c.spec.ts` | No parentheses notation `7 x (10 + 4)`; no three-part splits; no word problems; the product stays under 500. | Ready for practice: yes. | Yes: the size of the numbers, whether the notation with parentheses is taught, and whether the split is always at the tens. |
| C11 | Division by a single digit (חילוק בחד-ספרתי) | NONE | Topic `grade3DivOneDigit` (`/grade/3/division-one-digit`): a 4-step lesson and four activities: divide in parts (partial quotients, `g3DivPartial`), the long-division layout filled in step by step (`g3DivLong`: quotient digit, product, difference for each step), type the whole quotient beside an empty long-division frame (`g3DivQuotient`), sharing and grouping stories (`g3DivStory`). **No remainders** (see decisions). | `division.ts`, `visuals/LongDivision.tsx`, `visuals/Pictures.tsx` (`BarSplit`), tests `division.test.ts` (9), flow and e2e | No remainder (a separate unit), no division by 10 or 100, no 4-digit dividends, no check-by-multiplication activity (it is a lesson step only). | Ready for practice: yes, exact divisions only. | Yes: layout conventions (bracket side, where the product is written, whether the remainder is introduced in Grade 3). |
| C13 | Gematria (גימטרייה) | NONE | Topic `grade3Gematria` (`/grade/3/gematria`): a 4-step lesson with the letter-value table and three activities: the value of a letter, or the letter for a value (`g3GemLetters`), the value of a word with a box per letter (`g3GemWord`), find the word with a given value (`g3GemFind`). | `gematria.ts`, `data/gematria.json`, tests `gematria.test.ts` (8), flow and e2e | The scope in Grade 3 is unknown (see decisions); no mispar katan, no thousands, no values of whole sentences, no teacher-supplied word lists. | Ready for practice: yes, as a product choice; may not match the real school unit. | **Yes, most uncertain unit of this part.** |
| C16 | Time measurement (מדידת זמן) | NONE | Topic `grade3Time` (`/grade/3/time`): a 3-step lesson and five activities: read an analogue clock (`g3ClockRead`), match a written time to a clock (`g3ClockMatch`), elapsed time (`g3Elapsed`), convert hours, minutes and days (`g3Convert`), a simple schedule (`g3Schedule`). | `time.ts`, `visuals/ClockFace.tsx`, `visuals/Pictures.tsx` (`ClockPair`, `Schedule`), tests `time.test.ts` (8), flow and e2e | No a.m./p.m. or 24-hour clock; no "quarter to / five past" wording; no seconds; no calendar (days, months were Grade 2, B14); no time zones. | Ready for practice: yes. | Yes: whether Grade 3 reads to the minute, the 12-hour convention, and the unit conversions. |

## Topics, routes and activities

| Topic id | Route | Hebrew name | Activities (route = topic + `/` + id) |
| --- | --- | --- | --- |
| `grade3Distributive` | `/grade/3/distributive` | פילוג | `g3DistSteps`, `g3DistMissing`, `g3DistChoose`; lesson at `/lesson` |
| `grade3DivOneDigit` | `/grade/3/division-one-digit` | חילוק בחד-ספרתי | `g3DivPartial`, `g3DivLong`, `g3DivQuotient`, `g3DivStory`; lesson at `/lesson` |
| `grade3Gematria` | `/grade/3/gematria` | גימטרייה | `g3GemLetters`, `g3GemWord`, `g3GemFind`; lesson at `/lesson` |
| `grade3Time` | `/grade/3/time` | זמן | `g3ClockRead`, `g3ClockMatch`, `g3Elapsed`, `g3Convert`, `g3Schedule`; lesson at `/lesson` |

15 activities in all. The lessons are not activities (not in `TOPIC_GAMES`, so they are not licensed or counted in the topic picker); the topic page lists the lesson first. A lesson is 3-4 steps of one picture, one worked sentence and one short sentence, drawn with the same code as the practice.

## Levels, ranges, answer formats

Common: levels `basic / intermediate / hard`, default `basic`; question counts 5, 10, 20 (default 5); practice only (`supportsChallenge: false`); a wrong answer returns to the same question with a hint that never states the answer. Three answer formats: choice (four distinct options, exactly one right), one number box, and several number boxes in a layout ("steps"; the submitted value is the boxes joined by commas, all boxes must be filled and every box must be right). Typed numbers accept spaces, leading zeros and Arabic-Indic digits (up to 4 digits).

| Activity | basic | intermediate | hard |
| --- | --- | --- | --- |
| `g3DistSteps` | `a x b`, a 2-5, b 11-19 split 10 + n; 3 boxes (two products, total) | a 2-9, b 12-29 split at the tens; the big factor is sometimes written first (`14 x 7`) | a 3-9, b 21-49; also 6-9 split as 5 + n |
| `g3DistMissing` | one missing product (`7 x 14 = 7 x 10 + ?`), a 2-5, b 11-19 | missing product, part (`7 x ?`) or whole factor | same, bigger numbers, and 5 + n splits |
| `g3DistChoose` | pick the split that matches an unlabelled rectangle, b 11-19 | b to 29 | b to 49, 5 + n splits |
| `g3DivPartial` | 2-digit dividend, divisor 2-5, split at the tens of the quotient: `72 / 3 = 60 / 3 + 12 / 3`; 3 boxes | divisor 2-9 | 3-digit dividend (100-999), 2-digit quotient |
| `g3DivLong` | 2-digit dividend, divisor 2-5, no carry (each dividend digit is one product); 6 boxes | divisor 2-9, a difference after step 1 | 3-digit dividend, 2-digit quotient: step 1 uses the first two digits |
| `g3DivQuotient` | typed quotient, 2-digit dividend, divisor 2-5 | divisor 2-9 | 3-digit dividend and quotient, a zero in the quotient about half the time |
| `g3DivStory` | choose, sharing or grouping, 2-digit dividend, divisor 2-5 | typed, divisor 2-9, 2-digit dividend | typed, 3-digit dividend |
| `g3GemLetters` | value of a letter with value up to 90 (choose) | all 22 letters, to 400 | also: which letter is worth N |
| `g3GemWord` | words of 2-3 letters, letters up to 90; a box per letter and the total | words of up to 3 letters (hundreds letters allowed); a box per letter and the total | words of up to 4 letters; only the total |
| `g3GemFind` | choose the word worth N among 4 words of different values, basic word set | up to 3 letters | up to 4 letters |
| `g3ClockRead` | clock face to 5 minutes, choose the digital time | to 5 minutes, type hour and minutes (two boxes) | to the minute, type hour and minutes |
| `g3ClockMatch` | digital time to quarters, choose the clock | to 5 minutes | to the minute |
| `g3Elapsed` | quarters of an hour; end time or minutes passed; choose | multiples of 5 minutes; end time, minutes, or hours and minutes; typed | any minute, durations up to 179 minutes, across the hour; typed |
| `g3Convert` | `h` to minutes and minutes to `h`, h 2-5 | minutes to hours and minutes (steps of 5), hours and minutes to minutes, hours (2-9) to minutes | any minutes 61-299, hours (2-5) and 1-59 minutes, days to hours and hours to days (2-4 days) |
| `g3Schedule` | one activity, start :00 or :30, 30/45/60 minutes, choose the end | two activities in a row (minutes multiple of 15..60), typed end | three activities in a row, typed end |

A typed time is two boxes (hour, minutes). The hour box accepts 12 or 0 for twelve o'clock and a 24-hour hour (15 for 3): the clock is 12-hour, so the hour is graded modulo 12. Plural units: prompts avoid "1 hours" by asking only for 2 or more hours/days.

## Decisions (not verified against a curriculum)

- **C10 notation and range.** The split is of the two-digit factor at the tens (14 = 10 + 4), with the one-digit factor kept whole; the hard level adds 6-9 as 5 + n (a common way to derive the 6, 7, 8, 9 tables). Products stay below 500. The area model is a proportional rectangle (a minimum width keeps a small part readable; the labels carry the true numbers), not a grid of unit squares.
- **C11 no remainder.** The remainder is treated as a separate unit (the existing Grade 4 "division with remainder" topic is hidden/empty and was not touched). All divisions here are exact, dividends stay below 1,000, divisors are 2-9. The layout writes the quotient above the dividend, a bracket after the divisor, the product under the last digit used and the difference below it, with the next digit brought down beside the difference (the common Israeli school layout, to be confirmed). Each step is three boxes (quotient digit, product, difference); the hard level uses a two-digit quotient so a layout stays at 6 boxes. The quotient with a zero digit (`618 / 3 = 206`) is only asked as a typed quotient, not in the step layout.
- **C13 gematria.** Standard values: א-ט = 1-9, י-צ = 10-90, ק ר ש ת = 100, 200, 300, 400. The five final letters take the value of their ordinary form (stated in the lesson) and **no word in the lists uses one**, so the table is all a child needs. The word list (`src/grade3/c/data/gematria.json`) holds 41 short familiar words of 2-5 letters, every value below 1,000; the level filters are derived (basic: letters worth under 100, at most 3 letters). Letters and words are subject matter held in the data file, not interface copy, so the code has no hard-coded Hebrew. The option layout is right-to-left Hebrew with the digits left-to-right. Whether Grade 3 meets gematria at all, which words, and the treatment of final letters must be confirmed with the book.
- **C16 clock and time.** The analogue clock is drawn by `src/grade3/c/visuals/ClockFace.tsx` from `handAngles` (imported from `src/grade1Late/clock.ts`, unchanged), so the hands and the answer come from one `{ hour, minute }`. Reading "to the minute" is the hard level only (so the product does not require it of every child). Times are on a 12-hour clock with no a.m./p.m.; schedules start in the morning hours (8-11) and may cross 12 to 1. A schedule chain shows only the first start and each length: the child adds them up. Conversions: 1 hour = 60 minutes, 1 day = 24 hours.
- The Grade 2 time engine (`src/grade2/measures/time.ts`) was used as a model only; ranges, templates and the typed formats are new. Clock distractors (hand swap, minute number read as minutes, neighbouring hours) follow the Grade 2 idea.
- Practice only, no timed challenge or records. No Grade 4 engine was edited; no remainder or existing division engine was imported.

## Files

- Engines (pure, seeded): `src/grade3/c/distributive.ts`, `division.ts`, `gematria.ts`, `time.ts`; shared helpers `common.ts`; model `types.ts`; lessons `lessons.ts`; registry `registry.ts`; routes `routes.tsx`.
- UI: `QuestionView.tsx`, `HubPage.tsx`, `ActivityPage.tsx`, `LessonPage.tsx`, `visuals/*`, `grade3c.css` (all rules under `[data-band='primary']`).
- Copy: `src/i18n/locales/{he,en}/fragments/grade3c.{common,distributive,division,gematria,time}.json`.
- Tests: `src/grade3/c/__tests__/*` (engines, registry and copy, flow) and `e2e/grade3c.spec.ts`.
- Shared files touched (one-line additive spreads/imports): `src/data/topics.ts`, `src/training/registry.ts`, `src/routes/primaryRoutes.tsx`, `src/pages/topicMotifs.tsx`.

## Open questions for the owner

1. Is gematria taught in Grade 3, and with which letters, words and final-letter rule?
2. Is the remainder part of the Grade 3 division unit (then a separate `grade3` remainder unit is needed)?
3. Does Grade 3 write the distributive property with parentheses, and does it split only at the tens?
4. Should the clock be read to the minute in Grade 3, and are a.m./p.m. or the 24-hour clock introduced?
