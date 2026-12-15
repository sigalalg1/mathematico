import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en/translation.json';
import he from './locales/he/translation.json';
import { mathOpsPostProcessor } from './mathOps';
import { rebrandForBand } from './rebrand';
import { parseBandId } from '../bands/bandConfig';

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/**
 * Feature copy that lives beside the feature in `locales/<lang>/fragments/*.json`
 * (one file per unit) is folded into the language's translation tree at load.
 * Keys are merged, never replaced, so a fragment can add to a branch that
 * `translation.json` already has.
 */
function mergeInto(target: Record<string, Json>, source: Record<string, Json>): Record<string, Json> {
  for (const [key, value] of Object.entries(source)) {
    const existing = target[key];
    const bothObjects =
      value !== null && typeof value === 'object' && !Array.isArray(value) &&
      existing !== null && typeof existing === 'object' && !Array.isArray(existing);
    if (bothObjects) mergeInto(existing as Record<string, Json>, value as Record<string, Json>);
    else target[key] = value;
  }
  return target;
}

type FragmentModules = Record<string, Record<string, Json>>;

/*
 * Fragments are split by app band so a band build does not ship the other
 * band's copy: grade 7-9 units (middle) and grade 4 geometry (primary) are
 * excluded from the shared glob and added back only when that band is built
 * (`VITE_BAND` is a build-time constant, so the other band's glob is dead code).
 * With no band every fragment is loaded, exactly as before.
 */
// (import.meta.glob needs literal patterns, hence the repetition.)
const sharedFragments = import.meta.glob(
  [
    './locales/*/fragments/*.json',
    '!./locales/*/fragments/algebraUnit*.json',
    '!./locales/*/fragments/angleUnit*.json',
    '!./locales/*/fragments/areaUnit*.json',
    '!./locales/*/fragments/geomCost*.json',
    '!./locales/*/fragments/geomWater*.json',
    '!./locales/*/fragments/coordRelation*.json',
    '!./locales/*/fragments/coordUnit*.json',
    '!./locales/*/fragments/cuboidUnit*.json',
    '!./locales/*/fragments/signedFoundation*.json',
    '!./locales/*/fragments/transUnit*.json',
    '!./locales/*/fragments/triUnit*.json',
    '!./locales/*/fragments/geometry4*.json',
  ],
  { eager: true, import: 'default' },
) as FragmentModules;
const middleFragments = (
  import.meta.env.VITE_BAND === 'primary'
    ? {}
    : import.meta.glob(
        [
          './locales/*/fragments/algebraUnit*.json',
          './locales/*/fragments/angleUnit*.json',
          './locales/*/fragments/areaUnit*.json',
          './locales/*/fragments/geomCost*.json',
          './locales/*/fragments/geomWater*.json',
          './locales/*/fragments/coordRelation*.json',
          './locales/*/fragments/coordUnit*.json',
          './locales/*/fragments/cuboidUnit*.json',
          './locales/*/fragments/signedFoundation*.json',
          './locales/*/fragments/transUnit*.json',
          './locales/*/fragments/triUnit*.json',
        ],
        { eager: true, import: 'default' },
      )
) as FragmentModules;
const primaryFragments = (
  import.meta.env.VITE_BAND === 'middle'
    ? {}
    : import.meta.glob('./locales/*/fragments/geometry4*.json', { eager: true, import: 'default' })
) as FragmentModules;
const fragmentModules: FragmentModules = { ...sharedFragments, ...middleFragments, ...primaryFragments };

function withFragments(language: 'en' | 'he', base: Record<string, unknown>): Record<string, unknown> {
  const merged = JSON.parse(JSON.stringify(base)) as Record<string, Json>;
  for (const [path, content] of Object.entries(fragmentModules)) {
    if (path.startsWith(`./locales/${language}/`)) mergeInto(merged, JSON.parse(JSON.stringify(content)));
  }
  // Build-time constant: only a VITE_BAND=primary build renames the product (see rebrand.ts).
  return rebrandForBand(merged, language, parseBandId(import.meta.env.VITE_BAND));
}

export const supportedLanguages = ['he', 'en'] as const;
export type Language = (typeof supportedLanguages)[number];

export const rtlLanguages: Language[] = ['he'];

const STORAGE_KEY = 'mathematico-language';
const DEFAULT_LANGUAGE: Language = 'he';

function isSupportedLanguage(value: string | null): value is Language {
  return supportedLanguages.includes(value as Language);
}

function getInitialLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isSupportedLanguage(stored) ? stored : DEFAULT_LANGUAGE;
  } catch {
    // Storage can throw in private-browsing / blocked-cookie modes.
    return DEFAULT_LANGUAGE;
  }
}

export function getDirection(language: string): 'rtl' | 'ltr' {
  return rtlLanguages.includes(language as Language) ? 'rtl' : 'ltr';
}

export function setLanguage(language: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Ignore storage failures; the choice just won't survive a reload.
  }
  void i18n.changeLanguage(language);
}

void i18n.use(initReactI18next).use(mathOpsPostProcessor).init({
  postProcess: ['mathOps'],
  resources: {
    en: { translation: withFragments('en', en) },
    he: { translation: withFragments('he', he) },
  },
  lng: getInitialLanguage(),
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export default i18n;
