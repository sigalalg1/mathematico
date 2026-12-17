import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FoxDanceReplay } from '../FoxDance';
import { resetFoxVariantMemory } from '../foxVariants';
import * as sound from '../../../audio/soundEffects';
import { renderWithProviders, resetLanguage, useLanguage } from '../../../test/testUtils';
import he from '../../../i18n/locales/he/fragments/primaryPractice.json';
import en from '../../../i18n/locales/en/fragments/primaryPractice.json';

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
  vi.spyOn(sound, 'playSoundEffect').mockImplementation(() => {});
});

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await resetLanguage();
});

describe('FoxDanceReplay', () => {
  it('has he and en labels', () => {
    expect(he.primary.practice.danceAgain).toBe('חזור על הריקוד');
    expect(en.primary.practice.danceAgain).toBe('Dance again');
  });

  it('is a real, keyboard-reachable button labelled in Hebrew', async () => {
    stubReducedMotion(false);
    await useLanguage('he');
    renderWithProviders(<FoxDanceReplay />);
    const btn = screen.getByRole('button', { name: 'חזור על הריקוד' });
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.getAttribute('type')).toBe('button');
    btn.focus();
    expect(document.activeElement).toBe(btn);
  });

  it('plays a different dance each press and the tune again', async () => {
    stubReducedMotion(false);
    await useLanguage('en');
    const rnd = vi.spyOn(Math, 'random').mockReturnValue(0.6);
    renderWithProviders(<FoxDanceReplay />);
    const variant = () => screen.getByTestId('fox-dance').getAttribute('data-variant');
    expect(variant()).toBe('2');
    const btn = screen.getByRole('button', { name: 'Dance again' });
    let prev = variant();
    for (let i = 0; i < 6; i++) {
      rnd.mockReturnValue(0.6);
      fireEvent.click(btn);
      expect(variant()).not.toBe(prev);
      expect(screen.getByTestId('fox-dance').getAttribute('data-animated')).toBe('true');
      prev = variant();
    }
    expect(sound.playSoundEffect).toHaveBeenCalledTimes(7);
  });

  it('stays static under reduced motion but still switches dance', async () => {
    stubReducedMotion(true);
    await useLanguage('en');
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    renderWithProviders(<FoxDanceReplay />);
    const first = screen.getByTestId('fox-dance').getAttribute('data-variant');
    fireEvent.click(screen.getByTestId('fox-dance-again'));
    const fox = screen.getByTestId('fox-dance');
    expect(fox.getAttribute('data-animated')).toBe('false');
    expect(fox.getAttribute('data-variant')).not.toBe(first);
  });
});
