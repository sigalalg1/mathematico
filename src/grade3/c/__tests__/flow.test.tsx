import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';
import { layoutAnswers, longDivision } from '../division';
import { wordLetters, letterValue, wordValue } from '../gematria';

/** Real sessions through the real routes; the right answer is worked out from what is on screen. */

async function start(path: string, level?: string) {
  renderWithProviders(<App />, [path]);
  await routeReady();
  if (level) fireEvent.click(screen.getByTestId(`tr-difficulty-${level}`));
  fireEvent.click(screen.getByTestId('tr-count-5'));
  fireEvent.click(screen.getByTestId('tr-start'));
}

function fillBoxes(values: number[]) {
  values.forEach((value, index) => fireEvent.change(screen.getByTestId(`g3c-box-${index}`), { target: { value: String(value) } }));
}

describe('Grade 3 part C flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('lists the four topics on the Grade 3 page and each topic page lists its lesson and activities', async () => {
    renderWithProviders(<App />, ['/grade/3']);
    await routeReady();
    const links = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    for (const path of ['/grade/3/distributive', '/grade/3/division-one-digit', '/grade/3/gematria', '/grade/3/time']) expect(links).toContain(path);
    renderWithProviders(<App />, ['/grade/3/time']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/3/time/lesson', '/grade/3/time/g3ClockRead', '/grade/3/time/g3Elapsed', '/grade/3/time/g3Schedule']));
  }, 20000);

  it('plays a lesson step by step and ends at the practice list', async () => {
    renderWithProviders(<App />, ['/grade/3/division-one-digit/lesson']);
    await routeReady();
    expect(await screen.findByTestId('g3c-lesson-step-bar')).toBeInTheDocument();
    for (const key of ['partial', 'long', 'check']) {
      fireEvent.click(screen.getByTestId('g3c-lesson-next'));
      expect(await screen.findByTestId(`g3c-lesson-step-${key}`)).toBeInTheDocument();
    }
    expect(screen.queryByTestId('g3c-lesson-next')).toBeNull();
    expect(screen.getByTestId('g3c-lesson-practice')).toHaveAttribute('href', '/grade/3/division-one-digit');
  }, 20000);

  it('distributive steps: the area model shows the same numbers the three boxes are checked against; a wrong box gets a hint without the answer', async () => {
    await start('/grade/3/distributive/g3DistSteps');
    const area = screen.getByTestId('g3c-area');
    const a = Number(area.getAttribute('data-a'));
    const b1 = Number(area.getAttribute('data-b1'));
    const b2 = Number(area.getAttribute('data-b2'));
    expect(screen.getByTestId('g3c-question')).toHaveAttribute('data-response', 'steps');
    // Submit stays disabled until every box has a number.
    expect(screen.getByTestId('g3c-entry-submit')).toBeDisabled();
    fillBoxes([a * b1 + 1, a * b2, a * (b1 + b2)]);
    fireEvent.click(screen.getByTestId('g3c-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g3c-feedback')).toHaveAttribute('data-outcome', 'wrong'));
    expect(screen.getByTestId('g3c-feedback').textContent).not.toContain(String(a * (b1 + b2)));
    await waitFor(() => expect(screen.getByTestId('g3c-box-0')).not.toBeDisabled(), { timeout: 3000 });
    fillBoxes([a * b1, a * b2, a * (b1 + b2)]);
    fireEvent.click(screen.getByTestId('g3c-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g3c-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('long division: boxes sit in the grid under the dividend digits and take the step answers', async () => {
    await start('/grade/3/division-one-digit/g3DivLong', 'hard');
    const grid = screen.getByTestId('g3c-longdiv');
    const dividend = Number(grid.getAttribute('data-dividend'));
    const divisor = Number(grid.getAttribute('data-divisor'));
    expect(dividend).toBeGreaterThanOrEqual(100);
    const answers = layoutAnswers(longDivision(dividend, divisor));
    expect(grid.querySelectorAll('input')).toHaveLength(answers.length);
    expect(grid.querySelectorAll('.is-digit')).toHaveLength(3);
    fillBoxes(answers);
    fireEvent.click(screen.getByTestId('g3c-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g3c-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('quotient entry: a typed whole quotient, leading zeros and spaces are fine, text is refused', async () => {
    await start('/grade/3/division-one-digit/g3DivQuotient');
    const grid = screen.getByTestId('g3c-longdiv');
    const quotient = Number(grid.getAttribute('data-dividend')) / Number(grid.getAttribute('data-divisor'));
    fireEvent.change(screen.getByTestId('g3c-entry'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByTestId('g3c-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('g3c-entry'), { target: { value: ` 0${quotient}` } });
    fireEvent.click(screen.getByTestId('g3c-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g3c-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('gematria word: a box per letter plus the total, built from the Hebrew word shown', async () => {
    await start('/grade/3/gematria/g3GemWord');
    const word = screen.getByTestId('g3c-letters').textContent ?? '';
    const values = [...wordLetters(word).map(letterValue), wordValue(word)];
    expect(screen.getByTestId('g3c-rows').querySelectorAll('input')).toHaveLength(values.length);
    fillBoxes(values);
    fireEvent.click(screen.getByTestId('g3c-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g3c-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('clock reading on the intermediate level: two boxes for hour and minutes, read from the hands drawn', async () => {
    await start('/grade/3/time/g3ClockRead', 'intermediate');
    const clock = document.querySelector('svg[data-hour]')!;
    fillBoxes([Number(clock.getAttribute('data-hour')), Number(clock.getAttribute('data-minute'))]);
    fireEvent.click(screen.getByTestId('g3c-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g3c-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);
});
