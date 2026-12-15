import type { TFunction } from 'i18next';

/** Values that start with `i18n:` are translated; everything else is used as is. */
export function resolveParams(t: TFunction, params: Record<string, string | number> | undefined): Record<string, string | number> {
  return Object.fromEntries(Object.entries(params ?? {}).map(([key, value]) => [key, typeof value === 'string' && value.startsWith('i18n:') ? t(value.slice(5)) : value]));
}
