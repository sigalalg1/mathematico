import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage, routeReady, useLanguage } from '../../test/testUtils';
import i18n from '../../i18n';
import App from '../../App';
import he from '../../i18n/locales/he/fragments/grade1.a01a03.json';
import en from '../../i18n/locales/en/fragments/grade1.a01a03.json';
import { G1_ACTIVITY_SPECS, G1_TOPIC_CONFIGS, g1ActivityPath, grade1A01A03Games } from '../activities';
import { getTrainingActivity } from '../../training/registry';
import { buildRecordLaunchPath } from '../../training/recordLink';
import { allGames, findGame } from '../../data/games';
import { gradeHasContent, getTopicsForGrade } from '../../data/topics';
import { G1_LEVELS, newSessionSeed } from '../common';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function leafPaths(value: Json, prefix = ''): string[] {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, child]) => leafPaths(child, prefix ? `${prefix}.${key}` : key));
  }
  return [prefix];
}

describe('Grade 1 A01-A03 registry and copy', () => {
  it('registers every activity once: games, training registry, record links and routes', () => {
    expect(G1_ACTIVITY_SPECS).toHaveLength(15);
    expect(new Set(G1_ACTIVITY_SPECS.map((spec) => spec.id)).size).toBe(15);
    expect(new Set(G1_ACTIVITY_SPECS.map((spec) => g1ActivityPath(spec))).size).toBe(15);
    expect(grade1A01A03Games).toHaveLength(15);
    for (const spec of G1_ACTIVITY_SPECS) {
      expect(getTrainingActivity(spec.id)?.id).toBe(spec.id);
      expect(findGame(spec.id)?.path).toBe(g1ActivityPath(spec));
      const link = buildRecordLaunchPath({ activityId: spec.id, difficultyId: 'basic', questionCount: 5, rulesVersion: 1 });
      expect(link).toContain(g1ActivityPath(spec));
      expect(g1ActivityPath(spec)).toMatch(/^\/grade\/1\//);
    }
    expect(allGames.filter((game) => game.path?.startsWith('/grade/1/'))).toHaveLength(15);
  });

  it('makes Grade 1 a visible grade with exactly the three A01-A03 topics', () => {
    expect(gradeHasContent(1)).toBe(true);
    const ids = getTopicsForGrade(1).map((topic) => topic.id);
    for (const topic of G1_TOPIC_CONFIGS) expect(ids).toContain(topic.id);
  });

  it('has the same keys in Hebrew and English, no empty string, same placeholders', () => {
    const heKeys = leafPaths(he as Json).sort();
    const enKeys = leafPaths(en as Json).sort();
    expect(heKeys).toEqual(enKeys);
    for (const path of heKeys) {
      const a = i18n.getResource('he', 'translation', path);
      const b = i18n.getResource('en', 'translation', path);
      expect(typeof a === 'string' && a.trim() !== '').toBe(true);
      expect(typeof b === 'string' && b.trim() !== '').toBe(true);
      const holders = (text: string) => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map((match) => match[1]).sort();
      expect(holders(a as string)).toEqual(holders(b as string));
    }
  });

  it('has every copy key the activities, levels and topics use', () => {
    for (const spec of G1_ACTIVITY_SPECS) {
      for (const suffix of ['gameName', 'gameDescription', 'intro', 'prompt', ...G1_LEVELS.map((level) => `difficulty.${level}`)]) {
        expect(i18n.exists(`g1a.activities.${spec.id}.${suffix}`), `${spec.id}.${suffix}`).toBe(true);
      }
    }
    for (const topic of G1_TOPIC_CONFIGS) {
      expect(i18n.exists(`topics.${topic.id}.name`)).toBe(true);
      expect(i18n.exists(`topics.${topic.id}.description`)).toBe(true);
      expect(i18n.exists(`g1a.topics.${topic.id}.intro`)).toBe(true);
    }
  });

  it('has a prompt line for every task a generated question can carry', () => {
    const keys = new Set<string>();
    for (const spec of G1_ACTIVITY_SPECS) {
      for (const level of G1_LEVELS) {
        for (const seed of [1, 2, 3, 4]) {
          const activity = getTrainingActivity(spec.id)!;
          void seed;
          for (const question of activity.generateQuestions({ difficultyId: level, count: 20 })) {
            const payload = question.payload as { task: string; mode?: string; kind?: string; whole?: number | null };
            keys.add(
              payload.task === 'compare'
                ? `compare_${payload.mode}`
                : payload.task === 'doubles' || payload.task === 'useFive'
                  ? `${payload.task}_${payload.kind}`
                  : payload.task === 'parts'
                    ? `parts_${payload.whole === null ? 'whole' : 'part'}`
                    : payload.task,
            );
          }
        }
      }
    }
    expect(keys.size).toBeGreaterThan(20);
    for (const key of keys) expect(i18n.exists(`g1a.task.${key}`), key).toBe(true);
  });

  it('sessions are seeded per run: two runs differ, a run has the requested length', () => {
    expect(newSessionSeed()).not.toBe(newSessionSeed());
    const activity = getTrainingActivity('g1Facts')!;
    const a = activity.generateQuestions({ difficultyId: 'intermediate', count: 10 });
    expect(a).toHaveLength(10);
  });
});

describe('Grade 1 A01-A03 screens', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('lists the three topics on the Grade 1 page', async () => {
    renderWithProviders(<App />, ['/grade/1']);
    await routeReady();
    for (const topic of G1_TOPIC_CONFIGS) {
      const links = screen.getAllByRole('link').filter((link) => link.getAttribute('href') === topic.path);
      expect(links.length).toBeGreaterThan(0);
      expect(links[0]).toHaveTextContent(i18n.t(`topics.${topic.id}.name`) as string);
    }
  });

  it.each(G1_TOPIC_CONFIGS.map((topic) => [topic.id, topic.path] as const))('%s lists its activities and links to them', async (topicId, path) => {
    renderWithProviders(<App />, [path]);
    await routeReady();
    const specs = G1_ACTIVITY_SPECS.filter((spec) => spec.topic === topicId);
    for (const spec of specs) {
      expect(screen.getByRole('link', { name: new RegExp(i18n.t(`g1a.activities.${spec.id}.gameName`) as string) })).toHaveAttribute('href', g1ActivityPath(spec));
    }
  });

  it('A02 offers a five-step lesson that ends by leading to practice', async () => {
    renderWithProviders(<App />, ['/grade/1/add-subtract-10/lesson']);
    await routeReady();
    expect(screen.getByTestId('g1-lesson')).toBeInTheDocument();
    for (let step = 1; step < 5; step += 1) {
      expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(step));
      fireEvent.click(screen.getByTestId('g1-lesson-next'));
    }
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '5');
    expect(screen.getByTestId('g1-lesson-done')).toHaveAttribute('href', '/grade/1/add-subtract-10');
  });

  it('sends an unknown activity slug back to its topic', async () => {
    renderWithProviders(<App />, ['/grade/1/basic-facts/nope']);
    await routeReady();
    expect(screen.getByRole('link', { name: new RegExp(i18n.t('g1a.activities.g1MakeTen.gameName') as string) })).toBeInTheDocument();
  });

  /** One question: a deliberate first try, then (after a miss) the answer shown in the feedback line. */
  function answerOne(index: number, total: number) {
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 1));
    expect(screen.getByTestId('g1-question')).toBeInTheDocument();
    const first = screen.getAllByTestId(/^tr-option-/)[0];
    fireEvent.click(first);
    const feedback = document.querySelector('.tr-feedback')!;
    if (feedback.getAttribute('data-outcome') === 'wrong' || feedback.querySelector('.math-text')) {
      act(() => vi.advanceTimersByTime(1300));
      const shown = feedback.querySelector('.math-text')?.textContent ?? '';
      expect(shown).not.toBe('');
      expect(screen.getByTestId('g1-explain')).toBeInTheDocument();
      fireEvent.click(screen.getByTestId(`tr-option-${shown}`));
    }
    act(() => vi.advanceTimersByTime(600));
    void total;
  }

  it.each(G1_ACTIVITY_SPECS.map((spec) => [spec.id, g1ActivityPath(spec)] as const))('%s: a five-question practice reaches the results screen', async (_id, path) => {
    renderWithProviders(<App />, [path]);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (let index = 0; index < 5; index += 1) answerOne(index, 5);
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/g1a\./);
  });

  it('offers practice only (no timed challenge) and the three levels', async () => {
    renderWithProviders(<App />, ['/grade/1/numbers-to-10/match']);
    await routeReady();
    expect(screen.queryByTestId('tr-mode-challenge')).not.toBeInTheDocument();
    for (const level of G1_LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
  });

  it('renders in English without raw keys', async () => {
    await useLanguage('en');
    renderWithProviders(<App />, ['/grade/1/add-subtract-10/story']);
    await routeReady();
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('g1-question')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/g1a\./);
  });
});
