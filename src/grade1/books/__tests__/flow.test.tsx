import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';

/** Real sessions through the real routes: the right answer is worked out from what is on screen. */

async function start(route: string, difficulty?: 'intermediate' | 'hard') {
  renderWithProviders(<App />, [route]);
  await routeReady();
  if (difficulty) fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
  fireEvent.click(screen.getByTestId('tr-count-5'));
  fireEvent.click(screen.getByTestId('tr-start'));
}

async function expectOutcome(outcome: 'correct' | 'wrong') {
  await waitFor(() => expect(screen.getByTestId('b1-feedback')).toHaveAttribute('data-outcome', outcome));
}

describe('Grade 1 book-gap practice flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('counts units along a strip by choosing a number, with a hint that does not give the answer away', async () => {
    await start('/grade/1/length-measure/g1bLenUnits');
    const units = Number(document.querySelector('[data-testid="b1-units"] [data-units]')!.getAttribute('data-units'));
    const wrong = screen.getAllByRole('button').find((button) => button.getAttribute('data-testid')?.startsWith('tr-option-') && button.getAttribute('data-testid') !== `tr-option-${units}`)!;
    fireEvent.click(wrong);
    await expectOutcome('wrong');
    expect(screen.getByTestId('b1-feedback').textContent).not.toContain(String(units));
    await waitFor(() => expect(screen.getByTestId(`tr-option-${units}`)).not.toBeDisabled(), { timeout: 4000 });
    fireEvent.click(screen.getByTestId(`tr-option-${units}`));
    await expectOutcome('correct');
  }, 20000);

  it('places counters on the ten-frame by tapping squares, and accepts only the filled-first layout', async () => {
    await start('/grade/1/build-it/g1bTenFrame');
    const n = Number(screen.getByTestId('b1-math').textContent);
    // A wrong try first: one counter too many (or one too few when the frame is already full).
    const wrongCount = n < 10 ? n + 1 : n - 1;
    for (let i = 0; i < wrongCount; i += 1) fireEvent.click(screen.getByTestId(`b1-frame-1-cell-${i}`));
    expect(screen.getByTestId('b1-frames-count')).toHaveTextContent(String(wrongCount));
    fireEvent.click(screen.getByTestId('b1-check'));
    await expectOutcome('wrong');
    await waitFor(() => expect(screen.getByTestId('b1-check')).not.toBeDisabled(), { timeout: 4000 });
    // Fix it: take the extra one away, or put the missing one down.
    fireEvent.click(screen.getByTestId(`b1-frame-1-cell-${n < 10 ? n : n - 1}`));
    expect(screen.getByTestId('b1-frames-count')).toHaveTextContent(String(n));
    fireEvent.click(screen.getByTestId('b1-check'));
    await expectOutcome('correct');
  }, 20000);

  it('moves counters from the second frame to make ten', async () => {
    await start('/grade/1/build-it/g1bMakeTen');
    const first = screen.getByTestId('b1-frame-1');
    const second = screen.getByTestId('b1-frame-2');
    const a = Number(first.getAttribute('data-count'));
    const b = Number(second.getAttribute('data-count'));
    for (let moved = 0; moved < 10 - a; moved += 1) fireEvent.click(screen.getByTestId(`b1-frame-2-cell-${b - 1 - moved}`));
    expect(first).toHaveAttribute('data-count', '10');
    expect(second).toHaveAttribute('data-count', String(a + b - 10));
    fireEvent.click(screen.getByTestId('b1-check'));
    await expectOutcome('correct');
  }, 20000);

  it('moves the ruler flag with the plus button to the asked centimetre mark', async () => {
    await start('/grade/1/length-measure/g1bRulerMark');
    const n = Number(/\d+/.exec(screen.getByTestId('b1-question').querySelector('.b1-prompt')!.textContent!)![0]);
    for (let i = 0; i < n; i += 1) fireEvent.click(screen.getByTestId('b1-ruler-plus'));
    expect(screen.getByTestId('b1-ruler-value')).toHaveTextContent(String(n));
    expect(screen.getByTestId('b1-flag')).toHaveAttribute('data-pos', String(n));
    fireEvent.click(screen.getByTestId('b1-check'));
    await expectOutcome('correct');
  }, 20000);

  it('marks exactly N scattered shapes', async () => {
    await start('/grade/1/groups-counting/g1bTapCount');
    const goal = Number(screen.getByTestId('b1-select').getAttribute('data-goal'));
    const points = document.querySelectorAll('[data-testid="b1-scatter"] [data-point]');
    for (let i = 0; i < goal; i += 1) fireEvent.click(points[i]);
    expect(screen.getByTestId('b1-marked')).toHaveTextContent(String(goal));
    fireEvent.click(screen.getByTestId('b1-check'));
    await expectOutcome('correct');
  }, 20000);

  it('taps the number on the clock that the hand shows, and draws the hand there', async () => {
    await start('/grade/1/time-days-table/g1bClockSet');
    const hour = Number(screen.getByTestId('b1-math').textContent!.split(':')[0]);
    expect(screen.queryByTestId('b1-hour-hand')).toBeNull();
    fireEvent.click(screen.getByTestId(`b1-clock-${hour === 12 ? 1 : hour + 1}`));
    await expectOutcome('wrong');
    expect(screen.getByTestId('b1-hour-hand')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId(`b1-clock-${hour}`)).toHaveAttribute('tabindex', '0'), { timeout: 4000 });
    fireEvent.click(screen.getByTestId(`b1-clock-${hour}`));
    await expectOutcome('correct');
  }, 20000);

  it('lists the five topics on the Grade 1 page', async () => {
    renderWithProviders(<App />, ['/grade/1']);
    await routeReady();
    for (const path of ['length-measure', 'place-direction', 'groups-counting', 'build-it', 'time-days-table']) {
      expect(document.querySelector(`a[href="/grade/1/${path}"]`), path).not.toBeNull();
    }
  }, 20000);
});
