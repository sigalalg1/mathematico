import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useAuth } from '../auth/useAuth';
import { supabase } from '../lib/supabase';
import {
  DEFAULT_PROFILE_SETTINGS,
  GUEST_PROFILE_STORAGE_KEY,
  PROFILE_CHANGED_EVENT,
  normalizeProfileSettings,
  readGuestProfile,
  readUserProfile,
  saveUserProfile,
  writeGuestProfile,
  type ProfileSettings,
  type SaveProfileResult,
} from './profileSettings';

function subscribeGuest(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === GUEST_PROFILE_STORAGE_KEY) onChange();
  };
  window.addEventListener(PROFILE_CHANGED_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(PROFILE_CHANGED_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

// useSyncExternalStore needs a stable snapshot: the raw stored string.
function guestSnapshot(): string {
  try {
    return localStorage.getItem(GUEST_PROFILE_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export interface UseProfileSettings {
  settings: ProfileSettings;
  /** The nickname, or '' when not set. */
  nickname: string;
  /** Saves the given fields (signed in: auth metadata, guest: this device). */
  save: (patch: Partial<ProfileSettings>) => Promise<SaveProfileResult>;
}

export function useProfileSettings(): UseProfileSettings {
  const { user } = useAuth();
  const guestRaw = useSyncExternalStore(subscribeGuest, guestSnapshot, () => '');

  const settings = useMemo(() => {
    if (user) return readUserProfile(user);
    if (!guestRaw) return { ...DEFAULT_PROFILE_SETTINGS };
    try {
      return normalizeProfileSettings(JSON.parse(guestRaw));
    } catch {
      return readGuestProfile();
    }
  }, [user, guestRaw]);

  const save = useCallback(
    async (patch: Partial<ProfileSettings>): Promise<SaveProfileResult> => {
      if (user) return saveUserProfile(supabase, user, patch);
      const next = normalizeProfileSettings({ ...readGuestProfile(), ...patch });
      return writeGuestProfile(next) ? { ok: true, settings: next } : { ok: false, error: 'failed' };
    },
    [user],
  );

  return { settings, nickname: settings.nickname, save };
}
