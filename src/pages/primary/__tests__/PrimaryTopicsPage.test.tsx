import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../../test/testUtils';
import { setActiveBandOverride } from '../../../bands/bands';
import { PrimaryTopicsPage } from '../PrimaryTopicsPage';
import { lastChoicesKey, writeLastChoices } from '../../../topicsPicker/lastChoices';

beforeEach(() => {
  localStorage.clear();
  setActiveBandOverride('primary');
});

afterEach(async () => {
  setActiveBandOverride(undefined);
  await resetLanguage();
});

describe('/topics?activity=<id>', () => {
  it('opens with that activity, its topic and grade selected, without storing it as the last choice', async () => {
    renderWithProviders(<PrimaryPage />, ['/topics?activity=basketballMonkey']);
    const card = await screen.findByTestId('topic-card-multiplication');
    expect(card).toHaveAttribute('aria-pressed', 'true');
    const radios = screen.getByTestId('topics-activities').querySelectorAll('input[type=radio]');
    const checked = [...radios].filter((radio) => (radio as HTMLInputElement).checked) as HTMLInputElement[];
    expect(checked).toHaveLength(1);
    expect(checked[0].value).toBe('basketballMonkey');
    expect(screen.getByTestId('topics-start')).toBeInTheDocument();
    expect(localStorage.getItem(lastChoicesKey(null))).toBeNull();
  });

  it('wins over the remembered last choice', async () => {
    writeLastChoices(null, { gradeId: 4, topicId: 'multiplication', activityId: 'multiplicationTables', count: null, difficulties: {} });
    renderWithProviders(<PrimaryPage />, ['/topics?activity=basketballMonkey']);
    await screen.findByTestId('topic-card-multiplication');
    const checked = screen.getByTestId('topics-activities').querySelector('input[type=radio]:checked') as HTMLInputElement;
    expect(checked.value).toBe('basketballMonkey');
  });

  it('ignores an unknown id and falls back to the remembered choice', async () => {
    writeLastChoices(null, { gradeId: 4, topicId: 'multiplication', activityId: 'multiplicationTables', count: null, difficulties: {} });
    renderWithProviders(<PrimaryPage />, ['/topics?activity=nope']);
    await screen.findByTestId('topic-card-multiplication');
    const checked = screen.getByTestId('topics-activities').querySelector('input[type=radio]:checked') as HTMLInputElement;
    expect(checked.value).toBe('multiplicationTables');
  });

  it('with an unknown id and nothing remembered, nothing is selected', async () => {
    renderWithProviders(<PrimaryPage />, ['/topics?activity=nope']);
    await screen.findByTestId('topics-panel-empty');
    expect(screen.getByTestId('topics-start-disabled')).toBeDisabled();
  });
});

function PrimaryPage() {
  return <PrimaryTopicsPage />;
}
