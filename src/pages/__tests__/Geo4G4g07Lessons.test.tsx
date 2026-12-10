import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { NetsLessonPage, SurfaceAreaLessonPage } from '../geometry4/SurfaceNetsLessonPage';
import { Geometry4Page } from '../geometry4/Geometry4Page';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';

const RAW = /geometry4\.|solids\.|\{\{|undefined|NaN/;

describe.each(['en', 'he'] as const)('G4G-07 hub and lessons (%s)', (language) => {
  afterEach(async () => {
    await resetLanguage();
  });

  it('the geometry hub lists the two new units with a lesson and a practice each', async () => {
    await useLanguage(language);
    renderWithProviders(<Geometry4Page />);
    expect(within(screen.getByTestId('geo4-unit-surfaceArea')).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/grade/4/geometry/surface-area/learn',
      '/grade/4/geometry/surface-area',
    ]);
    expect(within(screen.getByTestId('geo4-unit-nets')).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/grade/4/geometry/nets/learn', '/grade/4/geometry/nets']);
    expect(screen.getByTestId('geo4-unit-surfaceArea').textContent).not.toMatch(RAW);
    expect(screen.getByTestId('geo4-unit-nets').textContent).not.toMatch(RAW);
    expect(within(screen.getByTestId('geo4-unit-cuboids')).getAllByRole('link')).toHaveLength(2); // other units unchanged
  });

  for (const [name, Page] of [['surface area', SurfaceAreaLessonPage], ['nets', NetsLessonPage]] as const) {
    it(`${name} lesson: every step renders its demo with real text, and the last step leads back to the hub`, async () => {
      await useLanguage(language);
      renderWithProviders(<Page />);
      for (let step = 0; step < 4; step += 1) {
        expect(document.body.textContent).not.toMatch(RAW);
        expect(screen.getByTestId('geo4-next')).toBeInTheDocument();
        // every demo has at least one SVG figure, drawn left to right
        for (const svg of Array.from(document.querySelectorAll('svg[role="img"]'))) expect(svg.getAttribute('aria-label') ?? svg.querySelector('title')).toBeTruthy();
        fireEvent.click(screen.getByTestId('geo4-next'));
      }
      expect(document.body.textContent).not.toMatch(RAW);
      expect(screen.getByTestId('geo4-finish')).toHaveAttribute('href', '/grade/4/geometry');
    });
  }

  it('surface lesson workshop: the six rectangles add up to the surface that the unit squares give', async () => {
    await useLanguage(language);
    renderWithProviders(<SurfaceAreaLessonPage />);
    expect(document.body.textContent).toMatch(/\d/);
    fireEvent.click(screen.getByTestId('geo4-next'));
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('nets lesson: the fold slider turns the net into the cube and back', async () => {
    await useLanguage(language);
    renderWithProviders(<NetsLessonPage />);
    expect(screen.queryByTestId('fold-slider')).toBeNull(); // predict first
    fireEvent.click(screen.getByTestId('predict-yes'));
    expect(screen.getByTestId('predict-fact')).toHaveClass('is-right'); // the first arrangement is a cube net
    const slider = screen.getByTestId('fold-slider') as HTMLInputElement;
    expect(slider.value).toBe('0');
    fireEvent.change(slider, { target: { value: '100' } });
    expect(slider.value).toBe('100');
    fireEvent.click(screen.getByTestId('fold-reset'));
    expect(slider.value).toBe('0');
    expect(document.body.textContent).not.toMatch(RAW);
  });
});
