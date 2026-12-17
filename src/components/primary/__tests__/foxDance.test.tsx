import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FoxDance } from '../FoxDance';
import { FOX_DANCE_SPRITES, pickFoxVariant, resetFoxVariantMemory } from '../foxVariants';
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

beforeEach(() => {
  resetFoxVariantMemory();
});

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

  it('shows the sprite of the injected variant, one distinct file per dance', () => {
    stubReducedMotion(false);
    vi.spyOn(sound, 'playSoundEffect').mockImplementation(() => {});
    expect(new Set(FOX_DANCE_SPRITES).size).toBe(4);
    FOX_DANCE_SPRITES.forEach((file, v) => {
      const { getByTestId, unmount } = render(<FoxDance variant={v} />);
      const fox = getByTestId('fox-dance');
      expect(fox.getAttribute('data-variant')).toBe(String(v));
      expect(fox.style.backgroundImage).toContain(file);
      unmount();
    });
  });

  it('keeps the chosen variant static under reduced motion', () => {
    stubReducedMotion(true);
    vi.spyOn(sound, 'playSoundEffect').mockImplementation(() => {});
    const { getByTestId } = render(<FoxDance variant={2} />);
    const fox = getByTestId('fox-dance');
    expect(fox.getAttribute('data-animated')).toBe('false');
    expect(fox.style.backgroundImage).toContain(FOX_DANCE_SPRITES[2]);
  });

  it('draws uniformly with Math.random and never repeats the previous dance', () => {
    stubReducedMotion(false);
    vi.spyOn(sound, 'playSoundEffect').mockImplementation(() => {});
    const rnd = vi.spyOn(Math, 'random');
    // First draw (no previous): floor(r * 4).
    rnd.mockReturnValue(0.6);
    const first = render(<FoxDance />);
    expect(first.getByTestId('fox-dance').getAttribute('data-variant')).toBe('2');
    first.unmount();
    // Same random value again: must not repeat variant 2.
    const second = render(<FoxDance />);
    expect(second.getByTestId('fox-dance').getAttribute('data-variant')).not.toBe('2');
    second.unmount();
    // Over every random value and every previous, the pick is in range, differs from previous and hits all others.
    for (let prev = 0; prev < 4; prev++) {
      const seen = new Set<number>();
      for (const r of [0, 0.2, 0.34, 0.5, 0.67, 0.99]) {
        rnd.mockReturnValue(r);
        const v = pickFoxVariant(prev);
        expect(v).not.toBe(prev);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(4);
        seen.add(v);
      }
      expect(seen.size).toBe(3);
    }
    rnd.mockReturnValue(0.99);
    expect(pickFoxVariant(null)).toBe(3);
  });
});
