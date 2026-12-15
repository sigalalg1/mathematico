/**
 * Reading and grading typed number sentences (3 × 4, 12 ÷ 3 = 4).
 * Equivalent spellings are accepted: x, X, *, · for times; :, / for divide;
 * Arabic-Indic digits; extra spaces. No eval: the text is matched against a fixed shape.
 */

export type SentenceOp = '×' | '÷' | '+' | '−';

export interface ParsedSentence {
  left: number;
  op: SentenceOp;
  right: number;
  /** `null` when the child wrote only the left-hand side. */
  result: number | null;
}

function normalize(raw: string): string {
  return raw
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[xX*·⋅✕✖]/g, '×')
    .replace(/[:/]/g, '÷')
    .replace(/[-–‒]/g, '−');
}

const SENTENCE = /^(\d{1,3})\s*([×÷+−])\s*(\d{1,3})\s*(?:=\s*(\d{1,3}))?$/;

export function parseSentence(raw: string): ParsedSentence | null {
  const match = SENTENCE.exec(normalize(raw));
  if (!match) return null;
  return { left: Number(match[1]), op: match[2] as SentenceOp, right: Number(match[3]), result: match[4] === undefined ? null : Number(match[4]) };
}

/** `a × b` in either order, with or without the right result. */
export function isMultiplicationOf(raw: string, a: number, b: number): boolean {
  const parsed = parseSentence(raw);
  if (!parsed || parsed.op !== '×') return false;
  const sameFactors = (parsed.left === a && parsed.right === b) || (parsed.left === b && parsed.right === a);
  return sameFactors && (parsed.result === null || parsed.result === a * b);
}

/** `total ÷ parts`, with or without the right result. The order matters for division. */
export function isDivisionOf(raw: string, total: number, parts: number): boolean {
  const parsed = parseSentence(raw);
  if (!parsed || parsed.op !== '÷') return false;
  return parsed.left === total && parsed.right === parts && (parsed.result === null || parsed.result === total / parts);
}

/** A division equation of the fact family {a, b, product}: `product ÷ a = b` or `product ÷ b = a`. */
export function isFamilyDivision(raw: string, a: number, b: number): boolean {
  const parsed = parseSentence(raw);
  // A whole equation is asked for, so the result must be written.
  if (!parsed || parsed.result === null) return false;
  return isDivisionOf(raw, a * b, a) || isDivisionOf(raw, a * b, b);
}
