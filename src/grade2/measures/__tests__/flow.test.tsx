import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';
import { handAngles, polar } from '../../../grade1Late/clock';

/** Real sessions through the real routes: the picture is checked against the answer it asks for. */

describe('Grade 2 measures practice flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('draws the clock hands from the same time as the answer (hard, five minutes)', async () => {
    renderWithProviders(<App />, ['/grade/2/time/grade2ClockRead']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const clock = document.querySelector('.g2m-visual .g2m-clock')!;
    expect(clock.getAttribute('direction')).toBe('ltr');
    const hour = Number(clock.getAttribute('data-hour'));
    const minute = Number(clock.getAttribute('data-minute'));
    const angles = handAngles({ hour, minute });
    const minuteTip = polar({ x: 100, y: 100 }, 72, angles.minute);
    const minuteHand = clock.querySelector('[data-testid="g2-minute-hand"]')!;
    expect(Number(minuteHand.getAttribute('x2'))).toBeCloseTo(minuteTip.x, 5);
    expect(Number(minuteHand.getAttribute('y2'))).toBeCloseTo(minuteTip.y, 5);
    expect(screen.getByTestId(`tr-option-${hour}:${String(minute).padStart(2, '0')}`)).toBeInTheDocument();
  }, 20000);

  it('draws the object on the ruler as long as the right answer, and gives a hint without the answer after a miss', async () => {
    renderWithProviders(<App />, ['/grade/2/length/grade2LengthRuler']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const ruler = document.querySelector('.g2m-ruler')!;
    const length = Number(ruler.getAttribute('data-length'));
    const max = Number(ruler.getAttribute('data-max'));
    const object = screen.getByTestId('g2-ruler-object');
    // 330 units of ruler for `max` centimetres.
    expect(Number(object.getAttribute('width'))).toBeCloseTo((330 / max) * length, 5);
    const wrong = screen.getAllByRole('button').find((b) => b.getAttribute('data-testid')?.startsWith('tr-option-') && b.getAttribute('data-testid') !== `tr-option-${length}`)!;
    fireEvent.click(wrong);
    await waitFor(() => expect(screen.getByTestId('g2-feedback')).toHaveAttribute('data-outcome', 'wrong'));
    expect(screen.getByTestId('g2-feedback').textContent).not.toContain(`${length} `);
    await waitFor(() => expect(screen.getByTestId(`tr-option-${length}`)).not.toBeDisabled(), { timeout: 3000 });
    fireEvent.click(screen.getByTestId(`tr-option-${length}`));
    await waitFor(() => expect(screen.getByTestId('g2-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('takes a typed answer on the hard add and subtract level', async () => {
    renderWithProviders(<App />, ['/grade/2/length/grade2LengthAddSub']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('g2-question')).toHaveAttribute('data-response', 'entry');
    const segments = screen.getByTestId('g2-segments');
    const parts = [...segments.querySelectorAll('.g2m-seg-part')].map((el) => el.textContent ?? '');
    const total = segments.querySelector('.g2m-seg-total')!.textContent ?? '';
    const known = [total, ...parts].filter((text) => text !== '?').map((text) => Number(text.replace(/\D/g, '')));
    const hiddenIsTotal = total === '?';
    const answer = hiddenIsTotal ? known[0] + known[1] : Math.abs(known[0] - known[1]);
    const input = screen.getByTestId('g2-entry');
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.click(screen.getByTestId('g2-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: String(answer) } });
    fireEvent.click(screen.getByTestId('g2-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g2-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('lists the two topics on the Grade 2 page and opens one', async () => {
    renderWithProviders(<App />, ['/grade/2']);
    await routeReady();
    expect(await screen.findAllByRole('link', { name: /אורך|שעון וזמן/ })).not.toHaveLength(0);
    renderWithProviders(<App />, ['/grade/2/time']);
    await routeReady();
    expect((await screen.findAllByRole('link')).some((link) => link.getAttribute('href') === '/grade/2/time/grade2Calendar')).toBe(true);
  }, 20000);
});
