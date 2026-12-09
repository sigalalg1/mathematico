import type { PostProcessorModule } from 'i18next';

/**
 * How the Hebrew Grade 7 textbook writes arithmetic: a raised dot for multiplication (`3 · 8`), a colon for
 * division (`-18 : 3`), and no brackets round the FIRST factor (`-1 · 9`, not `(-1) × 9`). The English UI keeps
 * `×` and `÷`. The angle sign is `∡` in Hebrew (`∠` in English).
 *
 * Code and copy keep writing `×` and `÷`, so the parsers, signatures and tests are untouched. This is the one
 * place that turns them into the textbook's notation when text is shown in Hebrew:
 * - i18next runs it on every translated string of the Grade 7 units (see {@link mathOpsPostProcessor});
 * - `MathExpr`, `ExprView` and the lesson `Choice` chips run it on the maths they draw directly.
 *
 * A product of DIMENSIONS stays `4×4×4` in the book (a box "4×4×4"), so those are written with {@link DIM_TIMES};
 * the marker is removed again in every language.
 */
export const DIM_TIMES = '×⁢';

const INVISIBLE_TIMES = /⁢/g;
const MULTIPLY = /×(?!⁢)/g;
/** A negative number in brackets that is directly followed by `·` or by a division colon that has a number after it. */
const BRACKETED_NEGATIVE = /\(([−-][\d.,]+(?:\/\d+)?)\)(?=\s*⁩?\s*(?:·|:\s*[\d(−⁦]))/g;
/** The characters after which a bracketed negative number is NOT the first factor of its expression. */
const OPERATORS_BEFORE = /[+−\-×÷·:^]$/;

export const isHebrew = (language: string | undefined): boolean => (language ?? '').startsWith('he');

/** The angle sign: the book's `∡` in Hebrew, `∠` in English. */
export const angleSign = (language: string | undefined): string => (isHebrew(language) ? '∡' : '∠');

/** Drops the brackets round a negative first factor: `(−1) · 9` -> `−1 · 9`; `8 − (−1) · 9` is left as it is. */
function dropFirstFactorBrackets(text: string): string {
  return text.replace(BRACKETED_NEGATIVE, (match, inner: string, offset: number) => {
    const before = text.slice(0, offset).replace(/[\s⁦]+$/u, '');
    return OPERATORS_BEFORE.test(before) ? match : inner;
  });
}

/** `×` -> `·`, `÷` -> `:` and the first factor unbracketed, for Hebrew; the dimension marker is removed everywhere. */
export function localizeMathOps(text: string, language: string | undefined): string {
  if (!text) return text;
  if (!isHebrew(language)) return text.replace(INVISIBLE_TIMES, '');
  // The book writes an angle with ∡ (∡ABC = 40°), not ∠.
  const swapped = text.replace(MULTIPLY, '·').replace(/÷/g, ':').replace(/∠/g, '∡').replace(INVISIBLE_TIMES, '');
  return dropFirstFactorBrackets(swapped);
}

/** The Grade 7 units; older games (tables, sign rules, decimals) keep their own wording. */
const GRADE7_KEY_PREFIXES = [
  'signedFoundation.',
  'coordUnit.',
  'coordRelation.',
  'areaUnit.',
  'cuboidUnit.',
  'triUnit.',
  'transUnit.',
  'angleUnit.',
  'anglesScales.',
  'anglesGrade7.',
  'algebraUnit.',
  'geomCost.',
  'geomWater.',
];

export const isGrade7Key = (key: string): boolean => GRADE7_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));

export const mathOpsPostProcessor: PostProcessorModule = {
  type: 'postProcessor',
  name: 'mathOps',
  process(value, key, options, translator) {
    if (typeof value !== 'string') return value;
    const first = Array.isArray(key) ? key[0] : key;
    if (typeof first !== 'string' || !isGrade7Key(first)) return value.replace(INVISIBLE_TIMES, '');
    const language = (options as { lng?: string } | undefined)?.lng ?? (translator as { language?: string } | undefined)?.language;
    return localizeMathOps(value, language);
  },
};
