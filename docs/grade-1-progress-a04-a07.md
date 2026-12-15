# Grade 1 progress: A04-A07 (KAN-10)

Branch: `feature/grade1-a04-a07` (from origin/main). PR: not opened (local commit only).
Scope: A04, A05, A06, A07 of the Grade 1 arithmetic task. A01-A03 and A08-A10 are on other branches.

| ID | Previous status | What was done | Evidence | Remaining gaps | Readiness |
|----|-----------------|---------------|----------|----------------|-----------|
| A04 numbers to 20 | none | New unit "Numbers to 20": quantity on ten-frames, number-line reading, after/before/between, missing number in a sequence, bigger/smaller, structure of 11-19 (a ten and ones). Levels: up to 10, 10 to 20, mixed. | `src/grade1/a04a07/numbersTo20.ts`; `__tests__/engines.test.ts` (ranges, picture = answer, neighbours, structure); e2e smoke | Counting objects in groups beyond ten-frames, writing numerals, ordinal numbers, counting in 2s/5s/10s (not in this row's scope text) | Grade 1 practice ready |
| A05 add/subtract to 20 | basic (Grade 2 `facts-to-20`) | New Grade 1 unit (the Grade 2 activity is untouched). Levels: within 10, second ten without crossing, crossing 10, doubles/halves/near doubles, mixed. Number-line questions (first hop to ten drawn; "which sum shows the hop") and a 3-step lesson page with number lines (add through 10, subtract through 10, doubles) leading to practice. | `addSubTo20.ts`, `lessonSteps.ts`, `Grade1Pages.tsx`; tests: level never leaks (crossing flag derived from operands), no negatives, lesson examples equal drawn hops | No make-ten/ten-frame strategy lesson, no "fact family" questions, no timed fluency (challenge disabled on purpose) | Grade 1 practice + lesson ready |
| A06 first compound exercises | none | New unit "Several steps": chains of 3 or 4 numbers with + and - read left to right, comparing an expression with a number (< = >), "which sum equals n". Built on `signedNumbers/exprTree` (nodes, exact evaluation, text), every partial result checked in 1..max, only + and -. | `firstCompound.ts`; tests parse the prompt back with `parseExpr` and compare to the answer; guard test rejects out-of-range/other ops | Missing term in a chain, brackets (not for Grade 1), expression vs expression comparison | Grade 1 practice ready |
| A07 word problems | none | New unit "Word problems": find the whole (join, two parts), rest after taking away, missing part (part-whole picture), missing change, missing start. 6 familiar objects drawn in code. Short sentences, nouns/verbs from per-object copy (he/en). Basic level always has a picture. Levels: to 10 with picture, to 20, missing. | `wordProblems.ts`, `Grade1Scenes.tsx`; tests: answer computed from the numbers in the sentence, picture counts equal sentence numbers, sentence length limits, placeholders resolve | Comparison ("how many more"), multi-step stories, pictures that ask the child to build the equation, audio reading of the sentence (young readers) | Grade 1 practice ready; reading load should be reviewed by a teacher |

## Decisions made (no questions asked, as instructed)
- Each ID is its own topic under Grade 1 (`/grade/1/numbers-to-20`, `/add-subtract-to-20` (lesson) + `/practice`, `/first-compound`, `/word-problems`), routed straight to a practice screen (A05: lesson first). No hub pages, so `TOPIC_GAMES` has no entries and licensing does not gate them (first level id is `basic`, the free id).
- Personal challenge (timer, records) is turned off: `supportsChallenge: false`. A six-year-old is not raced; no records are written.
- All questions are multiple choice (2 to 4 large tiles). The grader still accepts equivalent spellings (padding zeros, spaces, Arabic-Indic digits).
- Seeded randomness: a session seed is drawn once, everything else uses `createSeededRandom` and the seeded `shuffle`. Tests pin seeds.
- Feedback is drawn inside the question view (icon + text + colour) because the shared primary practice styles do not apply to custom question scenes. Shared practice screens were not changed.
- New CSS is one file (`src/components/grade1/Grade1Question.css`), all under `[data-band='primary']`; in a non-band build the unit works but is unstyled.
- Pictures are SVG drawn in code; no emoji, no bitmaps. The Mascot is used on the A05 lesson.
- `grades.test.ts`: the "empty grade" example changed from Grade 1 to Grade 5 (Grade 1 now has content). The other Grade 1 branches will make the same edit.
- Number-line labels are shown every 5 on the 0-20 line plus the numbers the question needs, so the picture does not give away answers.

## Tests
- Vitest: `src/grade1/a04a07/__tests__/` engines (56), copy (10), pages (8).
- Playwright (primary build): `e2e/grade1A04A07.spec.ts` (7): list on the start screen, a full practice per unit, lesson to practice, wrong-answer retry with keyboard.

## Shared files touched (additive)
`src/data/topics.ts` (one spread), `src/routes/primaryRoutes.tsx` (one import, one spread), `src/training/registry.ts` (one import, one spread), `src/pages/GradePage.tsx` (one import, one spread of topic glyphs), `src/data/__tests__/grades.test.ts`, `src/__tests__/routes.smoke.test.tsx` (empty-grade example Grade 1 -> Grade 5), `src/__tests__/brandShell.test.tsx` (start CTA now opens `/grade/1`).

## Gates
tsc -b, eslint ., full vitest (251 files, 5050 tests), build:primary and build all exit 0. Playwright primary smoke: 7 passed (run against a local preview of dist-primary on 4397). Screenshots (390x844 and 1280x800) were taken and reviewed.

## Not verified
- Not reviewed by a teacher; Hebrew wording is mine and short, but unreviewed.
- Screen reader behaviour was not tested manually; scene labels never state the answer.
