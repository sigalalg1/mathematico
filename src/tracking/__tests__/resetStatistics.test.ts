import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetStatistics } from '../resetStatistics';

const STATS = ['mathematico-guest-activity', 'mathematico-training-results', 'mathematico-decimal-mockexam-guest', 'mathematico-decimal-mockexam-u1'];
const PREFS = [
  'mathematico-guest-profile',
  'mathematico-exam-list:guest',
  'mathematico-topic-picker:guest',
  'mathematico-personal-practice:guest',
  'mathematico-vocab-intro-seen',
];

function seed() {
  for (const key of [...STATS, ...PREFS]) localStorage.setItem(key, '[1]');
}

describe('resetStatistics', () => {
  beforeEach(() => {
    localStorage.clear();
    seed();
  });

  it('guest: clears local statistics, keeps preferences, makes no rpc call', async () => {
    const rpc = vi.fn();
    expect(await resetStatistics(null, { rpc } as never)).toBe('done');
    for (const key of STATS.slice(0, 3)) expect(localStorage.getItem(key)).toBeNull();
    expect(localStorage.getItem('mathematico-decimal-mockexam-u1')).not.toBeNull();
    for (const key of PREFS) expect(localStorage.getItem(key)).toBe('[1]');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('signed in: calls the rpc and clears the user mock-exam history too', async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    expect(await resetStatistics('u1', { rpc } as never)).toBe('done');
    expect(rpc).toHaveBeenCalledWith('reset_my_statistics');
    for (const key of STATS) expect(localStorage.getItem(key)).toBeNull();
    for (const key of PREFS) expect(localStorage.getItem(key)).toBe('[1]');
  });

  it('rpc error or throw is reported, never as success, and local data is still cleared', async () => {
    for (const rpc of [vi.fn().mockResolvedValue({ error: { message: 'missing' } }), vi.fn().mockRejectedValue(new Error('x'))]) {
      seed();
      expect(await resetStatistics('u1', { rpc } as never)).toBe('localOnlyCloudFailed');
      expect(localStorage.getItem('mathematico-training-results')).toBeNull();
    }
    expect(await resetStatistics('u1', null)).toBe('localOnlyCloudFailed');
  });
});
