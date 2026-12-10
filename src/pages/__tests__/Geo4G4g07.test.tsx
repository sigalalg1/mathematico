import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SurfaceAreaPage, NetsPage } from '../geometry4/SurfaceNetsPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly } from '../../test/geo4Driver';
import { generateNetQuestions, generateSurfaceQuestions, NET_UNIT_FAMILIES, SURFACE_UNIT_FAMILIES } from '../../geometry4/units/surface/questions';
import { decodeIds, type Geo4Difficulty, type Geo4Question } from '../../geometry4/question';
import { ALL_PAIRS, EDGE_IDS, FACE_IDS, VERTEX_IDS } from '../../geometry/solids';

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
    fireEvent.change(screen.getByTestId('geo4-count-input'), { target: { value: '999' } });
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => undefined;
  }
  if (r.type === 'multi') {
    const solution = decodeIds(q.solution);
    // a set that is not the answer: one option more or fewer
    const flip = r.options.find((o) => !solution.includes(o.id))?.id ?? r.options[0].id;
    fireEvent.click(screen.getByTestId(`geo4-multi-${flip}`));
    if (solution.includes(flip)) {
      // every option is right: leave one out instead
      for (const o of r.options.slice(1)) fireEvent.click(screen.getByTestId(`geo4-multi-${o.id}`));
    }
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  if (r.type === 'netslots') {
    const ids = r.slots.map((s) => s.id);
    const choose = (from: number, k: number): string[][] => (k === 0 ? [[]] : ids.slice(from).flatMap((id, i) => choose(from + i + 1, k - 1).map((rest) => [id, ...rest])));
    const combos = choose(0, r.pick);
    const wrong = combos.find((c) => !q.evaluate(c.join(',')).correct);
    if (!wrong) throw new Error(`no wrong placement for ${q.id}`);
    for (const id of wrong) fireEvent.click(screen.getByTestId(`net-slot-${id}`));
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  if (r.type === 'solid') {
    const solution = decodeIds(q.solution);
    if (r.kind === 'segment') {
      const [a, b] = ALL_PAIRS.find((p) => !solution.includes(p))!.split('-');
      fireEvent.click(screen.getByTestId(`sv-chip-${a}`));
      fireEvent.click(screen.getByTestId(`sv-chip-${b}`));
    } else {
      const pool = r.kind === 'face' ? FACE_IDS : r.kind === 'edge' ? EDGE_IDS : VERTEX_IDS;
      fireEvent.click(screen.getByTestId(`sv-chip-${pool.find((id) => !solution.includes(id)) ?? pool[0]}`));
    }
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  throw new Error(`no wrong answer for ${r.type}`);
}

const suites = [
  { name: 'surface area', Page: SurfaceAreaPage, generate: generateSurfaceQuestions, families: SURFACE_UNIT_FAMILIES },
  { name: 'nets', Page: NetsPage, generate: generateNetQuestions, families: NET_UNIT_FAMILIES },
];

describe.each(['en', 'he'] as const)('G4G-07 practice through the real UI (%s)', (language) => {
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
        // a net that folds is folded for the student only after the answer
        if (q.foldReveal) expect(screen.getByTestId('fold-reveal')).toBeInTheDocument();
        expect(document.body.textContent).not.toMatch(RAW);
        settle();
      }
      const declared = new Set(families.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family));
      for (const family of seen) expect(declared.has(family), family).toBe(true);
      expect(seen.size).toBeGreaterThanOrEqual(5);
      expect(screen.getByTestId('tr-results')).toBeInTheDocument();
    });
  }

  it('the fold is not shown before the answer; the places for panels are buttons that can be undone', async () => {
    await useLanguage(language);
    renderWithProviders(<NetsPage />);
    startSession('basic', 20);
    const questions = generateNetQuestions({ difficulty: 'basic', count: 20, seed: SEED }).map((e) => e.payload!);
    const index = questions.findIndex((q) => q.response.type === 'netslots');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    expect(screen.queryByTestId('fold-reveal')).toBeNull();
    const q = questions[index];
    if (q.response.type !== 'netslots') throw new Error('netslots');
    const first = q.response.slots[0].id;
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    fireEvent.click(screen.getByTestId(`net-slot-${first}`));
    expect(screen.getByTestId(`net-slot-${first}`)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('geo4-undo'));
    expect(screen.getByTestId(`net-slot-${first}`)).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('slots-hint').textContent).not.toMatch(RAW);
  });
});
