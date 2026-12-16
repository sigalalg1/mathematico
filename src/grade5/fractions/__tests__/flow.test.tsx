import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';
import { addFrac, frac, subFrac } from '../frac';
import { Bar } from '../visuals/Bar';
import { ArrowEq } from '../visuals/ArrowEq';
import { FracText } from '../visuals/FracText';
import { Jug } from '../visuals/Jug';

describe('Grade 5 fraction pictures and notation', () => {
  it('draws a bar from its numbers: the shaded cells, the dotted cuts and the whole frame', () => {
    render(<Bar parts={3} shaded={1} split={4} />);
    const bar = screen.getByTestId('g5-bar');
    expect(bar.getAttribute('data-parts')).toBe('3');
    expect(bar.querySelectorAll('.g5-bar-cell')).toHaveLength(12);
    expect(bar.querySelectorAll('.g5-bar-cell.is-shaded')).toHaveLength(4);
    expect(bar.querySelectorAll('.g5-bar-dotted')).toHaveLength(12 - 1 - 2);
  });

  it('draws a jug marked in equal parts and filled to its level', () => {
    render(<Jug parts={5} level={2} />);
    const jug = screen.getByTestId('g5-jug');
    expect(jug.getAttribute('data-parts')).toBe('5');
    expect(jug.getAttribute('data-level')).toBe('2');
    expect(jug.querySelectorAll('.g5-jug-tick')).toHaveLength(4);
  });

  it('writes fractions stacked and mixed numbers with the whole part, never with a slash', () => {
    render(<FracText text="2_3/4 + 1/6 = ?" />);
    const fractions = screen.getAllByTestId('g5-frac');
    expect(fractions.map((node) => node.getAttribute('aria-label'))).toEqual(['2 3/4', '1/6']);
    expect(fractions[0].querySelector('.g5-frac-whole')?.textContent).toBe('2');
    expect(fractions[0].querySelector('.g5-frac-n')?.textContent).toBe('3');
    expect(fractions[0].querySelector('.g5-frac-d')?.textContent).toBe('4');
    expect(screen.getByRole('img', { name: '?' })).toBeInTheDocument();
    expect(document.body.textContent).toContain('=');
    expect(document.body.textContent).not.toContain('/');
  });

  it('draws a question mark that ends a sentence as text, and a lone question mark as an empty box', () => {
    const { container } = render(<FracText text="more than 1 kg?" />);
    expect(container.querySelectorAll('.g5-blank')).toHaveLength(0);
    expect(container.textContent).toContain('kg?');
    const other = render(<FracText text="3/4 ? 5/6" />);
    expect(other.container.querySelectorAll('.g5-blank')).toHaveLength(1);
  });

  it('shows the expand arrows with the factor, and an empty box for an unknown part', () => {
    render(<ArrowEq left="2/5" right="?/15" op="×" factor="3" />);
    const arrows = screen.getByTestId('g5-arrows');
    expect(arrows.getAttribute('data-factor')).toBe('3');
    expect(arrows.getAttribute('data-op')).toBe('×');
    expect(arrows.querySelectorAll('.g5-blank').length).toBeGreaterThan(0);
    expect(arrows.textContent).toContain('×');
  });
});

describe('Grade 5 fractions flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('lists Grade 5 with the five fractions topics', async () => {
    renderWithProviders(<App />, ['/grade/5']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/5/equal-fractions', '/grade/5/common-denominator', '/grade/5/add-subtract-fractions', '/grade/5/fraction-word-problems', '/grade/5/fractions-review']));
  }, 20000);

  it('lists a topic with its lesson and activities and opens the lesson step by step', async () => {
    renderWithProviders(<App />, ['/grade/5/equal-fractions']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/5/equal-fractions/learn/expand-and-reduce', '/grade/5/equal-fractions/g5Expand', '/grade/5/equal-fractions/g5Reduce']));
    renderWithProviders(<App />, ['/grade/5/equal-fractions/learn/expand-and-reduce']);
    await routeReady();
    expect(await screen.findByTestId('g5-lesson')).toBeInTheDocument();
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByTestId('g5-lesson-next'));
    expect(screen.getByTestId('g5-lesson-done')).toBeInTheDocument();
  }, 20000);

  it('plays a choice question: a wrong pick shows a hint, the right pick moves on', async () => {
    renderWithProviders(<App />, ['/grade/5/equal-fractions/g5Expand']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const question = await screen.findByTestId('g5-question');
    expect(question).toHaveAttribute('data-response', 'choice');
    const options = screen.getAllByRole('button').filter((button) => button.getAttribute('data-testid')?.startsWith('tr-option-'));
    expect(options.length).toBe(4);
    // the left side of "a/b = ..." is drawn stacked
    expect(within(screen.getByTestId('g5-math')).getAllByTestId('g5-frac').length).toBeGreaterThan(0);
    let solved = false;
    for (const option of options) {
      fireEvent.click(option);
      const feedback = await screen.findByTestId('g5-feedback');
      if (feedback.getAttribute('data-outcome') === 'correct') {
        solved = true;
        break;
      }
      expect(feedback.getAttribute('data-outcome')).toBe('wrong');
      await waitFor(() => expect(screen.getAllByRole('button').filter((button) => button.getAttribute('data-testid')?.startsWith('tr-option-'))[0]).not.toBeDisabled(), { timeout: 4000 });
    }
    expect(solved).toBe(true);
  }, 30000);

  it('takes a typed fraction (any equal form) in a hard subtraction, refusing a half-filled fraction kindly', async () => {
    renderWithProviders(<App />, ['/grade/5/add-subtract-fractions/g5AddSubFractions']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const question = await screen.findByTestId('g5-question');
    expect(['fraction', 'mixed']).toContain(question.getAttribute('data-response'));
    const math = screen.getByTestId('g5-math');
    const [a, b] = within(math).getAllByTestId('g5-frac').map((node) => {
      const [n, d] = (node.getAttribute('aria-label') ?? '').split('/').map(Number);
      return frac(n, d);
    });
    const isAdd = math.textContent?.includes('+') ?? false;
    const result = isAdd ? addFrac(a, b) : subFrac(a, b);
    fireEvent.change(screen.getByTestId('g5-entry-num'), { target: { value: '3' } });
    fireEvent.click(screen.getByTestId('g5-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('g5-entry-num'), { target: { value: String(result.n * 2) } });
    fireEvent.change(screen.getByTestId('g5-entry-den'), { target: { value: String(result.d * 2) } });
    fireEvent.click(screen.getByTestId('g5-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g5-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 30000);

  it('takes a number in a typed expansion question', async () => {
    renderWithProviders(<App />, ['/grade/5/equal-fractions/g5Expand']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const question = await screen.findByTestId('g5-question');
    if (question.getAttribute('data-response') === 'number') {
      fireEvent.change(screen.getByTestId('g5-entry'), { target: { value: 'x' } });
      fireEvent.click(screen.getByTestId('g5-entry-submit'));
      expect(screen.getByRole('alert')).toBeInTheDocument();
    }
  }, 30000);
});
