import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@supabase/supabase-js';
import {
  GUEST_PROFILE_STORAGE_KEY,
  NICKNAME_MAX_LENGTH,
  PROFILE_FIELDS,
  USER_METADATA_KEY,
  normalizeProfileSettings,
  readGuestProfile,
  readUserProfile,
  sanitizeNickname,
  saveUserProfile,
  writeGuestProfile,
} from '../profileSettings';

describe('sanitizeNickname', () => {
  it('trims, collapses whitespace and keeps ordinary Hebrew and Latin text', () => {
    expect(sanitizeNickname('  נועה   כהן  ')).toBe('נועה כהן');
    expect(sanitizeNickname('Noa')).toBe('Noa');
  });

  it('removes markup characters and control characters (text only)', () => {
    expect(sanitizeNickname('<img src=x o=1>')).toBe('img src=x o=1');
    expect(sanitizeNickname('a\u0000b‮c')).toBe('a b c');
    expect(sanitizeNickname('<b>נועה</b>')).not.toMatch(/[<>]/);
  });

  it('limits to 20 characters without splitting a surrogate pair', () => {
    expect(sanitizeNickname('א'.repeat(50))).toHaveLength(NICKNAME_MAX_LENGTH);
    const emoji = sanitizeNickname('😀'.repeat(30));
    expect(Array.from(emoji)).toHaveLength(NICKNAME_MAX_LENGTH);
    expect(emoji.endsWith('\ud83d')).toBe(false);
  });

  it('turns non-strings into an empty nickname', () => {
    expect(sanitizeNickname(undefined)).toBe('');
    expect(sanitizeNickname(42)).toBe('');
    expect(sanitizeNickname({ a: 1 })).toBe('');
  });
});

describe('profile fields', () => {
  it('lists the nickname field with copy keys under primary.profile', () => {
    expect(PROFILE_FIELDS.map((field) => field.key)).toEqual(['nickname']);
    for (const field of PROFILE_FIELDS) {
      for (const key of [field.labelKey, field.hintKey, field.placeholderKey, field.privacyKey]) {
        expect(key.startsWith('primary.profile.fields.')).toBe(true);
      }
    }
  });

  it('normalizes unknown shapes to defaults', () => {
    expect(normalizeProfileSettings(null)).toEqual({ nickname: '' });
    expect(normalizeProfileSettings({ nickname: ' x ', other: 1 })).toEqual({ nickname: 'x' });
  });
});

describe('guest profile (this device)', () => {
  beforeEach(() => localStorage.clear());

  it('starts empty, saves and reads back a sanitized nickname', () => {
    expect(readGuestProfile()).toEqual({ nickname: '' });
    expect(writeGuestProfile({ nickname: '  <i>נועה</i> ' })).toBe(true);
    expect(readGuestProfile()).toEqual({ nickname: 'i נועה /i' });
  });

  it('survives corrupt storage and blocked writes', () => {
    localStorage.setItem(GUEST_PROFILE_STORAGE_KEY, '{not json');
    expect(readGuestProfile()).toEqual({ nickname: '' });
    const blocked = { setItem: vi.fn(() => { throw new Error('quota'); }) };
    expect(writeGuestProfile({ nickname: 'x' }, blocked)).toBe(false);
  });
});

describe('signed-in profile (auth metadata)', () => {
  const user = { user_metadata: { consent_version: '1', [USER_METADATA_KEY]: { nickname: 'old', futureField: 'keep' } } } as unknown as User;

  it('reads the nickname from user_metadata', () => {
    expect(readUserProfile(user)).toEqual({ nickname: 'old' });
    expect(readUserProfile(null)).toEqual({ nickname: '' });
  });

  it('saves through supabase.auth.updateUser, merging with existing settings', async () => {
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const result = await saveUserProfile({ auth: { updateUser } } as never, user, { nickname: '  נועה  ' });
    expect(result).toEqual({ ok: true, settings: { nickname: 'נועה' } });
    expect(updateUser).toHaveBeenCalledWith({ data: { [USER_METADATA_KEY]: { nickname: 'נועה', futureField: 'keep' } } });
  });

  it('reports failure when supabase errors or throws, and when it is not configured', async () => {
    const failing = vi.fn().mockResolvedValue({ error: { message: 'boom' } });
    expect(await saveUserProfile({ auth: { updateUser: failing } } as never, user, { nickname: 'x' })).toEqual({ ok: false, error: 'failed' });
    const throwing = vi.fn().mockRejectedValue(new Error('network'));
    expect(await saveUserProfile({ auth: { updateUser: throwing } } as never, user, { nickname: 'x' })).toEqual({ ok: false, error: 'failed' });
    expect(await saveUserProfile(null, user, { nickname: 'x' })).toEqual({ ok: false, error: 'unavailable' });
  });
});
