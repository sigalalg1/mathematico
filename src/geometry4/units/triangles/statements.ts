import type { AngleClass, SideClass } from '../../math';
import { POSSIBLE_CELLS, type Cell } from './tri';

/** A property of a triangle's cell. `iso` is the inclusive reading (at least two equal sides). */
export type SideProp = 'equilateral' | 'iso' | 'isoExact' | 'scalene';
export type AngleProp = AngleClass;
export type Prop = { side: SideProp } | { angle: AngleProp };

export const holds = (cell: Cell, prop: Prop): boolean => {
  if ('side' in prop) {
    const s: SideClass = cell.sides;
    if (prop.side === 'iso') return s !== 'scalene';
    if (prop.side === 'isoExact') return s === 'isosceles';
    return s === prop.side;
  }
  return cell.angles === prop.angle;
};

export interface Statement {
  id: string;
  /** 'every X is Y' (universal) or 'an X can be Y' (existential). */
  kind: 'all' | 'some';
  x: Prop;
  y: Prop;
  /** Statements that use the word isosceles need the inclusive-reading note. */
  usesIsosceles: boolean;
}

/** The truth of a statement, computed over every triangle that can exist (the 7 possible cells). */
export function statementTruth(s: Statement): boolean {
  const cells = POSSIBLE_CELLS;
  return s.kind === 'all' ? cells.every((c) => !holds(c, s.x) || holds(c, s.y)) : cells.some((c) => holds(c, s.x) && holds(c, s.y));
}

const S = (side: SideProp): Prop => ({ side });
const A = (angle: AngleProp): Prop => ({ angle });

/** Wording of each statement lives in i18n under `statement.<id>`. Each is checked against the cells above. */
export const STATEMENTS: Statement[] = [
  { id: 'everyEquilateralIsosceles', kind: 'all', x: S('equilateral'), y: S('iso'), usesIsosceles: true },
  { id: 'everyIsoscelesEquilateral', kind: 'all', x: S('iso'), y: S('equilateral'), usesIsosceles: true },
  { id: 'equilateralCanBeRight', kind: 'some', x: S('equilateral'), y: A('right'), usesIsosceles: false },
  { id: 'rightCanBeIsosceles', kind: 'some', x: A('right'), y: S('iso'), usesIsosceles: true },
  { id: 'rightCanBeScalene', kind: 'some', x: A('right'), y: S('scalene'), usesIsosceles: false },
  { id: 'isoscelesCanBeObtuse', kind: 'some', x: S('iso'), y: A('obtuse'), usesIsosceles: true },
  { id: 'scaleneCanBeObtuse', kind: 'some', x: S('scalene'), y: A('obtuse'), usesIsosceles: false },
  { id: 'everyAcuteEquilateral', kind: 'all', x: A('acute'), y: S('equilateral'), usesIsosceles: false },
  { id: 'everyRightScalene', kind: 'all', x: A('right'), y: S('scalene'), usesIsosceles: false },
  { id: 'everyEquilateralAcute', kind: 'all', x: S('equilateral'), y: A('acute'), usesIsosceles: false },
  { id: 'scaleneCanHaveEqualSides', kind: 'some', x: S('scalene'), y: S('iso'), usesIsosceles: true },
  { id: 'obtuseCanBeEquilateral', kind: 'some', x: A('obtuse'), y: S('equilateral'), usesIsosceles: false },
];

/** Universal statements that are false, used for counterexample questions. */
export const COUNTER_STATEMENTS: Statement[] = [
  { id: 'isoscelesAcute', kind: 'all', x: S('iso'), y: A('acute'), usesIsosceles: true },
  { id: 'rightScalene', kind: 'all', x: A('right'), y: S('scalene'), usesIsosceles: false },
  { id: 'acuteIsosceles', kind: 'all', x: A('acute'), y: S('iso'), usesIsosceles: true },
  { id: 'scaleneAcute', kind: 'all', x: S('scalene'), y: A('acute'), usesIsosceles: false },
  { id: 'obtuseScalene', kind: 'all', x: A('obtuse'), y: S('scalene'), usesIsosceles: false },
  { id: 'rightIsosceles', kind: 'all', x: A('right'), y: S('iso'), usesIsosceles: true },
];
