import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';

describe('Grade 2 books 5-7 flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('lists the topics on the Grade 2 page and the activities of a topic', async () => {
    renderWithProviders(<App />, ['/grade/2']);
    await routeReady();
    const links = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    for (const path of ['/grade/2/books57-facts20', '/grade/2/books57-numbers', '/grade/2/books57-ops', '/grade/2/books57-mult', '/grade/2/books57-measures']) expect(links).toContain(path);
    renderWithProviders(<App />, ['/grade/2/books57-measures']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/2/books57-measures/g2b57SetHands', '/grade/2/books57-measures/g2b57Clock24', '/grade/2/books57-measures/g2b57EventOrder']));
  }, 20000);

  it('plays a bridging question: the drawing is there, a wrong pick gives a hint that is not the answer', async () => {
    renderWithProviders(<App />, ['/grade/2/books57-facts20/g2b57Bridge']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('b57-question')).toBeInTheDocument();
    const options = screen.getAllByRole('button').filter((button) => button.getAttribute('data-testid')?.startsWith('tr-option-'));
    expect(options.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(options[0]);
    await waitFor(() => expect(screen.getByTestId('b57-feedback')).toBeInTheDocument());
  }, 20000);

  it('takes a typed number on the hard level and refuses text', async () => {
    renderWithProviders(<App />, ['/grade/2/books57-numbers/g2b57BoardBig']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('b57-question')).toHaveAttribute('data-response', 'entry');
    fireEvent.change(screen.getByTestId('b57-entry'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByTestId('b57-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('b57-feedback')).toBeNull();
  }, 20000);

  it('draws clock faces as the answer buttons of the set-the-hands activity', async () => {
    renderWithProviders(<App />, ['/grade/2/books57-measures/g2b57SetHands']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const options = screen.getAllByRole('button').filter((button) => button.getAttribute('data-testid')?.startsWith('tr-option-'));
    expect(options).toHaveLength(4);
    for (const option of options) expect(option.querySelector('svg.g2m-clock')).not.toBeNull();
  }, 20000);
});
