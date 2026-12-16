import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage, useLanguage } from '../../../test/testUtils';
import { setActiveBandOverride } from '../../../bands/bands';
import { HomePage } from '../../../pages/HomePage';
import { Mascot } from '../Mascot';
import { CheshbonixLogo } from '../CheshbonixLogo';
import { rebrandForBand } from '../../../i18n/rebrand';
import he from '../../../i18n/locales/he/fragments/primaryDesign.json';
import en from '../../../i18n/locales/en/fragments/primaryDesign.json';

afterEach(async () => {
  setActiveBandOverride(undefined);
  await resetLanguage();
});

function keys(value: unknown, prefix = ''): string[] {
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

describe('primary design copy', () => {
  it('has the same keys in Hebrew and English, with no empty strings', () => {
    expect(keys(he).sort()).toEqual(keys(en).sort());
    for (const tree of [he, en]) {
      const leaves = JSON.stringify(tree).match(/":"[^"]*"/g) ?? [];
      expect(leaves.some((leaf) => leaf === '":""')).toBe(false);
    }
  });
});

describe('mascot and logo', () => {
  it('mascot is the fox image, decorative unless given a title (never an emoji)', () => {
    const { container, rerender } = render(<Mascot />);
    expect(container.querySelector('img')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('img')).toHaveAttribute('src', '/brand/primary/cheshbonix-fox.png');
    rerender(<Mascot title="דמות" />);
    expect(screen.getByRole('img', { name: 'דמות' })).toBeInTheDocument();
  });

  it('logo shows the band name from the band table', () => {
    renderWithProviders(<CheshbonixLogo />);
    expect(screen.getByRole('img', { name: 'חשבוניקס' })).toBeInTheDocument();
  });

  it('logo is the inline SVG mark plus live text (no bitmap), in every size', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const { container, unmount } = renderWithProviders(<CheshbonixLogo size={size} />);
      const lockup = container.querySelector('.cx-logo-lockup');
      expect(lockup).toHaveAttribute('aria-label', 'חשבוניקס');
      expect(lockup?.querySelector('svg.cx-logo-mark')).toHaveAttribute('aria-hidden', 'true');
      expect(lockup?.querySelector('svg path[fill="#F4AB60"]')).not.toBeNull();
      expect(lockup?.querySelector('svg path[fill="#8BBFB2"], svg path[stroke="#8BBFB2"]')).not.toBeNull();
      expect(container.querySelector('.cx-logo-word')).toHaveTextContent('חשבוניקס');
      expect(container.querySelector('img')).toBeNull();
      expect(container.querySelector('.cx-logo')).toHaveClass(`cx-logo-${size}`);
      unmount();
    }
  });

  it('logo follows the UI language', async () => {
    await useLanguage('en');
    const { container } = renderWithProviders(<CheshbonixLogo />);
    expect(screen.getByRole('img', { name: 'Cheshbonix' })).toBeInTheDocument();
    expect(container.querySelector('.cx-logo-word')).toHaveAttribute('dir', 'ltr');
    expect(container.querySelector('.cx-logo-word')).toHaveTextContent('Cheshbonix');
  });
});

describe('primary landing page', () => {
  it('is the prototype home: three cards, parents link and legal links, no old welcome art', async () => {
    setActiveBandOverride('primary');
    renderWithProviders(<HomePage />);
    expect(await screen.findByTestId('home-card-topic')).toBeInTheDocument();
    expect(screen.getByTestId('home-card-exam')).toBeInTheDocument();
    expect(screen.getByTestId('home-card-personal')).toBeInTheDocument();
    expect(screen.queryByTestId('path-start')).not.toBeInTheDocument();
    expect(screen.queryByTestId('path-skills')).not.toBeInTheDocument();
    expect(screen.getByTestId('home-parents-link')).toHaveAttribute('href', '/account');
    expect(screen.getByRole('link', { name: 'מדיניות הפרטיות' })).toHaveAttribute('href', '/privacy');
  });

  it('the full app (no band) keeps its original home', () => {
    renderWithProviders(<HomePage />);
    expect(screen.queryByTestId('path-start')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'בחרו כיתה' })).toBeInTheDocument();
  });
});

describe('rebrandForBand', () => {
  const tree = { app: { title: 'מתלטיקה', note: 'יחד במתלטיקה' }, legal: { who: 'מתלטיקה' } };

  it('renames the product for the primary band but leaves legal copy alone', () => {
    expect(rebrandForBand(tree, 'he', 'primary')).toEqual({
      app: { title: 'חשבוניקס', note: 'יחד בחשבוניקס' },
      legal: { who: 'מתלטיקה' },
    });
    expect(rebrandForBand({ a: 'Mathletica home' }, 'en', 'primary')).toEqual({ a: 'Cheshbonix home' });
  });

  it('is the identity for the middle band and the full app', () => {
    expect(rebrandForBand(tree, 'he', 'middle')).toBe(tree);
    expect(rebrandForBand(tree, 'he', null)).toBe(tree);
  });
});
