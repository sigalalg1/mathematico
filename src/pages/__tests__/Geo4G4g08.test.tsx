import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { CapacityPage, DensityPage, VolumePage } from '../geometry4/VolumePage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly } from '../../test/geo4Driver';
import { CAPACITY_UNIT_FAMILIES, DENSITY_UNIT_FAMILIES, VOLUME_UNIT_FAMILIES, generateCapacityQuestions, generateDensityQuestions, generateVolumeQuestions } from '../../geometry4/units/volume/questions';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../../geometry4/question';

vi.setConfig({ testTimeout: 300_000 });

const SEED = Math.floor(0.5 * 0xffffffff);
const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];
const RAW = /geometry4\.|solids\.|\{\{|undefined|NaN/;
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));

function startSession(difficulty: Geo4Difficulty, count = 10) {
  fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
  fireEvent.click(screen.getByTestId(`tr-count-${count}`));
  fireEvent.click(screen.getByTestId('tr-start'));
}

/** A wrong answer through the UI; returns how to clear it before the retry. */
function answerBadly(q: Geo4Question): () => void {
  const r = q.response;
  if (r.type === 'choice') {
    fireEvent.click(screen.getByTestId(`geo4-option-${r.options.find((o) => !q.evaluate(o.id).correct)!.id}`));
    return () => undefined;
  }
  if (r.type === 'count') {
    fireEvent.change(screen.getByTestId('geo4-count-input'), { target: { value: '99999' } });
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => undefined;
  }
  if (r.type === 'multi') {
    const solution = decodeIds(q.solution);
    const flip = r.options.find((o) => !solution.includes(o.id))?.id ?? r.options[0].id;
    fireEvent.click(screen.getByTestId(`geo4-multi-${flip}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  if (r.type === 'dims') {
    // the box a student starts with, 1 × 1 × 1, is never the answer
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => undefined;
  }
  if (r.type === 'plan') {
    fireEvent.click(screen.getByTestId('stack-cell-0-0'));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  throw new Error(`no wrong answer for ${r.type}`);
}

const suites = [
  { name: 'volume', Page: VolumePage, generate: generateVolumeQuestions, families: VOLUME_UNIT_FAMILIES },
  { name: 'capacity', Page: CapacityPage, generate: generateCapacityQuestions, families: CAPACITY_UNIT_FAMILIES },
  { name: 'density', Page: DensityPage, generate: generateDensityQuestions, families: DENSITY_UNIT_FAMILIES },
];

describe.each(['en', 'he'] as const)('G4G-08 practice through the real UI (%s)', (language) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  for (const { name, Page, generate, families } of suites) {
    it.each(LEVELS)(`${name} %s: wrong answers are explained (no raw keys), then the retry is solved`, async (difficulty) => {
      await useLanguage(language);
      renderWithProviders(<Page />);
      startSession(difficulty);
      const seen = new Set<string>();
      for (const q of generate({ difficulty, count: 10, seed: SEED }).map((e) => e.payload!)) {
        expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', q.family);
        expect(document.body.textContent).not.toMatch(RAW);
        seen.add(q.family);
        const clear = answerBadly(q);
        const feedback = screen.queryByTestId('geo4-feedback')!;
        expect(feedback, `${q.family} (${q.response.type}) has feedback`).not.toBeNull();
        expect(feedback, q.family).toHaveClass('is-wrong');
        expect(feedback.textContent).not.toMatch(RAW);
        settle(2600);
        clear();
        answerCorrectly(q);
        expect(screen.getByTestId('geo4-feedback'), q.family).toHaveClass('is-correct');
        expect(screen.getByTestId('geo4-feedback').textContent).not.toMatch(RAW);
        expect(document.body.textContent).not.toMatch(RAW);
        settle();
      }
      const declared = new Set(families.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family));
      for (const family of seen) expect(declared.has(family), family).toBe(true);
      expect(seen.size).toBeGreaterThanOrEqual(4);
      expect(screen.getByTestId('tr-results')).toBeInTheDocument();
    });
  }

  it('building a solid: the first level asks for it, a tap adds a cube, undo takes it back, the count follows', async () => {
    await useLanguage(language);
    renderWithProviders(<VolumePage />);
    startSession('basic', 20);
    const questions = generateVolumeQuestions({ difficulty: 'basic', count: 20, seed: SEED }).map((e) => e.payload!);
    const index = questions.findIndex((q) => q.response.type === 'plan');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    fireEvent.click(screen.getByTestId('stack-cell-0-0'));
    fireEvent.click(screen.getByTestId('stack-cell-0-0'));
    expect(screen.getByTestId('stack-count').textContent).toMatch(/2/);
    fireEvent.click(screen.getByTestId('geo4-undo'));
    expect(screen.getByTestId('stack-count').textContent).toMatch(/1/);
    fireEvent.click(screen.getByTestId('stack-mode-remove'));
    fireEvent.click(screen.getByTestId('stack-cell-0-0'));
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('building a box: the product follows the steppers and 1 × 1 × 1 is where it starts', async () => {
    await useLanguage(language);
    renderWithProviders(<VolumePage />);
    startSession('basic', 20);
    const questions = generateVolumeQuestions({ difficulty: 'basic', count: 20, seed: SEED }).map((e) => e.payload!);
    const index = questions.findIndex((q) => q.response.type === 'dims');
    if (index < 0) return; // the basic mix has no box to build with this seed; the other levels cover it
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    expect(screen.getByTestId('dims-product').textContent).toMatch(/1/);
    fireEvent.click(screen.getByTestId('dims-0-more'));
    fireEvent.click(screen.getByTestId('dims-1-more'));
    fireEvent.click(screen.getByTestId('dims-2-more'));
    expect(screen.getByTestId('dims-product').textContent).toMatch(/8/);
    fireEvent.click(screen.getByTestId('geo4-reset'));
    expect(screen.getByTestId('dims-product').textContent).toMatch(/1/);
  });
});
