# G7A-10 Congruence and transformations: coverage

Branch `feature/g7a-10-congruence-transformations`, worktree `/Users/salgranaty/gitlab/mathematico-g7a-10`. Not pushed.

## Source

The textbook PDFs and the teacher guide were not available. Status: **source unavailable**. The scope follows the task spec only; exact chapter and page scope is **UNVERIFIED**. Practice examples are original.

## What was built

Four topics, each with a short interactive lesson (3 steps) and a practice activity, plus a mixed review. All practice has three tiers and 5/10/20 questions, no timed challenge.

| Topic | Lesson route | Practice route |
| --- | --- | --- |
| Congruent shapes | `/grade/7/geometry/congruent-shapes-lesson` | `congruent-shapes` |
| Translation | `translation-lesson` | `translation` |
| Reflection | `reflection-lesson` | `reflection` |
| Rotation | `rotation-lesson` | `rotation` |
| Mixed review | none | `congruence-transformations-review` |

Game ids: `congLesson`, `transCongruent`, `translationLesson`, `transTranslation`, `reflectionLesson`, `transReflection`, `rotationLesson`, `transRotation`, `transformReview`. Unit ids avoid the existing Grade 3 ids `rotation` and `translation`.

## Design decisions

- Rotations are quarter turns and half turns only, so every image is exact (no rounding).
- Mirror lines are horizontal, vertical, and the grid diagonals (including off-origin ones).
- Distance questions are axis-parallel, or ask for a squared distance.
- Motion model (`src/signedNumbers/transform/motionModel.ts`) is verified in tests from the definitions: inverses, composition, orientation, mirror and rotation-centre recovery, symmetry axes against an independent brute force, polyomino congruence against an independent implementation.
- Every generated question passes `assertQuestionIsSound`, a graded canonical answer, and a check that no trap answer is graded correct (about 5000 seeds per tier).
- Lessons use buttons (and undo/reset for translation) instead of free dragging.
- Hebrew copy isolates math runs left to right (`isolateRuns`, extended to `transUnit.` keys and the prime character).
- Shared files touched additively: `PlanePolygon.tint`, PlaneView label and tint, `PlaneView.css`, unit ids in `question.ts`, `games.ts`, `registry.ts`, `App.tsx`.

## Status

| Area | Status |
| --- | --- |
| Congruent shapes: matching, corresponding parts, congruence by motion | FULLY |
| Translation by vector, finding the vector, composition | FULLY |
| Reflection in axis-parallel and diagonal lines, finding the mirror, symmetry axes | FULLY |
| Rotation by 90/180/270 about a point, finding the centre | FULLY |
| Lessons with free dragging of figures | PARTIAL (buttons and steps only) |
| Rotations by 120 degrees and other non-grid angles | NOT COVERED |
| Drawing a partition or figure by the student | NOT COVERED (picking only) |
| Free-text justification | NOT COVERED |
| Textbook chapter and page scope | UNVERIFIED |

## Tests

- `src/signedNumbers/__tests__/transformModel.test.ts`, `transUnits.test.ts`
- `src/pages/__tests__/TransformUnitPages.test.tsx`
- `e2e/congruenceTransformations.spec.ts` (36 tests)
