import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FoxDance } from '../FoxDance';
import * as sound from '../../../audio/soundEffects';

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: reduce && query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('FoxDance', () => {
  it('is decorative and animated by default', () => {
    stubReducedMotion(false);
    vi.spyOn(sound, 'playSoundEffect').mockImplementation(() => {});
    const { getByTestId } = render(<FoxDance />);
    const fox = getByTestId('fox-dance');
    expect(fox.getAttribute('aria-hidden')).toBe('true');
    expect(fox.classList.contains('cx-fox-dance-animated')).toBe(true);
  });

  it('stays on a static frame under reduced motion', () => {
    stubReducedMotion(true);
    vi.spyOn(sound, 'playSoundEffect').mockImplementation(() => {});
    const { getByTestId } = render(<FoxDance />);
    expect(getByTestId('fox-dance').classList.contains('cx-fox-dance-animated')).toBe(false);
  });

  it('plays the tune once on mount', () => {
    stubReducedMotion(false);
    const spy = vi.spyOn(sound, 'playSoundEffect').mockImplementation(() => {});
    render(<FoxDance />);
    expect(spy).toHaveBeenCalledWith('foxDance');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
