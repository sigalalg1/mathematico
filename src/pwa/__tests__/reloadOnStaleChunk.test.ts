import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reloadOnStaleChunk } from '../reloadOnStaleChunk';

describe('reloadOnStaleChunk', () => {
  beforeEach(() => sessionStorage.clear());

  it('reloads once on a chunk load error, then not again within the guard window', () => {
    const target = new EventTarget() as unknown as Window;
    Object.defineProperty(target, 'sessionStorage', { value: sessionStorage });
    const reload = vi.fn();
    reloadOnStaleChunk(target, reload);
    target.dispatchEvent(new Event('vite:preloadError', { cancelable: true }));
    target.dispatchEvent(new Event('vite:preloadError', { cancelable: true }));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
