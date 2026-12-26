import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTIVE_CHILD_KEY_PREFIX, MAIN_CHILD_ID } from '../../profile/childProfiles';
import { rowIsForChild, sessionChildId } from '../sessionChild';

const rows = vi.hoisted(() => ({ data: [] as Record<string, unknown>[], inserted: [] as Record<string, unknown>[] }));

vi.mock('../../lib/supabase', () => {
  const query = {
    select: () => query,
    eq: () => query,
    not: () => query,
    order: () => query,
    limit: () => query,
    single: () => Promise.resolve({ data: { ...rows.inserted[rows.inserted.length - 1], id: 'new' }, error: null }),
    then: (resolve: (value: unknown) => void) => resolve({ data: rows.data, error: null }),
  };
  return {
    supabase: {
      from: () => ({
        ...query,
        insert: (row: Record<string, unknown>) => {
          rows.inserted.push(row);
          return { ...query, then: (resolve: (value: unknown) => void) => resolve({ error: null }) };
        },
      }),
    },
  };
});

import { getActivityHistory, startGameSession } from '../activityTracker';

const session = (id: string, child?: string | null) => ({
  id,
  user_id: 'u1',
  game_id: 'basketballMonkey',
  started_at: '2026-12-20T10:00:00Z',
  completed_at: '2026-12-20T10:05:00Z',
  questions_count: 10,
  correct_count: 8,
  mistakes: [],
  ...(child === undefined ? {} : { child_id: child }),
});

beforeEach(() => {
  localStorage.clear();
  rows.data = [];
  rows.inserted = [];
});

describe('sessions are kept per child', () => {
  it('the first child (and no choice yet) has no child id; another child has its own', () => {
    expect(sessionChildId('u1')).toBeNull();
    localStorage.setItem(`${ACTIVE_CHILD_KEY_PREFIX}u1`, MAIN_CHILD_ID);
    expect(sessionChildId('u1')).toBeNull();
    localStorage.setItem(`${ACTIVE_CHILD_KEY_PREFIX}u1`, 'k1');
    expect(sessionChildId('u1')).toBe('k1');
  });

  it('rows without the column, or with NULL, belong to the first child', () => {
    expect(rowIsForChild({}, null)).toBe(true);
    expect(rowIsForChild({ child_id: null }, null)).toBe(true);
    expect(rowIsForChild({ child_id: 'k1' }, null)).toBe(false);
    expect(rowIsForChild({ child_id: 'k1' }, 'k1')).toBe(true);
    expect(rowIsForChild({}, 'k1')).toBe(false);
  });

  it("records the active child's id, and the history shows only that child's sessions", async () => {
    rows.data = [session('old'), session('first', null), session('dani', 'k1')];
    // first child: no child_id written; sees the legacy and NULL rows
    await startGameSession('basketballMonkey', 'u1');
    expect(rows.inserted[0]).not.toHaveProperty('child_id');
    expect((await getActivityHistory('u1')).map((s) => s.id)).toEqual(['old', 'first']);
    // second child
    localStorage.setItem(`${ACTIVE_CHILD_KEY_PREFIX}u1`, 'k1');
    await startGameSession('basketballMonkey', 'u1');
    expect(rows.inserted[1]).toMatchObject({ child_id: 'k1' });
    expect((await getActivityHistory('u1')).map((s) => s.id)).toEqual(['dani']);
  });
});
