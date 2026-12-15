import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from '../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../test/testUtils';
import { handAngles, polar } from '../clock';

/** A real session through the real route: the right answer is worked out from what is on screen. */

function expressionOnScreen(): { a: number; b: number; operator: string } {
  const text = screen.getByTestId('g1-math').textContent ?? '';
  const match = text.match(/(\d+)\s*([+−])\s*(\d+)/);
  if (!match) throw new Error(`no expression in "${text}"`);
  return { a: Number(match[1]), operator: match[2], b: Number(match[3]) };
}

describe('Grade 1 practice flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('plays the first questions of an "add tens" session by choosing answers, with a hint after a wrong one', async () => {
    renderWithProviders(<App />, ['/grade/1/whole-tens/g1TensAdd']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));

    for (let i = 0; i < 2; i += 1) {
      const { a, b } = expressionOnScreen();
      expect(screen.getByTestId('g1-question')).toHaveAttribute('data-response', 'choice');
      if (i === 0) {
        const wrong = screen.getAllByRole('button').find((button) => button.getAttribute('data-testid')?.startsWith('tr-option-') && button.getAttribute('data-testid') !== `tr-option-${a + b}`)!;
        fireEvent.click(wrong);
        await waitFor(() => expect(screen.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'wrong'));
        // The hint never gives the answer away.
        expect(screen.getByTestId('g1-feedback').textContent).not.toContain(String(a + b));
        await waitFor(() => expect(screen.getByTestId(`tr-option-${a + b}`)).not.toBeDisabled(), { timeout: 3000 });
      }
      fireEvent.click(screen.getByTestId(`tr-option-${a + b}`));
      await waitFor(() => expect(screen.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct'));
      if (i < 1) await waitFor(() => expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2)), { timeout: 3000 });
    }
    // The full session through to the results screen is covered by the browser smoke test.
  }, 20000);

  it('takes a typed answer on the hard level, with equivalent spellings and a friendly check', async () => {
    renderWithProviders(<App />, ['/grade/1/whole-tens/g1TensSub']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));

    expect(screen.getByTestId('g1-question')).toHaveAttribute('data-response', 'entry');
    const { a, b } = expressionOnScreen();
    const input = screen.getByTestId('g1-entry');
    // Not a number: kindly refused, nothing recorded.
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.click(screen.getByTestId('g1-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('g1-feedback')).toBeNull();
    // A zero-padded answer counts as right.
    fireEvent.change(input, { target: { value: ` 0${a - b} ` } });
    fireEvent.click(screen.getByTestId('g1-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g1-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('draws the clock hands from the same time as the answer', async () => {
    renderWithProviders(<App />, ['/grade/1/data-time/g1Clock']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const checkHands = (clock: Element) => {
      const hour = Number(clock.getAttribute('data-hour'));
      const minute = Number(clock.getAttribute('data-minute'));
      const angles = handAngles({ hour, minute });
      const minuteTip = polar({ x: 100, y: 100 }, 72, angles.minute);
      const hourTip = polar({ x: 100, y: 100 }, 46, angles.hour);
      const minuteHand = clock.querySelector('[data-testid="g1-minute-hand"]')!;
      const hourHand = clock.querySelector('[data-testid="g1-hour-hand"]')!;
      expect(Number(minuteHand.getAttribute('x2'))).toBeCloseTo(minuteTip.x, 5);
      expect(Number(minuteHand.getAttribute('y2'))).toBeCloseTo(minuteTip.y, 5);
      expect(Number(hourHand.getAttribute('x2'))).toBeCloseTo(hourTip.x, 5);
      expect(Number(hourHand.getAttribute('y2'))).toBeCloseTo(hourTip.y, 5);
      return `${hour}:${String(minute).padStart(2, '0')}`;
    };

    const shown = document.querySelector('.g1-visual .g1-clock');
    if (shown) {
      // Reading question: the right option is the digital time of the clock that is drawn.
      expect(screen.getByTestId(`tr-option-${checkHands(shown)}`)).toBeInTheDocument();
    } else {
      // "Which clock shows this time?": every option clock is drawn from the time its button stands for.
      const options = document.querySelectorAll('.g1-option');
      expect(options).toHaveLength(4);
      for (const option of options) {
        const clock = option.querySelector('.g1-clock')!;
        expect(option.getAttribute('data-testid')).toBe(`tr-option-${checkHands(clock)}`);
      }
    }
  }, 20000);

  it('lists the Grade 1 topics and opens one', async () => {
    renderWithProviders(<App />, ['/grade/1']);
    await routeReady();
    expect(await screen.findAllByRole('link', { name: /שעון ונתונים|עשרות שלמות|מספרים עד 100/ })).not.toHaveLength(0);
    renderWithProviders(<App />, ['/grade/1/numbers-to-100']);
    await routeReady();
    expect((await screen.findAllByRole('link')).some((link) => link.getAttribute('href') === '/grade/1/numbers-to-100/g1Chart100')).toBe(true);
  }, 20000);
});
