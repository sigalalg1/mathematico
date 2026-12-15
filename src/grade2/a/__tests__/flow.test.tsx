import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';
import { VerticalCalc } from '../visuals/VerticalCalc';
import { BaseTen } from '../visuals/BaseTen';

function mathOnScreen(): { a: number; operator: string; b: number } {
  const text = screen.getByTestId('g2-math').textContent ?? '';
  const match = text.match(/(\d+)\s*([+−])\s*(\d+)/);
  if (!match) throw new Error(`no expression in "${text}"`);
  return { a: Number(match[1]), operator: match[2], b: Number(match[3]) };
}

describe('Grade 2 base-arithmetic pictures', () => {
  it('draws a column calculation from its numbers, with the carry marks of the column engine', () => {
    render(<VerticalCalc op="+" top={27} bottom={8} marks filled={2} />);
    const vertical = screen.getByTestId('g2-vertical');
    expect(vertical.textContent).toContain('27');
    expect(vertical.textContent).toContain('35');
    expect(screen.getByTestId('g2-mark-1').textContent).toBe('1');
    expect(screen.getByTestId('g2-mark-0').textContent).toBe('');
  });

  it('draws subtraction marks (+10 and -1) and a blank result column', () => {
    render(<VerticalCalc op="−" top={42} bottom={17} marks filled={0} blank={0} />);
    expect(screen.getByTestId('g2-mark-0').textContent).toBe('+10');
    expect(screen.getByTestId('g2-mark-1').textContent).toBe('−1');
    expect(screen.getByTestId('g2-vertical').textContent).toContain('?');
  });

  it('draws the bottom number shifted left when the layout is wrong', () => {
    render(<VerticalCalc op="+" top={45} bottom={7} shift={1} />);
    const cells = screen.getByTestId('g2-vertical').querySelectorAll('.g2-vdigit');
    // two columns of top digits, then the bottom row: "7" sits in the tens column (first cell), not the ones
    expect(cells[2].textContent).toBe('7');
    expect(cells[3].textContent).toBe('');
  });

  it('draws one piece for every hundred, ten and one', () => {
    render(<BaseTen hundreds={2} tens={3} ones={4} />);
    const blocks = screen.getByTestId('g2-blocks');
    expect(blocks.querySelectorAll('.g2-flat')).toHaveLength(2);
    expect(blocks.querySelectorAll('.g2-rod2')).toHaveLength(3);
    expect(blocks.querySelectorAll('.g2-cube')).toHaveLength(4);
  });
});

describe('Grade 2 base-arithmetic flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('lists the topic with its lesson and activities and opens a lesson step by step', async () => {
    renderWithProviders(<App />, ['/grade/2/add-subtract-regroup']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/2/add-subtract-regroup/learn/regroup', '/grade/2/add-subtract-regroup/g2RegroupAdd', '/grade/2/add-subtract-regroup/g2RegroupMixed']));
    renderWithProviders(<App />, ['/grade/2/add-subtract-regroup/learn/regroup']);
    await routeReady();
    expect(await screen.findByTestId('g2-lesson')).toBeInTheDocument();
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByTestId('g2-lesson-next'));
    expect(screen.getByTestId('g2-lesson-done')).toBeInTheDocument();
  }, 20000);

  it('plays a choice question with a hint after a wrong answer that does not give the answer away', async () => {
    renderWithProviders(<App />, ['/grade/2/add-subtract-100/g2PlainAdd']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const { a, b } = mathOnScreen();
    const answer = a + b;
    expect(screen.getByTestId('g2-question')).toHaveAttribute('data-response', 'choice');
    const wrong = screen.getAllByRole('button').find((button) => button.getAttribute('data-testid')?.startsWith('tr-option-') && button.getAttribute('data-testid') !== `tr-option-${answer}`)!;
    fireEvent.click(wrong);
    await waitFor(() => expect(screen.getByTestId('g2-feedback')).toHaveAttribute('data-outcome', 'wrong'));
    expect(screen.getByTestId('g2-feedback').textContent).not.toContain(String(answer));
    await waitFor(() => expect(screen.getByTestId(`tr-option-${answer}`)).not.toBeDisabled(), { timeout: 3000 });
    fireEvent.click(screen.getByTestId(`tr-option-${answer}`));
    await waitFor(() => expect(screen.getByTestId('g2-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('takes a typed answer in a column calculation (intermediate), refusing non-numbers kindly', async () => {
    renderWithProviders(<App />, ['/grade/2/vertical-calc/g2VerticalAdd']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('g2-question')).toHaveAttribute('data-response', 'entry');
    const column = screen.getByTestId('g2-vertical');
    const digits = [...column.querySelectorAll('.g2-vdigit')].map((cell) => cell.textContent);
    const top = Number(digits.slice(0, 2).join(''));
    const bottom = Number(digits.slice(2, 4).join(''));
    // intermediate shows the regrouping marks: the ones always carry
    expect(screen.getByTestId('g2-mark-1').textContent).toBe('1');
    const input = screen.getByTestId('g2-entry');
    fireEvent.change(input, { target: { value: 'x' } });
    fireEvent.click(screen.getByTestId('g2-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: String(top + bottom) } });
    fireEvent.click(screen.getByTestId('g2-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g2-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);
});
