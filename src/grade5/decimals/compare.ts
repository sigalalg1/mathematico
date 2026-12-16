import { builderFor, createG5Activity, optionsFor, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import { fmtUnits, UNITS } from './dec';
import type { G5Difficulty } from './types';

/**
 * Book 14 pp. 196-211: comparing and ordering decimals (0.5 against 0.45, 0.30 against 0.3). A number is
 * written with its own count of decimal places; the value is kept in thousandths so the comparison is exact.
 */

export interface Written {
  units: number;
  places: number;
  text: string;
}

export function written(units: number, places: number): Written {
  return { units, places, text: fmtUnits(units, places) };
}

/** A pair that tests the "longer number is bigger" slip and the equal-with-a-zero trap, by level. */
export function generatePair(difficulty: G5Difficulty, random: RandomSource): [Written, Written] {
  const whole = randomInt(random, 0, difficulty === 'basic' ? 9 : 4) * UNITS;
  if (difficulty === 'basic') {
    const a = whole + randomInt(random, 1, 9) * 100;
    let b = whole + randomInt(random, 1, 9) * 100;
    if (random() < 0.3) b = randomInt(random, 0, 9) * UNITS + randomInt(random, 1, 9) * 100;
    if (a === b) b = a + 100 * (a % UNITS < 900 ? 1 : -1);
    return [written(a, 1), written(b, 1)];
  }
  const maxPlaces = difficulty === 'intermediate' ? 2 : 3;
  const shortPlaces = randomInt(random, 1, maxPlaces - 1);
  const longPlaces = randomInt(random, shortPlaces + 1, maxPlaces);
  const first = whole + randomInt(random, 1, 9) * 100;
  const shortValue = first + (shortPlaces > 1 ? randomInt(random, 0, 9) * 10 : 0);
  const mode = random();
  let longValue: number;
  if (mode < 0.2) longValue = shortValue; // equal: a zero at the end
  else if (mode < 0.6) longValue = shortValue - (shortValue % 100) + randomInt(random, 0, 9) * 10 + randomInt(random, 0, longPlaces === 3 ? 9 : 0); // same tenths
  else longValue = whole + randomInt(random, 1, 9) * 10 + (longPlaces === 3 ? randomInt(random, 0, 9) : 0); // small tenths, long number
  longValue = Math.max(longValue, 1);
  const longStep = 10 ** (3 - longPlaces);
  longValue -= longValue % longStep;
  if (longValue === 0) longValue = longStep;
  const pair: [Written, Written] = [written(shortValue, shortPlaces), written(longValue, longPlaces)];
  return random() < 0.5 ? pair : [pair[1], pair[0]];
}

export function signOf(a: number, b: number): '<' | '=' | '>' {
  return a < b ? '<' : a > b ? '>' : '=';
}

/** Four numbers with different values, written with different places. */
export function generateSet(count: number, difficulty: G5Difficulty, random: RandomSource): Written[] {
  const maxPlaces = difficulty === 'basic' ? 1 : difficulty === 'intermediate' ? 2 : 3;
  const whole = randomInt(random, 0, 3) * UNITS;
  const values = new Set<number>();
  const out: Written[] = [];
  let guard = 0;
  while (out.length < count && guard < 200) {
    guard += 1;
    const places = randomInt(random, 1, maxPlaces);
    const value = whole + randomInt(random, 1, 10 ** places - 1) * 10 ** (3 - places);
    if (values.has(value)) continue;
    values.add(value);
    out.push(written(value, places));
  }
  return out;
}

export function compareBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const id = `g5cmp-${index}`;
    const kind = pick(random, difficulty === 'basic' ? ['sign', 'sign', 'largest', 'smallest'] : ['sign', 'largest', 'smallest', 'order']);
    if (kind === 'sign') {
      const [a, b] = generatePair(difficulty, random);
      const sign = signOf(a.units, b.units);
      return textQuestion({ id, prompt: `${a.text} ? ${b.text}`, answer: sign, options: ['<', '=', '>'], payload: { promptKey: 'grade5Dec.compare.prompt.sign', math: `${a.text} ○ ${b.text}`, visual: { kind: 'none' }, optionStyle: 'sign', explainKey: 'grade5Dec.compare.explain.sign' } });
    }
    const set = generateSet(kind === 'order' ? 3 : 4, difficulty, random);
    const sorted = set.slice().sort((x, y) => x.units - y.units);
    if (kind === 'order') {
      const join = (list: Written[]) => list.map((item) => item.text).join(' < ');
      const answer = join(sorted);
      const swapFirst = [sorted[1], sorted[0], sorted[2]];
      const swapLast = [sorted[0], sorted[2], sorted[1]];
      return textQuestion({
        id,
        prompt: `order ${set.map((item) => item.text).join(', ')}`,
        answer,
        options: optionsFor(answer, [join(sorted.slice().reverse()), join(swapFirst), join(swapLast)], () => [], random),
        payload: { promptKey: 'grade5Dec.compare.prompt.order', math: set.map((item) => item.text).join('   '), visual: { kind: 'none' }, optionStyle: 'order', explainKey: 'grade5Dec.compare.explain.order' },
      });
    }
    const target = kind === 'largest' ? sorted[sorted.length - 1] : sorted[0];
    return textQuestion({
      id,
      prompt: `${kind} ${set.map((item) => item.text).join(', ')}`,
      answer: target.text,
      options: set.map((item) => item.text),
      payload: { promptKey: kind === 'largest' ? 'grade5Dec.compare.prompt.largest' : 'grade5Dec.compare.prompt.smallest', visual: { kind: 'none' }, explainKey: 'grade5Dec.compare.explain.largest' },
    });
  });
}

export const COMPARE_SKILL = 'g5DecCompare';
export const compareActivity = createG5Activity(COMPARE_SKILL, `grade5Dec.numbers.skills.${COMPARE_SKILL}`, compareBuilder());
