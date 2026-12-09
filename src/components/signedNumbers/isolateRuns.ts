/**
 * A sentence of Hebrew copy with a sum or an equation in it (`{{a}} + {{b}} = {{c}}`) puts each
 * interpolated value in its own left-to-right isolate, so a right-to-left paragraph would lay the
 * values out backwards (`c = b + a`). This keeps the whole run (values, operators, brackets and
 * lists such as `5, 5, 8`) together as one left-to-right unit. Only copy of the triangle and
 * quadrilateral unit asks for it.
 */
const LRI = '⁦';
const PDI = '⁩';
const ATOM = String.raw`(?:⁦[^⁩]*⁩|[A-Za-z0-9.°′]+)`;
const TOKEN = String.raw`\(*${ATOM}\)*`;
const SEPARATOR = String.raw`\s*(?:[=+−×÷]|,)\s*`;
const RUN = new RegExp(`${TOKEN}(?:${SEPARATOR}${TOKEN})+`, 'gu');

export const needsRuns = (key: string): boolean => key.startsWith('triUnit.') || key.startsWith('transUnit.') || key.startsWith('areaUnit.');

export function isolateRuns(key: string, text: string): string {
  return needsRuns(key) ? text.replace(RUN, (run) => `${LRI}${run}${PDI}`) : text;
}
