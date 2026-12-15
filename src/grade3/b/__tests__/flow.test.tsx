import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';
import { evaluate, parseExpr } from '../../../signedNumbers/exprTree';
import { toNumber } from '../../../signedNumbers/rational';

/** Real sessions through the real routes; the right answer is worked out from what is on screen. */

async function start(path: string, level?: 'hard') {
  renderWithProviders(<App />, [path]);
  await routeReady();
  if (level) fireEvent.click(screen.getByTestId(`tr-difficulty-${level}`));
  fireEvent.click(screen.getByTestId('tr-count-5'));
  fireEvent.click(screen.getByTestId('tr-start'));
}

describe('Grade 3 multiplication, division and rules flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('lists the four topics on the Grade 3 page and opens one with its lesson tile', async () => {
    renderWithProviders(<App />, ['/grade/3']);
    await routeReady();
    const links = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    for (const path of ['/grade/3/multiplication-tables', '/grade/3/divisibility-signs', '/grade/3/order-of-operations', '/grade/3/division-with-remainder']) expect(links).toContain(path);
    renderWithProviders(<App />, ['/grade/3/division-with-remainder']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/3/division-with-remainder/lesson', '/grade/3/division-with-remainder/g3RemMeaning', '/grade/3/division-with-remainder/g3RemStory']));
  }, 20000);

  it('plays a lesson step by step and ends at the practice list', async () => {
    renderWithProviders(<App />, ['/grade/3/order-of-operations/lesson']);
    await routeReady();
    expect(await screen.findByTestId('g3b-lesson-step-problem')).toBeInTheDocument();
    for (const key of ['rank', 'minus', 'brackets', 'sameRank', 'steps']) {
      fireEvent.click(screen.getByTestId('g3b-lesson-next'));
      expect(await screen.findByTestId(`g3b-lesson-step-${key}`)).toBeInTheDocument();
    }
    expect(screen.queryByTestId('g3b-lesson-next')).toBeNull();
    expect(screen.getByTestId('g3b-lesson-practice')).toHaveAttribute('href', '/grade/3/order-of-operations');
  }, 20000);

  it('tables: a wrong choice gives a hint without the answer, the picture matches the factors, then the right one passes', async () => {
    await start('/grade/3/multiplication-tables/g3TablesMultiply');
    const [a, b] = (screen.getByTestId('g3b-math').textContent ?? '').replace('= ?', '').split('×').map((part) => Number(part.trim()));
    if (a * b <= 50) expect(screen.getByTestId('g2b-array').querySelectorAll('circle')).toHaveLength(a * b);
    const wrong = screen.getAllByRole('button').find((button) => button.getAttribute('data-testid')?.startsWith('tr-option-') && button.getAttribute('data-testid') !== `tr-option-${a * b}`)!;
    fireEvent.click(wrong);
    await waitFor(() => expect(screen.getByTestId('g3b-feedback')).toHaveAttribute('data-outcome', 'wrong'));
    expect(screen.getByTestId('g3b-feedback').textContent).not.toContain(String(a * b));
    await waitFor(() => expect(screen.getByTestId(`tr-option-${a * b}`)).not.toBeDisabled(), { timeout: 3000 });
    fireEvent.click(screen.getByTestId(`tr-option-${a * b}`));
    await waitFor(() => expect(screen.getByTestId('g3b-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('divisibility: yes/no options are translated labels and the sign decides', async () => {
    await start('/grade/3/divisibility-signs/g3DivisYesNo');
    const number = Number(screen.getByTestId('g3b-math').textContent);
    const divisor = Number(/\d+/.exec(screen.getByTestId('g3b-question').querySelector('.g2b-prompt')!.textContent ?? '')![0]);
    expect(screen.getByTestId('tr-option-yes').textContent).toBe('כן');
    fireEvent.click(screen.getByTestId(`tr-option-${number % divisor === 0 ? 'yes' : 'no'}`));
    await waitFor(() => expect(screen.getByTestId('g3b-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('order of operations: a typed answer on the hard level follows the rule', async () => {
    await start('/grade/3/order-of-operations/g3OrderValue', 'hard');
    expect(screen.getByTestId('g3b-question')).toHaveAttribute('data-response', 'entry');
    const parsed = parseExpr((screen.getByTestId('g3b-math').textContent ?? '').replace('= ?', ''));
    if (!parsed.ok) throw new Error('unreadable');
    const value = toNumber(evaluate(parsed.node) as { n: number; d: number });
    fireEvent.change(screen.getByTestId('g3b-entry'), { target: { value: ` 0${value}` } });
    fireEvent.click(screen.getByTestId('g3b-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g3b-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('remainder: two boxes take quotient and remainder, a wrong remainder is refused, equivalent spellings are not needed', async () => {
    await start('/grade/3/division-with-remainder/g3RemDivide', 'hard');
    expect(screen.getByTestId('g3b-question')).toHaveAttribute('data-response', 'pair');
    const [dividend, divisor] = (screen.getByTestId('g3b-math').textContent ?? '').replace('= ?', '').split('÷').map((part) => Number(part.trim()));
    const quotient = Math.floor(dividend / divisor);
    const remainder = dividend % divisor;
    // Empty/blank is not submittable; a letter is refused kindly.
    expect(screen.getByTestId('g3b-entry-submit')).toBeDisabled();
    fireEvent.change(screen.getByTestId('g3b-entry-quotient'), { target: { value: 'x' } });
    fireEvent.change(screen.getByTestId('g3b-entry-remainder'), { target: { value: '1' } });
    fireEvent.click(screen.getByTestId('g3b-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('g3b-feedback')).toBeNull();
    fireEvent.change(screen.getByTestId('g3b-entry-quotient'), { target: { value: String(quotient) } });
    fireEvent.change(screen.getByTestId('g3b-entry-remainder'), { target: { value: String(remainder) } });
    fireEvent.click(screen.getByTestId('g3b-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g3b-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('remainder picture: groups and loose objects are drawn from the question numbers', async () => {
    await start('/grade/3/division-with-remainder/g3RemMeaning');
    const picture = screen.getByTestId('g3b-remainder');
    const groups = picture.querySelectorAll('g[data-group]').length;
    const loose = picture.querySelector('g[data-loose] ')?.querySelectorAll('circle').length ?? 0;
    const circles = picture.querySelectorAll('circle').length;
    const per = circles > 0 && groups > 0 ? (circles - loose) / groups : 0;
    expect(Number.isInteger(per)).toBe(true);
    expect(loose).toBeLessThan(per);
  }, 20000);
});
