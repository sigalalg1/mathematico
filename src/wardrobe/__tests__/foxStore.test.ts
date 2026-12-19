import { beforeEach, describe, expect, it } from 'vitest';
import {
  COUNTED_SESSIONS_MAX,
  applyPractice,
  applyPurchase,
  balanceOf,
  emptyFoxState,
  mergeFoxStates,
  normalizeFoxState,
  purchaseItem,
  readFox,
  recordPractice,
  updateFox,
} from '../foxStore';
import { TOKENS_CONFIG, practiceReward, priceOf } from '../tokensConfig';
import { WARDROBE_ITEMS } from '../manifest';

beforeEach(() => localStorage.clear());

const DAY1 = '2026-12-17';
const DAY2 = '2026-12-18';

describe('earning math', () => {
  it('pays 2 per answered question plus 3 per correct one (wrong answers count as answered)', () => {
    expect(practiceReward(5, 0)).toBe(10);
    expect(practiceReward(5, 5)).toBe(25);
    expect(practiceReward(10, 7)).toBe(41);
    // never more correct than answered; skipped questions are simply not part of `answered`
    expect(practiceReward(5, 9)).toBe(25);
  });

  it('counts a practice with at least 5 answered questions, once per session id, and pays it', () => {
    const a = applyPractice(emptyFoxState(), 's1', 5, 2, DAY1);
    expect(a.counted).toBe(true);
    expect(a.state.count).toBe(1);
    expect(a.earned).toBe(16);
    expect(balanceOf(a.state)).toBe(TOKENS_CONFIG.startingBalance + 16);
    const again = applyPractice(a.state, 's1', 12, 12, DAY1);
    expect(again.counted).toBe(false);
    expect(again.earned).toBe(0);
    expect(again.state).toBe(a.state);
  });

  it('does not count under 5 answered, nor a missing session id', () => {
    expect(applyPractice(emptyFoxState(), 's1', 4, 4, DAY1).counted).toBe(false);
    expect(applyPractice(emptyFoxState(), 's1', 0, 0, DAY1).counted).toBe(false);
    expect(applyPractice(emptyFoxState(), '', 10, 10, DAY1).counted).toBe(false);
  });

  it('caps the tokens per day, still counts the practice, and pays 0 past the cap', () => {
    let s = emptyFoxState();
    // 25 tokens each: 4 practices fill the cap of 100
    for (let i = 0; i < 4; i++) s = applyPractice(s, `a${i}`, 5, 5, DAY1).state;
    expect(balanceOf(s)).toBe(TOKENS_CONFIG.startingBalance + 100);
    const over = applyPractice(s, 'a4', 5, 5, DAY1);
    expect(over.counted).toBe(true);
    expect(over.earned).toBe(0);
    expect(over.capped).toBe(true);
    expect(over.state.count).toBe(5);
    expect(balanceOf(over.state)).toBe(balanceOf(s));
  });

  it('pays only what is left of the cap, then everything again the next day', () => {
    let s = emptyFoxState();
    for (let i = 0; i < 3; i++) s = applyPractice(s, `a${i}`, 5, 5, DAY1).state; // 75
    const part = applyPractice(s, 'b', 10, 10, DAY1); // would be 50, 25 left
    expect(part.earned).toBe(25);
    expect(part.capped).toBe(true);
    const next = applyPractice(part.state, 'c', 10, 10, DAY2);
    expect(next.earned).toBe(50);
    expect(next.capped).toBe(false);
    expect(next.state.dayEarned).toBe(50);
    expect(next.state.day).toBe(DAY2);
  });

  it('follows the config (cap, rates) without any logic change', () => {
    const saved = { ...TOKENS_CONFIG };
    try {
      TOKENS_CONFIG.perAnswered = 1;
      TOKENS_CONFIG.perCorrect = 1;
      TOKENS_CONFIG.dailyCap = 8;
      const out = applyPractice(emptyFoxState(), 'x', 6, 6, DAY1);
      expect(out.requested).toBe(12);
      expect(out.earned).toBe(8);
    } finally {
      Object.assign(TOKENS_CONFIG, saved);
    }
  });

  it('keeps the counted ids bounded', () => {
    let s = emptyFoxState();
    for (let i = 0; i < COUNTED_SESSIONS_MAX + 20; i++) s = applyPractice(s, `s${i}`, 5, 0, DAY1).state;
    expect(s.counted).toHaveLength(COUNTED_SESSIONS_MAX);
    expect(s.count).toBe(COUNTED_SESSIONS_MAX + 20);
  });
});

describe('starting balance', () => {
  it('is granted once per profile and survives writes and reads', () => {
    expect(readFox('user:a').earned).toBe(1000);
    expect(balanceOf(readFox('user:a'))).toBe(1000);
    recordPractice('user:a', 's1', 5, 5, DAY1);
    recordPractice('user:a', 's2', 5, 5, DAY1);
    expect(balanceOf(readFox('user:a'))).toBe(1050);
    expect(readFox('user:a').granted).toBe(true);
    // changing the constant later does not give existing profiles another gift
    const saved = TOKENS_CONFIG.startingBalance;
    try {
      TOKENS_CONFIG.startingBalance = 5000;
      expect(balanceOf(readFox('user:a'))).toBe(1050);
    } finally {
      TOKENS_CONFIG.startingBalance = saved;
    }
  });
});

describe('purchase', () => {
  it('buys with enough tokens, owns the item and spends exactly the price', () => {
    const out = applyPurchase(emptyFoxState(), 'soccer-ball');
    expect(out.status).toBe('bought');
    expect(out.state.owned).toContain('soccer-ball');
    expect(balanceOf(out.state)).toBe(1000 - priceOf('soccer-ball'));
  });

  it('refuses without enough tokens and says how many are missing', () => {
    const poor = { ...emptyFoxState(), earned: 50 };
    const out = applyPurchase(poor, 'skateboard');
    expect(out.status).toBe('poor');
    expect(out.missing).toBe(350);
    expect(out.state).toBe(poor);
  });

  it('never buys twice: no repurchase, no second charge (double click)', () => {
    expect(purchaseItem('guest', 'cap').status).toBe('bought');
    expect(purchaseItem('guest', 'cap').status).toBe('owned');
    expect(balanceOf(readFox('guest'))).toBe(1000 - priceOf('cap'));
    expect(readFox('guest').owned.filter((id) => id === 'cap')).toHaveLength(1);
  });

  it('never goes below zero, even for two quick buys of different items', () => {
    updateFox('guest', (s) => ({ ...s, earned: 100 }));
    expect(purchaseItem('guest', 'headphones').status).toBe('poor'); // 150
    expect(purchaseItem('guest', 'cap').status).toBe('bought'); // 30
    expect(purchaseItem('guest', 'sunglasses').status).toBe('bought'); // 30
    expect(purchaseItem('guest', 'hair-bow').status).toBe('poor'); // 60 > 40
    expect(balanceOf(readFox('guest'))).toBe(40);
  });

  it('rejects unknown items and keeps owned items owned after later earnings', () => {
    expect(applyPurchase(emptyFoxState(), 'nope').status).toBe('unknown');
    purchaseItem('guest', 'cap');
    recordPractice('guest', 's1', 5, 5, DAY1);
    expect(readFox('guest').owned).toContain('cap');
  });

  it('uses the prices of the config and a default for unlisted items', () => {
    const saved = { ...TOKENS_CONFIG.prices };
    try {
      TOKENS_CONFIG.prices.cap = 7;
      expect(balanceOf(applyPurchase(emptyFoxState(), 'cap').state)).toBe(993);
      delete TOKENS_CONFIG.prices.cap;
      expect(priceOf('cap')).toBe(TOKENS_CONFIG.defaultPrice);
    } finally {
      Object.assign(TOKENS_CONFIG.prices, saved);
    }
  });

  it('has a price for every item of the manifest, matching the agreed table', () => {
    for (const item of WARDROBE_ITEMS) expect(TOKENS_CONFIG.prices[item.id], item.id).toBeGreaterThan(0);
    expect(priceOf('skateboard')).toBe(400);
    expect(priceOf('dance-celebrate')).toBe(20);
    expect(priceOf('dance-disco')).toBe(80);
  });
});

describe('migration from v1', () => {
  it('keeps everything the child had open (stored unlocks, count targets, free-from-start items), look and dance', () => {
    const s = normalizeFoxState({
      v: 1,
      count: 5,
      unlocked: ['soccer-ball', 'basketball', 'hair-bow', 'headband-blue', 'headphones'],
      fresh: ['headphones'],
      look: { hand: 'soccer-ball', face: 'sunglasses' },
      dance: 'dance-disco',
      counted: ['a', 'b'],
    });
    expect(s.v).toBe(2);
    expect(s.owned).toEqual(expect.arrayContaining(['soccer-ball', 'basketball', 'hair-bow', 'headband-blue', 'headphones', 'sunglasses', 'cap', 'dance-clap', 'dance-disco']));
    expect(s.owned).not.toContain('skateboard');
    expect(s.look).toEqual({ hand: 'soccer-ball', face: 'sunglasses' });
    expect(s.dance).toBe('dance-disco');
    expect(s.count).toBe(5);
    expect(s.counted).toEqual(['a', 'b']);
    expect(balanceOf(s)).toBe(1000);
    expect(s).not.toHaveProperty('fresh');
  });

  it('migrates a stored v1 state on read, and a state with only a count (items reached by count)', () => {
    localStorage.setItem('mathematico-fox:v1:guest', JSON.stringify({ v: 1, count: 30, unlocked: [], fresh: [], look: {}, dance: 'random', counted: [] }));
    const s = readFox('guest');
    expect(s.v).toBe(2);
    // a v1 profile keeps what the old rules gave it; the items added later (never gated by practice) are only bought
    expect(s.owned).toHaveLength(WARDROBE_ITEMS.filter((i) => Number.isFinite(i.unlockAt)).length);
    expect(s.owned).not.toContain('cape');
    expect(balanceOf(s)).toBe(1000);
  });

  it('keeps a v2 state as it is', () => {
    const s = normalizeFoxState({ v: 2, count: 1, earned: 300, spent: 100, granted: true, owned: ['cap'], look: { head: 'cap' }, dance: 'random' });
    expect(balanceOf(s)).toBe(200);
    expect(s.owned).toEqual(['cap']);
    expect(s.look).toEqual({ head: 'cap' });
  });
});

describe('storage per profile', () => {
  it('is idempotent across reloads and isolated between profile scopes', () => {
    expect(recordPractice('user:a', 's1', 7, 7, DAY1).counted).toBe(true);
    expect(recordPractice('user:a', 's1', 7, 7, DAY1).counted).toBe(false);
    expect(readFox('user:a').count).toBe(1);
    expect(balanceOf(readFox('user:a'))).toBe(1000 + 35);
    expect(readFox('user:b').count).toBe(0);
    expect(balanceOf(readFox('guest'))).toBe(1000);
  });

  it('survives corrupt storage', () => {
    localStorage.setItem('mathematico-fox:v1:guest', '{not json');
    expect(readFox('guest')).toEqual(emptyFoxState());
  });

  it('drops unowned looks, unknown items and bad or unowned dances when normalising', () => {
    const s = normalizeFoxState({ v: 2, earned: 1000, owned: ['sunglasses'], look: { hand: 'soccer-ball', face: 'sunglasses', head: 'nope' }, dance: 'dance-disco' });
    expect(s.look).toEqual({ face: 'sunglasses' });
    expect(s.dance).toBe('random');
  });

  it('saves a look through updateFox', () => {
    updateFox('guest', (s) => ({ ...s, owned: ['sunglasses', 'dance-disco'], look: { face: 'sunglasses' }, dance: 'dance-disco' }));
    expect(readFox('guest').look).toEqual({ face: 'sunglasses' });
    expect(readFox('guest').dance).toBe('dance-disco');
  });
});

describe('merge with the account copy', () => {
  it('never loses tokens, items or practices, and never pays a session twice', () => {
    const local = applyPurchase(applyPractice(emptyFoxState(), 'a', 5, 5, DAY1).state, 'cap').state;
    const remote = applyPractice(applyPractice(emptyFoxState(), 'b', 5, 5, DAY1).state, 'c', 5, 5, DAY1).state;
    const merged = mergeFoxStates(local, remote);
    expect(merged.count).toBe(2);
    expect(merged.counted).toEqual(expect.arrayContaining(['a', 'b', 'c']));
    expect(merged.owned).toContain('cap');
    expect(merged.earned).toBe(Math.max(local.earned, remote.earned));
    expect(merged.spent).toBe(30);
    expect(merged.dayEarned).toBe(50);
  });
});
