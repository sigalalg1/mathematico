const LRI = '⁦';
const PDI = '⁩';

/** Numbers, degrees and small sums inside a sentence keep their left-to-right order in a Hebrew sentence. */
export function isolateMath(text: string): string {
  if (text.includes(LRI)) return text;
  return text.replace(/\d+(?:\.\d+)?°?(?:\s*[+−×÷·:=]\s*\d+(?:\.\d+)?°?)*/gu, (run) => `${LRI}${run}${PDI}`);
}
