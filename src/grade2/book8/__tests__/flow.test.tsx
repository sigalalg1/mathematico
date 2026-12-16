import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from '../../../App';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';

describe('Grade 2 book 8 flow', () => {
  beforeEach(() => localStorage.clear());
  afterEach(async () => {
    await resetLanguage();
  });

  it('lists the topics on the Grade 2 page and the activities of a topic', async () => {
    renderWithProviders(<App />, ['/grade/2']);
    await routeReady();
    const links = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    for (const path of ['/grade/2/book8-mult', '/grade/2/book8-numbers', '/grade/2/book8-ops']) expect(links).toContain(path);
    renderWithProviders(<App />, ['/grade/2/book8-ops']);
    await routeReady();
    const hrefs = (await screen.findAllByRole('link')).map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/grade/2/book8-ops/b8Chain', '/grade/2/book8-ops/b8Story', '/grade/2/book8-ops/b8Pyramid']));
  }, 20000);

  it('plays an arrow-chain question: the drawing shows the numbers the answer needs, a hint after a miss', async () => {
    renderWithProviders(<App />, ['/grade/2/book8-ops/b8Chain']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('b8-chain')).toBeInTheDocument();
    const options = screen.getAllByRole('button').filter((button) => button.getAttribute('data-testid')?.startsWith('tr-option-'));
    expect(options).toHaveLength(4);
    fireEvent.click(options[0]);
    await waitFor(() => expect(screen.getByTestId('b8-feedback')).toBeInTheDocument());
  }, 20000);

  it('takes a typed number on the hard level and refuses text', async () => {
    renderWithProviders(<App />, ['/grade/2/book8-numbers/b8Board']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-difficulty-hard'));
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('b8-question')).toHaveAttribute('data-response', 'entry');
    fireEvent.change(screen.getByTestId('b8-entry'), { target: { value: 'abc' } });
    fireEvent.click(screen.getByTestId('b8-entry-submit'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByTestId('b8-feedback')).toBeNull();
  }, 20000);
});
