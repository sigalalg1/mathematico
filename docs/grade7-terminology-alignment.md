# Grade 7 terminology alignment

The Hebrew UI follows the Grade 7 textbook's words and notation. Display and copy only: keys, parsers, grading, routes and storage are unchanged.

## How operators work

- Internal text, parsers and tests keep `×` and `÷`.
- In Hebrew, `src/i18n/mathOps.ts` turns `×` into `·`, `÷` into `:` and `∠` into `∡` at render time (the `mathOps` i18next post-processor for Grade 7 key prefixes, `MathExpr`, `ExprView`, the keypads and the choice chips). A bracketed negative first factor loses its brackets.
- Dimension products (a × b × c in lengths, areas, volumes) keep `×`, as the book prints them. They are marked with `DIM_TIMES` (`×` followed by U+2062), which is stripped before display in both languages.
- English keeps `×`, `÷` and `∠`.

## Guard

`src/i18n/__tests__/hebrewTerminology.test.ts` fails if an old term returns to a Hebrew fragment. Its allowlist (`ALLOWED`) is the only place to record an exception, with a reason.

## Changes and exceptions

The full change list (old to new, where), what was left and what could not be confirmed is in the terminology-changes report that accompanied the commit.
