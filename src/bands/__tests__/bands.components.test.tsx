import { afterEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../test/testUtils';
import { setActiveBandOverride } from '../bands';
import { applyBandToDocument } from '../applyBand';
import App from '../../App';
import { HomePage } from '../../pages/HomePage';
import { PrimaryStartPage } from '../../pages/primary/PrimaryStartPage';

function gradeHrefs(): string[] {
  const section = screen.getByRole('heading', { level: 2, name: /^בחרו כיתה$/ }).closest('section') as HTMLElement;
  return within(section)
    .getAllByRole('link')
    .map((link) => link.getAttribute('href') ?? '');
}

afterEach(async () => {
  setActiveBandOverride(undefined);
  delete document.documentElement.dataset.band;
  await resetLanguage();
});

describe('band-aware home and routes', () => {
  it('with no band the home lists grades from both bands', () => {
    renderWithProviders(<HomePage />);
    const hrefs = gradeHrefs();
    expect(hrefs).toContain('/grade/4');
    expect(hrefs).toContain('/grade/7');
  });

  it('primary lists only grades 1-6 on its grade-selection screen (/start)', () => {
    setActiveBandOverride('primary');
    renderWithProviders(<PrimaryStartPage />);
    const hrefs = gradeHrefs();
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(Number(href.split('/').pop())).toBeLessThanOrEqual(6);
    expect(hrefs).not.toContain('/grade/7');
  });

  it('middle lists only grades 7-9', () => {
    setActiveBandOverride('middle');
    renderWithProviders(<HomePage />);
    const hrefs = gradeHrefs();
    expect(hrefs).toEqual(['/grade/7']);
  });

  it('a grade 7 URL in the primary app shows the other-app page, not the grade', async () => {
    setActiveBandOverride('primary');
    renderWithProviders(<App />, ['/grade/7']);
    expect(await screen.findByTestId('other-app-page')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Mathletica חטיבה/ })).toHaveAttribute('href', expect.stringMatching(/^https?:\/\//));
  });

  it('a deep grade 7 activity URL in the primary app is not registered', async () => {
    setActiveBandOverride('primary');
    renderWithProviders(<App />, ['/grade/7/signed-numbers/addition']);
    expect(await screen.findByTestId('other-app-page')).toBeInTheDocument();
  });

  it('a grade 4 URL in the middle app shows the other-app page', async () => {
    setActiveBandOverride('middle');
    renderWithProviders(<App />, ['/grade/4/multiplication']);
    expect(await screen.findByTestId('other-app-page')).toBeInTheDocument();
  });

  it('in a band, a path no grade owns goes home', async () => {
    setActiveBandOverride('middle');
    renderWithProviders(<App />, ['/no-such-page']);
    expect(await screen.findByRole('heading', { level: 2, name: 'בחרו כיתה' })).toBeInTheDocument();
  });

  it('with no band a grade 7 page still renders', async () => {
    renderWithProviders(<App />, ['/grade/7']);
    expect(await screen.findByRole('heading', { level: 1, name: 'בחרו נושא' })).toBeInTheDocument();
    expect(screen.queryByTestId('other-app-page')).not.toBeInTheDocument();
  });
});

describe('theme hook', () => {
  it('sets data-band for the active band and leaves it unset otherwise', () => {
    setActiveBandOverride('middle');
    applyBandToDocument();
    expect(document.documentElement.dataset.band).toBe('middle');
    setActiveBandOverride(null);
    applyBandToDocument();
    expect(document.documentElement.dataset.band).toBeUndefined();
  });
});
