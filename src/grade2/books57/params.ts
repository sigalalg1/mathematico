import type { TFunction } from 'i18next';
import { B57_PREFIX } from './common';
import { durationParts } from './measures';

/** The words of a duration in hours (`1.5`: an hour and a half). */
export function durationText(t: TFunction, hours: number): string {
  const { key, n } = durationParts(hours);
  return t(`${B57_PREFIX}.measures.duration.${key}`, { n });
}

/** A time said on a 12-hour clock with its part of the day: `7:00|evening`. */
export function dayTimeText(t: TFunction, value: string): string {
  const [time, part] = value.split('|');
  return t(`${B57_PREFIX}.measures.dayTime`, { time, part: t(`${B57_PREFIX}.measures.dayPart.${part}`) });
}

/** `i18n:key` is translated; `dur:1.5` becomes the words of a duration; `part:7:00|evening` a time with its part of the day; everything else is used as is. */
export function resolveParams(t: TFunction, params: Record<string, string | number> | undefined): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(params ?? {}).map(([key, value]) => {
      if (typeof value === 'string' && value.startsWith('i18n:')) return [key, t(value.slice(5))];
      if (typeof value === 'string' && value.startsWith('dur:')) return [key, durationText(t, Number(value.slice(4)))];
      if (typeof value === 'string' && value.startsWith('part:')) return [key, dayTimeText(t, value.slice(5))];
      return [key, value];
    }),
  );
}
