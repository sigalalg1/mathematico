import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';
import { NumberLine } from '../visuals/NumberLine';
import { PlaceChart } from '../visuals/PlaceChart';
import { ShiftChart } from '../visuals/ShiftChart';
import { SequenceStrip } from '../visuals/SequenceStrip';

describe('Grade 3 pictures', () => {
  it('draws the place-value chart from the number: thousands, hundreds, tens, ones', () => {
    render(<PlaceChart value={3407} columns={4} blank={null} />);
    expect([3, 2, 1, 0].map((column) => screen.getByTestId(`g3-chart-${column}`).textContent)).toEqual(['3', '4', '0', '7']);
  });

  it('leaves the leading column empty for a shorter number and shows a blank column as a question mark', () => {
    render(<PlaceChart value={345} columns={4} blank={1} />);
    expect(screen.getByTestId('g3-chart-3').textContent).toBe('');
    expect(screen.getByTestId('g3-chart-1').textContent).toBe('?');
    expect(screen.getByTestId('g3-chart-0').textContent).toBe('5');
  });

  it('puts the marker at its true place on the number line, also between two ticks', () => {
    render(<NumberLine lo={340} hi={350} marker={347} label="value" ends />);
    const line = screen.getByTestId('g3-line');
    expect(line.getAttribute('data-marker')).toBe('347');
    const dot = line.querySelector('circle')!;
    const x = Number(dot.getAttribute('cx'));
    // the line spans x = 24 .. 336: 347 is 70% of the way
    expect(x).toBeCloseTo(24 + 0.7 * 312, 5);
    expect(line.textContent).toContain('340');
    expect(line.textContent).toContain('350');
  });

  it('writes numbers of four digits with a separator in a sequence', () => {
    render(<SequenceStrip terms={[9997, 9998, null, 10000]} />);
    expect(screen.getByTestId('g3-sequence').textContent).toBe('9,9979,998?10,000');
  });

  it('draws both rows of the shift picture from its two numbers', () => {
    render(<ShiftChart from={34} to={3400} dir="mul" factor={100} hideTo={false} />);
    const picture = screen.getByTestId('g3-shift');
    expect(picture.getAttribute('data-to')).toBe('3400');
    expect(picture.textContent).toContain('× 100');
    expect(picture.querySelectorAll('.g3-chart')).toHaveLength(2);
  });
});

describe('Grade 3 flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('lists the topic with its lessons and activities and opens a lesson step by step', async () => {
    renderWithProviders(<App />, ['/grade/3/numbers-to-10000']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/3/numbers-to-10000/learn/thousands', '/grade/3/numbers-to-10000/g3Place10000', '/grade/3/numbers-to-10000/g3Round10000']));
    renderWithProviders(<App />, ['/grade/3/numbers-to-10000/learn/thousands']);
    await routeReady();
    expect(await screen.findByTestId('g3-lesson')).toBeInTheDocument();
    for (let i = 0; i < 2; i += 1) fireEvent.click(screen.getByTestId('g3-lesson-next'));
    expect(screen.getByTestId('g3-lesson-done')).toBeInTheDocument();
  }, 20000);

  it('plays a choice question with a hint after a wrong answer that does not give the answer away', async () => {
    renderWithProviders(<App />, ['/grade/3/add-subtract-1000/g3Add1000']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('g3-question')).toHaveAttribute('data-response', 'choice');
    const digits = [...screen.getByTestId('g2-vertical').querySelectorAll('.g2-vdigit')].map((cell) => cell.textContent);
    const top = Number(digits.slice(0, 3).join(''));
    const bottom = Number(digits.slice(3, 6).join(''));
    const answer = top + bottom;
    const wrong = screen.getAllByRole('button').find((button) => button.getAttribute('data-testid')?.startsWith('tr-option-') && button.getAttribute('data-testid') !== `tr-option-${answer}`)!;
    fireEvent.click(wrong);
    await waitFor(() => expect(screen.getByTestId('g3-feedback')).toHaveAttribute('data-outcome', 'wrong'));
    expect(screen.getByTestId('g3-feedback').textContent).not.toContain(String(answer));
    await waitFor(() => expect(screen.getByTestId(`tr-option-${answer}`)).not.toBeDisabled(), { timeout: 3000 });
    fireEvent.click(screen.getByTestId(`tr-option-${answer}`));
    await waitFor(() => expect(screen.getByTestId('g3-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('takes a typed answer with a thousands separator in a four-digit subtraction (hard), refusing non-numbers kindly', async () => {
    renderWithProviders(<App />, ['/grade/3/add-subtract-10000/g3Sub10000']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('g3-question')).toHaveAttribute('data-response', 'entry');
    const digits = [...screen.getByTestId('g2-vertical').querySelectorAll('.g2-vdigit')].map((cell) => cell.textContent ?? '');
    const columns = digits.length / 2;
    const top = Number(digits.slice(0, columns).join(''));
    const bottom = Number(digits.slice(columns, columns * 2).join(''));
    const input = screen.getByTestId('g3-entry');
    fireEvent.change(input, { target: { value: 'x' } });
    fireEvent.click(screen.getByTestId('g3-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    const answer = top - bottom;
    fireEvent.change(input, { target: { value: answer >= 1000 ? `${Math.floor(answer / 1000)},${String(answer % 1000).padStart(3, '0')}` : String(answer) } });
    fireEvent.click(screen.getByTestId('g3-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g3-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('shows four-digit options with a separator while the option value stays plain', async () => {
    renderWithProviders(<App />, ['/grade/3/numbers-to-10000/g3Compare10000']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const options = screen.getAllByRole('button').filter((button) => button.getAttribute('data-testid')?.startsWith('tr-option-'));
    expect(options.length).toBeGreaterThan(1);
    const plain = options.filter((button) => /^tr-option-\d{4}$/.test(button.getAttribute('data-testid') ?? ''));
    for (const button of plain) {
      const value = (button.getAttribute('data-testid') ?? '').replace('tr-option-', '');
      expect(button.textContent).toContain(`${value[0]},${value.slice(1)}`);
    }
  }, 20000);
});
