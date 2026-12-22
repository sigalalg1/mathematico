import { useEffect, useState } from 'react';
import { findGame } from '../data/games';
import { useAuth } from '../auth/useAuth';
import { useLocalProfileId } from '../profile/useChildProfiles';
import { getActivityHistory } from '../tracking/activityTracker';
import type { GameSession } from '../types/activity';

/**
 * The most recent *completed* session that still maps to a live activity.
 * Nothing here is invented: if the learner has no history, callers omit the
 * "continue training" block.
 */
export function useLastSession(): GameSession | null {
  const { user, isInitializing } = useAuth();
  const [session, setSession] = useState<GameSession | null>(null);
  // The active child: switching child reloads (sessions are kept per child).
  const profileId = useLocalProfileId();

  useEffect(() => {
    if (isInitializing) return;
    let cancelled = false;
    getActivityHistory(user?.id ?? null)
      .then((history) => {
        if (cancelled) return;
        setSession(history.find((entry) => findGame(entry.gameId)?.path) ?? null);
      })
      .catch(() => {
        // The home screen must render even if history is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, isInitializing, profileId]);

  return session;
}
