import type { TrainingQuestion } from '../../types/training';
import type { AngleScaleChallenge, AngleScaleFamily, AngleScaleName } from '../../types/anglesGrade7';
import { normalizeDegrees, pointFromAngle } from '../../geometry/angleMath';
import { randomInt } from '../../utils/seededRandom';
import { shuffle } from '../../utils/shuffle';
import { STAGE_CENTER } from './anglesGrade7Shared';

/**
 * Textbook chapter 23's central trap: a protractor with TWO scales (inner and
 * outer, each 0-180, running in opposite directions). Only the scale whose 0
 * sits on the zero line AND on the reference ray gives the real angle; the
 * other scale shows 180 minus it. Families (all multiple choice, graded
 * exactly from the true angle `degrees`):
 *  - read:        "what is the angle?" (the 180-x trap is always an option)
 *  - scaleChoice: "which scale do you read?"
 *  - verify:      "a student read X: is that right?" (X = real angle or 180 - it)
 *  - diagnose:    "a student got 180 - angle: what was the mistake?"
 *
 * The protractor itself is a figure, never an input. In every figure its
 * centre M is on the vertex and its zero line lies on ray (1); that fixed
 * fact is what makes the `diagnose` distractors genuinely false.
 */
export const ANGLES_SCALE_DIFFICULTY_ID = 'scales';

const FAMILIES: AngleScaleFamily[] = ['read', 'scaleChoice', 'verify', 'diagnose'];

/** Multiples of 5 in 20..160, never within 10 degrees of 90, so degrees !== 180 - degrees and acute/obtuse is plain. */
function pickDegrees(random: () => number): number {
  for (;;) {
    const value = randomInt(random, 4, 32) * 5;
    if (Math.abs(value - 90) >= 15) return value;
  }
}

function near(value: number): number {
  return value + 10 <= 170 ? value + 10 : value - 10;
}

function makeChallenge(family: AngleScaleFamily, index: number, random: () => number): AngleScaleChallenge {
  const vertex = STAGE_CENTER;
  const degrees = pickDegrees(random);
  const wrongReading = 180 - degrees;
  const zeroScale: AngleScaleName = random() < 0.5 ? 'inner' : 'outer';
  // Mostly-upright protractor, sometimes tilted (the book tilts them too).
  const innerZeroDeg = normalizeDegrees(randomInt(random, -3, 3) * 15);
  const sweep: 1 | -1 = -1;

  // Ray (1) lies on the zero end of `zeroScale`; ray (2) is at the inner
  // scale's reading m = degrees (zero on the inner end) or 180 - degrees.
  const innerReading = zeroScale === 'inner' ? degrees : wrongReading;
  const fixedDeg = zeroScale === 'inner' ? innerZeroDeg : innerZeroDeg + 180;
  const measuredDeg = innerZeroDeg + sweep * innerReading;

  const base = {
    id: `angles-scale-${family}-${index}`,
    kind: 'scale' as const,
    family,
    difficulty: ANGLES_SCALE_DIFFICULTY_ID as 'scales',
    vertex,
    fixedThrough: pointFromAngle(vertex, fixedDeg, 100),
    measuredThrough: pointFromAngle(vertex, measuredDeg, 100),
    innerZeroDeg,
    sweep,
    zeroScale,
    degrees,
    wrongReading,
    promptKey: `anglesScales.prompt.${family}`,
    feedbackKey: `anglesScales.feedback.${family}`,
  };

  if (family === 'read') {
    const options = shuffle([degrees, wrongReading, near(degrees), near(wrongReading)].map(String), random);
    return { ...base, answer: String(degrees), options };
  }
  if (family === 'scaleChoice') {
    return { ...base, answer: zeroScale, options: shuffle(['inner', 'outer'], random) };
  }
  if (family === 'verify') {
    const right = random() < 0.5;
    return { ...base, studentReading: right ? degrees : wrongReading, answer: right ? 'yes' : 'no', options: ['yes', 'no'] };
  }
  return {
    ...base,
    studentReading: wrongReading,
    answer: 'scale',
    options: shuffle(['scale', 'center', 'zero'], random),
  };
}

function angleOf(vertex: { x: number; y: number }, to: { x: number; y: number }): number {
  return (Math.atan2(to.y - vertex.y, to.x - vertex.x) * 180) / Math.PI;
}

function circularGap(a: number, b: number): number {
  const raw = Math.abs(normalizeDegrees(a) - normalizeDegrees(b));
  return Math.min(raw, 360 - raw);
}

/**
 * Brute-force soundness check, computed independently from the drawn
 * coordinates (never from the generator's own arithmetic): re-derives the
 * true angle, both scale readings, and which scale has its 0 on ray (1), then
 * re-grades the answer for the family.
 */
export function assertAngleScaleChallengeIsSound(challenge: AngleScaleChallenge): void {
  const fixedDeg = angleOf(challenge.vertex, challenge.fixedThrough);
  const measuredDeg = angleOf(challenge.vertex, challenge.measuredThrough);

  const rawBetween = normalizeDegrees(measuredDeg - fixedDeg);
  const trueAngle = rawBetween > 180 ? 360 - rawBetween : rawBetween;
  if (Math.abs(trueAngle - challenge.degrees) > 1e-6) throw new Error('scale: drawn angle differs from degrees');
  if (!Number.isInteger(challenge.degrees) || Math.abs(challenge.degrees - 90) < 10 || challenge.degrees < 15 || challenge.degrees > 165) {
    throw new Error('scale: degrees must be a clear, non-right angle');
  }
  if (challenge.wrongReading !== 180 - challenge.degrees || challenge.wrongReading === challenge.degrees) {
    throw new Error('scale: the other scale must show 180 - degrees, different from the answer');
  }

  // Both rays must be in the protractor's half-plane (the measured ray sits on the arc side).
  const rawInner = normalizeDegrees((measuredDeg - challenge.innerZeroDeg) * challenge.sweep);
  // Drawn coordinates carry float noise: the reading must be a whole degree to within 1e-6.
  const innerReading = Math.round(rawInner);
  if (Math.abs(rawInner - innerReading) > 1e-6) throw new Error('scale: ray (2) is not on a whole-degree tick');
  if (innerReading <= 0 || innerReading >= 180) throw new Error('scale: ray (2) must be on the protractor arc side');
  const outerReading = 180 - innerReading;

  // Which scale has its 0 on ray (1)?
  const onInnerZero = circularGap(fixedDeg, challenge.innerZeroDeg) < 1e-6;
  const onOuterZero = circularGap(fixedDeg, challenge.innerZeroDeg + 180) < 1e-6;
  if (onInnerZero === onOuterZero) throw new Error('scale: ray (1) must lie on exactly one zero end');
  const derivedZeroScale: AngleScaleName = onInnerZero ? 'inner' : 'outer';
  if (derivedZeroScale !== challenge.zeroScale) throw new Error('scale: zeroScale does not match the drawn zero line');

  // The reading on the scale whose 0 is on ray (1) is the true angle; the other is the trap.
  const correctReading = derivedZeroScale === 'inner' ? innerReading : outerReading;
  const trapReading = derivedZeroScale === 'inner' ? outerReading : innerReading;
  if (Math.abs(correctReading - challenge.degrees) > 1e-6 || Math.abs(trapReading - challenge.wrongReading) > 1e-6) {
    throw new Error('scale: scale readings disagree with the drawn rays');
  }

  if (new Set(challenge.options).size !== challenge.options.length) throw new Error('scale: duplicate options');
  if (!challenge.options.includes(challenge.answer)) throw new Error('scale: answer missing from options');

  switch (challenge.family) {
    case 'read': {
      if (challenge.answer !== String(correctReading)) throw new Error('scale/read: wrong answer');
      const values = challenge.options.map(Number);
      if (values.some((value) => !Number.isInteger(value) || value <= 0 || value >= 180)) throw new Error('scale/read: option out of range');
      if (values.filter((value) => value === correctReading).length !== 1) throw new Error('scale/read: not exactly one correct option');
      if (!challenge.options.includes(String(trapReading))) throw new Error('scale/read: the wrong-scale trap must be an option');
      break;
    }
    case 'scaleChoice': {
      if (challenge.answer !== derivedZeroScale) throw new Error('scale/scaleChoice: wrong answer');
      if (challenge.options.length !== 2) throw new Error('scale/scaleChoice: needs both scales');
      break;
    }
    case 'verify': {
      if (challenge.studentReading !== correctReading && challenge.studentReading !== trapReading) {
        throw new Error('scale/verify: student reading must be the real angle or the other-scale reading');
      }
      if (challenge.answer !== (challenge.studentReading === correctReading ? 'yes' : 'no')) throw new Error('scale/verify: wrong verdict');
      break;
    }
    case 'diagnose': {
      if (challenge.studentReading !== trapReading) throw new Error('scale/diagnose: student must have read the other scale');
      if (challenge.answer !== 'scale') throw new Error('scale/diagnose: the only true cause is the scale');
      // `center` and `zero` are false in every figure: the centre is the vertex, the zero line is on ray (1).
      if (!onInnerZero && !onOuterZero) throw new Error('scale/diagnose: zero line must be on ray (1)');
      if (challenge.options.length !== 3) throw new Error('scale/diagnose: needs three causes');
      break;
    }
  }
}

export interface AnglesScaleTrainingInput {
  count: number;
  random: () => number;
}

/** Cycles the four families in shuffled rounds so a session always mixes them. */
export function buildAnglesScaleQuestions({ count, random }: AnglesScaleTrainingInput): TrainingQuestion<AngleScaleChallenge>[] {
  const order: AngleScaleFamily[] = [];
  while (order.length < count) order.push(...shuffle([...FAMILIES], random));
  return order.slice(0, count).map((family, index) => {
    const challenge = makeChallenge(family, index, random);
    assertAngleScaleChallengeIsSound(challenge);
    return {
      id: challenge.id,
      prompt: challenge.promptKey,
      answer: challenge.answer,
      options: challenge.options,
      payload: challenge,
    };
  });
}
