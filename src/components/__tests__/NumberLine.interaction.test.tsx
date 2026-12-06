import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NumberLine } from '../NumberLine';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';

// The shared test setup stubs every element's box as 320×320; these tests need the line's real
// 1:1 box (the component draws 640 wide when it cannot measure itself).
function useRealBox() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ left: 0, top: 0, right: 640, bottom: 172, width: 640, height: 172, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect,
  );
}

// In jsdom the drawing is 640 wide with 34 padding, so a value's x is 34 + fraction × 572.
const X = (fraction: number) => 34 + fraction * 572;

function placementLine(onChange = vi.fn(), index: number | null = null, extra: Record<string, unknown> = {}) {
  return render(
    <NumberLine
      min={-5}
      max={5}
      placement={{ steps: 10, index, onChange, ariaLabel: 'point', ...extra }}
    />,
  );
}

describe('NumberLine placement', () => {
  beforeEach(useRealBox);

  it('snaps a tap to the nearest snap position', () => {
    const onChange = vi.fn();
    placementLine(onChange);
    const band = screen.getByTestId('number-line-band');
    fireEvent.pointerDown(band, { clientX: X(0.5), clientY: 80, pointerId: 1 });
    expect(onChange).toHaveBeenLastCalledWith(5); // zero
    fireEvent.pointerDown(band, { clientX: X(0.74), clientY: 80, pointerId: 1 });
    expect(onChange).toHaveBeenLastCalledWith(7); // 0.74 of the way ≈ tick 7
    fireEvent.pointerDown(band, { clientX: X(0.71), clientY: 80, pointerId: 1 });
    expect(onChange).toHaveBeenLastCalledWith(7);
  });

  it('clamps taps beyond either end of the line', () => {
    const onChange = vi.fn();
    placementLine(onChange);
    const band = screen.getByTestId('number-line-band');
    fireEvent.pointerDown(band, { clientX: -200, pointerId: 1 });
    expect(onChange).toHaveBeenLastCalledWith(0);
    fireEvent.pointerDown(band, { clientX: 5000, pointerId: 1 });
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it('follows a drag and reports each new snap position once', () => {
    const onChange = vi.fn();
    const { rerender } = placementLine(onChange, 5);
    const band = screen.getByTestId('number-line-band');
    fireEvent.pointerDown(band, { clientX: X(0.5), pointerId: 1 });
    onChange.mockClear();
    fireEvent.pointerMove(band, { clientX: X(0.5) + 3, pointerId: 1 }); // still tick 5
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerMove(band, { clientX: X(0.7), pointerId: 1 });
    expect(onChange).toHaveBeenLastCalledWith(7);
    rerender(<NumberLine min={-5} max={5} placement={{ steps: 10, index: 7, onChange, ariaLabel: 'point' }} />);
    fireEvent.pointerUp(band, { pointerId: 1 });
    fireEvent.pointerMove(band, { clientX: X(0.2), pointerId: 1 }); // released: no more updates
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('ignores input once locked', () => {
    const onChange = vi.fn();
    placementLine(onChange, 5, { locked: true });
    fireEvent.pointerDown(screen.getByTestId('number-line-band'), { clientX: X(0.9), pointerId: 1 });
    fireEvent.keyDown(screen.getByTestId('number-line-handle'), { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is operable by keyboard with correct slider semantics', () => {
    const onChange = vi.fn();
    placementLine(onChange, 5, { valueText: (index: number) => String(index - 5) });
    const handle = screen.getByRole('slider', { name: 'point' });
    expect(handle).toHaveAttribute('aria-valuemin', '0');
    expect(handle).toHaveAttribute('aria-valuemax', '10');
    expect(handle).toHaveAttribute('aria-valuenow', '5');
    expect(handle).toHaveAttribute('aria-valuetext', '0');
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith(6);
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith(4);
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(onChange).toHaveBeenLastCalledWith(0);
    fireEvent.keyDown(handle, { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it('never moves past the ends with the keyboard', () => {
    const onChange = vi.fn();
    placementLine(onChange, 10);
    fireEvent.keyDown(screen.getByTestId('number-line-handle'), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it('draws no dot before the first tap (nothing gives the answer away) but stays reachable by keyboard', () => {
    const onChange = vi.fn();
    const { container } = placementLine(onChange, null);
    expect(container.querySelector('.number-line-handle-dot')).toBeNull();
    const slider = screen.getByRole('slider');
    expect(slider).not.toHaveAttribute('aria-valuenow');
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith(6); // starts from the middle, then moves
  });

  it('places the handle where its snap position says, in value order left to right', () => {
    const { container, rerender } = placementLine(vi.fn(), 2);
    const cx = () => Number(container.querySelector('.number-line-handle-dot')!.getAttribute('cx'));
    const left = cx();
    rerender(<NumberLine min={-5} max={5} placement={{ steps: 10, index: 8, onChange: vi.fn(), ariaLabel: 'p' }} />);
    expect(cx()).toBeGreaterThan(left);
    expect(left).toBeCloseTo(X(0.2));
  });
});

describe('NumberLine orientation and layout', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  it('puts larger values higher on a vertical line, negatives below zero', () => {
    const { container } = render(
      <NumberLine
        min={-3}
        max={3}
        orientation="vertical"
        markers={[
          { id: 'a', value: -2, label: 'A' },
          { id: 'b', value: 0, label: 'B' },
          { id: 'c', value: 2, label: 'C' },
        ]}
      />,
    );
    const y = (label: string) =>
      Number([...container.querySelectorAll('.number-line-marker')].find((node) => node.textContent === label)!.querySelector('circle')!.getAttribute('cy'));
    expect(y('C')).toBeLessThan(y('B')); // SVG y grows downward, so smaller y is higher
    expect(y('B')).toBeLessThan(y('A'));
  });

  it('never mirrors the line on a Hebrew page: it is always left-to-right', async () => {
    await useLanguage('he');
    const { container } = renderWithProviders(
      <NumberLine min={-3} max={3} markers={[{ id: 'n', value: -2, label: 'A' }, { id: 'p', value: 2, label: 'B' }]} />,
    );
    expect(container.querySelector('.number-line')).toHaveAttribute('dir', 'ltr');
    const x = (label: string) =>
      Number([...container.querySelectorAll('.number-line-marker')].find((node) => node.textContent === label)!.querySelector('circle')!.getAttribute('cx'));
    expect(x('A')).toBeLessThan(x('B'));
  });

  it('draws a stacked fraction for a fractional tick and keeps its accessible text', () => {
    const { container } = render(<NumberLine min={-1} max={1} step={0.5} tickLabel={(value) => (value === -0.5 ? '-1/2' : value === 0.5 ? '1/2' : null)} />);
    const fractions = container.querySelectorAll('.number-line-fraction');
    expect(fractions).toHaveLength(2);
    expect(fractions[0]).toHaveAttribute('aria-label', '-1/2');
    expect(container.querySelectorAll('.number-line-fraction-bar')).toHaveLength(2);
  });

  it('lets a caller print only some labels, leaving the rest as bare ticks', () => {
    const { container } = render(<NumberLine min={-5} max={5} tickLabel={(value) => (value === 0 || value === 4 ? String(value) : null)} />);
    expect([...container.querySelectorAll('.number-line-tick-label')].map((node) => node.textContent)).toEqual(['0', '4']);
    expect(container.querySelectorAll('.number-line-tick')).toHaveLength(11);
  });

  it('thins the labels of a crowded line instead of overlapping them, and keeps zero', () => {
    const { container } = render(<NumberLine min={-30} max={30} />);
    const labels = [...container.querySelectorAll('.number-line-tick-label')].map((node) => node.textContent);
    expect(labels.length).toBeLessThan(61);
    expect(labels.length).toBeGreaterThan(3);
    expect(labels).toContain('0');
  });

  it('thins a caller-labelled crowded line only when asked, and never when specific ticks were chosen', () => {
    const everyTick = (value: number) => String(value);
    const thinned = render(<NumberLine min={-10} max={10} tickLabel={everyTick} thinLabels />);
    const shown = [...thinned.container.querySelectorAll('.number-line-tick-label')].map((node) => node.textContent);
    expect(shown.length).toBeLessThan(21);
    expect(shown).toContain('0');
    thinned.unmount();
    const verbatim = render(<NumberLine min={-10} max={10} tickLabel={everyTick} />);
    expect(verbatim.container.querySelectorAll('.number-line-tick-label')).toHaveLength(21);
  });

  it('can draw a bare line with no ticks', () => {
    const { container } = render(<NumberLine min={-5} max={5} showTicks={false} markers={[{ id: 'a', value: 1, label: 'A' }]} />);
    expect(container.querySelectorAll('.number-line-tick')).toHaveLength(0);
    expect(container.querySelectorAll('.number-line-tick-label')).toHaveLength(0);
    expect(container.querySelectorAll('.number-line-marker')).toHaveLength(1);
  });

  it('puts a ghost tick where a decimal step says, with no float drift in the label', () => {
    const { container } = render(<NumberLine min={0} max={1} step={0.1} labeledValues={[0.3]} />);
    expect([...container.querySelectorAll('.number-line-tick-label')].map((node) => node.textContent)).toEqual(['0.3']);
  });

  it('draws a symmetry axis through the requested value', () => {
    const { container } = render(<NumberLine min={-5} max={5} symmetryAxisAt={0} />);
    const line = container.querySelector('.number-line-symmetry')!;
    expect(Number(line.getAttribute('x1'))).toBeCloseTo(X(0.5));
  });
});
