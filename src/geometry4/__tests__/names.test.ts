import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { NAME_COUNT, pickName } from '../names';
import { createSeededRandom } from '../../utils/seededRandom';

describe('names in "X says…" questions', () => {
  it('has the same number of names in both languages, all different', async () => {
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      const names = Array.from({ length: NAME_COUNT }, (_, i) => t(`geometry4.names.n${i}`));
      expect(new Set(names).size).toBe(NAME_COUNT);
      expect(names.every((n) => !n.startsWith('geometry4.'))).toBe(true);
    }
  });

  it('uses every name over many questions', () => {
    const random = createSeededRandom(3);
    const seen = new Set(Array.from({ length: 200 }, () => pickName(random)));
    expect(seen.size).toBe(NAME_COUNT);
  });

  it('fills the name into the claim sentences in both languages (no leftover placeholder, no fixed name)', () => {
    for (const language of ['he', 'en'] as const) {
      const t = i18n.getFixedT(language);
      for (const key of ['geometry4.triangles.prompts.claim.right', 'geometry4.triangles.counter.rightScalene', 'geometry4.polygons.q.claim.n5']) {
        const text = t(key, { name: 'XYZ' });
        expect(text).toContain('XYZ');
        expect(text).not.toMatch(/{{|Noa|נועה/);
      }
    }
  });
});
