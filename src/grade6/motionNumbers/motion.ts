import { builderFor, createG6Activity, decimalAnswer, makeChoice, pick, randomInt, showUnits, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6Motion`: distance, time and speed at a steady speed. Distance = speed times time, time = distance divided by
 * speed, speed = distance divided by time, and which of several riders was the fastest. Speeds are in km per hour, times in
 * hours (decimal) or minutes, and every quantity is chosen so the answer is an exact number of thousandths.
 */

export const NS = 'grade6MotionNumbers.motion';
const unitKey = (name: 'km' | 'hours' | 'minutes' | 'kmh') => `i18n:${NS}.units.${name}`;

/** Hours as thousandths of an hour from a number of minutes: 90 minutes is 1500. */
export const minutesToHours = (minutes: number): number => Math.round((minutes * UNITS) / 60);

const MINUTE_PARTS = [10, 12, 15, 20, 24, 30, 36, 40, 45, 50];

/* ---------------------------------------------------------------- distance = speed x time */

export interface DistanceSpec {
  v: number;
  /** Whole hours. */
  h: number;
  /** Extra minutes (0 below the hard level). */
  m: number;
  /** Time in thousandths of an hour, when it is given as a decimal of hours (intermediate). */
  decimal: boolean;
}

/** The distance in thousandths of a km: v times the total minutes divided by 60. */
export const distanceUnits = (spec: DistanceSpec): number | null => {
  const scaled = spec.v * (spec.h * 60 + spec.m) * UNITS;
  return scaled % 60 === 0 ? scaled / 60 : null;
};

const DECIMAL_TIMES = [0.5, 1.5, 2.5, 3.5, 0.25, 0.75, 1.25, 2.25];

export function generateDistance(difficulty: G6Difficulty, random: RandomSource): DistanceSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') return { v: 5 * randomInt(random, 4, 18), h: randomInt(random, 2, 6), m: 0, decimal: false };
    if (difficulty === 'intermediate') {
      const t = pick(random, DECIMAL_TIMES);
      return { v: 4 * randomInt(random, 5, 30), h: Math.floor(t), m: Math.round((t % 1) * 60), decimal: true };
    }
    const spec = { v: randomInt(random, 24, 96), h: randomInt(random, 1, 3), m: pick(random, MINUTE_PARTS), decimal: false };
    const km = distanceUnits(spec);
    if (km !== null && km % UNITS === 0) return spec;
  }
  return { v: 60, h: 2, m: 0, decimal: false };
}

export function assertSoundDistance(spec: DistanceSpec): void {
  if (![spec.v, spec.h, spec.m].every(Number.isInteger) || spec.v < 1 || spec.h < 0 || spec.m < 0 || spec.m >= 60 || spec.h * 60 + spec.m === 0) throw new Error('distance: a positive speed and time');
  if (distanceUnits(spec) === null) throw new Error('distance: the distance must be exact in thousandths');
}

export const distanceBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateDistance(difficulty, random);
  assertSoundDistance(spec);
  const { v, h, m, decimal } = spec;
  const km = distanceUnits(spec)!;
  const tUnits = minutesToHours(h * 60 + m);
  const id = `g6mod-${index}`;
  const params: Record<string, string | number> = decimal || m === 0 ? { v, t: showUnits(tUnits) } : { v, h, m };
  return decimalAnswer({
    id,
    prompt: `distance ${v} ${h} ${m}`,
    units: km,
    slips: [v * h * UNITS, v * (h + m) * UNITS, (v * tUnits) / 10, v * UNITS + tUnits, km * 10, km / 10, v * (h * UNITS + m * 10)],
    random,
    difficulty,
    typedFrom: 'intermediate',
    unit: unitKey('km'),
    payload: { promptKey: `${NS}.prompt.${decimal || m === 0 ? 'distance' : 'distanceMinutes'}`, promptParams: params, visual: { kind: 'none' }, explainKey: `${NS}.explain.distance` },
  });
});

/* ---------------------------------------------------------------- time = distance / speed */

export interface TimeSpec {
  v: number;
  /** The distance, whole km. */
  d: number;
  /** `hours`: the time in hours; `minutes`: in minutes. */
  inMinutes: boolean;
}

/** The time in minutes: d * 60 / v, when it is a whole number. */
export const minutesOf = (spec: TimeSpec): number | null => ((spec.d * 60) % spec.v === 0 ? (spec.d * 60) / spec.v : null);

export function generateTime(difficulty: G6Difficulty, random: RandomSource): TimeSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const v = difficulty === 'hard' ? randomInt(random, 24, 90) : 5 * randomInt(random, 4, 18);
    if (difficulty === 'basic') return { v, d: v * randomInt(random, 2, 8), inMinutes: false };
    const spec = { v, d: randomInt(random, 12, 400), inMinutes: difficulty === 'hard' };
    const minutes = minutesOf(spec);
    if (minutes === null) continue;
    if (difficulty === 'intermediate' && minutes % 15 === 0 && minutes % 60 !== 0 && minutes < 600) return spec;
    if (difficulty === 'hard' && minutes % 60 !== 0 && minutes >= 10 && minutes <= 240) return spec;
  }
  return { v: 60, d: 90, inMinutes: difficulty === 'hard' };
}

export function assertSoundTime(spec: TimeSpec, difficulty?: G6Difficulty): void {
  if (![spec.v, spec.d].every(Number.isInteger) || spec.v < 1 || spec.d < 1) throw new Error('time: a positive speed and distance');
  const minutes = minutesOf(spec);
  if (minutes === null) throw new Error('time: a whole number of minutes');
  if (difficulty === 'basic' && minutes % 60 !== 0) throw new Error('time: whole hours at the basic level');
  if (difficulty === 'intermediate' && minutes % 15 !== 0) throw new Error('time: quarters of an hour at the intermediate level');
}

export const timeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateTime(difficulty, random);
  assertSoundTime(spec, difficulty);
  const minutes = minutesOf(spec)!;
  const { v, d, inMinutes } = spec;
  const answer = inMinutes ? minutes * UNITS : minutesToHours(minutes);
  return decimalAnswer({
    id: `g6mot-${index}`,
    prompt: `time ${v} ${d} ${inMinutes ? 'min' : 'h'}`,
    units: answer,
    slips: inMinutes ? [minutesToHours(minutes), answer / 10, answer + 10 * UNITS, answer - 10 * UNITS, answer * 10, answer + 5 * UNITS] : [answer + 500, answer - 500, answer + 250, answer * 10, answer / 10, answer + UNITS],
    random,
    difficulty,
    typedFrom: 'intermediate',
    unit: unitKey(inMinutes ? 'minutes' : 'hours'),
    payload: { promptKey: `${NS}.prompt.${inMinutes ? 'timeMinutes' : 'time'}`, promptParams: { v, d }, visual: { kind: 'none' }, explainKey: `${NS}.explain.${inMinutes ? 'timeMinutes' : 'time'}` },
  });
});

/* ---------------------------------------------------------------- speed = distance / time */

export interface SpeedSpec {
  v: number;
  /** Time in minutes (a multiple of 60 at the basic level). */
  minutes: number;
}

export const speedDistance = (spec: SpeedSpec): number | null => ((spec.v * spec.minutes) % 60 === 0 ? (spec.v * spec.minutes) / 60 : null);

export function generateSpeed(difficulty: G6Difficulty, random: RandomSource): SpeedSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (difficulty === 'basic') return { v: 5 * randomInt(random, 4, 18), minutes: 60 * randomInt(random, 2, 6) };
    if (difficulty === 'intermediate') {
      const minutes = pick(random, [30, 90, 150, 210, 15, 45, 75, 135]);
      const spec = { v: 4 * randomInt(random, 5, 30), minutes };
      if (speedDistance(spec) !== null) return spec;
    } else {
      const spec = { v: randomInt(random, 18, 96), minutes: pick(random, MINUTE_PARTS) };
      const d = speedDistance(spec);
      if (d !== null && spec.v % 10 !== 0 && (spec.v * spec.minutes) / 60 >= 2) return spec;
    }
  }
  return { v: 60, minutes: 120 };
}

export function assertSoundSpeed(spec: SpeedSpec): void {
  if (!Number.isInteger(spec.v) || !Number.isInteger(spec.minutes) || spec.v < 1 || spec.minutes < 1) throw new Error('speed: positive numbers');
  if (speedDistance(spec) === null) throw new Error('speed: the distance must be a whole number of km');
}

export const speedBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateSpeed(difficulty, random);
  assertSoundSpeed(spec);
  const { v, minutes } = spec;
  const d = speedDistance(spec)!;
  const hours = difficulty === 'hard' ? null : showUnits(minutesToHours(minutes));
  return decimalAnswer({
    id: `g6mos-${index}`,
    prompt: `speed ${d} ${minutes}`,
    units: v * UNITS,
    slips: [d * UNITS, v * UNITS * 2, (v * UNITS) / 2, (v + 5) * UNITS, (v - 5) * UNITS, minutes * UNITS],
    random,
    difficulty,
    typedFrom: 'intermediate',
    unit: unitKey('kmh'),
    payload: {
      promptKey: `${NS}.prompt.${hours === null ? 'speedMinutes' : 'speed'}`,
      promptParams: hours === null ? { d, m: minutes } : { d, t: hours },
      visual: { kind: 'none' },
      explainKey: `${NS}.explain.${hours === null ? 'speedMinutes' : 'speed'}`,
    },
  });
});

/* ---------------------------------------------------------------- who is fastest */

export interface Rider {
  d: number;
  minutes: number;
}

export interface CompareSpec {
  riders: Rider[];
}

/** d1 / m1 compared with d2 / m2 without division: negative when the first is slower. */
export const compareSpeed = (a: Rider, b: Rider): number => a.d * b.minutes - b.d * a.minutes;

export function generateCompare(difficulty: G6Difficulty, random: RandomSource): CompareSpec {
  const count = difficulty === 'hard' ? 3 : 2;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const riders: Rider[] = [];
    const sameTime = randomInt(random, 20, 90);
    for (let i = 0; i < count; i += 1) {
      riders.push(difficulty === 'basic' ? { d: randomInt(random, 6, 40), minutes: sameTime } : { d: randomInt(random, 6, 40), minutes: 5 * randomInt(random, 4, 18) });
    }
    if (riders.every((rider, i) => riders.every((other, j) => i === j || compareSpeed(rider, other) !== 0))) return { riders };
  }
  return { riders: [{ d: 10, minutes: 30 }, { d: 12, minutes: 30 }] };
}

export function assertSoundCompare(spec: CompareSpec): void {
  if (spec.riders.length < 2 || spec.riders.length > 3) throw new Error('compare: two or three riders');
  spec.riders.forEach((rider, i) => {
    if (rider.d < 1 || rider.minutes < 1) throw new Error('compare: positive numbers');
    for (let j = i + 1; j < spec.riders.length; j += 1) if (compareSpeed(rider, spec.riders[j]) === 0) throw new Error('compare: two riders are equally fast');
  });
}

export const fastest = (spec: CompareSpec): number => spec.riders.reduce((best, rider, i) => (compareSpeed(rider, spec.riders[best]) > 0 ? i : best), 0);

export const LETTERS = ['A', 'B', 'C'] as const;

export const compareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  const count = spec.riders.length;
  const params: Record<string, number> = {};
  spec.riders.forEach((rider, i) => {
    params[`d${i + 1}`] = rider.d;
    params[`m${i + 1}`] = rider.minutes;
  });
  return makeChoice({
    id: `g6moc-${index}`,
    prompt: `compare ${spec.riders.map((rider) => `${rider.d}/${rider.minutes}`).join(' ')}`,
    answer: LETTERS[fastest(spec)],
    options: [...LETTERS].slice(0, count),
    payload: { promptKey: `${NS}.prompt.compare${count}`, promptParams: params, visual: { kind: 'none' }, explainKey: `${NS}.explain.compare` },
  });
});

/* ---------------------------------------------------------------- activities */

export const MOTION_SKILLS = {
  distance: 'g6MoDistance',
  time: 'g6MoTime',
  speed: 'g6MoSpeed',
  compare: 'g6MoCompare',
} as const;

export const motionActivities = [
  createG6Activity(MOTION_SKILLS.distance, `${NS}.skills.${MOTION_SKILLS.distance}`, distanceBuilder),
  createG6Activity(MOTION_SKILLS.time, `${NS}.skills.${MOTION_SKILLS.time}`, timeBuilder),
  createG6Activity(MOTION_SKILLS.speed, `${NS}.skills.${MOTION_SKILLS.speed}`, speedBuilder),
  createG6Activity(MOTION_SKILLS.compare, `${NS}.skills.${MOTION_SKILLS.compare}`, compareBuilder),
];
