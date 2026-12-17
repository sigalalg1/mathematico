import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { findGame, gameNameKey, geometry4Games } from '../games';
import { getPickerTopics } from '../../topicsPicker/catalog';

describe('grade 4 geometry activity names', () => {
  it('findGame knows every geometry 4 activity, so recent-activity lists never show a raw id', () => {
    for (const game of geometry4Games) expect(findGame(game.id)).toBeDefined();
  });

  it('the practice activities are listed by their real unit names, not the generic "practice" label', async () => {
    await i18n.changeLanguage('he');
    const names = getPickerTopics(4)
      .filter((topic) => topic.id === 'geometry4')
      .flatMap((topic) => topic.activities.map((activity) => i18n.t(activity.nameKey)));
    expect(names.length).toBeGreaterThan(10);
    expect(new Set(names).size).toBe(names.length);
    expect(names).not.toContain('מתרגלים');
    expect(names).not.toContain('תרגול');
    for (const game of geometryPractice()) expect(i18n.t(gameNameKey(game))).not.toBe(gameNameKey(game));
  });
});

function geometryPractice() {
  return geometry4Games.filter((game) => game.displayNameKey);
}
