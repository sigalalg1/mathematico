/**
 * Test driver: answers a Grade 4 geometry question through the real UI the way
 * a student would (tap an option, tap objects, tap vertices, tap grid points,
 * type a count). Page tests use it to play whole generated sessions without
 * knowing which family comes next.
 *
 * `match` and `matrix` questions are answered by the unit that owns those
 * blocks: register a handler with `registerGeo4Driver('match', fn)` from that
 * unit's page test (or extend this file when the block is implemented).
 */
import { fireEvent, screen } from '@testing-library/react';
import { decodeGridPoints, decodeIds, type Geo4Question } from '../geometry4/question';
import { splitSegmentKey } from '../geometry4/math';
import { parsePieces } from '../geometry4/trianglePieces';
import { decodePlan } from '../geometry/grid';
import { cellState } from '../components/geometry4/units/quadrilaterals/pieceCells';

type Handler = (question: Geo4Question, value: string) => void;
const extra = new Map<string, Handler>();

export function registerGeo4Driver(type: 'match' | 'matrix', handler: Handler): void {
  extra.set(type, handler);
}

const submit = () => fireEvent.click(screen.getByTestId('geo4-check'));

/** Performs the answer `value` (an encoded answer, see `Geo4Response`) through the UI. */
export function answerWith(question: Geo4Question, value: string): void {
  const response = question.response;
  switch (response.type) {
    case 'choice':
      fireEvent.click(screen.getByTestId(`geo4-option-${value}`));
      return;
    case 'select':
      for (const id of decodeIds(value)) fireEvent.click(screen.getByTestId(`geo-hit-${id}`));
      submit();
      return;
    case 'draw':
      for (const key of decodeIds(value)) {
        const [a, b] = splitSegmentKey(key);
        fireEvent.click(screen.getByTestId(`geo-hit-${a}`));
        fireEvent.click(screen.getByTestId(`geo-hit-${b}`));
      }
      submit();
      return;
    case 'grid':
      for (const point of decodeGridPoints(value)) fireEvent.click(screen.getByTestId(`grid-${point.x}-${point.y}`));
      submit();
      return;
    case 'count':
      fireEvent.change(screen.getByTestId('geo4-count-input'), { target: { value } });
      submit();
      return;
    case 'compose': {
      // Each cell cycles empty -> 4 turns -> two whole-cell splits; tap it until it shows the wanted state.
      const pieces = parsePieces(value, { cols: response.cols, rows: response.rows }) ?? [];
      const cells = new Set(pieces.map((p) => `${p.x},${p.y}`));
      for (const cell of cells) {
        const [x, y] = cell.split(',').map(Number);
        for (let i = 0; i < cellState(pieces, x, y); i += 1) fireEvent.click(screen.getByTestId(`cell-${x}-${y}`));
      }
      submit();
      return;
    }
    case 'rects': {
      // Pick each slot, tap its two corner cells, then check.
      const plan = decodePlan(value, response.slots.map((s) => s.id));
      for (const slot of response.slots) {
        const rect = plan[slot.id];
        if (!rect) continue;
        fireEvent.click(screen.getByTestId(`slot-pick-${slot.id}`));
        fireEvent.click(screen.getByTestId(`gcell-${rect.c}-${rect.r}`));
        fireEvent.click(screen.getByTestId(`gcell-${rect.c + rect.w - 1}-${rect.r + rect.h - 1}`));
      }
      submit();
      return;
    }
    case 'cells': {
      for (const key of value === '' ? [] : value.split(';')) {
        const [c, r] = key.split(',');
        fireEvent.click(screen.getByTestId(`sg-${c}-${r}`));
      }
      submit();
      return;
    }
    case 'trace':
      for (const key of value === '' ? [] : value.split(';')) fireEvent.click(screen.getByTestId(`edge-${key}`));
      submit();
      return;
    case 'symgrid': {
      // Tap every cell of the answer that was not given.
      const wanted = value === '' ? [] : value.split(';');
      for (const key of wanted) if (!response.given.includes(key)) fireEvent.click(screen.getByTestId(`sym-cell-${key}`));
      submit();
      return;
    }
    case 'axes':
      if (value === '') fireEvent.click(screen.getByTestId('axes-none'));
      else {
        for (const id of decodeIds(value)) fireEvent.click(screen.getByTestId(`axis-${id}`));
        submit();
      }
      return;
    case 'multi':
      for (const id of decodeIds(value)) fireEvent.click(screen.getByTestId(`geo4-multi-${id}`));
      submit();
      return;
    case 'turn':
      fireEvent.change(screen.getByTestId('sym-turn-slider'), { target: { value } });
      submit();
      return;
    case 'solid':
      // Faces, edges and vertices are tapped through the accessible buttons; a segment is its two end vertices.
      for (const id of decodeIds(value)) {
        if (response.kind === 'segment') for (const end of id.split('-')) fireEvent.click(screen.getByTestId(`sv-chip-${end}`));
        else fireEvent.click(screen.getByTestId(`sv-chip-${id}`));
      }
      submit();
      return;
    case 'netslots':
      // The places for the missing panels are tapped on the net (each is a keyboard-reachable button).
      for (const id of decodeIds(value)) fireEvent.click(screen.getByTestId(`net-slot-${id}`));
      submit();
      return;
    case 'dims': {
      // Each stepper starts at 1: press its plus until it shows the wanted edge.
      value.split(',').forEach((edge, axis) => {
        for (let i = 1; i < Number(edge); i += 1) fireEvent.click(screen.getByTestId(`dims-${axis}-more`));
      });
      submit();
      return;
    }
    case 'plan': {
      // Each column of the plan gets its cubes one tap at a time.
      value.split(';').forEach((row, y) => row.split(',').forEach((h, x) => {
        for (let i = 0; i < Number(h); i += 1) fireEvent.click(screen.getByTestId(`stack-cell-${y}-${x}`));
      }));
      submit();
      return;
    }
    case 'match':
    case 'matrix': {
      const handler = extra.get(response.type);
      if (!handler) throw new Error(`no test driver registered for ${response.type} questions`);
      handler(question, value);
      return;
    }
  }
}

export const answerCorrectly = (question: Geo4Question): void => answerWith(question, question.solution);

/** Gives a clearly wrong answer where the interaction allows one; returns false when the type has no cheap wrong answer. */
export function answerWrongly(question: Geo4Question): boolean {
  const response = question.response;
  if (response.type === 'choice') {
    const wrong = response.options.find((option) => !question.evaluate(option.id).correct);
    if (!wrong) return false;
    fireEvent.click(screen.getByTestId(`geo4-option-${wrong.id}`));
    return true;
  }
  if (response.type === 'count') {
    fireEvent.change(screen.getByTestId('geo4-count-input'), { target: { value: '99' } });
    submit();
    return true;
  }
  return false;
}
