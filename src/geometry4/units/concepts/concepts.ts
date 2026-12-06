/** The concepts of the unit, shared by the lesson library and the practice generators. */
export const CONCEPTS = [
  'point',
  'line',
  'segment',
  'ray',
  'vertex',
  'side',
  'angle',
  'rightAngle',
  'acuteAngle',
  'obtuseAngle',
  'parallel',
  'perpendicular',
  'intersecting',
  'polygon',
  'diagonal',
  'perimeter',
  'area',
] as const;
export type ConceptId = (typeof CONCEPTS)[number];

/** Library sections, in the order students meet them. `polygonNames` and `triangleNames` are library-only entries. */
export const LIBRARY_SECTIONS: { id: string; concepts: string[] }[] = [
  { id: 'basics', concepts: ['point', 'line', 'segment', 'ray'] },
  { id: 'angles', concepts: ['angle', 'rightAngle', 'acuteAngle', 'obtuseAngle'] },
  { id: 'lines', concepts: ['parallel', 'perpendicular', 'intersecting'] },
  { id: 'polygons', concepts: ['polygon', 'vertex', 'side', 'diagonal', 'polygonNames', 'triangleNames'] },
  { id: 'measure', concepts: ['perimeter', 'area'] },
];

export const POLYGON_NAMES = ['triangle', 'quadrilateral', 'pentagon', 'hexagon', 'heptagon', 'octagon'] as const;
export const TRIANGLE_TYPES = ['equilateral', 'isosceles', 'scalene', 'acute', 'right', 'obtuse'] as const;

/**
 * Concepts that name the same kind of picture, so a matching task never offers two of them together:
 * a perpendicular pair is also an intersecting pair, a right angle is also an angle, and so on.
 */
export const OVERLAP_GROUPS: ConceptId[][] = [
  ['point'],
  ['segment'],
  ['ray'],
  ['line'],
  ['angle', 'rightAngle', 'acuteAngle', 'obtuseAngle'],
  ['polygon', 'diagonal'],
  ['parallel'],
  ['perpendicular', 'intersecting'],
  ['perimeter', 'area'],
];

/** Every concept a figure of `concept` also satisfies (so these definitions are not valid wrong answers for it). */
export function alsoTrueFor(concept: ConceptId): ConceptId[] {
  const group = OVERLAP_GROUPS.find((g) => g.includes(concept)) ?? [concept];
  if (concept === 'perpendicular') return ['perpendicular', 'intersecting'];
  if (concept === 'intersecting') return ['intersecting'];
  if (concept === 'angle') return [...group];
  if (['rightAngle', 'acuteAngle', 'obtuseAngle'].includes(concept)) return [concept, 'angle'];
  return [concept];
}
