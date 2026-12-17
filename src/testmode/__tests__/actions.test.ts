import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TEST_ACTIONS, TEST_ACTION_GROUPS, buildInfo, type TestActionContext } from '../actions';
import type { RunningHandles } from '../bridge';
import { applyPractice, balanceOf, foxStorageKey, readFox, recordPractice, writeFox } from '../../wardrobe/foxStore';
import { TOKENS_CONFIG } from '../../wardrobe/tokensConfig';
import { WARDROBE_ITEMS } from '../../wardrobe/manifest';

const none: RunningHandles = { exam: null, practice: null };
const ctx = (over: Partial<TestActionContext> = {}): TestActionContext => ({ scope: 'guest', isGuest: true, running: none, ...over });
const get = (id: string) => TEST_ACTIONS.find((a) => a.id === id)!;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('actions registry', () => {
  it('is a flat list of { id, labelKey, available, run } with unique ids and known groups', () => {
    const ids = TEST_ACTIONS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of TEST_ACTIONS) {
      expect(typeof a.labelKey).toBe('string');
      expect(typeof a.available).toBe('function');
      expect(typeof a.run).toBe('function');
      expect(TEST_ACTION_GROUPS).toContain(a.group);
    }
  });

  it('exam and practice shortcuts exist only while one is running', () => {
    const finish = vi.fn(() => ({ filled: 4, total: 5 }));
    const running: RunningHandles = { exam: { remaining: () => 4, finish }, practice: null };
    expect(get('exam-finish-correct').available(ctx())).toBe(false);
    expect(get('exam-finish-correct').available(ctx({ running }))).toBe(true);
    expect(get('practice-finish-correct').available(ctx({ running }))).toBe(false);
    const result = get('exam-finish-some-wrong').run(ctx({ running }));
    expect(finish).toHaveBeenCalledWith('someWrong');
    expect(result).toMatchObject({ ok: true, messageKey: 'testMode.result.examFinished', values: { filled: 4, total: 5 } });
    expect(get('exam-finish-skipped').run(ctx()).ok).toBe(false); // nothing running: refused, not thrown
  });

  it('fox: unlock all is idempotent, undo restores, reset is idempotent; signed-in profiles are excluded', () => {
    const key = foxStorageKey('guest');
    expect(get('fox-unlock-all').available(ctx({ isGuest: false }))).toBe(false);
    expect(get('fox-undo').available(ctx())).toBe(false);

    expect(get('fox-unlock-all').run(ctx()).messageKey).toBe('testMode.result.foxUnlocked');
    const open = new Set(readFox('guest').owned);
    for (const item of WARDROBE_ITEMS) expect(open.has(item.id)).toBe(true);
    const after = localStorage.getItem(key);
    expect(get('fox-unlock-all').run(ctx()).messageKey).toBe('testMode.result.foxAlreadyOpen');
    expect(localStorage.getItem(key)).toBe(after);

    expect(get('fox-undo').available(ctx())).toBe(true);
    expect(get('fox-undo').run(ctx()).messageKey).toBe('testMode.result.foxUndone');
    expect(readFox('guest').owned).toEqual([]);

    get('fox-unlock-all').run(ctx());
    expect(get('fox-reset').run(ctx()).messageKey).toBe('testMode.result.foxReset');
    expect(readFox('guest')).toMatchObject({ count: 0, owned: [], spent: 0, earned: TOKENS_CONFIG.startingBalance });
    expect(get('fox-reset').run(ctx()).messageKey).toBe('testMode.result.foxAlreadyEmpty');
  });

  it('tokens: add 100, set 1000 / 20000 (idempotent), undo, guest only', () => {
    expect(get('tokens-add-100').available(ctx({ isGuest: false }))).toBe(false);
    const start = balanceOf(readFox('guest'));
    expect(get('tokens-add-100').run(ctx())).toMatchObject({ messageKey: 'testMode.result.tokensAdded', values: { amount: 100, balance: start + 100 } });
    expect(get('tokens-set-20000').run(ctx()).messageKey).toBe('testMode.result.tokensSet');
    expect(balanceOf(readFox('guest'))).toBe(20000);
    expect(get('tokens-set-20000').run(ctx()).messageKey).toBe('testMode.result.tokensAlreadySet');
    expect(get('tokens-set-1000').run(ctx()).ok).toBe(true);
    expect(balanceOf(readFox('guest'))).toBe(1000);
    expect(get('fox-undo').run(ctx()).ok).toBe(true);
    expect(balanceOf(readFox('guest'))).toBe(20000);
  });

  it('tokens: set balance keeps what was spent, so a purchase afterwards still works', () => {
    writeFox('guest', { ...readFox('guest'), spent: 300 });
    get('tokens-set-1000').run(ctx());
    const state = readFox('guest');
    expect(state.spent).toBe(300);
    expect(balanceOf(state)).toBe(1000);
  });

  it('tokens: reset daily cap lets a practice pay again, idempotent', () => {
    const today = '2026-01-02';
    recordPractice('guest', 's1', 10, 10, today); // 50 tokens
    writeFox('guest', { ...readFox('guest'), day: today, dayEarned: TOKENS_CONFIG.dailyCap });
    expect(applyPractice(readFox('guest'), 's2', 10, 10, today).earned).toBe(0);
    expect(get('tokens-reset-daily-cap').run(ctx()).messageKey).toBe('testMode.result.capReset');
    expect(applyPractice(readFox('guest'), 's2', 10, 10, today).earned).toBe(50);
    expect(get('tokens-reset-daily-cap').run(ctx()).messageKey).toBe('testMode.result.capAlready');
  });

  it('never touches the network', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    for (const a of TEST_ACTIONS.filter((x) => x.group === 'fox' || x.group === 'tokens' || x.group === 'info')) a.run(ctx());
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('build info names the band, the mode and the entry file', () => {
    expect(Object.keys(buildInfo()).sort()).toEqual(['band', 'entry', 'env', 'mode']);
  });
});
