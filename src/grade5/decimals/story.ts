import { builderFor, createG5Activity, decimalQuestion, entryFrom, pick, randomInt, type G5Builder, type RandomSource } from './common';
import { fmtUnits, placesOf, UNITS } from './dec';
import type { G5Difficulty } from './types';

/**
 * Book 14 pp. 187-188 and book 15 pp. 83-84: decimals in money (shekels) and in measures (metres, kilograms, litres).
 * One short story per question; the numbers are built first and the sentence is filled in from them. Money is always
 * written with two places (12.90). basic: tenths, one step; intermediate: hundredths, one step; hard: change from a
 * note and two-step stories.
 */

export type StoryKind = 'moneyTotal' | 'moneyChange' | 'moneyChange2' | 'heightTaller' | 'heightDiff' | 'weightTotal' | 'pourLeft' | 'jumpMore';

export interface StorySpec {
  kind: StoryKind;
  /** Values in the order the sentence mentions them (thousandths). */
  values: number[];
  answer: number;
  money: boolean;
  unit: 'shekel' | 'm' | 'kg' | 'l';
  /** Decimal places used to write every number of the story. */
  places: number;
}

function price(random: RandomSource, difficulty: G5Difficulty, max: number): number {
  const shekels = randomInt(random, 2, max);
  const agorot = difficulty === 'basic' ? pick(random, [0, 50, 20, 30, 10, 40]) : randomInt(random, 0, 19) * 5;
  return shekels * UNITS + agorot * 10;
}

function measure(random: RandomSource, difficulty: G5Difficulty, maxWhole: number): number {
  const whole = randomInt(random, 0, maxWhole);
  return whole * UNITS + (difficulty === 'basic' ? randomInt(random, 1, 9) * 100 : randomInt(random, 1, 99) * 10);
}

export function generateStory(difficulty: G5Difficulty, random: RandomSource): StorySpec {
  const kinds: StoryKind[] = difficulty === 'hard' ? ['moneyChange', 'moneyChange2', 'moneyTotal', 'heightDiff', 'weightTotal', 'pourLeft'] : ['moneyTotal', 'moneyChange', 'heightTaller', 'heightDiff', 'weightTotal', 'pourLeft', 'jumpMore'];
  const kind = pick(random, kinds);
  const money = kind.startsWith('money');
  const places = money || difficulty !== 'basic' ? 2 : 1;
  const unit: StorySpec['unit'] = money ? 'shekel' : kind.startsWith('height') || kind === 'jumpMore' ? 'm' : kind === 'weightTotal' ? 'kg' : 'l';
  const max = difficulty === 'basic' ? 9 : difficulty === 'intermediate' ? 30 : 60;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    let values: number[];
    let answer: number;
    if (kind === 'moneyTotal') {
      values = [price(random, difficulty, max), price(random, difficulty, max)];
      answer = values[0] + values[1];
    } else if (kind === 'moneyChange') {
      const pay = pick(random, difficulty === 'basic' ? [10, 20] : [20, 50, 100]) * UNITS;
      const cost = price(random, difficulty, pay / UNITS - 1);
      values = [pay, cost];
      answer = pay - cost;
    } else if (kind === 'moneyChange2') {
      const pay = pick(random, [50, 100]) * UNITS;
      values = [price(random, difficulty, 30), price(random, difficulty, 30), pay];
      answer = pay - values[0] - values[1];
    } else if (kind === 'heightTaller') {
      const base = 1000 + (difficulty === 'basic' ? randomInt(random, 1, 5) * 100 : randomInt(random, 5, 60) * 10);
      const extra = difficulty === 'basic' ? randomInt(random, 1, 4) * 100 : randomInt(random, 2, 30) * 10;
      values = [base, extra];
      answer = base + extra;
    } else if (kind === 'heightDiff' || kind === 'jumpMore') {
      const a = 1000 + (difficulty === 'basic' ? randomInt(random, 1, 9) * 100 : randomInt(random, 10, 90) * 10) + (kind === 'jumpMore' ? randomInt(random, 0, 3) * UNITS : 0);
      const b = a - (difficulty === 'basic' ? randomInt(random, 1, 5) * 100 : randomInt(random, 1, 40) * 10);
      values = [a, b];
      answer = a - b;
    } else if (kind === 'weightTotal') {
      values = [measure(random, difficulty, max > 9 ? 12 : 3), measure(random, difficulty, max > 9 ? 12 : 3)];
      answer = values[0] + values[1];
    } else {
      const bottle = pick(random, [1, 1.5, 2, 3, 5].map((v) => Math.round(v * UNITS)));
      const out = difficulty === 'basic' ? randomInt(random, 1, Math.floor((bottle - 100) / 100)) * 100 : randomInt(random, 5, Math.floor((bottle - 10) / 10)) * 10;
      values = [bottle, out];
      answer = bottle - out;
    }
    if (answer > 0 && values.every((v) => v > 0)) {
      const p = Math.max(places, ...values.map(placesOf), placesOf(answer));
      return { kind, values, answer, money, unit, places: money ? 2 : Math.min(3, p) };
    }
  }
  return { kind: 'moneyTotal', values: [1250, 7900], answer: 9150, money: true, unit: 'shekel', places: 2 };
}

export function storyBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateStory(difficulty, random);
    const { kind, values, answer, places, unit } = spec;
    const step = 10 ** (3 - places);
    const params: Record<string, string> = Object.fromEntries(values.map((value, i) => [`v${i + 1}`, fmtUnits(value, spec.money ? 2 : placesOf(value))]));
    const slipSum = values.reduce((sum, v) => sum + v, 0);
    return decimalQuestion({
      id: `g5story-${index}`,
      prompt: `${kind} ${values.join(' ')}`,
      answer,
      places: Math.max(places, placesOf(answer)),
      wrong: [slipSum, Math.abs(values[0] - values[1]), answer + step * 10, answer - step * 10, answer + step, answer - step].filter((value) => value > 0 && value !== answer),
      step,
      random,
      payload: {
        promptKey: `grade5Dec.addSub.story.${kind}`,
        promptParams: params,
        visual: { kind: 'none' },
        response: entryFrom(difficulty, 'intermediate'),
        entryUnit: `i18n:grade5Dec.addSub.unit.${unit}`,
        explainKey: 'grade5Dec.addSub.explain.story',
      },
    });
  });
}

export const STORY_SKILL = 'g5DecStory';
export const storyActivity = createG5Activity(STORY_SKILL, `grade5Dec.addSub.skills.${STORY_SKILL}`, storyBuilder());
