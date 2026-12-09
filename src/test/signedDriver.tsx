/**
 * Test driver: answers a Signed Numbers question through the real UI, the way
 * a student would (tap, type, order, fill in). Lets a page test play whole
 * sessions of generated questions without knowing which family comes next.
 */
import { fireEvent, screen } from '@testing-library/react';
import { formatRational, parseRational, sortAscending, toNumber } from '../signedNumbers/rational';
import { intervalCount } from '../signedNumbers/numberLineModel';
import { blankCellIds, gradeAnswer, puzzleSolutionKind, rowSolutions, bankSolutions, type SignedQuestion } from '../signedNumbers/question';
import { formatAbbreviated } from '../signedNumbers/expression';
import { canonicalAnswer } from '../signedNumbers/answers';
import { UNDEFINED_ANSWER, readyPaths } from '../signedNumbers/exprSolver';
import { pathKey } from '../signedNumbers/exprTree';

const type = (testId: string, text: string) => fireEvent.change(screen.getByTestId(testId), { target: { value: text } });

/** Moves the placement handle to a value by keyboard (Home, then arrows). */
function placeByKeyboard(question: SignedQuestion, target: string) {
  const spec = question.response;
  if (spec.type !== 'place' || !question.line) throw new Error('not a placement question');
  const scale = question.line.scale;
  const value = parseRational(target)!;
  const perTick = Math.max(1, Math.round(toNumber(scale.step) / toNumber(spec.snap)));
  const steps = (intervalCount(scale) ?? 1) * perTick;
  const position = Math.round(((toNumber(value) - toNumber(scale.min)) / (toNumber(scale.max) - toNumber(scale.min))) * steps);
  const handle = screen.getByTestId('number-line-handle');
  fireEvent.keyDown(handle, { key: 'Home' });
  for (let step = 0; step < position; step += 1) fireEvent.keyDown(screen.getByTestId('number-line-handle'), { key: 'ArrowRight' });
}

/** Takes every point the student has already listed away (the chips re-number, so look again each time). */
function clearPointChips() {
  for (let guard = 0; guard < 50; guard += 1) {
    const chip = document.querySelector<HTMLElement>('[data-testid^="sn-pt-chip-"]');
    if (!chip) return;
    fireEvent.click(chip);
  }
}

/** Answer text that is correct for a question, as a student would produce it. */
export function correctInput(question: SignedQuestion): string {
  const spec = question.response;
  if (spec.type === 'numeric') return formatRational(spec.example, spec.style);
  if (spec.type === 'place') {
    const example = spec.accept ? spec.target : spec.target;
    return formatRational(example, spec.style);
  }
  return question.answerText;
}

export function answerCorrectly(question: SignedQuestion) {
  const spec = question.response;
  switch (spec.type) {
    case 'choice':
      fireEvent.click(screen.getByTestId(`sn-option-${spec.correctIds[0]}`));
      return;
    case 'pickPoint': {
      const point = question.line!.points!.find((candidate) => candidate.id === spec.correctIds[0])!;
      fireEvent.click(screen.getByRole('button', { name: point.label }));
      return;
    }
    case 'numeric':
      type('sn-entry', formatRational(spec.example, spec.style));
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'set':
      // A retry starts from what the student left: take any earlier answers away first.
      for (const chip of Array.from(document.querySelectorAll<HTMLElement>('.sn-chip'))) fireEvent.click(chip);
      if (spec.solutions.length === 0) {
        fireEvent.click(screen.getByTestId('sn-none'));
      } else {
        for (const solution of spec.solutions) {
          type('sn-entry', formatRational(solution, spec.style));
          fireEvent.click(screen.getByTestId('sn-add'));
        }
      }
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'pair':
      type('sn-entry-a', formatRational(spec.example[0], spec.style));
      type('sn-entry-b', formatRational(spec.example[1], spec.style));
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'place':
      placeByKeyboard(question, formatRational(spec.target, spec.style));
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'order': {
      const keys = sortAscending(spec.items.map((item) => item.key));
      if (spec.direction === 'desc') keys.reverse();
      const remaining = [...spec.items];
      for (const key of keys) {
        const index = remaining.findIndex((item) => item.key.n === key.n && item.key.d === key.d);
        const [item] = remaining.splice(index, 1);
        fireEvent.click(screen.getByTestId(`sn-tile-${item.id}`));
      }
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    }
    case 'signs': {
      const chosen =
        spec.expected ??
        Array.from({ length: 1 << spec.slots.length }, (_, mask) => spec.slots.map((_s, at) => (mask & (1 << at) ? '-' : '+') as '+' | '-')).find(
          (signs) => Math.abs(signs.reduce((sum, sign, at) => sum + (sign === '-' ? -1 : 1) * toNumber(spec.slots[at].magnitude), 0) - toNumber(spec.targetSum!)) < 1e-9,
        )!;
      chosen.forEach((sign, index) => fireEvent.click(screen.getByTestId(`op-sign-${index}-${sign === '+' ? 'plus' : 'minus'}`)));
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    }
    case 'expression':
      fireEvent.change(screen.getByTestId('op-expression'), { target: { value: formatAbbreviated(spec.terms, spec.style) } });
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'build':
      spec.terms.forEach((term, index) => {
        // Write each term as: operation = its own sign, operand positive (the first term carries its sign inside).
        if (index === 0) fireEvent.click(screen.getByTestId(`op-build-sign-0-${term.n < 0 ? 'minus' : 'plus'}`));
        else {
          fireEvent.click(screen.getByTestId(`op-build-op-${index}-${term.n < 0 ? 'minus' : 'plus'}`));
          fireEvent.click(screen.getByTestId(`op-build-sign-${index}-plus`));
        }
      });
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'cells': {
      const solution = puzzleSolutionKind(spec);
      if (solution.kind !== 'unique') throw new Error('puzzle is not uniquely solvable');
      for (const id of blankCellIds(spec.cells)) type(`op-cell-${id}`, formatRational(solution.values[id], spec.style));
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    }
    case 'bank':
      for (const id of bankSolutions(spec)[0]) fireEvent.click(screen.getByTestId(`op-tile-${id}`));
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'pickOp':
      fireEvent.click(screen.getByTestId(`ev-op-${pathKey(readyPaths(spec.tree)[0])}`));
      return;
    case 'solve': {
      // The "just the answer" mode is always available before the first step.
      const switcher = screen.queryByTestId('solver-mode-final');
      if (switcher && switcher.getAttribute('aria-pressed') !== 'true') fireEvent.click(switcher);
      const answer = canonicalAnswer(question);
      if (answer === UNDEFINED_ANSWER) fireEvent.click(screen.getByTestId('solver-final-undefined'));
      else {
        type('solver-final-input', answer);
        fireEvent.click(screen.getByTestId('sn-check'));
      }
      return;
    }
    case 'open': {
      const values = JSON.parse(canonicalAnswer(question)) as string[];
      spec.vars.forEach((name, index) => type(`sn-open-${name}`, values[index]));
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    }
    case 'typedExpr':
      type('sn-expr', spec.example);
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'algExpr':
      type('sn-alg', spec.example);
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'points': {
      // A retry starts from what the student left: take any earlier points away first.
      clearPointChips();
      const answer = spec.mode === 'set' ? spec.solutions! : spec.example;
      for (const point of spec.mode === 'one' ? answer.slice(0, 1) : answer) {
        type('sn-pt-x', formatRational(point.x));
        type('sn-pt-y', formatRational(point.y));
        if (spec.mode !== 'one') fireEvent.click(screen.getByTestId('sn-pt-add'));
      }
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    }
    case 'multi':
      // A retry keeps the earlier choices: switch off whatever is on first.
      for (const on of Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="sn-multi-"][aria-pressed="true"]'))) fireEvent.click(on);
      for (const id of spec.correctIds) fireEvent.click(screen.getByTestId(`sn-multi-${id}`));
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
    case 'table':
      spec.rows.forEach((row, index) => {
        const solutions = rowSolutions(row.given);
        if (solutions.length === 0) {
          fireEvent.click(screen.getByTestId(`sn-none-${index}`));
          return;
        }
        const truth = solutions[0];
        for (const column of ['number', 'opposite', 'abs'] as const) {
          if (row.given[column] === undefined) type(`sn-cell-${index}-${column}`, formatRational(truth[column], spec.style));
        }
      });
      fireEvent.click(screen.getByTestId('sn-check'));
      return;
  }
}

/** A wrong submission that is still a valid one, for the retry flow. Returns false if none is available by UI. */
export function answerWrongly(question: SignedQuestion): boolean {
  const spec = question.response;
  switch (spec.type) {
    case 'choice': {
      const wrong = spec.options.find((option) => !spec.correctIds.includes(option.id));
      if (!wrong) return false;
      fireEvent.click(screen.getByTestId(`sn-option-${wrong.id}`));
      return true;
    }
    case 'pickPoint': {
      const wrong = (question.line!.points ?? []).find((point) => !spec.correctIds.includes(point.id));
      if (!wrong) return false;
      fireEvent.click(screen.getByRole('button', { name: wrong.label }));
      return true;
    }
    case 'numeric': {
      // Find a value the constraint rejects.
      for (const candidate of ['9999', '-9999', '12345.5']) {
        type('sn-entry', candidate);
        fireEvent.click(screen.getByTestId('sn-check'));
        return true;
      }
      return false;
    }
    case 'set':
      type('sn-entry', '9999');
      fireEvent.click(screen.getByTestId('sn-add'));
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    case 'pair':
      type('sn-entry-a', '9999');
      type('sn-entry-b', '8888');
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    case 'expression':
      fireEvent.change(screen.getByTestId('op-expression'), { target: { value: '999' } });
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    case 'signs': {
      // Pick the opposite of the first correct choice for every slot.
      const right = spec.expected ?? spec.slots.map(() => '+' as const);
      right.forEach((sign, index) => fireEvent.click(screen.getByTestId(`op-sign-${index}-${sign === '+' ? 'minus' : 'plus'}`)));
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    }
    case 'pickOp': {
      const ready = readyPaths(spec.tree).map(pathKey);
      const wrong = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="ev-op-"]')).find(
        (element) => !ready.includes((element.dataset.testid ?? '').replace('ev-op-', '')),
      );
      if (!wrong) return false;
      fireEvent.click(wrong);
      return true;
    }
    case 'solve': {
      const switcher = screen.queryByTestId('solver-mode-final');
      if (switcher && switcher.getAttribute('aria-pressed') !== 'true') fireEvent.click(switcher);
      if (canonicalAnswer(question) === UNDEFINED_ANSWER) type('solver-final-input', '9999');
      else type('solver-final-input', '99999');
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    }
    case 'open': {
      // A counterexample task may accept almost anything: look for a value the question really refuses.
      let values = spec.vars.map(() => '0');
      if (!spec.holds) {
        const refused = Array.from({ length: 19 }, (_, index) => String(index - 9)).find((candidate) => !gradeAnswer(question, JSON.stringify(spec.vars.map(() => candidate))));
        if (refused === undefined) return false;
        values = spec.vars.map(() => refused);
      }
      spec.vars.forEach((name, index) => type(`sn-open-${name}`, values[index]));
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    }
    case 'typedExpr':
      type('sn-expr', '1+1');
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    case 'algExpr': {
      const letter = spec.vars[0];
      type('sn-alg', `${letter}^6+7`);
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    }
    case 'points':
      clearPointChips();
      // Far outside every figure: never part of an answer, so always wrong.
      for (let index = 0; index < (spec.mode === 'list' || spec.mode === 'many' ? (spec.count ?? 4) : 1); index += 1) {
        type('sn-pt-x', String(9000 + index));
        type('sn-pt-y', '9001');
        if (spec.mode !== 'one') fireEvent.click(screen.getByTestId('sn-pt-add'));
      }
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    case 'multi': {
      // Choosing nothing is not allowed, so pick one wrong option alone (or a partial answer when all are correct).
      const wrong = spec.options.find((option) => !spec.correctIds.includes(option.id));
      if (wrong) fireEvent.click(screen.getByTestId(`sn-multi-${wrong.id}`));
      else if (spec.correctIds.length > 1) fireEvent.click(screen.getByTestId(`sn-multi-${spec.correctIds[0]}`));
      else return false;
      fireEvent.click(screen.getByTestId('sn-check'));
      return true;
    }
    default:
      return false;
  }
}

