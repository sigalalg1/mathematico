import { expect, it } from 'vitest';
import i18n from '../../i18n';
import { listExamActivities } from '../examCatalog';
import { getTrainingActivity } from '../../training/registry';
import { looksInternal, resolveReviewPrompt } from '../../components/primary/summaryReview';
import { promptMeta } from '../../training/promptMeta';

/** Grade 1 (a01-a03) scenes keep their sentence in the view itself (no promptKey in the payload); the review shows the full-question toggle for them. */
const KNOWN_UNRESOLVED = new Set(['g1Match', 'g1Sequence', 'g1NumberLine', 'g1Compare', 'g1Story', 'g1Parts', 'g1Family']);

it('every exam activity with an internal-looking prompt resolves to readable text in the review (he and en)', async () => {
  const unresolved = new Set<string>();
  for (const lang of ['he', 'en'] as const) {
    await i18n.changeLanguage(lang);
    for (const a of listExamActivities()) {
      const def = getTrainingActivity(a.id);
      if (!def) continue;
      for (const q of def.generateQuestions({ difficultyId: def.capabilities.defaultDifficultyId, count: 12 })) {
        if (!looksInternal(q.prompt)) continue;
        const r = resolveReviewPrompt({ prompt: q.prompt, ...promptMeta(q.payload) }, (k, p) => String(i18n.t(k, p as never)), (k) => i18n.exists(k));
        if (r === q.prompt || /i18n:/.test(r)) unresolved.add(a.id);
      }
    }
  }
  await i18n.changeLanguage('he');
  expect([...unresolved].filter((id) => !KNOWN_UNRESOLVED.has(id))).toEqual([]);
}, 60000);
