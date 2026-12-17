import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../test/testUtils';
import { MyFoxScreen } from '../MyFoxScreen';
import { foxStorageKey, readFox } from '../foxStore';
import { ANIM_PLAY_MS, findItem } from '../manifest';

beforeEach(() => localStorage.clear());
afterEach(async () => {
  await resetLanguage();
});

function seed(state: object) {
  localStorage.setItem(foxStorageKey('guest'), JSON.stringify({ v: 1, ...state }));
}

describe('MyFoxScreen', () => {
  it('shows locked items dimmed, explains how many practices remain and cannot select them', () => {
    seed({ count: 3 });
    renderWithProviders(<MyFoxScreen />);
    const tennis = screen.getByTestId('fox-item-tennis-racket');
    expect(tennis).toHaveAttribute('aria-disabled', 'true');
    expect(tennis).toHaveAttribute('data-locked', 'true');
    fireEvent.click(tennis);
    expect(screen.getByTestId('fox-note').textContent).toContain('עוד 4 אימונים');
    expect(tennis).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByTestId('fox-stage')?.querySelector('[data-item="tennis-racket"]')).toBeNull();
  });

  it('dresses the fox at once, marks the choice with a check, and replaces the item of the same slot', () => {
    seed({ count: 5 });
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-cat-style'));
    fireEvent.click(screen.getByTestId('fox-item-cap'));
    const stage = screen.getByTestId('fox-stage');
    expect(stage.querySelector('[data-item="cap"]')).not.toBeNull();
    expect(screen.getByTestId('fox-item-cap')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('fox-item-cap').querySelector('[data-testid="fox-check"]')).not.toBeNull();
    fireEvent.click(screen.getByTestId('fox-item-headband-blue'));
    expect(stage.querySelector('[data-item="cap"]')).toBeNull();
    expect(stage.querySelector('[data-item="headband-blue"]')).not.toBeNull();
    fireEvent.click(screen.getByTestId('fox-item-sunglasses'));
    expect(stage.querySelectorAll('img.fox-stage-item')).toHaveLength(2);
    fireEvent.click(screen.getByTestId('fox-item-sunglasses'));
    expect(stage.querySelectorAll('img.fox-stage-item')).toHaveLength(1);
  });

  it('paginates instead of scrolling', () => {
    seed({ count: 100 });
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-cat-style'));
    expect(screen.getByTestId('fox-page').textContent).toContain('1 מתוך 2');
    expect(screen.getAllByTestId(/^fox-item-/)).toHaveLength(8);
    fireEvent.click(screen.getByTestId('fox-next'));
    expect(screen.getAllByTestId(/^fox-item-/)).toHaveLength(1);
    expect(screen.getByTestId('fox-next')).toBeDisabled();
  });

  it('saves the look and the dance per profile and confirms', () => {
    seed({ count: 100 });
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-cat-sport'));
    fireEvent.click(screen.getByTestId('fox-item-soccer-ball'));
    fireEvent.click(screen.getByTestId('fox-cat-dance'));
    fireEvent.click(screen.getByTestId('fox-item-dance-disco'));
    expect(screen.getByTestId('fox-item-dance-disco')).toHaveAttribute('aria-checked', 'true');
    expect(readFox('guest').look).toEqual({});
    fireEvent.click(screen.getByTestId('fox-save'));
    expect(screen.getByTestId('fox-saved').textContent).toBe('השועל שלך מוכן!');
    expect(readFox('guest').look).toEqual({ hand: 'soccer-ball' });
    expect(readFox('guest').dance).toBe('dance-disco');
    expect(readFox('user:other').look).toEqual({});
  });

  it('has the random dance as the default; show-me plays a dance and can be stopped', () => {
    seed({ count: 100 });
    renderWithProviders(<MyFoxScreen />);
    expect(screen.getByTestId('fox-show')).toBeEnabled();
    fireEvent.click(screen.getByTestId('fox-cat-dance'));
    expect(screen.getByTestId('fox-item-random')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByTestId('fox-item-dance-clap'));
    expect(screen.getByTestId('fox-show')).toBeEnabled();
    fireEvent.click(screen.getByTestId('fox-show'));
    expect(screen.getByTestId('fox-stage-dance')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('fox-stop'));
    expect(screen.queryByTestId('fox-stage-dance')).toBeNull();
  });

  it('plays the item animation in place of the dress-up fox, with the caption, then stops on its own', () => {
    vi.useFakeTimers();
    try {
      seed({ count: 100, look: { face: 'sunglasses' } });
      renderWithProviders(<MyFoxScreen />);
      fireEvent.click(screen.getByTestId('fox-item-soccer-ball'));
      expect(screen.getByTestId('fox-show')).toBeEnabled();
      // nothing is fetched before the child asks
      expect(document.querySelector('img[src*="/anim/"]')).toBeNull();
      fireEvent.click(screen.getByTestId('fox-show'));
      expect(screen.queryByTestId('fox-stage')).toBeNull();
      const img = screen.getByTestId('fox-anim-img') as HTMLImageElement;
      expect(img.getAttribute('src')).toBe('/brand/primary/wardrobe/anim/item-soccer-ball.webp');
      expect(screen.getByTestId('fox-stage-anim')).toHaveAttribute('data-animated', 'true');
      expect(screen.getByTestId('fox-caption').textContent).toBe('כך השועל משתמש בפריט');
      act(() => {
        vi.advanceTimersByTime(ANIM_PLAY_MS + 50);
      });
      expect(screen.queryByTestId('fox-stage-anim')).toBeNull();
      // back to the previewed look (the ball and the sunglasses)
      expect(screen.getByTestId('fox-stage').querySelector('[data-item="soccer-ball"]')).not.toBeNull();
      expect(screen.getByTestId('fox-stage').querySelector('[data-item="sunglasses"]')).not.toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('stop returns to the dress-up fox at once', () => {
    seed({ count: 100 });
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-item-tennis-racket'));
    fireEvent.click(screen.getByTestId('fox-show'));
    expect(screen.getByTestId('fox-stage-anim')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('fox-stop'));
    expect(screen.queryByTestId('fox-stage-anim')).toBeNull();
    expect(screen.getByTestId('fox-stage').querySelector('[data-item="tennis-racket"]')).not.toBeNull();
    expect(screen.getByTestId('fox-show')).toBeEnabled();
  });

  it('shows the still, not the animation, when the child prefers reduced motion', () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    try {
      seed({ count: 100 });
      renderWithProviders(<MyFoxScreen />);
      fireEvent.click(screen.getByTestId('fox-item-basketball'));
      fireEvent.click(screen.getByTestId('fox-show'));
      expect(screen.getByTestId('fox-stage-anim')).toHaveAttribute('data-animated', 'false');
      expect(screen.getByTestId('fox-anim-img').getAttribute('src')).toBe('/brand/primary/wardrobe/anim/item-basketball-still.webp');
      expect(screen.getByTestId('fox-caption').textContent).toBe('כך השועל משתמש בפריט');
    } finally {
      window.matchMedia = original;
    }
  });

  it('goes back to the dress-up fox with a note when the animation cannot be loaded', () => {
    seed({ count: 100 });
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-item-soccer-ball'));
    fireEvent.click(screen.getByTestId('fox-show'));
    fireEvent.error(screen.getByTestId('fox-anim-img'));
    expect(screen.queryByTestId('fox-stage-anim')).toBeNull();
    expect(screen.getByTestId('fox-caption').textContent).toContain('אין אנימציה');
  });

  it('keeps show-me disabled for an accessory without media', () => {
    seed({ count: 100 });
    const item = findItem('soccer-ball')! as { animation?: string; still?: string };
    const saved = { animation: item.animation, still: item.still };
    delete item.animation;
    delete item.still;
    try {
      renderWithProviders(<MyFoxScreen />);
      fireEvent.click(screen.getByTestId('fox-item-soccer-ball'));
      expect(screen.getByTestId('fox-show')).toBeDisabled();
      expect(screen.getByTestId('fox-caption').textContent).toContain('אין אנימציה');
      fireEvent.click(screen.getByTestId('fox-item-basketball'));
      expect(screen.getByTestId('fox-show')).toBeEnabled();
    } finally {
      Object.assign(item, saved);
    }
  });

  it('clears the new mark in storage once the items were seen', () => {
    seed({ count: 1, unlocked: ['soccer-ball'], fresh: ['soccer-ball'] });
    renderWithProviders(<MyFoxScreen />);
    expect(screen.getByTestId('fox-item-soccer-ball').textContent).toContain('חדש');
    expect(readFox('guest').fresh).toEqual([]);
  });
});
