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
// `·` and `:` are what `×` and `÷` become in Hebrew (see i18n/mathOps); a colon only counts when a number follows it.
const SEPARATOR = String.raw`(?:\s*(?:[=+−×÷·]|,)\s*|\s*:\s*(?=[\d(−⁦]))`;
const RUN = new RegExp(`${TOKEN}(?:${SEPARATOR}${TOKEN})+`, 'gu');

export const needsRuns = (key: string): boolean => key.startsWith('triUnit.') || key.startsWith('transUnit.') || key.startsWith('areaUnit.') || key.startsWith('cuboidUnit.') || key.startsWith('coordRelation.');

/** A value and its unit (`5 cm`, `12 cm²`) stay together, so a right-to-left line does not turn them into `cm 5`. */
const WITH_UNIT = new RegExp(`⁦([^⁩]*)⁩(\\s+)⁦((?:cm|m|mm)[²³23]?)⁩`, 'gu');

export function isolateRuns(key: string, text: string): string {
  if (!needsRuns(key)) return text;
  const joined = key.startsWith('cuboidUnit.') ? text.replace(WITH_UNIT, (_all, value: string, gap: string, unit: string) => `${LRI}${value}${gap}${unit}${PDI}`) : text;
  return joined.replace(RUN, (run) => `${LRI}${run}${PDI}`);
}
