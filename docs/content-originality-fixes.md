# Content originality fixes

Follow-up to the content originality audit (2026-12-16). Rules: docs/content-originality-rules.md.

| Finding | Change | Files |
|---|---|---|
| M1 grade 5 fractions, dried-fruit boxes | New context: ingredient weights per baking tray or recipe (rice, flour, sugar, lentils). Keys `fruit.*` became `goods.*`. The "is it more than X kg" question became "is X kg enough" (answer is yes when the total is below the limit). Fallback is rice 2/5 x 3. | `src/grade5/fractions/words.ts`, `src/i18n/locales/{he,en}/fragments/grade5Fractions.words.json`, tests in `src/grade5/fractions/__tests__/{engines,registry}.test.ts` |
| M2 decimals lesson "line-up-the-points" | Example 3.68 + 0.27 = 3.95 instead of 1.46 + 0.39; new explanation wording; engine fallback 3.68 + 0.27. | `src/grade5/decimals/lessons.ts`, `addSub.ts`, `grade5Dec.addSub.json` (he, en), `__tests__/engines.test.ts` |
| M3 grade 5 numbers gameDescription and fallbacks | 7,060 x 100; 81,000 : 100; 500 x 60; 5,600 : 56 = 100; 2,480,000 - 130,000 x 5; 80,000 ? 20,000 ? 40,000; 41,306,520 ? 41,036,520. Fallbacks in order.ts and times10.ts use the new values; average.ts fallback uses target 7. | `grade5Numbers.json` (he, en), `src/grade5/numbers/{order,times10,average}.ts` |
| M4 Roman numerals and times | XVI = 16, 16 = XVI, VII + XIV, 07:25 to 10:12. | `grade5Numbers.json` (he, en) |
| M5 grade 2 number riddle | Range 1 to 60, multiples of 3, 4, 6, 7, 8, 9 combined with odd/even, last digit, greater/less than. Two new clue kinds (`odd`, `even`) and `endsIn`. Wording updated to 60. | `src/grade2/book8/numbers.ts`, `grade2book8.numbers.json` (he, en), engine test |
| M6 grade 2 packs template | Bags vocabulary: "number of bags / items per bag / all the items" and new explanations. | `grade2book8.common.json`, `grade2book8.mult.json` (he, en) |
| Low 2 code comments with book exercise numbers | Exercise numbers, page ranges and book names removed from comments in grade2/book8 and grade5; registry `source` strings are now generic; test titles no longer name books. | `src/grade2/book8/*.ts`, `src/grade5/**` |
| Low 5 decimals story jumpMore | Now two ropes of different length (no athletics context). | `grade5Dec.addSub.json` (he, en) |
| Low 7 pizzas shared among children | Now cakes. | `grade5Fractions.review.json` (he, en) |
| Low 9 generic basket sentence | Now a tray ("על המגש היו..."). | `grade2book8.ops.json` (he, en) |
| Low 4 (partly) museum, boxes of 84, 6 x 13 + 5 x 20 descriptions | Replaced because the code comments named them as book exercises. | `grade5Numbers.json` (he, en) |

## Not fixed
- Low 1 (grade 1 "ציור בקיצור", "דסקיות" in `grade1Books.build`): the files do not exist on main; they live only on the `feature/grade1-gaps` branch. Fix them there.
- Low 3 (mirrored formats in grade 2 book 8): format level only, standard arithmetic templates, left as the audit recommends.
- Low 4 (remaining unverified grade 5 numbers gameDescription items): no match was found in the books, so they stay until checked against book 12.
- Low 6 (percent bar and bottle motif): generic only.
- Low 8 (common Hebrew first names): chance overlap only.
