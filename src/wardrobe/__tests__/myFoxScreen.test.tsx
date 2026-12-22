import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { renderWithProviders, resetLanguage } from '../../test/testUtils';
import { MyFoxScreen } from '../MyFoxScreen';
import { balanceOf, foxStorageKey, readFox } from '../foxStore';
import { ANIM_PLAY_MS, WARDROBE_ITEMS, findItem } from '../manifest';

beforeEach(() => localStorage.clear());
afterEach(async () => {
  await resetLanguage();
});

const ALL = { owned: WARDROBE_ITEMS.map((i) => i.id) };

function seed(state: object) {
  localStorage.setItem(foxStorageKey('guest'), JSON.stringify({ v: 2, earned: 1000, ...state }));
}

describe('MyFoxScreen', () => {
  it('dresses the fox at once, marks the choice with a check, and replaces the item of the same slot', () => {
    seed({ owned: ['cap', 'sunglasses', 'headband-blue'] });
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
    seed(ALL);
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-cat-style'));
    expect(screen.getByTestId('fox-page').textContent).toContain('1 מתוך 2');
    expect(screen.getAllByTestId(/^fox-item-/)).toHaveLength(8);
    fireEvent.click(screen.getByTestId('fox-next'));
    expect(screen.getAllByTestId(/^fox-item-/)).toHaveLength(4); // 12 style items: 8 + 4
    expect(screen.getByTestId('fox-next')).toBeDisabled();
  });

  it('second icon sheet: a new item is priced, bought, worn, and shares its slot with the old items', () => {
    seed({});
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-cat-fun'));
    expect(screen.getAllByTestId(/^fox-item-/)).toHaveLength(5);
    expect(screen.getByTestId('fox-price-cape').textContent).toBe('150');
    fireEvent.click(screen.getByTestId('fox-item-cape'));
    expect(screen.getByTestId('fox-buy').textContent).toBe('קניה ב-150 אסימונים');
    fireEvent.click(screen.getByTestId('fox-buy'));
    expect(screen.getByTestId('fox-balance').textContent).toBe('850 אסימונים');
    expect(screen.getByTestId('fox-stage').querySelector('[data-item="cape"]')).not.toBeNull();
    // no animation yet: the button stays disabled with the explaining caption
    expect(screen.getByTestId('fox-show')).toBeDisabled();
    expect(screen.getByTestId('fox-caption').textContent).toContain('אין אנימציה');
    fireEvent.click(screen.getByTestId('fox-save'));
    expect(readFox('guest').look).toEqual({ back: 'cape' });
    expect(readFox('guest').owned).toEqual(['cape']);
  });

  it('second icon sheet: head items replace each other, a worn pair draws on both sides, hand props replace each other', () => {
    seed(ALL);
    renderWithProviders(<MyFoxScreen />);
    const stage = screen.getByTestId('fox-stage');
    fireEvent.click(screen.getByTestId('fox-cat-fun'));
    fireEvent.click(screen.getByTestId('fox-item-top-hat'));
    fireEvent.click(screen.getByTestId('fox-item-astro-helmet'));
    expect(stage.querySelector('[data-item="top-hat"]')).toBeNull();
    expect(stage.querySelector('[data-item="astro-helmet"]')).not.toBeNull();
    fireEvent.click(screen.getByTestId('fox-item-magic-wand'));
    fireEvent.click(screen.getByTestId('fox-item-camera'));
    expect(stage.querySelector('[data-item="magic-wand"]')).toBeNull();
    expect(stage.querySelector('[data-item="camera"]')).not.toBeNull();
    fireEvent.click(screen.getByTestId('fox-cat-sport'));
    fireEvent.click(screen.getByTestId('fox-item-wristbands'));
    expect(stage.querySelectorAll('[data-slot="wrist"]')).toHaveLength(2);
    // the wristbands go together with a held prop and a helmet
    expect(stage.querySelector('[data-item="camera"]')).not.toBeNull();
    expect(stage.querySelector('[data-item="astro-helmet"]')).not.toBeNull();
  });

  it('saves the look and the dance per profile and confirms', () => {
    seed(ALL);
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
    seed(ALL);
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
      seed({ ...ALL, look: { face: 'sunglasses' } });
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
    seed(ALL);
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
      seed(ALL);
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
    seed(ALL);
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-item-soccer-ball'));
    fireEvent.click(screen.getByTestId('fox-show'));
    fireEvent.error(screen.getByTestId('fox-anim-img'));
    expect(screen.queryByTestId('fox-stage-anim')).toBeNull();
    expect(screen.getByTestId('fox-caption').textContent).toContain('אין אנימציה');
  });

  it('keeps show-me disabled for an accessory without media', () => {
    seed(ALL);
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

  it('shows the balance in the header', () => {
    seed({ earned: 1000, spent: 250 });
    renderWithProviders(<MyFoxScreen />);
    expect(screen.getByTestId('fox-balance').textContent).toBe('750 אסימונים');
  });

  it('uses the real coin and the jar artwork (no placeholder svg), with no happy fox before a purchase', () => {
    seed({});
    renderWithProviders(<MyFoxScreen />);
    expect(screen.getByTestId('fox-balance').querySelector('[data-testid="token-jar"]')?.getAttribute('src')).toBe('/brand/primary/tokens/token-jar.webp');
    fireEvent.click(screen.getByTestId('fox-item-basketball'));
    expect(screen.getByTestId('fox-buy').querySelector('img')?.getAttribute('src')).toBe('/brand/primary/tokens/token-coin.webp');
    expect(screen.getByTestId('fox-price-basketball').querySelector('img')?.getAttribute('src')).toBe('/brand/primary/tokens/token-coin.webp');
    expect(screen.queryByTestId('fox-happy')).toBeNull();
  });

  it('shows the price on items that are not owned and none on owned ones', () => {
    seed({ owned: ['soccer-ball'] });
    renderWithProviders(<MyFoxScreen />);
    expect(screen.getByTestId('fox-price-basketball').textContent).toBe('80');
    expect(screen.getByTestId('fox-item-basketball')).toHaveAttribute('data-owned', 'false');
    expect(screen.getByTestId('fox-item-basketball').getAttribute('aria-label')).toContain('80 אסימונים');
    expect(screen.queryByTestId('fox-price-soccer-ball')).toBeNull();
    expect(screen.getByTestId('fox-item-soccer-ball')).toHaveAttribute('data-owned', 'true');
    expect(screen.queryByTestId('fox-buy')).toBeNull();
  });

  it('tries an unowned item on, offers to buy it, and after buying it is owned and selectable', () => {
    seed({});
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-item-basketball'));
    expect(screen.getByTestId('fox-stage').querySelector('[data-item="basketball"]')).not.toBeNull();
    expect(screen.getByTestId('fox-item-basketball')).toHaveAttribute('aria-pressed', 'true');
    const buy = screen.getByTestId('fox-buy');
    expect(buy).toBeEnabled();
    expect(buy.textContent).toBe('קניה ב-80 אסימונים');
    // not saved: the try-on never reaches storage
    fireEvent.click(screen.getByTestId('fox-save'));
    expect(readFox('guest').look).toEqual({});
    expect(readFox('guest').owned).toEqual([]);
    expect(screen.getByTestId('fox-stage').querySelector('[data-item="basketball"]')).toBeNull();
    fireEvent.click(screen.getByTestId('fox-item-basketball'));
    fireEvent.click(screen.getByTestId('fox-buy'));
    expect(screen.getByTestId('fox-note').textContent).toContain('קנית כדורסל');
    expect(screen.getByTestId('fox-note')).toHaveAttribute('aria-live', 'polite');
    expect(screen.queryByTestId('fox-buy')).toBeNull();
    expect(screen.queryByTestId('fox-price-basketball')).toBeNull();
    expect(screen.getByTestId('fox-balance').textContent).toBe('920 אסימונים');
    // the happy fox celebrates the purchase once, with an accessible name
    expect(screen.getByTestId('fox-happy')).toHaveAttribute('aria-label', 'שועל שמח חוגג');
    expect(readFox('guest').owned).toEqual(['basketball']);
    // bought = worn at once, even if the child leaves without pressing save (the fox in the header wears it)
    expect(readFox('guest').look).toEqual({ hand: 'basketball' });
    fireEvent.click(screen.getByTestId('fox-save'));
    expect(readFox('guest').look).toEqual({ hand: 'basketball' });
  });

  it('a double click on buy charges once', () => {
    seed({});
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-item-basketball'));
    const buy = screen.getByTestId('fox-buy');
    fireEvent.click(buy);
    fireEvent.click(buy);
    expect(balanceOf(readFox('guest'))).toBe(920);
  });

  it('disables buy with a calm note when there are not enough tokens', () => {
    seed({ earned: 100 });
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-item-skateboard'));
    expect(screen.getByTestId('fox-buy')).toBeDisabled();
    expect(screen.getByTestId('fox-buy').textContent).toBe('קניה ב-400 אסימונים');
    expect(screen.getByTestId('fox-note').textContent).toBe('חסרים לך 300 אסימונים');
    expect(screen.getByTestId('fox-stage').querySelector('[data-item="skateboard"]')).not.toBeNull();
    fireEvent.click(screen.getByTestId('fox-buy'));
    expect(readFox('guest').owned).toEqual([]);
    expect(balanceOf(readFox('guest'))).toBe(100);
  });

  it('buys a dance and makes it the chosen dance; an unowned dance is only previewed', () => {
    seed({});
    renderWithProviders(<MyFoxScreen />);
    fireEvent.click(screen.getByTestId('fox-cat-dance'));
    fireEvent.click(screen.getByTestId('fox-item-dance-clap'));
    expect(screen.getByTestId('fox-item-random')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('fox-item-dance-clap')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByTestId('fox-buy').textContent).toBe('קניה ב-40 אסימונים');
    fireEvent.click(screen.getByTestId('fox-buy'));
    expect(screen.getByTestId('fox-item-dance-clap')).toHaveAttribute('aria-checked', 'true');
  });

  it('keeps items a v1 profile already had as owned', () => {
    localStorage.setItem(foxStorageKey('guest'), JSON.stringify({ v: 1, count: 3, unlocked: ['soccer-ball'], look: { hand: 'soccer-ball' } }));
    renderWithProviders(<MyFoxScreen />);
    expect(screen.getByTestId('fox-item-soccer-ball')).toHaveAttribute('data-owned', 'true');
    expect(screen.getByTestId('fox-item-soccer-ball')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('fox-balance').textContent).toBe('1000 אסימונים');
  });
  describe('save returns to the previous page', () => {
    function Where() {
      return <p data-testid="where">{useLocation().pathname}</p>;
    }
    function App() {
      return (
        <>
          <Where />
          <Routes>
            <Route path="/exam" element={<Link to="/fox" data-testid="to-fox">fox</Link>} />
            <Route path="/home" element={<p>home</p>} />
            <Route path="/fox" element={<MyFoxScreen />} />
          </Routes>
        </>
      );
    }

    it('goes back to the page the user came from', () => {
      seed(ALL);
      renderWithProviders(<App />, ['/exam']);
      fireEvent.click(screen.getByTestId('to-fox'));
      expect(screen.getByTestId('where').textContent).toBe('/fox');
      fireEvent.click(screen.getByTestId('fox-save'));
      expect(screen.getByTestId('where').textContent).toBe('/exam');
    });

    it('goes home when opened directly', () => {
      seed(ALL);
      renderWithProviders(<App />, ['/fox']);
      fireEvent.click(screen.getByTestId('fox-save'));
      expect(screen.getByTestId('where').textContent).toBe('/home');
    });
  });
});
