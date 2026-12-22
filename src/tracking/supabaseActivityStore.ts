import { supabase } from '../lib/supabase';
import type { ActivityMistake, GameSession } from '../types/activity';
import { rowIsForChild } from './sessionChild';

interface GameSessionRow {
  id: string;
  user_id: string;
  game_id: string;
  started_at: string;
  completed_at: string | null;
  questions_count: number;
  correct_count: number;
  mistakes: ActivityMistake[];
  /** The child profile (null = the first child); absent before migration 0004. */
  child_id?: string | null;
}

function fromRow(row: GameSessionRow): GameSession {
  return {
    id: row.id,
    userId: row.user_id,
    gameId: row.game_id,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    questionsCount: row.questions_count,
    correctCount: row.correct_count,
    mistakes: row.mistakes,
  };
}

export async function startSupabaseSession(gameId: string, userId: string, childId: string | null = null): Promise<GameSession | null> {
  if (!supabase) return null;
  // The first child writes no child_id (NULL), exactly as before child profiles.
  const row = { game_id: gameId, user_id: userId, started_at: new Date().toISOString(), ...(childId ? { child_id: childId } : {}) };
  const { data, error } = await supabase
    .from('game_sessions')
    .insert(row)
    .select()
    .single();
  if (error || !data) return null;
  return fromRow(data);
}

export async function completeSupabaseSession(
  sessionId: string,
  result: { questionsCount: number; correctCount: number; mistakes: ActivityMistake[] },
): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('game_sessions')
    .update({
      completed_at: new Date().toISOString(),
      questions_count: result.questionsCount,
      correct_count: result.correctCount,
      mistakes: result.mistakes,
    })
    .eq('id', sessionId);
}

export async function getSupabaseActivityHistory(userId: string, childId: string | null = null): Promise<GameSession[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('game_sessions')
    .select()
    .eq('user_id', userId)
    .not('completed_at', 'is', null)
    .order('completed_at', { ascending: false });
  if (error || !data) return [];
  // Filtered here rather than in the query, so it also works before the child_id column exists.
  return (data as GameSessionRow[]).filter((row) => rowIsForChild(row, childId)).map(fromRow);
}
