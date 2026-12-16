import type { TFunction } from 'i18next';
import { numberWords } from './numbers';

/** `i18n:key` is translated; `words:123` becomes the name of the number; everything else is used as is. */
export function resolveParams(t: TFunction, params: Record<string, string | number> | undefined): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(params ?? {}).map(([key, value]) => {
      if (typeof value === 'string' && value.startsWith('i18n:')) return [key, t(value.slice(5))];
      if (typeof value === 'string' && value.startsWith('words:')) return [key, numberWords((k) => t(k), Number(value.slice(6)))];
      return [key, value];
    }),
  );
}
