# Grade 2 progress: B11 (length) and B14 (time)

Branch: `feature/grade2-c` (from `origin/main`). Local commits only; nothing pushed.
Scope: only B11 and B14. B01-B10 and B12-B15 are on other branches.

Sources: `docs/coverage/primary-coverage-audit.md` rows B11 (length, NONE) and B14 (time measurement, NONE), `shvilim_topics_a_f.md` rows B11 and B14 (both "not yet checked"). **The owner has no source material for Grade 2 measures. Every range, template, unit choice and wording below is a product choice, not a book requirement. B11 and B14 are both flagged: needs verification.**

## Status per ID

| ID | Topic | Previous status | What was done | Evidence | Remaining gaps | Readiness (Grade 2) | Needs verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B11 | Length | NONE | Topic `grade2Length` (`/grade/2/length`), four practice activities, three levels each: compare lengths (`grade2LengthCompare`), measure with a ruler drawn in SVG (`grade2LengthRuler`), cm or metre and estimate (`grade2LengthUnit`), add and subtract lengths in one unit (`grade2LengthAddSub`). | `src/grade2/measures/length.ts`, `visuals/LengthVisuals.tsx`, tests `__tests__/length.test.ts`, `registry.test.ts`, `flow.test.tsx`, e2e `e2e/grade2Measures.spec.ts` | Ruler always starts at 0 (no object starting at another mark). No measuring with a ruler in hand-drawn context, no drawing a line of a given length, no mixed units (cm and m in one sum), no other units (dm, km, mm). Metre to cm conversion only as whole metres 1-3 and only on hard. | Usable for practice; scope not verified against the Grade 2 book. Do not mark complete. | YES |
| B14 | Time measurement | NONE | Topic `grade2Time` (`/grade/2/time`), four practice activities, three levels each: read an analogue clock (`grade2ClockRead`), match a written time to the clock (`grade2ClockMatch`), elapsed time (`grade2Elapsed`), days of the week, months and calendar (`grade2Calendar`). | `src/grade2/measures/time.ts`, `visuals/ClockFace.tsx`, `visuals/TimeVisuals.tsx`, tests `time.test.ts`, `flow.test.tsx` (hands drawn from the answer's time), e2e | No setting the hands, no 24-hour clock, no "quarter to / ten past" word forms (only digital `H:MM`), no am/pm, no elapsed time across the hour on hard, no duration units conversion (hour = 60 minutes is used implicitly only), no Hebrew-calendar months, no "which date" problems beyond reading one marked date. | Usable for practice; scope not verified. | YES |

## Skills, ranges, level choice, answer format (all product choices)

Common: three levels `basic / intermediate / hard` (default `basic`, chosen on the setup screen), question counts 5/10/20 (default 5), practice only (`supportsChallenge: false`, no records, `recordLink.ts` untouched). A wrong answer returns to the same question with a short hint that never states the answer. One right answer per question; all options distinct. Typed answers accept spaces, leading zeros and Arabic-Indic digits and reject text, decimals and empty input.

### B11 length

| Activity | basic | intermediate | hard | Answer |
| --- | --- | --- | --- | --- |
| Compare (`grade2LengthCompare`) | 2 bars, lengths 3-12 cm at least 3 apart; which is longer or shorter | 3 bars, 3-16 cm at least 2 apart; longest or shortest | 2 bars on a one-square-per-cm grid, 4-15 cm; "how many cm longer" | choose a name, or a number (4 choices) |
| Ruler (`grade2LengthRuler`) | ruler 0-10, object 2-9 cm, a label at every cm | ruler 0-15, object 3-15 cm, a label at every cm | ruler 0-25, object 6-24 cm, labels every 5 and a tick per cm | choose 1 of 4, typed on hard |
| Unit (`grade2LengthUnit`) | cm or metre for 13 familiar things | adds "about how long is it" (4 sizes) | adds estimate-heavy mix and "how many cm in 1-3 m" | choose |
| Add and subtract (`grade2LengthAddSub`) | cm, totals up to 20: put together, cut off | up to 50, adds "how much longer" | up to 100 cm, or up to 20 m (40 percent), adds "how much is missing" (`a + ? = c`) | choose, typed on hard |

Notes: the ruler is an SVG that starts at 0; the object lies along it from 0 and a dotted guide drops from its end to the ruler. The drawing uses `length`, `max` and `labelEvery` from the question payload, the same `length` that is the answer. The ruler, bars and bar-model are always left to right, also on the right-to-left page. Distractors are the likely slips: one more or less (counting the start mark), wrong unit, ten times too big, wrong operation. Hebrew word problems use masculine item names only so the sentences agree. Typical sizes (pencil 15 cm, door 2 m, bus 10 m, pool 25 m ...) are rounded product choices.

### B14 time

| Activity | basic | intermediate | hard | Answer |
| --- | --- | --- | --- | --- |
| Read the clock (`grade2ClockRead`) | o'clock and half past | adds quarters (:15, :45) | every 5 minutes | digital `H:MM`, 4 choices |
| Written time and clock (`grade2ClockMatch`) | same ranges | same | same | pick 1 of 4 clock faces |
| Elapsed (`grade2Elapsed`) | start on the hour, 2-4 whole hours later: "what time does it end" | start on the hour or half hour, 2-5 hours: end time, or "how many hours passed" between two clocks | within one hour, 5-30 minutes (never past the next full hour): end time or "how many minutes passed" | digital time or a number |
| Days, months, calendar (`grade2Calendar`) | which weekday is missing in a run of 3 (no wrap); "how many days in a week" (20 percent) | months in a run of 3; the day or month right after or before (wraps: after December comes January); "how many months in a year" | a month page (30 days): which weekday is a marked date; "n days/months after or before" (n 2-4, wraps) | choose |

Notes: the clock face is the Grade 1 geometry helper (`src/grade1Late/clock.ts`: `handAngles`, `polar`, `numeralPosition`, `formatClockTime`, `parseClockTime`, `swappedHands`) imported and not changed; the face itself and every range live in `src/grade2/measures/`. Hands are drawn from `handAngles({hour, minute})`, the same time as the answer, and the face is always left to right with 12 on top (`direction="ltr"`), also on an RTL page. The hour hand creeps between numbers. Distractors: next or previous hour, the minute-hand number read as minutes (3 read as :03), other minutes of the level, swapped hands. Week starts on Sunday (Israeli school week); months are the 12 Gregorian months (Hebrew-calendar months not covered). The calendar page is drawn from `firstDay`, `days` and `mark`; the answer is `weekdayOfDate(firstDay, mark)`. Hours elapsed are at least 2, so the Hebrew sentence never needs the singular.

## Product decisions

1. Two topics, eight activities, one engine file per topic (`length.ts`, `time.ts`) on the shared helpers of `common.ts` (which re-exports the Grade 1 distractor and parsing helpers; Grade 1 code is not edited).
2. New question view, pages, routes, registry and CSS under `src/grade2/measures/` (own `g2m-` classes, all under `[data-band='primary']`, existing tokens only, no new colours).
3. All new copy in `grade2Measures.{common,length,time}.json` for he and en (same keys), no Hebrew in code.
4. Practice only; first activity of a topic is free by position (licensing derives from `TOPIC_GAMES`, nothing special).
5. Skill ids for tracking: the activity ids (`grade2LengthCompare`, `grade2LengthRuler`, `grade2LengthUnit`, `grade2LengthAddSub`, `grade2ClockRead`, `grade2ClockMatch`, `grade2Elapsed`, `grade2Calendar`).

## Shared files touched (one-line additive)

- `src/data/topics.ts`: import, `...grade2MeasuresTopics`, `...grade2MeasuresTopicGames`
- `src/training/registry.ts`: import, `...grade2MeasuresActivities`
- `src/routes/primaryRoutes.tsx`: import, `...grade2MeasuresRoutes()`
- `src/pages/topicMotifs.tsx`: import, `...grade2MeasuresTopicMotifs`
- new: `e2e/grade2Measures.spec.ts`, `docs/grade-2-progress-measures.md`, 3 he and 3 en fragments. The topic picker catalog needed no mapping (it builds from `TOPIC_GAMES`).

## Tests and gates

See the final report of the branch for the last numbers. Unit tests: `length.test.ts`, `time.test.ts`, `registry.test.ts` (registration, licensing map, he/en parity and placeholders, every key a generated question uses exists in both languages, no Hebrew in code), `flow.test.tsx` (real routes, hands and ruler drawn from the answer, typed answer). Browser smoke `e2e/grade2Measures.spec.ts`: a full 5-question practice per activity, typed answers on the hard ruler, no horizontal scroll at 390px and at least 44px answer targets for basic and hard of every activity.

## Not verified / blocked

- The whole scope of B11 and B14 against the Grade 2 book (no source available).
- Hebrew wording was written for children but not reviewed by a teacher (for example the day names, "קוראים שעון", "מה הכי ארוך?").
- Screen reader behaviour (aria labels exist; not tested with one).
- Touch only verified through Playwright desktop Chromium at phone and desktop sizes.
