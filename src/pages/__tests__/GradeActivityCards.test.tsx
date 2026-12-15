import { afterEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import App from '../../App';
import i18n from '../../i18n';
import { renderWithProviders, resetLanguage, useLanguage, routeReady } from '../../test/testUtils';
import {
  coordinateSystemGames,
  fractionsPart1Games,
  geometryAnglesTrianglesGames,
  multiplicationGames,
} from '../../data/games';
import { PASTEL_TONES, toneForIndex } from '../../components/activityTones';

/** Only enabled activities are listed, so hidden ones must not be expected. */
const listedFractionGames = fractionsPart1Games.filter((game) => game.enabled);

/**
 * The grades 3–4 activity listings use the colourful pastel tiles. Grade 7 and
 * the grade selection screen must keep the dark `Card` rows untouched, so the
 * regression checks below live alongside the new-look assertions.
 */

function tiles() {
  return screen.getAllByRole('link').filter((link) => link.classList.contains('atile'));
}

afterEach(async () => {
  await resetLanguage();
});

describe('grade 3–4 colourful activity tiles', () => {
  it('renders every Fractions Part 1 activity as a linked pastel tile', async () => {
    renderWithProviders(<App />, ['/grade/4/fractions-part-1']);
    await routeReady();
    const cards = tiles();

    expect(cards).toHaveLength(listedFractionGames.length);
    cards.forEach((card, index) => {
      const game = listedFractionGames[index];
      expect(card).toHaveAttribute('href', game.path!);
      expect(card.querySelector('.atile-title')).toHaveTextContent(i18n.t(game.nameKey));
      expect(card.querySelector('.atile-description')).toHaveTextContent(i18n.t(game.descriptionKey));
      // Topic-specific glyph, numbered badge and the continue affordance.
      expect(card.querySelector('.atile-icon svg')).toBeInTheDocument();
      expect(card.querySelector('.atile-index')).toHaveTextContent(`${index + 1}.`);
      expect(card.querySelector('.atile-arrow svg')).toBeInTheDocument();
      expect(card.classList.contains(`atile-${toneForIndex(index)}`)).toBe(true);
    });
  });

  it('never repeats a pastel tint on two adjacent tiles', async () => {
    renderWithProviders(<App />, ['/grade/3/geometry-angles-triangles']);
    await routeReady();
    const tones = tiles().map(
      (card) => PASTEL_TONES.find((tone) => card.classList.contains(`atile-${tone}`))!,
    );

    expect(tones).toHaveLength(geometryAnglesTrianglesGames.length);
    expect(tones.every(Boolean)).toBe(true);
    tones.forEach((tone, index) => {
      if (index > 0) expect(tone).not.toBe(tones[index - 1]);
    });
  });

  it('renders every Grade 3 geometry activity with translated copy, not raw keys', async () => {
    renderWithProviders(<App />, ['/grade/3/geometry-angles-triangles']);
    await routeReady();
    const cards = tiles();

    expect(cards).toHaveLength(geometryAnglesTrianglesGames.length);
    cards.forEach((card, index) => {
      const game = geometryAnglesTrianglesGames[index];
      expect(card).toHaveAttribute('href', game.path!);
      expect(card.textContent).toContain(i18n.t(game.nameKey));
      expect(card.textContent).not.toContain('geometry.activities.');
    });
  });

  it('gives the multiplication listing the same treatment', async () => {
    renderWithProviders(<App />, ['/grade/4/multiplication']);
    await routeReady();
    const cards = tiles();

    expect(cards).toHaveLength(multiplicationGames.length);
    expect(cards[0]).toHaveAttribute('href', multiplicationGames[0].path!);
    expect(screen.getByText(i18n.t('multiplicationPage.listIntro'))).toBeInTheDocument();
  });

  it('shows the encouragement banner with real destinations only', async () => {
    renderWithProviders(<App />, ['/grade/4/fractions-part-1']);
    await routeReady();

    expect(screen.getByText(i18n.t('activityList.bannerTitle'))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: i18n.t('activityList.progressLink') })).toHaveAttribute(
      'href',
      '/activity',
    );
    // Reuses the existing back destination rather than inventing a route.
    const backLinks = screen
      .getAllByRole('link', { name: i18n.t('nav.grade4Topics') })
      .map((link) => link.getAttribute('href'));
    expect(backLinks).toContain('/grade/4');
  });

  it('renders the same listing in English without layout-breaking fallbacks', async () => {
    await useLanguage('en');
    renderWithProviders(<App />, ['/grade/4/fractions-part-1']);
    await routeReady();

    expect(document.documentElement.dir).toBe('ltr');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Fractions – Part 1');
    expect(screen.getByText(i18n.t('activityList.bannerTitle'))).toBeInTheDocument();
    tiles().forEach((card, index) => {
      expect(card.querySelector('.atile-title')).toHaveTextContent(
        i18n.t(listedFractionGames[index].nameKey),
      );
    });
  });

  it('keeps Hebrew as the default RTL rendering for the listing', async () => {
    renderWithProviders(<App />, ['/grade/3/geometry-angles-triangles']);
    await routeReady();

    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(i18n.t('geometry.unitName'));
    // The numbered badge stays LTR so "10." never flips to ".10".
    expect(tiles()[9].querySelector('.atile-index')).toHaveAttribute('dir', 'ltr');
  });
});

describe('regression: screens outside grades 3–4 keep the dark card', () => {
  it('leaves the Grade 7 coordinate-system topic list on the dark row cards', async () => {
    const { container } = renderWithProviders(<App />, ['/grade/7/coordinate-system']);
    await routeReady();

    expect(container.querySelectorAll('.atile')).toHaveLength(0);
    const rows = container.querySelectorAll('.card.card-row');
    expect(rows).toHaveLength(coordinateSystemGames.length);
    expect(container.querySelector('.card-chevron')).toBeInTheDocument();
  });

  it('leaves a Grade 7 game page untouched', async () => {
    const { container } = renderWithProviders(<App />, ['/grade/7/coordinate-system/hit-the-target']);
    await routeReady();

    expect(container.querySelectorAll('.atile')).toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(i18n.t('games.hitTheTarget.name'));
  });

  it('leaves the grade selection home page untouched', async () => {
    const { container } = renderWithProviders(<App />, ['/']);
    await routeReady();

    expect(container.querySelectorAll('.atile')).toHaveLength(0);
    expect(container.querySelectorAll('.card').length).toBeGreaterThan(0);
  });

  it('keeps the Grade 4 topic treatment scoped away from activity tiles', async () => {
    const { container } = renderWithProviders(<App />, ['/grade/4']);
    await routeReady();

    expect(container.querySelectorAll('.atile')).toHaveLength(0);
    expect(container.querySelectorAll('.g4-topic-card').length).toBeGreaterThan(0);
  });
});
