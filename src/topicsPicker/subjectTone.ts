import { locateActivity } from './catalog';

/**
 * Warm per-subject accents of the primary band's colourful notebook design
 * (docs/primary-design/design-system.md, "Subject tones"). The prototype names six tone sets; our real topics
 * (all grades) are mapped onto them by what the topic is about. The tone is only a `data-subject` attribute:
 * the colours live in `src/styles/primary-colorful.css` and fall back to a neutral teal without it.
 */
export const SUBJECT_TONES = ['numbers', 'fractions', 'geometry', 'multiply', 'time', 'data'] as const;
export type SubjectTone = (typeof SUBJECT_TONES)[number];

/** The tone used when nothing matches: the calm teal "numbers" set. */
export const DEFAULT_SUBJECT_TONE: SubjectTone = 'numbers';

/**
 * First matching rule wins, so the order matters ("times10" must read as multiplication before "time").
 */
const RULES: ReadonlyArray<readonly [SubjectTone, RegExp]> = [
  ['fractions', /fraction|decimal|percent/i],
  ['multiply', /mult|div|times|tables|product|factor|remainder|power|root|prime|distribut/i],
  ['geometry', /geometr|angle|triangle|quadrilateral|polygon|shape|perimeter|area|volume|cuboid|cube|symmetr|solid|coordinate|grid|protractor|congruen|rotation|g4g/i],
  ['time', /time|clock|calendar|money|measure|length|weight|capacity|temperature|hour/i],
  ['data', /data|graph|chart|probab|statist|pictogram|survey|average/i],
];

/** The subject tone of a topic id (never throws; unknown ids get the default tone). */
export function subjectToneForTopic(topicId: string | null | undefined): SubjectTone {
  if (!topicId) return DEFAULT_SUBJECT_TONE;
  for (const [tone, pattern] of RULES) {
    if (pattern.test(topicId)) return tone;
  }
  return DEFAULT_SUBJECT_TONE;
}

const activityCache = new Map<string, SubjectTone>();

/**
 * The subject tone of an activity (a game / training id of the practice catalog): the tone of its topic.
 * An id that is not in the catalog is read as if it were a topic id.
 */
export function subjectToneForActivity(activityId: string): SubjectTone {
  const cached = activityCache.get(activityId);
  if (cached) return cached;
  const located = locateActivity(activityId);
  const tone = subjectToneForTopic(located?.topicId ?? activityId);
  activityCache.set(activityId, tone);
  return tone;
}
