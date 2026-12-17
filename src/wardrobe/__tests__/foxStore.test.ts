import { beforeEach, describe, expect, it } from 'vitest';
import {
  COUNTED_SESSIONS_MAX,
  applyPractice,
  emptyFoxState,
  mergeFoxStates,
  normalizeFoxState,
  practicesToNext,
  readFox,
  recordPractice,
  updateFox,
} from '../foxStore';

beforeEach(() => localStorage.clear());

describe('qualifying practice', () => {
  it('counts a practice with at least 5 answered questions, once per session id', () => {
    const a = applyPractice(emptyFoxState(), 's1', 5);
    expect(a.counted).toBe(true);
    expect(a.state.count).toBe(1);
    expect(a.newlyUnlocked).toEqual(['soccer-ball']);
    expect(a.state.fresh).toEqual(['soccer-ball']);
    const again = applyPractice(a.state, 's1', 12);
    expect(again.counted).toBe(false);
    expect(again.state.count).toBe(1);
  });

  it('does not count under 5 answered, nor a missing session id', () => {
    expect(applyPractice(emptyFoxState(), 's1', 4).counted).toBe(false);
    expect(applyPractice(emptyFoxState(), 's1', 0).counted).toBe(false);
    expect(applyPractice(emptyFoxState(), '', 10).counted).toBe(false);
  });

  it('never touches the look or the chosen dance and never relocks', () => {
    const base = { ...emptyFoxState(), count: 2, unlocked: ['soccer-ball', 'basketball'], look: { hand: 'soccer-ball' }, dance: 'dance-clap' };
    const next = applyPractice(base, 's9', 6).state;
    expect(next.look).toEqual({ hand: 'soccer-ball' });
    expect(next.dance).toBe('dance-clap');
    expect(next.unlocked).toEqual(expect.arrayContaining(['soccer-ball', 'basketball', 'hair-bow']));
  });

  it('keeps the counted ids bounded', () => {
    let s = emptyFoxState();
    for (let i = 0; i < COUNTED_SESSIONS_MAX + 20; i++) s = applyPractice(s, `s${i}`, 5).state;
    expect(s.counted).toHaveLength(COUNTED_SESSIONS_MAX);
    expect(s.count).toBe(COUNTED_SESSIONS_MAX + 20);
  });

  it('reports the practices left to the next item', () => {
    expect(practicesToNext(emptyFoxState())).toBe(1);
    expect(practicesToNext({ ...emptyFoxState(), count: 5 })).toBe(2);
    expect(practicesToNext({ ...emptyFoxState(), count: 30 })).toBeNull();
  });
});

describe('storage per profile', () => {
  it('is idempotent across reloads and isolated between profile scopes', () => {
    expect(recordPractice('user:a', 's1', 7).counted).toBe(true);
    expect(recordPractice('user:a', 's1', 7).counted).toBe(false);
    expect(readFox('user:a').count).toBe(1);
    expect(readFox('user:b').count).toBe(0);
    expect(readFox('guest').count).toBe(0);
  });

  it('survives corrupt storage', () => {
    localStorage.setItem('mathematico-fox:v1:guest', '{not json');
    expect(readFox('guest')).toEqual(emptyFoxState());
  });

  it('drops locked looks, unknown items and bad dances when normalising', () => {
    const s = normalizeFoxState({ count: 0, look: { hand: 'soccer-ball', face: 'sunglasses', head: 'nope' }, dance: 'bogus', fresh: ['soccer-ball'] });
    expect(s.look).toEqual({ face: 'sunglasses' });
    expect(s.dance).toBe('random');
    expect(s.fresh).toEqual([]);
  });

  it('saves a look through updateFox', () => {
    updateFox('guest', (s) => ({ ...s, look: { face: 'sunglasses' }, dance: 'dance-disco' }));
    expect(readFox('guest').look).toEqual({ face: 'sunglasses' });
    expect(readFox('guest').dance).toBe('dance-disco');
  });
});

describe('merge with the account copy', () => {
  it('never loses practices or rewards', () => {
    const local = applyPractice(emptyFoxState(), 'a', 5).state;
    const remote = applyPractice(applyPractice(emptyFoxState(), 'b', 5).state, 'c', 5).state;
    const merged = mergeFoxStates(local, remote);
    expect(merged.count).toBe(2);
    expect(merged.counted).toEqual(expect.arrayContaining(['a', 'b', 'c']));
    expect(merged.unlocked).toEqual(expect.arrayContaining(['soccer-ball', 'basketball']));
  });
});
