import { builderFor, createG5Activity, decimalQuestion, entryFrom, pick, randomInt, textQuestion, optionsFor, type G5Builder } from './common';
import { fmtExact, fmtUnits, UNITS } from './dec';

/**
 * Book 14 p. 207: jumping along the decimals in steps of 0.1, 0.01 and 0.001, up or down, across a whole number.
 * basic: step 0.1 upward; intermediate: 0.1 and 0.01, up or down; hard: also 0.001 and "what is the step".
 */

export interface SeqSpec {
  start: number;
  step: number;
  places: number;
  dir: 1 | -1;
  /** Index (0-4) of the missing term. */
  missing: number;
}

export function seqTerms(spec: Pick<SeqSpec, 'start' | 'step' | 'dir'>): number[] {
  return Array.from({ length: 5 }, (_, i) => spec.start + spec.dir * spec.step * i);
}

export function generateSeq(difficulty: 'basic' | 'intermediate' | 'hard', random: () => number): SeqSpec {
  const step = difficulty === 'basic' ? 100 : pick(random, difficulty === 'intermediate' ? [100, 10] : [10, 1, 1, 100]);
  const places = step === 100 ? 1 : step === 10 ? 2 : 3;
  const dir = difficulty === 'basic' ? 1 : (pick(random, [1, 1, -1]) as 1 | -1);
  const run = step * 4;
  // start near a whole number half of the time, so the run crosses it
  const near = random() < 0.5;
  const whole = randomInt(random, 1, 8) * UNITS;
  let start = near ? (dir === 1 ? whole - step * randomInt(random, 1, 3) : whole + step * randomInt(random, 1, 3)) : randomInt(random, 1, 80) * step + UNITS;
  if (dir === -1) start = Math.max(start, run + step);
  if (start - (dir === -1 ? run : 0) <= 0) start = run + step;
  return { start, step, places, dir, missing: difficulty === 'basic' ? randomInt(random, 1, 4) : randomInt(random, 0, 4) };
}

export function seqBuilder(): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateSeq(difficulty, random);
    const terms = seqTerms(spec);
    const id = `g5seq-${index}`;
    if (difficulty === 'hard' && random() < 0.35) {
      // what is the step?
      const shown = terms.slice(0, 3).map((value) => fmtUnits(value, spec.places));
      const answer = fmtExact(spec.step);
      const candidates = [100, 10, 1, 200, 20, 500, 50].map((value) => fmtExact(value));
      return textQuestion({
        id,
        prompt: `step ${shown.join(', ')}`,
        answer,
        options: optionsFor(answer, candidates, () => [], random),
        payload: { promptKey: 'grade5Dec.seq.prompt.step', visual: { kind: 'sequence', terms: [...shown, '…'] }, explainKey: 'grade5Dec.seq.explain.findStep' },
      });
    }
    const answer = terms[spec.missing];
    return decimalQuestion({
      id,
      prompt: `seq ${spec.start} ${spec.step}`,
      answer,
      places: spec.places,
      wrong: [answer + spec.step, answer - spec.step, answer + spec.step * 10, answer - spec.step * 10, answer + spec.step * 2].filter((value) => value > 0),
      step: spec.step,
      random,
      payload: {
        promptKey: `grade5Dec.seq.prompt.${spec.dir === 1 ? 'up' : 'down'}`,
        promptParams: { step: fmtUnits(spec.step, spec.places) },
        visual: { kind: 'sequence', terms: terms.map((value, i) => (i === spec.missing ? null : fmtUnits(value, spec.places))) },
        response: entryFrom(difficulty, 'hard'),
        explainKey: 'grade5Dec.seq.explain.step',
        explainParams: { step: fmtUnits(spec.step, spec.places) },
      },
    });
  });
}

export const SEQ_SKILL = 'g5DecSeq';
export const seqActivity = createG5Activity(SEQ_SKILL, `grade5Dec.numbers.skills.${SEQ_SKILL}`, seqBuilder());
