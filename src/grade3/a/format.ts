/** A range answer such as "300 – 400" (plain digits; the view adds thousands separators). */
export function fmtRange(lo: number, hi: number): string {
  return `${lo} – ${hi}`;
}
