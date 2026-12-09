# Directed-number word problems (debt, balance, profit, scores) - coverage

Closes the "word problems with directed numbers" gap found in the textbook audits of chapters 7-9 and 11-13 (Hebrew Grade 7, part A).
Source pages read: add/sub book pp.69-74 (ex.24-26, 39-42), p.78 (opening task), p.86-87 (Omri's account, ex.31-33), p.95-96 (ex.25-27);
mult/div book p.123 (ex.6-7), p.136-137 (ex.54-56); order-of-operations book pp.147-150 (ex.11-20, 24).

## Where it lives

No new routes or game ids. 21 families are added to five existing units, so they also appear in the two mixed reviews
(`add-sub-review`, `mul-div-review`), which build every question through the unit that owns it.
Code: `src/signedNumbers/units/debtStoryQuestions.ts` (all builders, family tables and the book exercise each is modelled on).
Copy: `signedFoundation.debtStories.*` in `locales/{he,en}/fragments/signedFoundation.debtStories.json`.
Two additive extras in shared code: `SignedQuestion.ledger` (a small table, drawn by `StoryLedgerTable`) and `ChoiceOption.tree` (an option drawn with a real fraction bar).

| Unit | Tier | Families | Book exercise |
|---|---|---|---|
| addition | basic | storyDebtChange | ch.7 ex.25 (Shaked, fridge), ch.9 ex.26 |
| addition | intermediate | storyExprSum, storyRunningBalance, storyPath | ch.7 ex.25-26, ch.8 Omri's account / ch.7 ex.40, ch.7 ex.26 and 41 |
| addition | advanced | storyBalanceDay, storyProfitTable, storyRunningBalance | ch.8 Omri, ch.7 ex.42 (Jonathan's two stalls) |
| subtraction | basic | storyHowMuchMore | ch.8 opening task (temperature, Ofir's balance) |
| subtraction | intermediate | storyCancelDebt, storyExprAbbrev, storyHowMuchMore | subtract a negative; ch.9 ex.26-27 |
| subtraction | advanced | storyExprAbbrev, storyFindEarlier, storyCancelDebt | ch.9 ex.26-27, ch.8 opening (reversed) |
| multiplication | basic | storyTranslate, storyRepeat | ch.11 ex.7(A) and 7(B) |
| multiplication | intermediate/advanced | storyRepeat, storyProductExpr | ch.11 ex.6-7 |
| division | basic | storyShare | ch.11 ex.42 |
| division | intermediate | storyAverage, storyCount | ch.11 ex.42-43 |
| division | advanced | storyCount, storyCreditPlan | ch.11 ex.54 (Adi's credit card) |
| precedence | basic/advanced | storyScore | ch.13 ex.16-19 (target board, quiz +5/-3/-1, olympiad) |
| precedence | intermediate | storyScoreExpr, storyBarPayment | ch.13 ex.19(A), ex.24 ((2000-400)/8) |
| precedence | advanced | storyRateStart, storyBarPayment (with a fee) | ch.13 ex.20 (thermometer) |

The sign model is stated in every prompt ("a debt is a negative number", "below sea level is a negative height"); numbers in the story are magnitudes
or explicitly signed values, so a student can only be right by building the model. Wrong answers carry a specific explanation
(sign lost, sizes added, subtraction read backwards, off-by-one month, bar covering only the last number, and so on).

## Verification

`src/signedNumbers/__tests__/debtStories.test.ts`:
- 1,500 seeds per family, unit and tier: `assertQuestionIsSound`, determinism, canonical answer graded correct, every trap graded wrong and mapped to its own message, exactly one trap per wrong option.
- An independent recomputation of every numeric family from only the displayed prompt values and table (exact rationals), and brute force for table questions (first debt day, lowest balance, which stall is better, no ties).
- Choice families: exactly one option models the story and equals the value (products, scores, bar payments with the real fraction tree).
- Copy: both languages have every key and placeholder, no unused keys, shekel word consistent per language, no thousands separators, no doubled signs after interpolation, no cross or division sign in the new text.
- Sessions of 20 cover every family of the tier; both reviews reach every story family; the timed challenge never draws them.
- Seeded shuffle only (the shared `shuffle`), never a random comparator.

`e2e/signedDebtStories.spec.ts`: eight families at 360 px and 1280 px (Hebrew RTL), table and fraction bar visible, no overflow, no raw keys; one English LTR check.

## Textbook notation versus the app (reported, existing copy not rewritten)

- The book writes multiplication with a dot and division with a colon. New story options and steps use the dot and the colon (`3 · (-12)`, `(-900) : 3`).
  Older families, the expression engine and the trees still draw the cross and the division sign. The fraction-bar options are drawn as real fractions.
- The book writes amounts as "1,500 ש״ח". The app's number parser reads `1,500` as 1.5, so story amounts are printed as 1500 on purpose.
  The Hebrew copy says ש״ח (book) while older balance prompts say "שקלים".
- The book says "מטבעות" (blue/red) for the coin model; the existing app copy says "אסימונים". Not changed.

## Not covered (honest gaps)

- BCE/CE timeline and the Israel relief map (explicitly out of scope).
- Book ex.24 (ch.13) is modelled as "which expression gives the monthly payment"; the book's wording of the question (remaining debt after a month) was only partly legible on the scan, so the family is a close variant, not a copy.
- Free-writing of the matching exercise (the book asks to "write an exercise"): the app offers a choice among four exercises, or the numeric result.
- Ch.8 ex.32-33 (thermometer chain, Nofar's arrows), ch.11 ex.55 (rope game) and ch.13 ex.11-15 (shop purchases, ship depth, sequence) are not modelled; ex.13 and 15 are close to existing precedence families.
- No new lesson step was added; the families rely on the existing lessons.
- `rulesVersion` of the five units was left at 1 (their existing tests assert it).
