import type { ReactNode } from 'react';
import { Geo4QuestionView } from '../components/geometry4/Geo4QuestionView';
import { Grade1QuestionView } from '../components/grade1/Grade1QuestionView';
import { arithmeticFluencyActivities } from '../data/games/arithmeticFluencyData';
import { fractionsPart1TrainingActivities } from '../data/games/fractionsPart1Training';
import { G1Scene } from '../grade1/Grade1Pages';
import { grade1A01A03Activities } from '../grade1/activities';
import { grade1A04A07Activities } from '../grade1/a04a07/registry';
import { grade1LateActivities } from '../grade1Late/registry';
import { Grade1LateQuestionView } from '../grade1Late/QuestionView';
import { FractionTrainingScene } from '../pages/FractionsPart1ActivityPage';
import type { TrainingQuestionRenderProps } from '../training/components/TrainingPlayScreen';

/**
 * How a question of a training activity is drawn inside the mixed exam.
 *
 * The training engine generates questions per activity independently of any screen (`generateQuestions`) and
 * grades them with `question.grade` / the answer string, so the exam reuses both untouched. What differs per
 * activity is only the *presentation*, which today lives in each activity page. These are the very same views
 * those pages render (exported, not copied), so fractions, geometry and the special inputs are the real ones.
 *
 * `kind: 'plain'` is the engine's default layout (prompt + answer buttons), drawn by the exam itself.
 */
export type ExamScene =
  | { kind: 'plain'; promptKey: string }
  | { kind: 'custom'; promptKey: string; render: Render };

type RenderProps = TrainingQuestionRenderProps<unknown>;
type Render = (props: RenderProps) => ReactNode;

const renderGeo4 = Geo4QuestionView as unknown as Render;
const renderG1A04 = Grade1QuestionView as unknown as Render;
const renderG1Late = Grade1LateQuestionView as unknown as Render;
const renderG1A01: Render = (props) => <G1Scene context={props as never} />;

function ids(list: readonly { id: string }[]): Set<string> {
  return new Set(list.map((activity) => activity.id));
}

/**
 * Grade 1 (src/grade1/books), 2, 3, 5 and 6 modules (src/grade{1,2,3,5,6}/<module>/) are discovered by convention, so a new
 * module appears in the exam without editing this file. A module needs only:
 *  - `registry.ts` exporting its training activities as an array whose export name ends in `Activities`
 *    (each with `id` and `i18nPrefix`; the prompt is `<i18nPrefix>.prompt`), and
 *  - `QuestionView.tsx` exporting its question view as a function whose name ends in `QuestionView`
 *    (the same view its activity page passes to `TrainingActivityScreen`).
 */
const registryModules = import.meta.glob('../grade{1,2,3,5,6}/*/registry.ts', { eager: true }) as Record<string, Record<string, unknown>>;
const viewModules = import.meta.glob('../grade{1,2,3,5,6}/*/QuestionView.tsx', { eager: true }) as Record<string, Record<string, unknown>>;

const MODULE_PREFIXES = new Map<string, string>();
const MODULE_RENDERS = new Map<string, Render>();
for (const [registryPath, registry] of Object.entries(registryModules)) {
  const view = viewModules[registryPath.replace(/registry\.ts$/, 'QuestionView.tsx')];
  const viewName = view ? Object.keys(view).find((name) => name.endsWith('QuestionView')) : undefined;
  if (!view || !viewName) continue;
  const render = view[viewName] as Render;
  for (const [name, value] of Object.entries(registry)) {
    if (!name.endsWith('Activities') || !Array.isArray(value)) continue;
    for (const activity of value as { id: string; i18nPrefix: string }[]) {
      MODULE_PREFIXES.set(activity.id, activity.i18nPrefix);
      MODULE_RENDERS.set(activity.id, render);
    }
  }
}

const FRACTION_IDS = ids(fractionsPart1TrainingActivities);
const G1A01_IDS = ids(grade1A01A03Activities);
const G1A04_IDS = ids(grade1A04A07Activities);
const G1LATE_IDS = ids(grade1LateActivities);
const ARITHMETIC_IDS = ids(arithmeticFluencyActivities);

/** Activities that run on the engine's default layout and have no scene of their own. */
const PLAIN_PROMPTS: Record<string, string> = {
  multiplicationTables: 'multiplicationTables.prompt',
  basketballMonkey: 'basketballMonkey.prompt',
};

/**
 * The scene of a training activity, or undefined when it cannot be embedded in a mixed exam (the composer then
 * never offers it, see `examCatalog`).
 *
 * Grade 2 fluency skills are played in two monkey games (balloons, court). The balloon scene animates the shot
 * and reveals the right balloon by itself, which cannot be held back in a feedback-at-the-end exam, so in the
 * exam those skills use the plain layout; the question and its checking are the same.
 */
export function getExamScene(activityId: string): ExamScene | undefined {
  if (PLAIN_PROMPTS[activityId]) return { kind: 'plain', promptKey: PLAIN_PROMPTS[activityId] };
  if (ARITHMETIC_IDS.has(activityId)) return { kind: 'plain', promptKey: `arithmeticFluency.skills.${activityId}.prompt` };
  if (FRACTION_IDS.has(activityId)) {
    return {
      kind: 'custom',
      promptKey: `fractionsPart1.activities.${activityId}.prompt`,
      render: (props) => <FractionTrainingScene activityId={activityId as never} context={props as never} />,
    };
  }
  if (G1A01_IDS.has(activityId)) return { kind: 'custom', promptKey: `g1a.activities.${activityId}.prompt`, render: renderG1A01 };
  if (G1A04_IDS.has(activityId)) return { kind: 'custom', promptKey: `${activityPrefix(activityId)}.prompt`, render: renderG1A04 };
  if (G1LATE_IDS.has(activityId)) return { kind: 'custom', promptKey: `${activityPrefix(activityId)}.prompt`, render: renderG1Late };
  const moduleRender = MODULE_RENDERS.get(activityId);
  if (moduleRender) return { kind: 'custom', promptKey: `${MODULE_PREFIXES.get(activityId)}.prompt`, render: moduleRender };
  if (activityId.startsWith('geo4')) return { kind: 'custom', promptKey: 'geometry4.common.practicePrompt', render: renderGeo4 };
  return undefined;
}

const PREFIXES = new Map<string, string>(
  [...grade1A04A07Activities, ...grade1LateActivities].map((activity) => [activity.id, activity.i18nPrefix]),
);

function activityPrefix(activityId: string): string {
  return PREFIXES.get(activityId) ?? activityId;
}
