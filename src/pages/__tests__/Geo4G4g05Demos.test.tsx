import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../i18n';
import { resetLanguage, useLanguage } from '../../test/testUtils';
import { AxesDemo, CircleDemo, ClaimsDemo, ClassifyDemo, DiagonalDemo, FoldCutDemo, FoldDemo, IdealDemo, InferDemo, OrderDemo, PaintDemo, ShapeTable, TriPaintDemo, TurnDemo } from '../../components/geometry4/units/symmetry/SymDemos';
import { FAMILIAR_FACTS } from '../../geometry/transform';
import { RAW } from './geo4SymmetryHarness';

const show = (ui: React.ReactElement) => render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>);
const text = (id: string) => screen.getByTestId(id).textContent ?? '';
const reduceMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, onchange: null, dispatchEvent: () => false }));

describe.each(['en', 'he'] as const)('guided symmetry demos (%s)', (language) => {
  beforeEach(async () => {
    await useLanguage(language);
  });
  afterEach(async () => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    await resetLanguage();
  });

  it('fold demo: with reduced motion the fold appears at once; mirror lines match, others do not, the text says which', () => {
    reduceMotion(true);
    show(<FoldDemo />);
    fireEvent.click(screen.getByTestId('demo-fold-v'));
    expect(text('demo-fold-result')).toBe(i18n.t('geometry4.symmetry.demo.foldMatch'));
    fireEvent.click(screen.getByTestId('demo-fold-v')); // toggles the fold back
    expect(text('demo-fold-result').trim()).toBe('');
    fireEvent.click(screen.getByTestId('demo-fig-F'));
    fireEvent.click(screen.getByTestId('demo-fold-v'));
    expect(text('demo-fold-result')).toBe(i18n.t('geometry4.symmetry.demo.foldNoMatch'));
    fireEvent.click(screen.getByTestId('demo-fig-H'));
    fireEvent.click(screen.getByTestId('demo-fold-h'));
    expect(text('demo-fold-result')).toBe(i18n.t('geometry4.symmetry.demo.foldMatch'));
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('fold demo animates when motion is allowed and settles on the same message', () => {
    reduceMotion(false);
    vi.useFakeTimers();
    show(<FoldDemo />);
    fireEvent.click(screen.getByTestId('demo-fold-v'));
    expect(text('demo-fold-result').trim()).toBe('');
    act(() => void vi.advanceTimersByTime(1500));
    expect(text('demo-fold-result')).toBe(i18n.t('geometry4.symmetry.demo.foldMatch'));
  });

  it('axes demo counts the axes of familiar shapes', () => {
    show(<AxesDemo />);
    const expected: Record<string, number> = { rectangle: 2, square: 4, parallelogram: 0, equilateral: 3, isosceles: 1, scalene: 0 };
    for (const [kind, n] of Object.entries(expected)) {
      fireEvent.click(screen.getByTestId(`demo-kind-${kind}`));
      expect(text('demo-axes-count').trim()).toBe('');
      fireEvent.click(screen.getByTestId('demo-axes-show'));
      expect(text('demo-axes-count')).toBe(i18n.t('geometry4.symmetry.demo.axesCount', { n }));
      expect(document.querySelectorAll('[data-testid^="axis-a"]').length).toBeLessThanOrEqual(n);
    }
  });

  it('diagonal demo: a diagonal is an axis of a square and a rhombus, never of a rectangle or a parallelogram', () => {
    show(<DiagonalDemo />);
    for (const [kind, yes] of [['square', true], ['rhombus', true], ['rectangle', false], ['parallelogram', false]] as const) {
      fireEvent.click(screen.getByTestId(`demo-kind-${kind}`));
      expect(text('demo-diagonal-result')).toBe(i18n.t(yes ? 'geometry4.symmetry.demo.diagonalAxis' : 'geometry4.symmetry.demo.diagonalNotAxis'));
    }
  });

  it('paint demo: one tap fills the whole orbit of the chosen mirrors or turns (2, 4 or 8 squares), and a second tap clears it', () => {
    show(<PaintDemo modes={['none', 'v', 'h', 'vh', 'up', 'diagonals', 'turn2', 'turn4', 'mandala']} />);
    const orbit: Record<string, number> = { none: 1, v: 2, h: 2, vh: 4, up: 2, diagonals: 4, turn2: 2, turn4: 4, mandala: 8 };
    for (const [mode, n] of Object.entries(orbit)) {
      fireEvent.click(screen.getByTestId(`demo-paint-mode-${mode}`));
      expect(text('demo-paint-count')).toBe(i18n.t('geometry4.symmetry.demo.paint.count', { n: 0 }));
      fireEvent.click(screen.getByTestId('sym-cell-1,2'));
      expect(text('demo-paint-count'), mode).toBe(i18n.t('geometry4.symmetry.demo.paint.count', { n }));
      fireEvent.click(screen.getByTestId('sym-cell-1,2'));
      expect(text('demo-paint-count'), mode).toBe(i18n.t('geometry4.symmetry.demo.paint.count', { n: 0 }));
    }
    fireEvent.click(screen.getByTestId('sym-cell-0,0'));
    fireEvent.click(screen.getByTestId('demo-paint-clear'));
    expect(screen.getByTestId('demo-paint-clear')).toBeDisabled();
  });

  it('paint demo: a square on the mirror line or the centre line has a smaller orbit', () => {
    show(<PaintDemo modes={['diagonals', 'turn4']} />);
    fireEvent.click(screen.getByTestId('sym-cell-2,2')); // on the main diagonal: it only maps to (5,5) in the other diagonal
    expect(text('demo-paint-count')).toBe(i18n.t('geometry4.symmetry.demo.paint.count', { n: 2 }));
    fireEvent.click(screen.getByTestId('demo-paint-clear'));
    fireEvent.click(screen.getByTestId('sym-cell-3,3')); // (3,3) and (4,4) lie on the main diagonal; the other diagonal swaps them
    expect(text('demo-paint-count')).toBe(i18n.t('geometry4.symmetry.demo.paint.count', { n: 2 }));
    fireEvent.click(screen.getByTestId('demo-paint-clear'));
    fireEvent.click(screen.getByTestId('demo-paint-mode-turn4'));
    fireEvent.click(screen.getByTestId('sym-cell-3,3')); // the squares around the centre of the 8 x 8 board turn into each other
    expect(text('demo-paint-count')).toBe(i18n.t('geometry4.symmetry.demo.paint.count', { n: 4 }));
  });

  it('triangular paint demo: a tap makes 6, 3 or 2 copies about the marked point', () => {
    show(<TriPaintDemo />);
    const cells = [...document.querySelectorAll('[data-testid^="sym-cell-"]')].map((el) => el.getAttribute('data-testid')!);
    expect(cells.length).toBeGreaterThan(24);
    for (const [order, n] of [['6', 6], ['3', 3], ['2', 2]] as const) {
      fireEvent.click(screen.getByTestId(`demo-tri-order-${order}`));
      const counts = new Set<number>();
      for (const id of cells.slice(0, 40)) {
        fireEvent.click(screen.getByTestId(id));
        counts.add(Number(text('demo-tri-count').match(/\d+/)![0]));
        fireEvent.click(screen.getByTestId('demo-tri-clear'));
      }
      expect([...counts].every((c) => c === n || c === 1), `${order}: ${[...counts]}`).toBe(true);
      expect(counts.has(n)).toBe(true);
    }
  });

  it('fold-and-cut demo: holes on the fold join their mirror image', () => {
    show(<FoldCutDemo />);
    fireEvent.click(screen.getByTestId('sym-cell-0,0'));
    fireEvent.click(screen.getByTestId('demo-foldcut-open-btn'));
    expect(text('demo-foldcut-holes')).toBe(i18n.t('geometry4.symmetry.demo.foldcut.holes', { n: 2, cuts: 1 }));
    fireEvent.click(screen.getByTestId('demo-foldcut-open-btn'));
    fireEvent.click(screen.getByTestId('sym-cell-0,0')); // un-cut
    fireEvent.click(screen.getByTestId('sym-cell-2,0')); // next to the fold: joins its mirror image
    fireEvent.click(screen.getByTestId('demo-foldcut-open-btn'));
    expect(text('demo-foldcut-holes')).toBe(i18n.t('geometry4.symmetry.demo.foldcut.holes', { n: 1, cuts: 1 }));
  });

  it('turn demo: it says when the figure fits (pinwheel: every 90 degrees); buttons, snaps and the slider all work', () => {
    show(<TurnDemo />);
    const fits = i18n.t('geometry4.symmetry.turn.fits');
    const noFit = i18n.t('geometry4.symmetry.turn.noFit');
    expect(screen.queryByTestId('sym-turn-fit')).toBeNull(); // 0 degrees is the starting position
    fireEvent.change(screen.getByTestId('sym-turn-slider'), { target: { value: '90' } });
    expect(text('sym-turn-fit')).toBe(fits);
    fireEvent.change(screen.getByTestId('sym-turn-slider'), { target: { value: '45' } });
    expect(text('sym-turn-fit')).toBe(noFit);
    fireEvent.click(screen.getByTestId('sym-turn-plus')); // keyboard-reachable buttons: +15
    expect(text('sym-turn-angle')).toBe('60°');
    fireEvent.click(screen.getByTestId('sym-turn-snap-180'));
    expect(text('sym-turn-fit')).toBe(fits);
    fireEvent.click(screen.getByTestId('sym-turn-snap-120'));
    expect(text('sym-turn-fit')).toBe(noFit);
    fireEvent.click(screen.getByTestId('sym-turn-reset'));
    expect(text('sym-turn-angle')).toBe('0°');
    fireEvent.click(screen.getByTestId('demo-fig-equilateral'));
    fireEvent.click(screen.getByTestId('sym-turn-snap-120'));
    expect(text('sym-turn-fit')).toBe(fits);
  });

  it('order demo: the full turn is counted once (order 1 means no smaller turn fits)', () => {
    show(<OrderDemo />);
    const expected: Record<string, number> = { pinwheel4: 4, snowflake6: 6, S: 2, butterfly: 1, equilateral: 3 };
    for (const [id, n] of Object.entries(expected)) {
      fireEvent.click(screen.getByTestId(`demo-fig-${id}`));
      expect(text('demo-order-result'), id).toBe(i18n.t('geometry4.symmetry.demo.order.result', { n }));
      if (n === 1) expect(text('demo-order-turns')).toBe(i18n.t('geometry4.symmetry.demo.order.none'));
      else expect(text('demo-order-turns')).toContain(`${360 / n}°`);
    }
  });

  it('classify demo names the four classes', () => {
    show(<ClassifyDemo />);
    const klass = (c: string) => i18n.t(`geometry4.symmetry.opt.class.${c}`);
    const expected: Record<string, [number, number, string]> = {
      snowflake6: [6, 6, 'both'],
      pinwheel5: [0, 5, 'rotation'],
      butterfly: [1, 1, 'reflection'],
      F: [0, 1, 'neither'],
      H: [2, 2, 'both'],
      S: [0, 2, 'rotation'],
    };
    for (const [id, [axes, order, c]] of Object.entries(expected)) {
      fireEvent.click(screen.getByTestId(`demo-fig-${id}`));
      expect(text('demo-classify-result'), id).toBe(i18n.t('geometry4.symmetry.demo.classify.result', { axes, order, class: klass(c) }));
    }
  });

  it('ideal demo: moving the corners breaks the symmetry, and the result says so', () => {
    show(<IdealDemo />);
    expect(text('demo-ideal-result')).toContain('6');
    fireEvent.change(screen.getByTestId('demo-ideal-slider'), { target: { value: '3' } });
    expect(text('demo-ideal-result')).toBe(i18n.t('geometry4.symmetry.demo.ideal.result', { level: i18n.t('geometry4.symmetry.demo.ideal.level.3'), axes: 0, order: 1 }));
  });

  it('shape table and circle demo', () => {
    show(<ShapeTable />);
    for (const kind of ['equilateral', 'isosceles', 'scalene', 'square', 'rectangle', 'parallelogram', 'isoTrapezoid'] as const) {
      expect(text(`demo-table-${kind}-axes`)).toBe(String(FAMILIAR_FACTS[kind].axes));
      expect(text(`demo-table-${kind}-order`)).toBe(String(FAMILIAR_FACTS[kind].order));
    }
    expect(text('demo-table-circle-axes')).toBe('∞');
    fireEvent.click(screen.getByTestId('demo-table-circle'));
  });

  it('circle demo: drawing more lines never ends the list of axes', () => {
    show(<CircleDemo />);
    const first = text('demo-circle-text');
    fireEvent.click(screen.getByTestId('demo-circle-more'));
    expect(text('demo-circle-text')).not.toBe(first);
    for (let i = 0; i < 6; i += 1) fireEvent.click(screen.getByTestId('demo-circle-more'));
    expect(text('demo-circle-text')).toContain('24');
  });

  it('claims demo shows a real counterexample; infer demo finds shapes from properties', () => {
    show(<ClaimsDemo />);
    for (const id of ['axisThenTurn', 'turnThenAxis', 'fourSidesAxis', 'axesEqualSides', 'twoAxesOrderFour', 'orderEqualsAxes']) {
      fireEvent.click(screen.getByTestId(`demo-claim-${id}`));
      expect(text('demo-claims-result').length, id).toBeGreaterThan(10);
      expect(text('demo-claims-result')).not.toMatch(RAW);
    }
  });

  it('infer demo', () => {
    show(<InferDemo />);
    fireEvent.change(screen.getByTestId('demo-infer-axes'), { target: { value: '4' } });
    expect(text('demo-infer-result')).toContain(i18n.t('geometry4.familiarShapes.name.square'));
    fireEvent.change(screen.getByTestId('demo-infer-axes'), { target: { value: '0' } });
    fireEvent.change(screen.getByTestId('demo-infer-order'), { target: { value: '4' } });
    expect(text('demo-infer-result')).toBe(i18n.t('geometry4.symmetry.demo.infer.none'));
    fireEvent.change(screen.getByTestId('demo-infer-order'), { target: { value: '2' } });
    expect(text('demo-infer-result')).toContain(i18n.t('geometry4.familiarShapes.name.parallelogram'));
  });
});
