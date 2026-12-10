import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { CuboidsPage, CuboidDiagonalsPage } from '../geometry4/CuboidsPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly } from '../../test/geo4Driver';
import { DIAGONAL_UNIT_FAMILIES, FAMILIES, generateCuboidDiagonalQuestions, generateCuboidQuestions } from '../../geometry4/units/cuboids/questions';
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

/** A clearly wrong answer through the UI; returns how to clear it before the retry. */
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
  if (r.type === 'solid') {
    const solution = decodeIds(q.solution);
    if (r.kind === 'segment') {
      const [a, b] = ALL_PAIRS.find((p) => !solution.includes(p))!.split('-');
      fireEvent.click(screen.getByTestId(`sv-chip-${a}`));
      fireEvent.click(screen.getByTestId(`sv-chip-${b}`));
    } else {
      const pool = r.kind === 'face' ? FACE_IDS : r.kind === 'edge' ? EDGE_IDS : VERTEX_IDS;
      // a part that is not in the answer; when the answer is every part, a single part is the wrong answer
      fireEvent.click(screen.getByTestId(`sv-chip-${pool.find((id) => !solution.includes(id)) ?? pool[0]}`));
    }
    fireEvent.click(screen.getByTestId('geo4-check'));
    return () => fireEvent.click(screen.getByTestId('geo4-reset'));
  }
  throw new Error(`no wrong answer for ${r.type}`);
}

describe.each(['en', 'he'] as const)('G4G-06 cuboid practice through the real UI (%s)', (language) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it.each(LEVELS)('%s: every question is explained when wrong (no raw keys), then the retry is solved', async (difficulty) => {
    await useLanguage(language);
    renderWithProviders(<CuboidsPage />);
    startSession(difficulty);
    const seen = new Set<string>();
    for (const q of generateCuboidQuestions({ difficulty, count: 10, seed: SEED }).map((e) => e.payload!)) {
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', q.family);
      expect(document.body.textContent).not.toMatch(RAW);
      seen.add(q.family);
      const clear = answerBadly(q);
      const feedback = screen.getByTestId('geo4-feedback');
      expect(feedback, q.family).toHaveClass('is-wrong');
      expect(feedback.textContent).not.toMatch(RAW);
      settle(2600);
      clear();
      answerCorrectly(q);
      expect(screen.getByTestId('geo4-feedback'), q.family).toHaveClass('is-correct');
      expect(screen.getByTestId('geo4-feedback').textContent).not.toMatch(RAW);
      settle();
    }
    const declared = new Set(FAMILIES.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family));
    for (const family of seen) expect(declared.has(family), family).toBe(true);
    expect(seen.size).toBeGreaterThanOrEqual(7);
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });
});

describe.each(['en', 'he'] as const)('G4G-06 diagonal practice through the real UI (%s)', (language) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it.each(LEVELS)('%s: every question is explained when wrong, then the retry is solved', async (difficulty) => {
    await useLanguage(language);
    renderWithProviders(<CuboidDiagonalsPage />);
    startSession(difficulty);
    const seen = new Set<string>();
    for (const q of generateCuboidDiagonalQuestions({ difficulty, count: 10, seed: SEED }).map((e) => e.payload!)) {
      expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', q.family);
      seen.add(q.family);
      const clear = answerBadly(q);
      const feedback = screen.getByTestId('geo4-feedback');
      expect(feedback, q.family).toHaveClass('is-wrong');
      expect(feedback.textContent).not.toMatch(RAW);
      settle(2600);
      clear();
      answerCorrectly(q);
      expect(screen.getByTestId('geo4-feedback'), q.family).toHaveClass('is-correct');
      settle();
    }
    const declared = new Set(DIAGONAL_UNIT_FAMILIES.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family));
    for (const family of seen) expect(declared.has(family), family).toBe(true);
    expect(seen.size).toBeGreaterThanOrEqual(3);
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  /** Plays up to the first question of a family and leaves it on screen. */
  function playUntil(level: Geo4Difficulty, family: string): Geo4Question {
    renderWithProviders(<CuboidDiagonalsPage />);
    startSession(level, 20);
    const questions = generateCuboidDiagonalQuestions({ difficulty: level, count: 20, seed: SEED }).map((e) => e.payload!);
    const index = questions.findIndex((q) => q.family === family);
    expect(index, family).toBeGreaterThanOrEqual(0);
    for (const q of questions.slice(0, index)) {
      answerCorrectly(q);
      settle();
    }
    return questions[index];
  }

  it('building a segment: the first vertex waits, the same vertex twice is refused, two different vertices make a segment you can remove, the camera and views work', async () => {
    await useLanguage(language);
    const q = playUntil('basic', 'pickSegment');
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    expect(screen.getByTestId('solid-hint').textContent).not.toMatch(RAW);
    fireEvent.click(screen.getByTestId('sv-chip-000'));
    expect(screen.getByTestId('sv-chip-000')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('sv-chip-000'));
    expect(screen.getByTestId('sv-chip-000')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('geo4-check')).toBeDisabled();
    // the drawn vertices of the solid itself are tappable too
    fireEvent.click(screen.getByTestId('sv-sel-vertex-001'));
    fireEvent.keyDown(screen.getByTestId('sv-sel-vertex-100'), { key: 'Enter' });
    expect(screen.getByTestId('solid-seg-001-100')).toBeInTheDocument();
    expect(screen.getByTestId('sv-seg-001-100')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('solid-seg-001-100'));
    expect(screen.queryByTestId('solid-seg-001-100')).toBeNull();
    // turning the box does not touch the selection or the answer
    fireEvent.click(screen.getByTestId('sv-chip-010'));
    fireEvent.click(screen.getByTestId('sv-chip-111'));
    const before = screen.getByTestId('cuboid-viewer').getAttribute('data-yaw');
    fireEvent.click(screen.getByTestId('cv-right'));
    expect(screen.getByTestId('cuboid-viewer').getAttribute('data-yaw')).not.toBe(before);
    expect(screen.getByTestId('solid-seg-010-111')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('cv-pitch'));
    fireEvent.click(screen.getByTestId('cv-reset'));
    expect(screen.getByTestId('cuboid-viewer').getAttribute('data-yaw')).toBe(before);
    expect(q.evaluate('010-111').messageKey).toBeTruthy();
    expect(document.body.textContent).not.toMatch(RAW);
  });

  it('drawing modes: solid hides the back, see-through dashes it, edges only has no faces; hidden vertices stay reachable by the buttons', async () => {
    await useLanguage(language);
    playUntil('basic', 'pickSegment');
    const viewer = screen.getByTestId('cuboid-viewer');
    for (const mode of ['solid', 'transparent', 'wireframe'] as const) {
      fireEvent.click(screen.getByTestId(`cv-mode-${mode}`));
      expect(viewer).toHaveAttribute('data-mode', mode);
      expect(screen.getByTestId(`cv-mode-${mode}`)).toHaveAttribute('aria-pressed', 'true');
      const hiddenEdges = viewer.querySelectorAll('line[data-hidden="true"]').length;
      expect(hiddenEdges).toBe(mode === 'solid' ? 0 : 3);
      const faces = viewer.querySelectorAll('polygon[data-testid^="sv-face-"]').length;
      expect(faces).toBe(mode === 'wireframe' ? 0 : mode === 'solid' ? 3 : 6);
      // all eight vertex buttons are always there
      expect(within(screen.getByTestId('cv-chips')).getAllByRole('button')).toHaveLength(8);
    }
  });
});
