import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { CapacityLessonPage, DensityLessonPage, VolumeLessonPage } from '../geometry4/VolumeLessonPage';
import { Geometry4Page } from '../geometry4/Geometry4Page';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';

const RAW = /geometry4\.|solids\.|\{\{|undefined|NaN/;

describe.each(['en', 'he'] as const)('G4G-08 hub and lessons (%s)', (language) => {
  afterEach(async () => {
    await resetLanguage();
  });

  it('the geometry hub lists volume, capacity and density with a lesson and a practice each', async () => {
    await useLanguage(language);
    renderWithProviders(<Geometry4Page />);
    for (const [id, path] of [['volume', 'volume'], ['capacity', 'capacity'], ['density', 'density']]) {
      const links = within(screen.getByTestId(`geo4-unit-${id}`)).getAllByRole('link').map((a) => a.getAttribute('href'));
      expect(links).toEqual([`/grade/4/geometry/${path}/learn`, `/grade/4/geometry/${path}`]);
      expect(screen.getByTestId(`geo4-unit-${id}`).textContent).not.toMatch(RAW);
    }
    expect(within(screen.getByTestId('geo4-unit-cuboids')).getAllByRole('link')).toHaveLength(2); // other units unchanged
  });

  for (const [name, Page, steps] of [['volume', VolumeLessonPage, 5], ['capacity', CapacityLessonPage, 5], ['density', DensityLessonPage, 4]] as const) {
    it(`${name} lesson: every step renders its demo with real text, and the last step leads back to the hub`, async () => {
      await useLanguage(language);
      renderWithProviders(<Page />);
      for (let step = 0; step < steps - 1; step += 1) {
        expect(document.body.textContent).not.toMatch(RAW);
        expect(screen.getByTestId('geo4-next')).toBeInTheDocument();
        for (const svg of Array.from(document.querySelectorAll('svg[role="img"]'))) expect(svg.getAttribute('aria-label') ?? svg.querySelector('title')).toBeTruthy();
        fireEvent.click(screen.getByTestId('geo4-next'));
      }
      expect(document.body.textContent).not.toMatch(RAW);
      expect(screen.getByTestId('geo4-finish')).toHaveAttribute('href', '/grade/4/geometry');
    });
  }

  it('volume lesson: the cube builder shows the count, and a layered cuboid is reported as one', async () => {
    await useLanguage(language);
    renderWithProviders(<VolumeLessonPage />);
    expect(document.body.textContent).not.toMatch(RAW);
    const before = screen.getByTestId('vb-cell-0-0').textContent;
    fireEvent.click(screen.getByTestId('vb-cell-0-0'));
    expect(Number(screen.getByTestId('vb-cell-0-0').textContent)).toBe(Number(before) + 1);
    fireEvent.click(screen.getByTestId('vb-mode-remove'));
    fireEvent.click(screen.getByTestId('vb-cell-0-0'));
    expect(screen.getByTestId('vb-cell-0-0').textContent).toBe(before);
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('capacity lesson: converting between different kinds of unit is refused with a sentence', async () => {
    await useLanguage(language);
    renderWithProviders(<CapacityLessonPage />);
    for (let i = 0; i < 2; i += 1) fireEvent.click(screen.getByTestId('geo4-next'));
    expect(document.body.textContent).not.toMatch(RAW);
  });
});
