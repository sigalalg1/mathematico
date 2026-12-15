# Grade 2 progress: Shvilim book 8 (and book 7 extras) arithmetic gaps

Branch: `feature/grade2-book8` (from `origin/main`). Local commits only. Source: `shvilim-8-grade2-gap-map.md` (rows marked missing or partial) plus an extra scope from a book 7 summary. Ranges follow the book summary: tables 2, 4, 5, 10 (plus 0 and 1), products to 100, no remainders in the table work, numbers to 1,000, add/subtract to 100. **Everything is "needs verification"** except what the gap map states from the book pages. Out of scope by instruction: geometry and solids (chapter 3), pictograms and bar charts (1.13, 3.16), money (1.8, money parts of 3.11), free handwriting items.

New module: `src/grade2/book8/` with its own registry, routes, hub and activity pages, question view, drawings, copy fragments (`grade2book8.{common,mult,numbers,ops}.json`, he and en) and CSS. No lessons (not needed). Three new topics on the Grade 2 page, 25 activities, practice only (5/10/20 questions, basic / intermediate / hard, hard asks the child to type).

| Topic | Route | Activities |
| --- | --- | --- |
| `grade2Book8Mult` | `/grade/2/book8-mult` | `b8Terms`, `b8Template`, `b8Table`, `b8CompareMD`, `b8ZeroOne`, `b8Possible`, `b8FactMatch` |
| `grade2Book8Numbers` | `/grade/2/book8-numbers` | `b8DigitPuzzle`, `b8DigitCompare`, `b8NumberWords`, `b8NumberLine`, `b8Sequence`, `b8Board`, `b8Riddle` |
| `grade2Book8Ops` | `/grade/2/book8-ops` | `b8CompareAS`, `b8AddSubZero`, `b8ThreeTerms`, `b8MissingDigit`, `b8AddTable`, `b8Inequality`, `b8Shapes`, `b8Chain`, `b8Story`, `b8Inverse`, `b8Pyramid` |

## Gap map rows

| Id | Topic | Status | What was done / why not |
| --- | --- | --- | --- |
| 1.1 | Terms | done | `b8Terms`: name a number (factor/product basic; dividend/divisor/quotient intermediate), find the number by its name (hard, typed). Three different numbers per equation so each has one name. Whether the lessons use the terms was not checked. |
| 1.2 | Template | done | `b8Template`: containers / in each / in all drawn as a 3-row template; pick the equation that fits (basic), missing cell (intermediate), type a multiplication or a division of the template (hard). The four equations are accepted in any valid form. |
| 1.3 | Match, missing number, odd one out | partial | Fit and missing number done in `b8Template`. "What is unusual" not built. |
| 1.4 | Factor pair check | partial | `b8FactMatch` intermediate is true/false for a multiplication against a division. The "pair of factors for 12" check is not built. |
| 1.5 | Solve by the opposite operation | partial | `b8FactMatch` hard (write the matching multiplication) and `b8Template` hard. The explicit "write the matching equation then solve" step is not a separate activity. |
| 1.6 | Partial times table | done | `b8Table`: one row of the table with one hidden cell, a hidden factor header, or (hard) the hidden table number. Tables 2, 5, 10 basic; 0, 1, 4 from intermediate. |
| 1.7 | Multiples of 5 and 10 on the hundred board | skipped | Colouring and shared multiples need a drawing tool that is not built. `b8Board` covers a partial board only. |
| 1.8 | 5 and 10 coins | skipped | Money. |
| 1.9 | 10 x n is half or double of 5 x n, scales | skipped | Needs its own drawings; not reached. |
| 1.10 | Arrow loops | partial | `b8Chain` (intermediate and hard) includes x and : by 2, 5, 10. Loops that return to the start are not built. |
| 1.11 | Number line jumps with both equations | skipped | Jumps on a number line exist in `grade2b` (`g2MultJumps`); writing both equations from it is not built. |
| 1.12 | Word problems with the template | partial | `b8Story`: equal groups and equal sharing with plural nouns and containers. The "40 bottles in three ways" problem is not built. |
| 1.13 | Pictogram | skipped | Data topic, by instruction. |
| 1.14 | 0 and 1 | done | `b8ZeroOne`: n x 0, 0 x n, n x 1, 0 : n, n : 1, n : n; division by 0 never appears. "Mark exercises the line crosses" not built. |
| 1.15 | Multiples of 2 and 4, reverse sequences | skipped | Even numbers exist in `grade2/a`; the 4 = 2 x 2 link was not built. |
| 1.16 | Compare multiplication and division expressions | done | `b8CompareMD`: same factor, swapped factors, same dividend, and mixed expressions. Options `>`, `=`, `<` (the choice stays at all levels, no typed signs). |
| 1.17 | Use each number once | skipped | Multi-answer puzzle. |
| 1.18 | Shape puzzles | partial | `b8Shapes`: one answer per question (doubled shape, known shape, three equal shapes, sum and difference). The mobile drawing is not built. |
| 1.19 | Number puzzle 1..50 by multiples | done | `b8Riddle`: clues multiple of 2/4/5/10, greater than, less than; choose or type any number that fits. |
| 2.1 | Two-digit puzzles by digit clues | done | `b8DigitPuzzle` (one clue; two or three clues; typed any number that fits). |
| 2.2 | Missing digit in a comparison | done | `b8DigitCompare`: two-digit, three-digit, the hole in any place at hard; a leading hole never takes 0. Any satisfying digit is accepted when typed. |
| 2.3 | Number line placement | partial | `b8NumberLine`: which number the arrow shows, on segments of different scale (steps 5 to 100, within 1,000). Placing a given number and the whole tens around it are not built. |
| 2.4 | Sequences with equal jumps and the rule | done | `b8Sequence`: describe the rule (3 to 6, up or down), pick the sequence for a rule, type a missing term (jumps 3 to 6, 10, 20, 50, 100 up to 1,000). |
| 2.5 | Hundred board parts, upside down | done | `b8Board`: a 3 x 3 or 2 x 2 cut-out, normal or with 100 at the top. |
| 2.6 | Number names | partial | `b8NumberWords`: whole hundreds and whole tens up to 1,000, words to digits, digits to words, typed. Units (for example 437) are not built because of Hebrew number gender; needs a decision. |
| 2.7 | Previous and next, expanded form | built before | `grade2/a`. |
| 2.8 | Order 3-4 numbers | built before | `grade2/a`; the four-number case was not re-checked. |
| 2.9 | Ranges on the number line | skipped | Not reached. |
| 3.1 | Addition strategies | skipped | Jump decomposition drawing not built. |
| 3.2 | Add and subtract 0 | done | `b8AddSubZero` (including a missing 0). |
| 3.3 | Three-term expressions | done | `b8ThreeTerms`: left to right, middle and result stay in 0..100. |
| 3.4 | Coloured hundred board paths | skipped | Drawing tool not built. |
| 3.5 | Parity of sum and difference | built before | `grade2/a`. |
| 3.6 | Compare without computing | done | `b8CompareAS`: bigger addend, moving between addends, same minuend or subtrahend, both numbers changing equally, addition against subtraction. |
| 3.7 | Equations with an unknown, reversed form | skipped | The reversed form (50 = 11 + _) is not built. |
| 3.8 | Inequality with an unknown | done | `b8Inequality`: choose or type any number that makes it true; no negative results, nothing above 100. |
| 3.9 | Missing digits in columns | done | `b8MissingDigit`: addition without or with carrying, subtraction without or with regrouping. |
| 3.10 | Addition table | done | `b8AddTable`: missing cell or missing header. |
| 3.11 | Word problems | partial | `b8Story`: change, change unknown, difference, equal groups, one or two steps, gender-safe nouns (plural nouns, `בכל` + singular container, impersonal verbs). Age and money problems not built. |
| 3.12 | Choose the operation for a story | skipped | Not reached. |
| 3.13 | Which exercise does not belong | skipped | Not reached. |
| 3.14 | Sum pyramid | done | `b8Pyramid` (book 7 scope as well). |
| 3.15 | Shape and scale puzzles | partial | See 1.18; scales not built. |
| 3.16 | Charts | skipped | Data topic, by instruction. |
| 3.17 | Arrow chain | done | `b8Chain`: + - x : with small ranges, unknown at the end (basic) or anywhere (hard, solved backwards); one answer only. |
| 3.18 | Arithmetic sudoku | skipped | Multi-answer grid. |
| 3.19 | Self-check test | n/a | Maps to the existing exam practice. |

## Extra scope from book 7

| Item | Status | What was done |
| --- | --- | --- |
| 1 Sharing: groups and total, write both equations | partial | `b8Template` (containers / in each / total, the four equations). x1, : 1, a : a in `b8ZeroOne`. Totals reach 100 in the template (not capped at 50). |
| 2 Is equal sharing possible; remainder as "left over" | done | `b8Possible`: yes/no, how many in each part, how many are left over. Totals 11..50, divisors 2..10. Story wording (seeds, chicks) not used. |
| 3 Match a division to its multiplication, true/false | done | `b8FactMatch`. |
| 4 Division on a number line | existing | `g2DivGroup` and `g2MultJumps` in `grade2/b`. Nothing new. |
| 5 Skip counting, sequences by 10/20/50/100 | partial | `b8Sequence` (also 3, 4, 5, 6; 10 to 100 at hard). "Which sequence fits a division exercise" not built; skip counting by 2/3/4/5/10 exists in `g2TablesSkip`. |
| 6 Numbers to 200 and 1,000 | mostly existing | Previous, next, order, compare, place value and expanded form are in `grade2/a`. New: number names, number line reading, hundred board. |
| 7 Columns, inverse, word problems, symbols, pyramids | partial | Columns (with and without carrying) exist in `grade2/a`. New: missing digit (`b8MissingDigit`), add/subtract relation and checking subtraction by addition (`b8Inverse`), word problems (`b8Story`), symbols (`b8Shapes`), pyramids (`b8Pyramid`). Magic squares not built. |

## Decisions (not verified)

- Hard asks for a typed number (or a typed equation for `b8Template` and `b8FactMatch`). Where several numbers are right (inequalities, riddles, digit comparisons) any satisfying number is accepted; choice questions have exactly one right option.
- Comparison signs stay as three buttons at every level.
- Number names are limited to whole tens and hundreds, with Hebrew written as `{{h}} ו{{t}}` (for example ארבע מאות ושלושים). English follows the same pieces.
- Table questions show one row with a single hidden number, never several.
- No lessons; the topic pages list activities only.

## Files

- Engines: `src/grade2/book8/{mult,numbers,ops,extra,common,types,params}.ts`.
- UI: `QuestionView.tsx`, `Book8HubPage.tsx`, `Book8ActivityPage.tsx`, `routes.tsx`, `registry.ts`, `visuals/Book8Visuals.tsx`, `grade2book8.css` (reuses `../b/grade2b.css` for the shared question layout).
- Copy: `src/i18n/locales/{he,en}/fragments/grade2book8.{common,mult,numbers,ops}.json`.
- Tests: `src/grade2/book8/__tests__/` (`engines.test.ts` 47, `registry.test.ts` 8, `flow.test.tsx` 3), e2e `e2e/grade2book8.spec.ts`.
- Shared files touched (one-line additive): `src/data/topics.ts`, `src/training/registry.ts`, `src/routes/primaryRoutes.tsx`, `src/pages/topicMotifs.tsx`.
