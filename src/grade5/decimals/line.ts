import { builderFor, createG5Activity, decimalQuestion, entryFrom, pick, randomInt, textQuestion, type G5Builder } from './common';
import { fmtUnits, UNITS } from './dec';
import type { LineMarker } from './types';

/**
 * Book 14 pp. 128-211 and book 15 p. 71: decimals on the number line. A line of ten equal steps between two
 * neighbouring numbers is read (basic: tenths between two whole numbers; intermediate: hundredths between two
 * tenths; hard: thousandths between two hundredths). The marker sits at its true place.
 */

export interface LineSpec {
  lo: number;
  hi: number;
  places: 1 | 2 | 3;
  step: number;
}

export function lineFor(places: 1 | 2 | 3, lo: number): LineSpec {
  const step = 10 ** (3 - places);
  return { lo, hi: lo + step * 10, places, step };
}

export function lineBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const places = (difficulty === 'basic' ? 1 : difficulty === 'intermediate' ? 2 : 3) as 1 | 2 | 3;
    const lowStep = 10 ** (3 - (places - 1)); // the unit of the line's ends: 1, 0.1 or 0.01
    const lo = lowStep * (places === 1 ? randomInt(random, 0, 14) : places === 2 ? randomInt(random, 1, 99) : randomInt(random, 100, 999));
    const spec = lineFor(places, lo);
    const kind = pick(random, difficulty === 'basic' ? ['read', 'between', 'locate'] : ['read', 'locate', 'read']);
    const id = `g5line-${index}`;
    const typed = entryFrom(difficulty, 'hard');
    const { step } = spec;
    const at = (k: number) => spec.lo + k * step;
    const showEnds = true;
    if (kind === 'locate') {
      const ks = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      const chosen: number[] = [];
      while (chosen.length < 4) {
        const k = pick(random, ks);
        if (!chosen.includes(k)) chosen.push(k);
      }
      chosen.sort((a, b) => a - b);
      const target = randomInt(random, 0, 3);
      const markers: LineMarker[] = chosen.map((k, i) => ({ value: at(k), label: String(i + 1) }));
      const answer = String(target + 1);
      return textQuestion({
        id,
        prompt: `locate ${fmtUnits(at(chosen[target]), places)}`,
        answer,
        options: ['1', '2', '3', '4'],
        payload: { promptKey: 'grade5Dec.line.prompt.locate', math: fmtUnits(at(chosen[target]), places), visual: { kind: 'line', lo: spec.lo, hi: spec.hi, places, markers, showEnds, showMid: true }, explainKey: 'grade5Dec.line.explain.locate', explainParams: { step: fmtUnits(step, places) } },
      });
    }
    const k = kind === 'between' ? 5 : randomInt(random, 1, 9);
    const answer = at(k);
    const markers: LineMarker[] = [{ value: answer, label: '?' }];
    return decimalQuestion({
      id,
      prompt: `read ${fmtUnits(answer, places)}`,
      answer,
      places,
      wrong: [at(10 - k), at(k + 1), at(k - 1), spec.lo + (k * step) / 10, kind === 'between' ? spec.lo + UNITS / 4 : at(k + 2)].filter((value) => Number.isInteger(value) && value >= 0),
      step,
      random,
      payload: { promptKey: kind === 'between' ? 'grade5Dec.line.prompt.between' : 'grade5Dec.line.prompt.read', visual: { kind: 'line', lo: spec.lo, hi: spec.hi, places, markers, showEnds, showMid: kind !== 'read' || difficulty === 'basic' }, response: typed, explainKey: 'grade5Dec.line.explain.read', explainParams: { step: fmtUnits(step, places) } },
    });
  });
}

export const LINE_SKILL = 'g5DecLine';
export const lineActivity = createG5Activity(LINE_SKILL, `grade5Dec.numbers.skills.${LINE_SKILL}`, lineBuilder());
