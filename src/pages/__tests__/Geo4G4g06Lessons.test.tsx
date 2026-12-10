import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { CuboidsLessonPage, CuboidDiagonalsLessonPage } from '../geometry4/CuboidsLessonPage';
import { Geometry4Page } from '../geometry4/Geometry4Page';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';

const RAW = /geometry4\.|solids\.|\{\{|undefined|NaN/;
const goTo = (step: number) => {
  for (let i = 0; i < step; i += 1) fireEvent.click(screen.getByTestId('geo4-next'));
};

describe.each(['en', 'he'] as const)('G4G-06 hub and lessons (%s)', (language) => {
  afterEach(async () => {
    await resetLanguage();
  });

  it('the geometry hub lists the two cuboid units with a lesson and a practice each', async () => {
    await useLanguage(language);
    renderWithProviders(<Geometry4Page />);
    expect(within(screen.getByTestId('geo4-unit-cuboids')).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/grade/4/geometry/cuboids/learn', '/grade/4/geometry/cuboids']);
    expect(within(screen.getByTestId('geo4-unit-cuboidDiagonals')).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/grade/4/geometry/cuboid-diagonals/learn',
      '/grade/4/geometry/cuboid-diagonals',
    ]);
    expect(screen.getByTestId('geo4-unit-cuboids').textContent).not.toMatch(RAW);
    expect(within(screen.getByTestId('geo4-unit-perimeter')).getAllByRole('link')).toHaveLength(2); // other units unchanged
  });

  it('explore demo: select faces, edges and vertices; the count follows; hidden parts are reachable', async () => {
    await useLanguage(language);
    renderWithProviders(<CuboidsLessonPage />);
    const fact = () => screen.getByTestId('explore-fact').textContent!;
    expect(fact()).toContain('6');
    fireEvent.click(screen.getByTestId('sv-chip-x0'));
    fireEvent.click(screen.getByTestId('sv-chip-z1'));
    expect(fact()).toMatch(/2/);
    fireEvent.click(screen.getByTestId('explore-all'));
    expect(fact()).toContain('6');
    fireEvent.click(screen.getByTestId('explore-kind-edge'));
    fireEvent.click(screen.getByTestId('explore-all'));
    expect(fact()).toContain('12');
    expect(within(screen.getByTestId('cv-chips')).getAllByRole('button')).toHaveLength(12);
    fireEvent.click(screen.getByTestId('explore-kind-vertex'));
    fireEvent.click(screen.getByTestId('explore-all'));
    expect(fact()).toContain('8');
    // the solid can be turned and drawn in the three ways
    fireEvent.click(screen.getByTestId('cv-mode-wireframe'));
    expect(screen.getByTestId('cuboid-viewer')).toHaveAttribute('data-mode', 'wireframe');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('workshop: dimensions change the box, the guess is checked against the model', async () => {
    await useLanguage(language);
    renderWithProviders(<CuboidsLessonPage />);
    goTo(1);
    expect(screen.getByTestId('workshop-0-value').textContent).toContain('4');
    fireEvent.click(screen.getByTestId('workshop-guess-2')); // 4 x 4 x 6
    expect(screen.getByTestId('workshop-fact')).toHaveClass('is-right');
    fireEvent.click(screen.getByTestId('workshop-2-less')); // 4 x 4 x 5
    expect(screen.queryByTestId('workshop-fact')).toBeNull();
    fireEvent.click(screen.getByTestId('workshop-2-less'));
    fireEvent.click(screen.getByTestId('workshop-2-less'));
    fireEvent.click(screen.getByTestId('workshop-2-less')); // 4 x 4 x 2
    fireEvent.click(screen.getByTestId('workshop-1-less'));
    fireEvent.click(screen.getByTestId('workshop-0-less')); // 3 x 3 x 2: still two square faces
    fireEvent.click(screen.getByTestId('workshop-guess-6'));
    expect(screen.getByTestId('workshop-fact')).toHaveClass('is-off');
    // a cube
    fireEvent.click(screen.getByTestId('workshop-2-more'));
    expect(screen.getByTestId('workshop-2-value').textContent).toContain('3');
    fireEvent.click(screen.getByTestId('workshop-guess-6'));
    expect(screen.getByTestId('workshop-fact')).toHaveClass('is-right');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('panels, edges and stacking demos', async () => {
    await useLanguage(language);
    renderWithProviders(<CuboidsLessonPage />);
    goTo(2);
    expect(within(screen.getByTestId('panels-figure')).getAllByTestId(/^panel-/)).toHaveLength(6);
    expect(screen.getByTestId('panels-fact').textContent).toContain('2 × 3 × 5');
    goTo(1);
    fireEvent.click(screen.getByTestId('edges-dims-4-4-6'));
    const edge = '000-100'; // an edge of length 4
    fireEvent.click(screen.getByTestId(`sv-chip-${edge}`));
    expect(screen.getByTestId('edges-fact').textContent).toContain('4');
    const parallel = within(screen.getByTestId('cv-chips')).getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true');
    expect(parallel).toHaveLength(4);
    fireEvent.click(screen.getByTestId('edges-by-equal'));
    const equal = within(screen.getByTestId('cv-chips')).getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true');
    expect(equal).toHaveLength(8);
    goTo(1);
    expect(screen.getByTestId('stack-fact').textContent).toContain('5');
    fireEvent.click(screen.getByTestId('stack-2-more'));
    expect(screen.getByTestId('stack-fact').textContent).toContain('6');
    expect(screen.getByTestId('geo4-finish')).toHaveAttribute('href', '/grade/4/geometry');
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('diagonals lesson: two vertices (hidden ones included), a guess, the explanation; then the four body diagonals on request', async () => {
    await useLanguage(language);
    renderWithProviders(<CuboidDiagonalsLessonPage />);
    expect(screen.getByTestId('pairs-fact').textContent).not.toMatch(RAW);
    fireEvent.click(screen.getByTestId('sv-chip-000'));
    fireEvent.click(screen.getByTestId('sv-chip-111')); // opposite vertices: a body diagonal
    fireEvent.click(screen.getByTestId('pairs-guess-face'));
    expect(screen.getByTestId('pairs-fact')).toHaveClass('is-off');
    expect(screen.getByTestId('sv-seg-000-111')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('pairs-guess-body'));
    expect(screen.getByTestId('pairs-fact')).toHaveClass('is-right');
    // a third tap replaces the older vertex
    fireEvent.click(screen.getByTestId('sv-chip-100'));
    expect(screen.queryByTestId('sv-seg-000-111')).toBeNull();
    fireEvent.click(screen.getByTestId('pairs-guess-face'));
    expect(screen.getByTestId('pairs-fact')).toHaveClass('is-right'); // 111 and 100: a face diagonal
    goTo(1);
    expect(screen.getByTestId('diag-four').querySelectorAll('[data-testid^="sv-seg-"]')).toHaveLength(0);
    fireEvent.click(screen.getByTestId('four-show'));
    expect(screen.getByTestId('diag-four').querySelectorAll('[data-testid^="sv-seg-"]')).toHaveLength(4);
    expect(screen.getByTestId('four-fact').textContent).toContain('4');
    fireEvent.click(screen.getByTestId('four-show'));
    fireEvent.click(screen.getByTestId('four-next'));
    expect(screen.getByTestId('diag-four').querySelectorAll('[data-testid^="sv-seg-"]')).toHaveLength(1);
    goTo(1);
    expect(screen.getByTestId('geo4-finish')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(RAW);
  });
});
