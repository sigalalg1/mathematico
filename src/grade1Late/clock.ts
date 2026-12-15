/**
 * Pure clock geometry. The SVG clock face and the digital answer are both
 * derived from the same `{ hour, minute }`, so the picture can never disagree
 * with the answer it is asking for.
 */

export interface ClockTime {
  /** 1-12 (12 is shown as 12, never 0). */
  hour: number;
  minute: number;
}

export function formatClockTime(time: ClockTime): string {
  return `${time.hour}:${String(time.minute).padStart(2, '0')}`;
}

/**
 * Reads a typed or chosen time such as `3:30` or `03:30` (hour 1-12, minutes
 * 00-59). Returns null for anything else.
 */
export function parseClockTime(value: string): ClockTime | null {
  const match = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 1 || hour > 12 || minute > 59) return null;
  return { hour, minute };
}

export function isSameClockTime(a: ClockTime, b: ClockTime): boolean {
  return a.hour === b.hour && a.minute === b.minute;
}

export interface HandAngles {
  /** Degrees clockwise from 12 o'clock. */
  hour: number;
  minute: number;
}

/** The hour hand creeps between numbers: at half past it sits half way. */
export function handAngles(time: ClockTime): HandAngles {
  return { hour: (time.hour % 12) * 30 + time.minute * 0.5, minute: time.minute * 6 };
}

export interface Point {
  x: number;
  y: number;
}

/** A point `radius` away from the centre, at `angle` degrees clockwise from 12 o'clock. */
export function polar(center: Point, radius: number, angle: number): Point {
  const radians = (angle * Math.PI) / 180;
  return { x: center.x + radius * Math.sin(radians), y: center.y - radius * Math.cos(radians) };
}

/** Where the numeral `n` (1-12) sits on a ring of the given radius. */
export function numeralPosition(center: Point, radius: number, n: number): Point {
  return polar(center, radius, (n % 12) * 30);
}

export type ClockLevel = 'hours' | 'halves' | 'quarters';

/** The minutes a level may ask about. Choice: o'clock, then half past, then quarters. */
export function minutesForLevel(level: ClockLevel): number[] {
  return level === 'hours' ? [0] : level === 'halves' ? [0, 30] : [0, 15, 30, 45];
}

/** The hour and minute hands swapped, the classic misreading (3:00 read as 12:15). */
export function swappedHands(time: ClockTime): ClockTime | null {
  if (time.minute % 5 !== 0) return null;
  const hour = time.minute === 0 ? 12 : time.minute / 5;
  const minute = (time.hour % 12) * 5;
  return { hour, minute };
}
