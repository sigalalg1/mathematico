import { builderFor, createG5Activity, decimalQuestion, entryFrom, optionsFor, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import { fmtUnits, fractionText, UNITS } from './dec';
import type { G5Difficulty } from './types';

/**
 * Book 14 A, C, E (printed pp. 129-211): tenths, hundredths and thousandths. A shaded picture, a fraction with a
 * denominator of 10, 100 or 1,000 (also as a mixed number) and the decimal are three names of one number.
 * basic: tenths; intermediate: hundredths and mixed numbers; hard: thousandths, typed answers.
 */

export interface ReadSpec {
  kind: 'gridToDec' | 'fracToDec' | 'decToFrac';
  whole: number;
  n: number;
  of: 10 | 100 | 1000;
  units: number;
  places: 1 | 2 | 3;
}

const PLACES = { 10: 1, 100: 2, 1000: 3 } as const;

export function generateRead(difficulty: G5Difficulty, random: RandomSource): ReadSpec {
  const of = difficulty === 'basic' ? 10 : difficulty === 'intermediate' ? 100 : 1000;
  const whole = difficulty === 'basic' ? pick(random, [0, 0, 1]) : pick(random, [0, 0, 1, 2]);
  let n = of === 10 ? randomInt(random, 1, 9) : of === 100 ? randomInt(random, 1, 99) : 5 * randomInt(random, 1, 199);
  if (of === 100 && n % 10 === 0 && random() < 0.6) n += 1;
  const kinds: ReadSpec['kind'][] = difficulty === 'basic' ? ['gridToDec', 'gridToDec', 'fracToDec'] : ['gridToDec', 'fracToDec', 'decToFrac'];
  return { kind: pick(random, kinds), whole, n, of, units: whole * UNITS + n * (UNITS / of), places: PLACES[of] };
}

export function fractionForm(spec: Pick<ReadSpec, 'whole' | 'n' | 'of'>): string {
  return `${spec.whole > 0 ? `${spec.whole} ` : ''}${spec.n}/${spec.of}`;
}

/** Wrong fractions a child could pick: another denominator, another numerator, the digits swapped. */
export function fractionSlips(spec: Pick<ReadSpec, 'whole' | 'n' | 'of'>): string[] {
  const { whole, n, of } = spec;
  const text = (w: number, num: number, den: number) => (num >= 1 && num < den ? `${w > 0 ? `${w} ` : ''}${num}/${den}` : '');
  const swapped = of === 100 && n >= 10 ? (n % 10) * 10 + Math.floor(n / 10) : n;
  return [text(whole, n, of * 10), text(whole, n, of / 10), text(whole, swapped, of), text(whole, n + 1, of), text(whole, n - 1, of), text(whole, n, of === 1000 ? 100 : of * 10)].filter(Boolean);
}

export function readBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateRead(difficulty, random);
    const { kind, whole, n, of, units, places } = spec;
    const visual = { kind: 'grid', whole, shaded: n, of } as const;
    const typed = entryFrom(difficulty, 'hard');
    if (kind === 'decToFrac') {
      const answer = fractionForm(spec);
      return textQuestion({
        id: `g5read-${index}`,
        prompt: `frac ${fmtUnits(units, places)}`,
        answer,
        options: optionsFor(answer, fractionSlips(spec), (step) => [`${whole > 0 ? `${whole} ` : ''}${Math.max(1, n - step)}/${of}`, `${whole > 0 ? `${whole} ` : ''}${Math.min(of - 1, n + step)}/${of}`], random),
        payload: { promptKey: 'grade5Dec.read.prompt.decToFrac', math: fmtUnits(units, places), visual: { kind: 'none' }, explainKey: 'grade5Dec.read.explain.decToFrac', explainParams: { places } },
      });
    }
    const step = UNITS / of;
    const wrongUnits = [units * 10, units % 10 === 0 ? units / 10 : 0, whole === 0 ? n * UNITS : whole * UNITS * 10 + n * step, units + step, units - step, units + UNITS].filter((value) => Number.isInteger(value) && value > 0);
    return decimalQuestion({
      id: `g5read-${index}`,
      prompt: kind === 'gridToDec' ? `grid ${whole}+${n}/${of}` : `dec ${fractionForm(spec)}`,
      answer: units,
      places,
      wrong: wrongUnits,
      step,
      random,
      payload: {
        promptKey: kind === 'gridToDec' ? 'grade5Dec.read.prompt.gridToDec' : 'grade5Dec.read.prompt.fracToDec',
        math: kind === 'fracToDec' ? fractionForm(spec) : undefined,
        visual: kind === 'gridToDec' ? visual : { kind: 'none' },
        response: typed,
        explainKey: of === 10 ? 'grade5Dec.read.explain.tenths' : of === 100 ? 'grade5Dec.read.explain.hundredths' : 'grade5Dec.read.explain.thousandths',
      },
    });
  });
}

export const READ_SKILL = 'g5DecRead';
export const readActivity = createG5Activity(READ_SKILL, `grade5Dec.numbers.skills.${READ_SKILL}`, readBuilder());
export { fractionText };
