import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

/**
 * Parent-facing "reset statistics". Clears practice results and achievements only.
 *
 * Cleared (statistics): guest activity history, local training results (these also hold
 * a signed-in child's results when the cloud save failed), the decimal mock-exam history
 * (guest and the signed-in user), and, when signed in, the user's rows in
 * training_sessions and game_sessions via the reset_my_statistics() RPC.
 *
 * Deliberately kept (preferences, not statistics): profile settings / nickname, sound,
 * saved exam lists, last topic choices, the personal practice level, the vocabulary
 * intro flag and the install-prompt dismissal.
 */

const LOCAL_STATISTICS_KEYS = ['mathematico-guest-activity', 'mathematico-training-results', 'mathematico-decimal-mockexam-guest'];
const USER_MOCK_EXAM_PREFIX = 'mathematico-decimal-mockexam-';

export type ResetOutcome =
  /** Everything requested was cleared. */
  | 'done'
  /** Local data is cleared but the account's cloud statistics could not be. */
  | 'localOnlyCloudFailed';

/** Removes every locally kept statistic; returns false if the browser refused. */
export function clearLocalStatistics(userId: string | null): boolean {
  const keys = userId ? [...LOCAL_STATISTICS_KEYS, `${USER_MOCK_EXAM_PREFIX}${userId}`] : LOCAL_STATISTICS_KEYS;
  let ok = true;
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch {
      ok = false;
    }
  }
  return ok;
}

export async function resetStatistics(
  userId: string | null,
  client: Pick<SupabaseClient, 'rpc'> | null = supabase,
): Promise<ResetOutcome> {
  clearLocalStatistics(userId);
  if (!userId) return 'done';
  if (!client) return 'localOnlyCloudFailed';
  try {
    const { error } = await client.rpc('reset_my_statistics');
    return error ? 'localOnlyCloudFailed' : 'done';
  } catch {
    return 'localOnlyCloudFailed';
  }
}
