import { describe, expect, it } from 'vitest';
import { activityNameKey, isNamedActivity } from '../activityName';

// Like the primary build: the middle band's signed-numbers copy is not bundled.
const primaryI18n = { exists: (key: string | string[]) => !String(key).startsWith('signedFoundation') } as Parameters<typeof isNamedActivity>[1];

describe('activities the primary achievements can name', () => {
  it('finds the name key of a game and of a shared training activity', () => {
    expect(activityNameKey('numberLineSkills')).toBe('signedFoundation.numberLine.gameName');
    expect(activityNameKey('no-such-activity')).toBeNull();
  });

  it('leaves out a middle-band game whose copy the primary build does not have (no raw key on screen)', () => {
    expect(isNamedActivity('numberLineSkills', primaryI18n)).toBe(false);
    expect(isNamedActivity('no-such-activity', primaryI18n)).toBe(false);
  });

  it('keeps a primary activity', () => {
    expect(isNamedActivity('basketballMonkey', primaryI18n)).toBe(true);
  });
});
