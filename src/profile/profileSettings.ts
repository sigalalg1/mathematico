import type { SupabaseClient, User } from '@supabase/supabase-js';

/**
 * User profile settings of the primary app (חשבוניקס).
 *
 * The signed-in user is also the practitioner (there are no child profiles), so
 * this is a small bag of personal preferences. Signed in: kept in the Supabase
 * auth user's `user_metadata` (no table, no schema change). Guest: kept in
 * localStorage on this device.
 *
 * To add a field later: add a key to `ProfileSettings`, a default, and an entry
 * in `PROFILE_FIELDS`. The profile screen renders from that list, so it needs
 * no redesign. Do not add a field before something uses it.
 */

export interface ProfileSettings {
  /** What the app calls the learner on screen. Empty string = not set. */
  nickname: string;
  /** Plays a short sound after each answer (primary app). Default on. */
  soundEnabled: boolean;
  /** Vibrates briefly after each answer, where the device supports it. Default on. */
  vibrationEnabled: boolean;
}

export type ProfileFieldKey = keyof ProfileSettings;

export const DEFAULT_PROFILE_SETTINGS: ProfileSettings = { nickname: '', soundEnabled: true, vibrationEnabled: true };

export const NICKNAME_MAX_LENGTH = 20;

export interface TextFieldDef {
  key: 'nickname';
  type: 'text';
  maxLength: number;
  /** i18n keys, all under `primary.profile.fields.<key>`. */
  labelKey: string;
  hintKey: string;
  placeholderKey: string;
  /** Short privacy note shown under the field. */
  privacyKey: string;
  sanitize: (raw: unknown) => string;
}

/** An on/off switch. Both feedback switches default to ON. */
export interface ToggleFieldDef {
  key: 'soundEnabled' | 'vibrationEnabled';
  type: 'toggle';
  /** i18n keys, under `primary.profile.fields.<key>`. */
  labelKey: string;
  hintKey: string;
  sanitize: (raw: unknown) => boolean;
}

export type ProfileFieldDef = TextFieldDef | ToggleFieldDef;

/** A stored toggle is only ever a real boolean; anything else (missing, corrupt) means the default: on. */
export function sanitizeToggle(raw: unknown): boolean {
  return typeof raw === 'boolean' ? raw : true;
}

/**
 * Makes a nickname safe to store and show: a string only, no markup characters,
 * no control characters, whitespace collapsed, trimmed, at most 20 characters.
 * It is always rendered as plain text by React; stripping `<` and `>` is an
 * extra guard, not the only one.
 */
export function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Count characters, not UTF-16 units, so a surrogate pair is never cut in half.
  return Array.from(cleaned).slice(0, NICKNAME_MAX_LENGTH).join('').trim();
}

export const PROFILE_FIELDS: readonly ProfileFieldDef[] = [
  {
    key: 'nickname',
    type: 'text',
    maxLength: NICKNAME_MAX_LENGTH,
    labelKey: 'primary.profile.fields.nickname.label',
    hintKey: 'primary.profile.fields.nickname.hint',
    placeholderKey: 'primary.profile.fields.nickname.placeholder',
    privacyKey: 'primary.profile.fields.nickname.privacy',
    sanitize: sanitizeNickname,
  } satisfies TextFieldDef,
  {
    key: 'soundEnabled',
    type: 'toggle',
    labelKey: 'primary.profile.fields.soundEnabled.label',
    hintKey: 'primary.profile.fields.soundEnabled.hint',
    sanitize: sanitizeToggle,
  } satisfies ToggleFieldDef,
  {
    key: 'vibrationEnabled',
    type: 'toggle',
    labelKey: 'primary.profile.fields.vibrationEnabled.label',
    hintKey: 'primary.profile.fields.vibrationEnabled.hint',
    sanitize: sanitizeToggle,
  } satisfies ToggleFieldDef,
];

/** Applies each field's sanitizer to whatever was read from storage or typed. */
export function normalizeProfileSettings(raw: unknown): ProfileSettings {
  const source = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result: ProfileSettings = { ...DEFAULT_PROFILE_SETTINGS };
  for (const field of PROFILE_FIELDS) {
    (result as unknown as Record<string, unknown>)[field.key] = field.sanitize(source[field.key]);
  }
  return result;
}

// ---------------------------------------------------------------- guest (device)

export const GUEST_PROFILE_STORAGE_KEY = 'mathematico-guest-profile';
export const PROFILE_CHANGED_EVENT = 'mathematico-profile-changed';

export function readGuestProfile(storage: Pick<Storage, 'getItem'> = localStorage): ProfileSettings {
  try {
    const stored = storage.getItem(GUEST_PROFILE_STORAGE_KEY);
    return stored ? normalizeProfileSettings(JSON.parse(stored)) : { ...DEFAULT_PROFILE_SETTINGS };
  } catch {
    // Blocked storage or corrupt JSON: behave as "no profile yet".
    return { ...DEFAULT_PROFILE_SETTINGS };
  }
}

/** Returns false when the device refused the write (private mode, quota). */
export function writeGuestProfile(settings: Partial<ProfileSettings>, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(GUEST_PROFILE_STORAGE_KEY, JSON.stringify(normalizeProfileSettings(settings)));
  } catch {
    return false;
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT));
  return true;
}

// ------------------------------------------------------- signed in (auth metadata)

/** Key inside `user_metadata`. Merged, never replacing other metadata (e.g. consent). */
export const USER_METADATA_KEY = 'profile_settings';

export function readUserProfile(user: Pick<User, 'user_metadata'> | null | undefined): ProfileSettings {
  return normalizeProfileSettings(user?.user_metadata?.[USER_METADATA_KEY]);
}

export type SaveProfileResult = { ok: true; settings: ProfileSettings } | { ok: false; error: 'unavailable' | 'failed' };

/**
 * Saves into the signed-in user's metadata. `supabase.auth.updateUser({ data })`
 * shallow-merges top-level metadata keys, so only `profile_settings` changes; we
 * merge into the existing settings object ourselves so later fields survive.
 */
export async function saveUserProfile(
  client: Pick<SupabaseClient, 'auth'> | null,
  user: Pick<User, 'user_metadata'>,
  patch: Partial<ProfileSettings>,
): Promise<SaveProfileResult> {
  if (!client) return { ok: false, error: 'unavailable' };
  const next = normalizeProfileSettings({ ...readUserProfile(user), ...patch });
  const existing = user.user_metadata?.[USER_METADATA_KEY];
  const base = existing !== null && typeof existing === 'object' ? (existing as Record<string, unknown>) : {};
  try {
    const { error } = await client.auth.updateUser({ data: { [USER_METADATA_KEY]: { ...base, ...next } } });
    if (error) return { ok: false, error: 'failed' };
  } catch {
    return { ok: false, error: 'failed' };
  }
  return { ok: true, settings: next };
}
