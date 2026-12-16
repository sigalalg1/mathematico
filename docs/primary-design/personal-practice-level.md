# "האימון שלי": choosing a grade and a level

The third home card opens a small chooser (`PersonalChooser`): a grade (only grades that have exam content, today א׳–ה׳; ו׳ has none yet) and a level (קלה / בינונית / קשה). "Let's go" starts the usual 5 mixed questions at `/exam?start=personal&grade=N&level=L`.

- The choice is remembered per user (or per device for a guest) in localStorage (`mathematico-personal-practice:<user|guest>`). The card then starts in one tap with that grade and level, and its label says so. With no remembered choice the behaviour is the old one: grade from history, each activity at its default difficulty (no `level` in the URL).
- "Another one" on the summary repeats the same grade and level.

## Mapping a level onto an activity

Activities declare their own difficulty lists (`capabilities.difficulties`), always ordered easiest to hardest: 3 for almost all (`basic, intermediate, hard`; grade 4 geometry ends in `advanced`), 5 for `grade1AddSubTo20`. A level is therefore a position (`src/exam/practiceLevel.ts`):

`index = round(position * (n - 1) / 2)`, position 0/1/2 for easy/medium/hard. With n = 3 that is the three levels; n = 5 gives 1st, 3rd, 5th; n = 2 gives 1st, 2nd, 2nd; n = 1 always the single level; n = 0 the activity's default (unchanged).

Locked difficulties (the free plan only has `basic`) are never served: the nearest easier unlocked level is used, then the nearest harder. When that happens the exam page says so ("the level you picked is part of the full version, so this practice uses the basic level") and the chooser warns before starting.

## Honest limits

- Every activity in the exam catalogue today (grades 1-5) declares at least 3 levels, so no grade has a single-level activity; a unit test prints the count (0 per grade) and exercises the single-level path with synthetic activities.
- The level changes the difficulty id handed to `generateQuestions`; how different the questions look is up to each activity. On the free plan medium and hard fall back to basic everywhere, so the choice only matters with the full version.
- The practice is still not adaptive.
