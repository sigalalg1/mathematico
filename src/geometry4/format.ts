/** Keeps letters and numbers left-to-right inside a Hebrew sentence (Unicode left-to-right isolate). */
export const ltr = (text: string): string => `\u2066${text}\u2069`;
