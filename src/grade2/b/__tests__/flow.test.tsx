import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';

/** Real sessions through the real routes; the right answer is worked out from what is on screen. */

describe('Grade 2 multiplication and division flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('lists the topics on the Grade 2 page and opens one with its lesson tile', async () => {
    renderWithProviders(<App />, ['/grade/2']);
    await routeReady();
    const links = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    for (const path of ['/grade/2/multiplication-meaning', '/grade/2/division-meaning', '/grade/2/times-tables']) expect(links).toContain(path);
    renderWithProviders(<App />, ['/grade/2/times-tables']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/2/times-tables/lesson', '/grade/2/times-tables/g2TablesMultiply', '/grade/2/times-tables/g2TablesDivide', '/grade/2/times-tables/g2TablesSkip']));
  }, 20000);

  it('plays a lesson step by step and ends at the practice list', async () => {
    renderWithProviders(<App />, ['/grade/2/multiplication-meaning/lesson']);
    await routeReady();
    expect(await screen.findByTestId('g2b-lesson-step-groups')).toBeInTheDocument();
    for (const key of ['sentence', 'array', 'jumps']) {
      fireEvent.click(screen.getByTestId('g2b-lesson-next'));
      expect(await screen.findByTestId(`g2b-lesson-step-${key}`)).toBeInTheDocument();
    }
    expect(screen.queryByTestId('g2b-lesson-next')).toBeNull();
    expect(screen.getByTestId('g2b-lesson-practice')).toHaveAttribute('href', '/grade/2/multiplication-meaning');
  }, 20000);

  it('plays the first questions of the tables drill by choosing answers, with a hint after a wrong one', async () => {
    renderWithProviders(<App />, ['/grade/2/times-tables/g2TablesMultiply']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));

    for (let i = 0; i < 2; i += 1) {
      const [a, b] = (screen.getByTestId('g2b-math').textContent ?? '').replace('= ?', '').split('×').map((part) => Number(part.trim()));
      expect(screen.getByTestId('g2b-question')).toHaveAttribute('data-response', 'choice');
      // The picture is drawn from the same factors as the answer.
      expect(screen.getByTestId('g2b-array').querySelectorAll('circle')).toHaveLength(a * b);
      if (i === 0) {
        const wrong = screen.getAllByRole('button').find((button) => button.getAttribute('data-testid')?.startsWith('tr-option-') && button.getAttribute('data-testid') !== `tr-option-${a * b}`)!;
        fireEvent.click(wrong);
        await waitFor(() => expect(screen.getByTestId('g2b-feedback')).toHaveAttribute('data-outcome', 'wrong'));
        expect(screen.getByTestId('g2b-feedback').textContent).not.toContain(String(a * b));
        await waitFor(() => expect(screen.getByTestId(`tr-option-${a * b}`)).not.toBeDisabled(), { timeout: 3000 });
      }
      fireEvent.click(screen.getByTestId(`tr-option-${a * b}`));
      await waitFor(() => expect(screen.getByTestId('g2b-feedback')).toHaveAttribute('data-outcome', 'correct'));
      if (i < 1) await waitFor(() => expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(i + 2)), { timeout: 3000 });
    }
  }, 20000);

  it('takes a typed sentence on the hard level, in either factor order and with equivalent spellings', async () => {
    renderWithProviders(<App />, ['/grade/2/multiplication-meaning/g2MultRepeated']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));

    expect(screen.getByTestId('g2b-question')).toHaveAttribute('data-response', 'sentence');
    const terms = (screen.getByTestId('g2b-math').textContent ?? '').split('+').map((part) => Number(part.trim()));
    const input = screen.getByTestId('g2b-entry');
    // Not a sentence: kindly refused, nothing recorded.
    fireEvent.change(input, { target: { value: 'abc' } });
    fireEvent.click(screen.getByTestId('g2b-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('g2b-feedback')).toBeNull();
    // The factors the other way round, typed with an x, are right.
    fireEvent.change(input, { target: { value: `${terms[0]}x${terms.length}` } });
    fireEvent.click(screen.getByTestId('g2b-entry-submit'));
    await waitFor(() => expect(screen.getByTestId('g2b-feedback')).toHaveAttribute('data-outcome', 'correct'));
  }, 20000);

  it('draws option pictures from their own keys', async () => {
    renderWithProviders(<App />, ['/grade/2/multiplication-meaning/g2MultDraw']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const options = document.querySelectorAll('.g2b-option');
    expect(options).toHaveLength(4);
    for (const option of options) {
      const key = option.getAttribute('data-testid')!.replace('tr-option-', '');
      const [, count, size] = /^g(\d+)x(\d+)$/.exec(key)!;
      expect(option.querySelectorAll('g[data-group]')).toHaveLength(Number(count));
      expect(option.querySelectorAll('circle')).toHaveLength(Number(count) * Number(size));
    }
  }, 20000);
});
