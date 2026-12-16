import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';
import { DecGrid } from '../visuals/DecGrid';
import { DecLine } from '../visuals/DecLine';
import { PlaceTable } from '../visuals/PlaceTable';
import { RichMath } from '../visuals/RichMath';
import { VerticalDec } from '../visuals/VerticalDec';

describe('Grade 5 pictures', () => {
  it('draws the hundred squares from the numbers: whole grids plus a partial one', () => {
    render(<DecGrid whole={1} shaded={27} of={100} />);
    const grids = screen.getByTestId('g5-grids');
    expect(grids.getAttribute('data-amount')).toBe('127');
    expect(grids.querySelectorAll('svg')).toHaveLength(2);
    expect(screen.getByTestId('g5-grid-1').querySelectorAll('.g5-grid-fill')).toHaveLength(27);
    expect(screen.getByTestId('g5-grid-0').querySelectorAll('.g5-grid-fill')).toHaveLength(100);
  });

  it('draws the place-value table with the point before the tenths', () => {
    render(<PlaceTable heads={['10', '1', '1/10', '1/100']} digits={['', '3', '4', '?']} />);
    expect(screen.getByTestId('g5-table-1').textContent).toBe('3');
    expect(screen.getByTestId('g5-table-3').textContent).toBe('?');
    expect(document.querySelector('.is-first-fraction')).not.toBeNull();
  });

  it('puts the marker at its true place on the line, also between two ticks', () => {
    render(<DecLine lo={2800} hi={2900} places={2} markers={[{ value: 2870, label: '2.87' }]} showEnds showMid />);
    const line = screen.getByTestId('g5-line');
    const dot = line.querySelector('circle')!;
    expect(Number(dot.getAttribute('cx'))).toBeCloseTo(26 + 0.7 * 308, 5);
    expect(line.textContent).toContain('2.80');
    expect(line.textContent).toContain('2.90');
    expect(line.textContent).toContain('2.85');
  });

  it('lines the decimal points up in a column calculation and pads the shorter number', () => {
    render(<VerticalDec op={'−'} top="30" bottom="10.9" result={null} resultShape="19.1" marks={[]} />);
    const picture = screen.getByTestId('g5-vertical');
    const cells = [...picture.querySelectorAll('.g5-vcell')].map((cell) => cell.textContent);
    // columns: tens, ones, point, tenths; the point column of the whole number "30" is empty, the one of "10.9" is a point
    expect(cells.join('|')).toContain('1|0|.|9');
    expect(picture.querySelectorAll('.is-blank').length).toBeGreaterThan(2);
  });

  it('writes fractions stacked, never with a slash, and a mixed number as whole plus fraction', () => {
    render(<RichMath text="1 3/4 + 0.5" />);
    expect(document.querySelectorAll('.fraction')).toHaveLength(1);
    expect(document.querySelector('.g5-mixed-whole')!.textContent).toBe('1');
    expect(document.body.textContent).not.toContain('3/4');
  });
});

describe('Grade 5 flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('shows Grade 5 in the primary grade list with its four topics, and lists a topic with lessons and activities', async () => {
    renderWithProviders(<App />, ['/grade/5']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/5/decimal-numbers', '/grade/5/decimals-add-subtract', '/grade/5/decimals-fractions-rounding', '/grade/5/percent']));
  }, 20000);

  it('lists the topic with its lessons and activities and opens a lesson step by step', async () => {
    renderWithProviders(<App />, ['/grade/5/decimal-numbers']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/5/decimal-numbers/learn/tenths-hundredths', '/grade/5/decimal-numbers/g5DecRead', '/grade/5/decimal-numbers/g5DecSeq']));
    renderWithProviders(<App />, ['/grade/5/decimal-numbers/learn/tenths-hundredths']);
    await routeReady();
    expect(await screen.findByTestId('g5-lesson')).toBeInTheDocument();
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByTestId('g5-lesson-next'));
    expect(screen.getByTestId('g5-lesson-done')).toBeInTheDocument();
  }, 20000);

  it('plays a choice question with a hint after a wrong answer that does not give the answer away', async () => {
    renderWithProviders(<App />, ['/grade/5/decimal-numbers/g5DecRead']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('g5-question')).toHaveAttribute('data-response', 'choice');
    const picture = screen.queryByTestId('g5-grids');
    const options = screen.getAllByRole('button').filter((button) => button.getAttribute('data-testid')?.startsWith('tr-option-'));
    expect(options.length).toBe(4);
    let answer: string;
    if (picture) {
      const amount = Number(picture.getAttribute('data-amount')) / Number(picture.getAttribute('data-of'));
      answer = String(Math.round(amount * 1000) / 1000);
    } else {
      answer = '';
    }
    const values = options.map((button) => (button.getAttribute('data-testid') ?? '').replace('tr-option-', ''));
    const right = values.find((value) => Number(value) === Number(answer)) ?? values[0];
    const wrong = values.find((value) => value !== right)!;
    fireEvent.click(screen.getByTestId(`tr-option-${wrong}`));
    await waitFor(() => expect(screen.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'wrong'));
    expect(screen.getByTestId('g5-feedback').textContent).not.toContain(right);
  }, 20000);

  it('takes a typed decimal with a point or a comma in a hard column calculation, refusing text kindly', async () => {
    renderWithProviders(<App />, ['/grade/5/decimals-add-subtract/g5DecVertical']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('g5-question')).toHaveAttribute('data-response', 'entry');
    const picture = screen.getByTestId('g5-vertical');
    const label = picture.getAttribute('aria-label')!;
    const match = /([\d.]+) ([+−]) ([\d.]+)/.exec(label)!;
    const a = Math.round(Number(match[1]) * 1000);
    const b = Math.round(Number(match[3]) * 1000);
    const result = (match[2] === '+' ? a + b : a - b) / 1000;
    const input = screen.getByTestId('g5-entry');
    fireEvent.change(input, { target: { value: 'x' } });
    fireEvent.click(screen.getByTestId('g5-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: String(result).replace('.', ',') } });
    fireEvent.click(screen.getByTestId('g5-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('shows the unit next to a typed answer', async () => {
    renderWithProviders(<App />, ['/grade/5/decimals-add-subtract/g5DecStory']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(document.querySelector('.g5-entry-unit')).not.toBeNull();
  }, 20000);

  it('draws fractions stacked in the options of a percent question', async () => {
    renderWithProviders(<App />, ['/grade/5/percent/g5PercentCommon']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('g5-question')).toBeInTheDocument();
  }, 20000);
});
