import { afterEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../../test/testUtils';
import { setActiveBandOverride } from '../../../bands/bands';
import { HeaderNav } from '../../HeaderNav';
import { TrainingResultsScreen } from '../../../training/components/TrainingResultsScreen';
import { PrimaryAuthShell } from '../PrimaryAuthHero';
import he from '../../../i18n/locales/he/fragments/primaryPractice.json';
import en from '../../../i18n/locales/en/fragments/primaryPractice.json';
import type { TrainingSessionResult } from '../../../types/training';

afterEach(async () => {
  setActiveBandOverride(undefined);
  await resetLanguage();
});

function keys(value: unknown, prefix = ''): string[] {
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

const result = {
  totalQuestions: 10,
  correctCount: 9,
  accuracy: 0.9,
  longestStreak: 6,
  averageMsPerQuestion: 2000,
  totalDurationMs: 20000,
} as unknown as TrainingSessionResult;

function renderResults() {
  return renderWithProviders(
    <TrainingResultsScreen
      result={result}
      mode="practice"
      improvement={null}
      personalBest={null}
      onRetrySameConfiguration={() => {}}
      onChangeSettings={() => {}}
      backTo="/"
      backLabel="back"
    />,
  );
}

describe('primary practice copy', () => {
  it('has Hebrew/English parity and no empty strings', () => {
    expect(keys(he).sort()).toEqual(keys(en).sort());
    expect(JSON.stringify(he)).not.toContain('":""');
    expect(JSON.stringify(en)).not.toContain('":""');
  });
});

describe('primary results and navigation', () => {
  it('shows the mascot and the encouraging step line in the primary band only', () => {
    setActiveBandOverride('primary');
    const { container } = renderResults();
    expect(screen.getByTestId('tr-step-line')).toHaveTextContent('כל אימון הוא צעד קדימה');
    expect(container.querySelector('.tr-results-mascot')).not.toBeNull();
    expect(screen.getByText('9/10')).toBeInTheDocument();
  });

  it('keeps the original results screen outside the primary band', () => {
    const { container } = renderResults();
    expect(screen.queryByTestId('tr-step-line')).not.toBeInTheDocument();
    expect(container.querySelector('.tr-results-mascot')).toBeNull();
  });

  it('adds a "my topics" tab in the primary band only', () => {
    setActiveBandOverride('primary');
    const { unmount } = renderWithProviders(<HeaderNav />);
    expect(screen.getByTestId('nav-topics')).toHaveAttribute('href', '/topics');
    unmount();
    setActiveBandOverride(null);
    renderWithProviders(<HeaderNav />);
    expect(screen.queryByTestId('nav-topics')).not.toBeInTheDocument();
  });

  it('wraps the auth forms with the welcome card only when primary', () => {
    const { rerender } = renderWithProviders(
      <PrimaryAuthShell primary kind="signUp">
        <p>form</p>
      </PrimaryAuthShell>,
    );
    expect(screen.getByTestId('auth-hero')).toBeInTheDocument();
    rerender(
      <PrimaryAuthShell primary={false} kind="signUp">
        <p>form</p>
      </PrimaryAuthShell>,
    );
    expect(screen.queryByTestId('auth-hero')).not.toBeInTheDocument();
  });
});
