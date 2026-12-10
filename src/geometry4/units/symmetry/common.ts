/**
 * Shared helpers of the three symmetry units (G4G-05: reflection, rotation, familiar shapes). Every fact a
 * question states or grades comes from the shared transformation engine (`src/geometry/transform`), never from
 * what a generator intended; the generators only choose figures and then ask the engine.
 */
import { choiceQuestion } from '../polygons/common';
import { countQuestion, int, pick, shuffled, type Rand } from '../area/common';
import type { ChoiceOption, Evaluation, Geo4Question } from '../../question';
import type { SymFig } from '../../symFigure';
import {
  DESIGNS,
  FAMILIAR_KINDS,
  LETTERS,
  analyzePolygon,
  familiarShape,
  orient,
  type DesignId,
  type FamiliarKind,
  type LetterId,
  type PolygonSymmetry,
  type Vec,
} from '../../../geometry/transform';
import type { FigureText } from '../../../geometry/grid/figure';

export { choiceQuestion, countQuestion, int, pick, shuffled };
export type { Rand, ChoiceOption, Evaluation, FigureText };

export type Unit = 'reflection' | 'rotation' | 'familiarShapes';
/** Key builder of one unit: `geometry4.<unit>.<suffix>`. */
export const unitKeys = (unit: Unit) => (suffix: string): string => `geometry4.${unit}.${suffix}`;
/** Shared wording of all three units (option labels, fold and turn controls). */
export const sk = (suffix: string): string => `geometry4.symmetry.${suffix}`;

export const YES_NO_OPTIONS: ChoiceOption[] = [
  { id: 'yes', labelKey: sk('opt.yes') },
  { id: 'no', labelKey: sk('opt.no') },
];

export const TRUE_FALSE_OPTIONS: ChoiceOption[] = [
  { id: 'true', labelKey: sk('opt.true') },
  { id: 'false', labelKey: sk('opt.false') },
];

/** A translated shape name as a parameter value (the question view resolves `i18n:` values). */
export const shapeNameParam = (kind: FamiliarKind): string => `i18n:geometry4.familiarShapes.name.${kind}`;

export const withFig = (question: Geo4Question, symFigure: SymFig): Geo4Question => ({ ...question, symFigure });

// --- the pool of figures ----------------------------------------------------------------------------------------

export type FigureGroup = 'letter' | 'design' | 'shape';

export interface PoolFigure {
  id: string;
  group: FigureGroup;
  poly: Vec[];
  symmetry: PolygonSymmetry;
}

const LETTER_IDS = Object.keys(LETTERS) as LetterId[];
const DESIGN_IDS = Object.keys(DESIGNS) as DesignId[];

const cache = new Map<string, PolygonSymmetry>();
/** Symmetry of a canonical (unturned) figure, memoised: the analysis is cheap but is asked for thousands of times. */
function canonicalSymmetry(id: string, poly: Vec[]): PolygonSymmetry {
  let found = cache.get(id);
  if (!found) {
    found = analyzePolygon(poly);
    cache.set(id, found);
  }
  return found;
}

/** Every named figure the units draw from; shapes are drawn at random sizes. */
export function poolFigure(random: Rand, group: FigureGroup, id?: string): PoolFigure {
  if (group === 'letter') {
    const name = (id as LetterId | undefined) ?? pick(random, LETTER_IDS);
    return { id: name, group, poly: LETTERS[name], symmetry: canonicalSymmetry(`letter:${name}`, LETTERS[name]) };
  }
  if (group === 'design') {
    const name = (id as DesignId | undefined) ?? pick(random, DESIGN_IDS);
    const poly = DESIGNS[name]();
    return { id: name, group, poly, symmetry: canonicalSymmetry(`design:${name}`, poly) };
  }
  const kind = (id as FamiliarKind | undefined) ?? pick(random, FAMILIAR_KINDS);
  const poly = familiarShape(kind, random);
  return { id: kind, group, poly, symmetry: analyzePolygon(poly) };
}

/** A figure of the given groups whose symmetry satisfies `want` (the engine decides); throws after many tries so a broken pool is loud. */
export function pickFigure(random: Rand, groups: readonly FigureGroup[], want: (s: PolygonSymmetry) => boolean = () => true): PoolFigure {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const figure = poolFigure(random, pick(random, groups));
    if (want(figure.symmetry)) return figure;
  }
  throw new Error('symmetry pool: no figure satisfies the request');
}

/** Turn a figure by a random multiple of `stepDeg` (and maybe flip it) so it is not always drawn the same way up. */
export function turnedBy(random: Rand, poly: Vec[], stepDeg: number): Vec[] {
  return orient(poly, stepDeg * int(random, 0, Math.round(360 / stepDeg) - 1), int(random, 0, poly.length - 1), random() < 0.5);
}

/** Option ids and labels for a list of whole numbers of degrees. */
export const degreeOptions = (angles: readonly number[]): ChoiceOption[] => angles.map((a) => ({ id: `a${a}`, label: `${a}°` }));

export const idOfAngle = (a: number): string => `a${a}`;
export const angleOfId = (id: string): number | null => (/^a\d{1,3}$/.test(id) ? Number(id.slice(1)) : null);

export const clampedCount = (n: number): number => Math.min(n, 99);
