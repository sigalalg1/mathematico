/**
 * Test helper: the Signed Numbers copy as it will be merged into the app's
 * translation files. Lets a generator test prove that every translation key a
 * question refers to exists in both languages.
 */
type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function deepMerge(target: Record<string, Json>, source: Record<string, Json>): Record<string, Json> {
  for (const [key, value] of Object.entries(source)) {
    const existing = target[key];
    if (value && typeof value === 'object' && !Array.isArray(value) && existing && typeof existing === 'object' && !Array.isArray(existing)) {
      deepMerge(existing as Record<string, Json>, value as Record<string, Json>);
    } else {
      target[key] = value;
    }
  }
  return target;
}

const modules = import.meta.glob('../../i18n/locales/*/fragments/*.json', { eager: true, import: 'default' }) as Record<
  string,
  Record<string, Json>
>;

function load(language: 'en' | 'he'): Record<string, Json> {
  const merged: Record<string, Json> = {};
  for (const [path, content] of Object.entries(modules)) {
    if (path.includes(`/locales/${language}/`)) deepMerge(merged, JSON.parse(JSON.stringify(content)));
  }
  return merged;
}

export const signedFoundationCopy = { en: load('en'), he: load('he') };

/** The string at a dotted key path, or undefined. */
export function lookupCopy(language: 'en' | 'he', key: string): string | undefined {
  let node: Json | undefined = signedFoundationCopy[language];
  for (const part of key.split('.')) {
    if (node && typeof node === 'object' && !Array.isArray(node)) node = (node as Record<string, Json>)[part];
    else return undefined;
  }
  return typeof node === 'string' ? node : undefined;
}

/** Asserts a key exists, non-empty, in both languages. Returns the missing descriptions. */
export function missingCopy(keys: Iterable<string>): string[] {
  const missing: string[] = [];
  for (const key of new Set(keys)) {
    for (const language of ['en', 'he'] as const) {
      if (!lookupCopy(language, key)) missing.push(`${language}:${key}`);
    }
  }
  return missing;
}
