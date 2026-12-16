import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../../test/testUtils';
import { PrimaryScoreboard } from '../PrimaryScoreboard';
import { getPickerGrades, getPickerTopics } from '../../../topicsPicker/catalog';
import type { GameSession } from '../../../types/activity';

const grade = getPickerGrades()[0];
const topic = getPickerTopics(grade)[0];
const gameId = topic.activities[0].id;

function session(daysAgo: number, questionsCount: number, correctCount: number): GameSession {
  const done = new Date(Date.now() - daysAgo * 86_400_000 - 3_600_000);
  return {
    id: `s${daysAgo}-${questionsCount}`,
    userId: null,
    gameId,
    startedAt: done.toISOString(),
    completedAt: done.toISOString(),
    questionsCount,
    correctCount,
    mistakes: [],
  };
}

describe('PrimaryScoreboard (results page)', () => {
  it('shows a calm error panel with a retry button', () => {
    const retry = vi.fn();
    renderWithProviders(<PrimaryScoreboard sessions={[]} trainingResults={[]} hasActivity={false} error onRetry={retry} />);
    const panel = screen.getByTestId('scoreboard-error');
    fireEvent.click(within(panel).getByRole('button'));
    expect(retry).toHaveBeenCalled();
  });

  it('shows the empty state without data', () => {
    renderWithProviders(<PrimaryScoreboard sessions={[]} trainingResults={[]} hasActivity={false} />);
    expect(screen.getByTestId('scoreboard-empty')).toBeInTheDocument();
  });

  it('says "not enough data" for one session and never invents a level', () => {
    renderWithProviders(<PrimaryScoreboard sessions={[session(1, 10, 10)]} trainingResults={[]} hasActivity />);
    expect(screen.getByTestId(`scb-topic-grade-${topic.id}`)).toHaveTextContent('עוד אין מספיק נתונים');
    expect(screen.queryByTestId(`scb-topic-strong-${topic.id}`)).toBeNull();
    expect(screen.getByTestId('scoreboard-parents-summary')).toHaveTextContent('עדיין אין נושא עם מספיק נתונים');
  });

  it('shows a level, the 7-day strip, and a parents table with sample sizes', () => {
    renderWithProviders(<PrimaryScoreboard sessions={[session(1, 10, 10), session(2, 10, 9), session(3, 10, 10)]} trainingResults={[]} hasActivity />);
    expect(screen.getByTestId('scoreboard-week').children).toHaveLength(7);
    expect(screen.getByTestId(`scb-topic-strong-${topic.id}`)).toHaveTextContent('מכיר היטב');
    expect(screen.getByTestId('scoreboard-accuracy')).toHaveTextContent('97%');
    expect(screen.getByTestId('scoreboard-accuracy')).toHaveTextContent('30');
    const table = screen.getByTestId('scoreboard-table');
    expect(within(table).getByText(/97% מתוך 30/)).toBeInTheDocument();
  });

  it('offers a practice link for a topic that needs revisiting', () => {
    renderWithProviders(<PrimaryScoreboard sessions={[session(1, 10, 3), session(2, 10, 4)]} trainingResults={[]} hasActivity />);
    const link = screen.getByTestId(`scb-practice-${topic.id}`);
    expect(link.getAttribute('href')).toContain(topic.activities[0].path);
  });

  it('ignores malformed records without crashing', () => {
    const bad = [{ ...session(1, 10, 10), completedAt: 'garbage' }, { ...session(1, 10, 10), completedAt: null }] as GameSession[];
    renderWithProviders(<PrimaryScoreboard sessions={bad} trainingResults={[]} hasActivity />);
    expect(screen.getByTestId('scoreboard')).toBeInTheDocument();
  });
});
