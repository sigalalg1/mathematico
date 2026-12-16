import { builderFor, createG5Activity, decimalQuestion, entryFrom, optionsFor, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import { fmtExact, fmtUnits, parseDecimal, UNITS } from './dec';
import type { G5Difficulty } from './types';

/**
 * Book 14 A, C, E and book 15 A (printed pp. 128-135, 170-171, 199-206): the place-value table of the decimal
 * structure (10, 1, tenths, hundredths, thousandths), the value of a digit, expanded form, how many tenths a number
 * holds and multiplying or dividing by 10, 100, 1,000 (the digits move across the point).
 */

export type PlaceKind = 'digitValue' | 'expanded' | 'readTable' | 'howMany' | 'shift';

const HEADS = ['10', '1', '1/10', '1/100', '1/1000'];

/** A decimal with exactly `places` places whose last digit is not zero. */
export function randomDecimal(random: RandomSource, wholeMin: number, wholeMax: number, places: number): number {
  let fraction = 0;
  for (let i = 0; i < places; i += 1) fraction += randomInt(random, i === places - 1 ? 1 : 0, 9) * 10 ** (2 - i);
  return randomInt(random, wholeMin, wholeMax) * UNITS + fraction;
}

/** Table cells [tens, ones, tenths, hundredths, thousandths] for a number, cut to `2 + places` columns. */
export function tableDigits(units: number, places: number): string[] {
  const whole = Math.floor(units / UNITS);
  const fraction = String(units % UNITS).padStart(3, '0').split('');
  return [whole >= 10 ? String(Math.floor(whole / 10) % 10) : '', String(whole % 10), ...fraction].slice(0, 2 + places);
}

export function tableVisual(units: number, places: number) {
  return { kind: 'table', heads: HEADS.slice(0, 2 + places), digits: tableDigits(units, places) } as const;
}

/** Non-zero digits of a number with their place (-3 = thousandths ... 1 = tens) and value in thousandths. */
export function digitParts(units: number): { digit: number; place: number; value: number }[] {
  const out: { digit: number; place: number; value: number }[] = [];
  for (let place = -3; place <= 1; place += 1) {
    const unit = 10 ** (place + 3);
    const digit = Math.floor(units / unit) % 10;
    if (digit > 0) out.push({ digit, place, value: digit * unit });
  }
  return out.reverse();
}

export function placeBuilder(): G5Builder {
  return builderFor((difficulty: G5Difficulty, random: RandomSource, index) => {
    const places = difficulty === 'basic' ? pick(random, [1, 2]) : difficulty === 'intermediate' ? 2 : pick(random, [2, 3, 3]);
    const units = randomDecimal(random, difficulty === 'basic' ? 1 : 2, difficulty === 'basic' ? 9 : difficulty === 'intermediate' ? 29 : 99, places);
    const text = fmtUnits(units, places);
    const kinds: PlaceKind[] = difficulty === 'basic' ? ['digitValue', 'readTable', 'expanded'] : difficulty === 'intermediate' ? ['digitValue', 'expanded', 'howMany', 'readTable'] : ['digitValue', 'expanded', 'howMany', 'shift', 'readTable'];
    const kind = pick(random, kinds);
    const id = `g5place-${index}`;
    const typed = entryFrom(difficulty, 'hard');
    const step = 10 ** (3 - places);

    if (kind === 'digitValue') {
      const parts = digitParts(units);
      const part = pick(random, parts);
      const answer = fmtExact(part.value);
      const slips = [String(part.digit), ...parts.filter((other) => other !== part).map((other) => fmtExact(other.value)), fmtExact(part.value * 10)];
      if (part.value % 10 === 0) slips.push(fmtExact(part.value / 10));
      return textQuestion({
        id,
        prompt: `value ${part.digit} in ${text}`,
        answer,
        options: optionsFor(answer, slips, (k) => [fmtExact(part.value * 10 ** k), part.value % 10 ** k === 0 ? fmtExact(part.value / 10 ** k) : ''].filter(Boolean), random),
        payload: { promptKey: 'grade5Dec.place.prompt.digitValue', promptParams: { digit: part.digit }, math: text, visual: difficulty === 'hard' ? { kind: 'none' } : tableVisual(units, places), explainKey: 'grade5Dec.place.explain.digitValue' },
        grade: (value) => parseDecimal(value) === part.value,
      });
    }
    if (kind === 'expanded') {
      const sum = digitParts(units)
        .slice()
        .reverse()
        .map((part) => fmtExact(part.value))
        .join(' + ');
      return decimalQuestion({
        id,
        prompt: `expanded ${sum}`,
        answer: units,
        places,
        wrong: [units * 10, units + step, units - step, units % 10 === 0 ? units / 10 : 0].filter((value) => value > 0),
        step,
        random,
        payload: { promptKey: 'grade5Dec.place.prompt.expanded', math: sum, visual: { kind: 'none' }, response: typed, explainKey: 'grade5Dec.place.explain.expanded' },
      });
    }
    if (kind === 'readTable') {
      return decimalQuestion({
        id,
        prompt: `table ${text}`,
        answer: units,
        places,
        wrong: [units * 10, units + step, units - step, units % 10 === 0 ? units / 10 : 0].filter((value) => value > 0),
        step,
        random,
        payload: { promptKey: 'grade5Dec.place.prompt.readTable', visual: tableVisual(units, places), response: typed, explainKey: 'grade5Dec.place.explain.readTable' },
      });
    }
    if (kind === 'howMany') {
      const unitPlace = difficulty === 'intermediate' ? pick(random, [1, 2]) : pick(random, [1, 2, 3]);
      const shownPlaces = randomInt(random, 1, unitPlace);
      const shown = randomDecimal(random, 1, difficulty === 'hard' ? 20 : 9, shownPlaces);
      const answer = shown / 10 ** (3 - unitPlace);
      return decimalQuestion({
        id,
        prompt: `how many ${unitPlace} in ${fmtUnits(shown, shownPlaces)}`,
        answer: answer * UNITS,
        places: 0,
        wrong: [answer * 10 * UNITS, answer % 10 === 0 ? (answer / 10) * UNITS : 0, (answer + 1) * UNITS, Math.floor(shown / UNITS) * UNITS].filter((value) => value > 0),
        step: UNITS,
        random,
        payload: { promptKey: `grade5Dec.place.prompt.howMany.${unitPlace}`, math: fmtUnits(shown, shownPlaces), visual: { kind: 'none' }, response: typed, explainKey: 'grade5Dec.place.explain.howMany' },
      });
    }
    // shift: x 10 / 100 / 1000 or the inverse; both numbers are exact decimals.
    const factor = pick(random, difficulty === 'hard' ? [10, 100, 1000] : [10, 100]);
    const mul = random() < 0.55;
    const small = randomDecimal(random, 0, difficulty === 'hard' ? 9 : 5, pick(random, [1, 2, 3]));
    const big = small * factor;
    const start = mul ? small : big;
    const result = mul ? big : small;
    const op = mul ? '×' : '÷';
    return decimalQuestion({
      id,
      prompt: `${fmtExact(start)} ${op} ${factor}`,
      answer: result,
      places: [0, 1, 2, 3].find((p) => result % 10 ** (3 - p) === 0) ?? 3,
      wrong: [mul ? result * 10 : result / 10, mul ? result / 10 : result * 10, mul ? start + factor * UNITS : Math.max(1, start - factor)].filter((value) => Number.isInteger(value) && value > 0),
      step: 10 ** (3 - ([0, 1, 2, 3].find((p) => result % 10 ** (3 - p) === 0) ?? 3)),
      random,
      payload: { promptKey: 'grade5Dec.place.prompt.shift', math: `${fmtExact(start)} ${op} ${factor} = ?`, visual: { kind: 'none' }, response: typed, explainKey: mul ? 'grade5Dec.place.explain.shiftMul' : 'grade5Dec.place.explain.shiftDiv' },
    });
  });
}

export const PLACE_SKILL = 'g5DecPlace';
export const placeActivity = createG5Activity(PLACE_SKILL, `grade5Dec.numbers.skills.${PLACE_SKILL}`, placeBuilder());
