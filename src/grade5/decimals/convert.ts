import { builderFor, createG5Activity, decimalQuestion, entryFrom, optionsFor, pick, randomInt, textQuestion, type G5Builder } from './common';
import { fmtUnits, gcd, UNITS } from './dec';
import type { G5Difficulty } from './types';

/**
 * Book 15 A (printed pp. 60-69, fractions and decimals when the denominator is not 10, 100 or 1,000): a fraction is
 * changed into tenths, hundredths or thousandths and written as a decimal, and a decimal is written as a fraction.
 * basic: halves, quarters, fifths; intermediate: twentieths, 25ths, 50ths and mixed numbers; hard: eighths, 40ths,
 * 200ths (needs verification: the exact denominators the book reaches).
 */

export const DENOMINATORS: Record<G5Difficulty, number[]> = { basic: [2, 4, 5], intermediate: [20, 25, 50, 4, 5], hard: [8, 40, 200, 125, 250] };

export interface ConvertSpec {
  whole: number;
  numerator: number;
  denominator: number;
  /** In thousandths. */
  units: number;
  places: number;
}

export function generateConvert(difficulty: G5Difficulty, random: () => number): ConvertSpec {
  const denominator = pick(random, DENOMINATORS[difficulty]);
  let numerator = randomInt(random, 1, denominator - 1);
  if (gcd(numerator, denominator) !== 1 && random() < 0.5) numerator = Math.max(1, numerator - 1);
  const whole = difficulty === 'basic' ? 0 : pick(random, [0, 0, 1, 2, 3]);
  const fractionUnits = (numerator * UNITS) / denominator;
  const units = whole * UNITS + fractionUnits;
  return { whole, numerator, denominator, units, places: [1, 2, 3].find((p) => units % 10 ** (3 - p) === 0) ?? 3 };
}

export function fracText(whole: number, n: number, d: number): string {
  return `${whole > 0 ? `${whole} ` : ''}${n}/${d}`;
}

/** Keeps only proper fractions (numerator below the denominator): a slip such as 5/4 for a number under 1 is not a believable wrong answer. */
export const properOnly = (texts: string[]): string[] => texts.filter((text) => {
  const m = /(\d+)\/(\d+)$/.exec(text);
  return m !== null && Number(m[1]) >= 1 && Number(m[1]) < Number(m[2]);
});

export function reducedText(spec: Pick<ConvertSpec, 'whole' | 'numerator' | 'denominator'>): string {
  const g = gcd(spec.numerator, spec.denominator);
  return fracText(spec.whole, spec.numerator / g, spec.denominator / g);
}

/** Same value? "w n/d" against "w n/d", by cross-multiplying. */
export function sameFraction(a: string, b: string): boolean {
  const parse = (text: string) => {
    const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(text);
    if (!m) return null;
    const d = Number(m[3]);
    return { n: Number(m[1] ?? 0) * d + Number(m[2]), d };
  };
  const x = parse(a);
  const y = parse(b);
  return x !== null && y !== null && x.n * y.d === y.n * x.d;
}

export function convertBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateConvert(difficulty, random);
    const { whole, numerator, denominator, units, places } = spec;
    const id = `g5conv-${index}`;
    const kind = pick(random, difficulty === 'basic' ? ['fracToDec', 'fracToDec', 'decToFrac'] : ['fracToDec', 'decToFrac', 'scale', 'fracToDec']);
    const text = fracText(whole, numerator, denominator);
    const step = 10 ** (3 - places);
    if (kind === 'decToFrac') {
      const answer = reducedText(spec);
      const g = gcd(numerator, denominator);
      const rn = numerator / g;
      const rd = denominator / g;
      const slips = properOnly([fracText(whole, rn, rd * 10), fracText(whole, rd, rn), fracText(whole, rn + 1, rd), fracText(whole, rn, rd + 1), fracText(whole, Math.max(1, rn - 1), rd), fracText(whole, (units % UNITS) / 10 ** (3 - places), 10 ** places)]);
      return textQuestion({
        id,
        prompt: `fraction ${fmtUnits(units, places)}`,
        answer,
        options: optionsFor(answer, slips, (k) => properOnly([fracText(whole, rn + k, rd + k), fracText(whole, rn, rd + k * 2), fracText(whole, rn, rd + k * 3), fracText(whole, rn + k, rd * 2)]), random, sameFraction),
        payload: { promptKey: 'grade5Dec.convert.prompt.decToFrac', math: fmtUnits(units, places), visual: { kind: 'none' }, explainKey: 'grade5Dec.convert.explain.decToFrac' },
        grade: (value) => sameFraction(value, answer),
      });
    }
    if (kind === 'scale') {
      const target = [10, 100, 1000].find((t) => t % denominator === 0)!;
      const factor = target / denominator;
      const answer = numerator * factor;
      return decimalQuestion({
        id,
        prompt: `${numerator}/${denominator} = ?/${target}`,
        answer: answer * UNITS,
        places: 0,
        wrong: [numerator * UNITS, (answer * 10) * UNITS, (answer + factor) * UNITS, (denominator + factor) * UNITS, (target - answer) * UNITS].filter((value) => value > 0),
        step: UNITS,
        random,
        payload: { promptKey: 'grade5Dec.convert.prompt.scale', math: `${numerator}/${denominator} = ?/${target}`, visual: { kind: 'none' }, response: entryFrom(difficulty, 'intermediate'), explainKey: 'grade5Dec.convert.explain.scale', explainParams: { factor, target } },
      });
    }
    return decimalQuestion({
      id,
      prompt: `decimal ${text}`,
      answer: units,
      places,
      wrong: [units + step, units - step, units * 10, Math.round((numerator / denominator) * 1000) / 1000 === 0 ? 0 : whole * UNITS + (UNITS * 1) / denominator * 10, whole * UNITS + (numerator * UNITS) / (denominator * 10), whole * UNITS + numerator * 10].filter((value) => Number.isInteger(value) && value > 0),
      step,
      random,
      payload: { promptKey: 'grade5Dec.convert.prompt.fracToDec', math: text, visual: { kind: 'none' }, response: entryFrom(difficulty, 'intermediate'), explainKey: 'grade5Dec.convert.explain.fracToDec', explainParams: { target: places === 1 ? 10 : places === 2 ? 100 : 1000 } },
    });
  });
}

export const CONVERT_SKILL = 'g5DecConvert';
export const convertActivity = createG5Activity(CONVERT_SKILL, `grade5Dec.convert.skills.${CONVERT_SKILL}`, convertBuilder());
