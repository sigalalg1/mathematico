const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Widths of the two parts of a bar of total width `width`, proportional with a minimum so a small part stays readable. */
export function splitWidths(parts: [number, number], width: number, min = 78): [number, number] {
  const first = clamp((width * parts[0]) / (parts[0] + parts[1]), min, width - min);
  return [first, width - first];
}

