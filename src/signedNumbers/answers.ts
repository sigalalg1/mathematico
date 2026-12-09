/**
 * The canonical correct answer to any Signed Numbers question, encoded the way
 * the question view would submit it. Tests (and drivers) use this to answer a
 * generated question without knowing which family it came from.
 */
import { formatAbbreviated } from './expression';
import { formatRational, neg, sortAscending } from './rational';
import {
  bankSolutions,
  blankCellIds,
  encodeBank,
  encodeBuild,
  encodeCells,
  encodeMulti,
  encodePair,
  encodeSet,
  encodeSigns,
  encodeTable,
  puzzleSolutionKind,
  rowSolutions,
  type BuildEntry,
  type SignedQuestion,
  type TableAnswerRow,
} from './question';
import type { Sign } from './expression';
import { encodePoints } from './plane/planeModel';
import { UNDEFINED_ANSWER, readyPaths } from './exprSolver';
import { evaluate, isUndefined, pathKey } from './exprTree';

export function canonicalAnswer(question: SignedQuestion): string {
  const r = question.response;
  switch (r.type) {
    case 'choice':
    case 'pickPoint':
      return r.correctIds[0];
    case 'numeric':
      return formatRational(r.example, r.style);
    case 'place':
      return formatRational(r.target, r.style);
    case 'set':
      return encodeSet(r.solutions, r.style);
    case 'pair':
      return encodePair(r.example[0], r.example[1], r.style);
    case 'order': {
      const keys = sortAscending(r.items.map((item) => item.key));
      if (r.direction === 'desc') keys.reverse();
      const remaining = [...r.items];
      return keys
        .map((key) => {
          const at = remaining.findIndex((item) => item.key.n === key.n && item.key.d === key.d);
          return remaining.splice(at, 1)[0].id;
        })
        .join(',');
    }
    case 'table':
      return encodeTable(
        r.rows.map((row): TableAnswerRow => {
          const [solution] = rowSolutions(row.given);
          if (!solution) return { cells: {}, none: true };
          return {
            cells: {
              number: formatRational(solution.number, r.style),
              opposite: formatRational(solution.opposite, r.style),
              abs: formatRational(solution.abs, r.style),
            },
          };
        }),
      );
    case 'signs': {
      if (r.expected) return encodeSigns(r.expected);
      for (let mask = 0; mask < 1 << r.slots.length; mask += 1) {
        const signs = r.slots.map((_slot, at): Sign => (mask & (1 << at) ? '-' : '+'));
        const total = r.slots.reduce((sum, slot, at) => sum + (signs[at] === '-' ? -1 : 1) * (slot.magnitude.n / slot.magnitude.d), 0);
        if (Math.abs(total - r.targetSum!.n / r.targetSum!.d) < 1e-9) return encodeSigns(signs);
      }
      throw new Error('no sign choice reaches the target');
    }
    case 'expression':
      return formatAbbreviated(r.terms, r.style);
    case 'build': {
      const entries: BuildEntry[] = r.terms.map((term, index) => [index === 0 ? null : term.n < 0 ? '-' : '+', '+']);
      // Use the form "operation = the term's own sign, operand positive" (a valid choice), except
      // negative terms are written as a minus operation: -3 -> -(+3).
      return encodeBuild(entries.map(([op, operand]) => [op, operand] as BuildEntry).map((entry, index) => (index === 0 && r.terms[0].n < 0 ? ([null, '-'] as BuildEntry) : entry)));
    }
    case 'cells': {
      const solution = puzzleSolutionKind(r);
      if (solution.kind !== 'unique') throw new Error('puzzle is not uniquely solvable');
      const typed: Record<string, string> = {};
      for (const id of blankCellIds(r.cells)) typed[id] = formatRational(solution.values[id], r.style);
      return encodeCells(typed);
    }
    case 'bank':
      return encodeBank(bankSolutions(r)[0]);
    case 'pickOp':
      return pathKey(readyPaths(r.tree)[0]);
    case 'solve': {
      const value = evaluate(r.tree);
      return isUndefined(value) ? UNDEFINED_ANSWER : formatRational(value, r.style);
    }
    case 'open':
      return JSON.stringify(r.example.map((value) => formatRational(value, r.style)));
    case 'typedExpr':
    case 'algExpr':
      return r.example;
    case 'points':
      return encodePoints(r.example);
    case 'multi':
      return encodeMulti(r.correctIds);
  }
}

export const oppositeText = (value: Parameters<typeof neg>[0]): string => formatRational(neg(value));
