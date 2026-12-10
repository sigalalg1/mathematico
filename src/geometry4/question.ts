import type { TrainingActivityDefinition, TrainingCapabilities, TrainingQuestion } from '../types/training';
import { createSeededRandom } from '../utils/seededRandom';
import type { GeoScene, SelectTarget } from './scene';
import type { GridFigure } from '../geometry/grid/figure';
import type { SymFig } from './symFigure';
import type { Dir, EdgeLabel, NetRect, Vec, View, Voxel } from '../signedNumbers/solids/solidModel';
import type { Panel, Placed, Room } from '../geometry/solids/cuboid';
import type { NetSlot } from '../geometry/solids/net';

/** G4G-07: the colours of a coloured cube net; the picture adds a symbol to each so colour is never the only cue. */
export type NetColor = 'red' | 'blue' | 'green' | 'yellow' | 'orange' | 'purple';
export const NET_COLORS: NetColor[] = ['red', 'blue', 'green', 'yellow', 'orange', 'purple'];
/** A symbol for every colour, so a coloured face can be told apart without seeing the colour. */
export const NET_COLOR_SYMBOL: Record<NetColor, string> = { red: '●', blue: '▲', green: '■', yellow: '◆', orange: '★', purple: '✚' };

/** G4G-07: a net drawn on a unit grid: rectangles with integer corners (y up), optionally coloured or labelled. Mathematics only; the style lives in CSS. */
export interface NetSpec {
  rects: NetRect[];
  /** Colour of each panel (null: plain, or the panel to find when `unknown` is set). */
  colors?: (NetColor | null)[];
  /** The panel whose colour is asked (drawn with a question mark). */
  unknown?: number;
  /** Literal text inside a panel (a letter, a number, `?`). */
  texts?: Record<number, string>;
  /** Draw the unit grid inside every panel: the net is to scale and lengths can be counted. */
  grid?: boolean;
  /** A length written beside a side of a panel (literal text). */
  sides?: { rect: number; side: Dir; text: string }[];
  caption?: string;
}

/** G4G-07: what a cube shows from one corner: its top, front and right faces (null: the face asked, drawn with a question mark). */
export interface CornerSpec {
  top: NetColor | null;
  front: NetColor | null;
  right: NetColor | null;
}

export type Geo4Difficulty = 'basic' | 'intermediate' | 'advanced';
export const GEO4_DIFFICULTIES: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];

export type Mark = 'correct' | 'wrong' | 'missing';

/** What the student sees after submitting. Decided by the generator from real geometry, never by string match. */
export interface Evaluation {
  correct: boolean;
  /** i18n key explaining the concept (shown for wrong AND, optionally, right answers). */
  messageKey: string;
  messageParams?: Record<string, string | number>;
  /** Visual feedback: object id → how to mark it on the canvas. Missing objects are shown dashed. */
  marks?: Record<string, Mark>;
}

export interface ChoiceOption {
  id: string;
  /** Literal text (letters, numbers) — rendered LTR. */
  label?: string;
  /** i18n key for a word label. */
  labelKey?: string;
  /** A small figure drawn inside the option button. */
  scene?: GeoScene;
  /** A small symmetry figure drawn inside the option button (G4G-05). */
  sym?: SymFig;
  /** G4G-06: a small picture of a solid shape (cuboid, cylinder, pyramid ...) drawn inside the option. */
  icon?: SolidIconId;
  /** G4G-06: six rectangular panels drawn to scale inside the option. */
  panels?: Panel[];
  /** G4G-07: a small net drawn inside the option. */
  net?: NetSpec;
  /** G4G-07: a small coloured cube seen from a corner. */
  corner?: CornerSpec;
  /** G4G-08: an i18n key of a unit (`solids.unit.cm3`), shown after the label. */
  unit?: string;
}

/** G4G-06: the original shape pictures of the cuboid unit. */
export type SolidIconId = 'cuboid' | 'cube' | 'cylinder' | 'pyramid' | 'prism' | 'stepped';

/** G4G-06: a 3D question figure, drawn by the shared `CuboidViewer`; mathematical dimensions and a camera, never pixels. */
export interface SolidSpec {
  dims: Vec;
  view: View;
  /** The way it is first drawn; the student can change it. Default transparent. */
  mode?: 'solid' | 'transparent' | 'wireframe';
  /** Labels on edges by their letters (`AB`): a length, or `?`. */
  labels?: EdgeLabel[];
  highlightEdges?: string[];
  /** Segments between vertex ids drawn on the solid (a diagonal to classify). */
  segments?: { id: string; tone?: 'main' | 'accent' | 'warn' }[];
  unitGrid?: boolean;
  tintFaces?: boolean;
  letters?: boolean;
  drawDims?: Vec;
  /** G4G-08: water in the box, up to this fraction (0 to 1) of its height. The numbers in the question are the truth; the drawing only shows the level. */
  water?: { fraction: number };
}

/** G4G-08: a solid made of unit cubes (integer cells, y toward the back, z up). `plan` prints the height of each column, so a count never depends on a hidden cube. */
export interface VoxelSpec {
  cells: Voxel[];
  view: View;
  plan?: number[][];
  /** Cubes drawn in a second tone (a layer, the cubes to count). */
  accent?: Voxel[];
}

/** G4G-06: a room seen from above with objects standing on the floor (all lengths are the stated ones, to scale). */
export interface RoomFigure {
  room: Room;
  items: Placed[];
}

/**
 * How the student answers. The submitted `value` string encodings are fixed
 * here so the shared views, the generators and the graders agree:
 *  - choice : the option id
 *  - select : the selected object ids, sorted, joined with ","   ("" = nothing selected)
 *  - draw   : the drawn segment keys (`A-C`, ids sorted within a key), sorted, joined with ","
 *  - grid   : the tapped grid points in order, "x,y;x,y;…" in grid units
 *  - count  : the typed whole number
 *  - compose: the placed pieces "x,y,o" (cell column, cell row, right-angle corner 0-3), sorted, joined with ";"
 *  - match  : "left:right" pairs sorted and joined with ","
 *  - matrix : "item:side/angle" assignments sorted and joined with ","
 */
export type Geo4Response =
  | { type: 'choice'; options: ChoiceOption[]; columns?: 1 | 2 | 3 }
  | {
      type: 'select';
      target: SelectTarget;
      /** Highest number of objects the student may mark; omit for "any number". */
      max?: number;
    }
  | { type: 'draw'; /** Maximum segments the student may draw. */ max?: number }
  | {
      type: 'grid';
      cols: number;
      rows: number;
      /** Fewest/most points that can be placed. */
      minPoints: number;
      maxPoints: number;
      /** Close the shape automatically when drawing (polygon) or leave it a path. Default true. */
      closed?: boolean;
    }
  | { type: 'count'; max?: number; /** A unit label shown after the number, e.g. "cm²" (literal text, shown left to right). */ unit?: string }
  /**
   * Draw rectangles on a cell grid (G4G-03): rooms of a plan or the parts of a partition. Encoded as
   * "slot:c,r,w,h;slot:c,r,w,h" sorted by slot id (see src/geometry/grid/architect.ts).
   */
  | RectsResponse
  /** Build a shape by tapping squares of a grid (G4G-04): "c,r;c,r" in reading order (see src/geometry/grid/perimeter.ts). */
  | CellsResponse
  /** Trace the boundary of a shape by tapping its unit edges (G4G-04): edge keys "h:x,y" / "v:x,y" sorted, joined with ";". */
  | TraceResponse
  /** Complete a pattern on a square or triangular grid (G4G-05): the full pattern, cell keys sorted and joined with ";". */
  | SymGridResponse
  /** Pick every mirror line of a figure (G4G-05): the picked line ids, sorted, joined with ","; "" is "no axis". */
  | AxesResponse
  /** Pick every option that applies (G4G-05): the option ids, sorted, joined with ","; "" is "none". */
  | { type: 'multi'; options: ChoiceOption[]; columns?: 2 | 3 | 4 }
  /** Turn the figure about its marked centre with a slider (G4G-05): the whole number of degrees, 0 to 360. */
  | { type: 'turn'; /** Snap step of the slider and the step buttons, in degrees. */ step: number }
  /** Place right isosceles triangles (half grid cells) on a board: "x,y,o;x,y,o;…" (see trianglePieces.ts). */
  | { type: 'compose'; cols: number; rows: number; pieces: number }
  /**
   * Pick parts of a cuboid on the interactive solid (G4G-06): the picked ids sorted and joined with ",".
   * Faces are "x0".."z1", edges "000-100", vertices "101" (see src/geometry/solids/cuboid.ts); `segment`
   * builds segments between two different vertices (tap both ends), encoded as their ids "000-111".
   */
  | { type: 'solid'; kind: 'face' | 'edge' | 'vertex' | 'segment'; /** Most parts (or segments) that may be picked. */ max?: number }
  /**
   * Complete a partial net by tapping the places where the missing panels go (G4G-07): the picked slot ids
   * ("x.y.w.h" of the panel's rectangle) sorted and joined with ",". Exactly `pick` slots are placed; every
   * completion that folds is right, not just the one the generator started from.
   */
  | { type: 'netslots'; slots: NetSlot[]; pick: number }
  /**
   * Build a box by setting its three dimensions with steppers (G4G-08): the value is "a,b,c" in the order length, width,
   * height. Every box that matches the description is right, so the grader reads the numbers, not one stored answer.
   */
  | { type: 'dims'; min: number; max: number; /** A unit label shown beside the numbers (literal text or `i18n:` key). */ unit?: string }
  /**
   * Build a solid out of unit cubes standing in columns on a `cols` by `rows` floor (G4G-08): the value is the heights of the
   * columns, rows joined by ";" and heights by ",". Any solid that matches the description is right.
   */
  | { type: 'plan'; cols: number; rows: number; maxHeight: number }
  | {
      type: 'match';
      left: ChoiceOption[];
      right: ChoiceOption[];
    }
  | {
      type: 'matrix';
      items: { id: string; scene: GeoScene }[];
      rows: string[];
      cols: string[];
    };

/** One thing to draw on a `rects` board: a room (named) or a part (numbered), with the rules the rectangle must follow. */
export interface RectSlot {
  id: string;
  /** i18n key of the room's name; without it the slot is shown as a number (a part of a partition). */
  nameKey?: string;
  /** Short rules shown beside the slot: i18n key + parameters (numbers are shown as they are). */
  rules?: { key: string; params?: Record<string, string | number> }[];
}

export interface RectsResponse {
  type: 'rects';
  cols: number;
  rows: number;
  /** Fixed cells nothing can be built on. */
  locked?: string[];
  /** When set, only these cells are usable (a shape to cut into rectangles); the rest of the grid is blank. */
  target?: string[];
  slots: RectSlot[];
  /** A slot's rectangle size ("3 × 4 = 12") is shown as it is drawn. Default true. */
  showArea?: boolean;
  /** Unit label for the live area read-out, e.g. "m²" (literal text). */
  unit?: string;
  /** G4G-04: also show the perimeter 2 × (w + h) of each rectangle as it is drawn. */
  showPerimeter?: boolean;
}

export interface CellsResponse {
  type: 'cells';
  cols: number;
  rows: number;
  /** Squares nothing can be built on. */
  locked?: string[];
  /** Show the area and the perimeter of what is built, live. Default true. */
  showStats?: boolean;
}

export interface TraceResponse {
  type: 'trace';
  /** The shape whose unit edges can be tapped. */
  cells: string[];
  /** Short wording of what is asked (outer boundary, hole boundary, or everything): used in the screen reader label. */
  scope: 'all' | 'outer' | 'holes';
}

export interface SymGridResponse {
  type: 'symgrid';
  lattice: 'square' | 'tri';
  /** Square lattice: the board size in cells. Ignored for the triangular lattice. */
  cols: number;
  rows: number;
  /** Triangular lattice: every triangle of the board (keys "a,b,u" / "a,b,d"). */
  region?: string[];
  /** Cells already filled (they stay; the student adds the rest). */
  given: string[];
}

export interface AxesResponse {
  type: 'axes';
  /** Ids of the candidate lines drawn in `symFigure.lines`. */
  candidates: string[];
}

export interface Geo4Question {
  id: string;
  /** Stable machine name of the question family, for coverage tests and reports. */
  family: string;
  difficulty: Geo4Difficulty;
  /** i18n key of the instruction shown above the figure. */
  promptKey: string;
  promptParams?: Record<string, string | number>;
  /** The main figure. Selection, drawing and grid tasks interact with it directly. */
  scene?: GeoScene;
  /** A picture made of unit squares (area tasks, G4G-03); shown above choice and count answers. */
  figure?: GridFigure;
  /** A symmetry figure (G4G-05): outlines, mirror lines, a turn centre. Drawn above choice, count and multi answers; the turn and axes tasks work on it. */
  symFigure?: SymFig;
  /** A cuboid (G4G-06): the interactive solid; selection tasks work on it, choice and count tasks show it. */
  solid?: SolidSpec;
  /** Six panels drawn to scale (G4G-06), shown above choice and count answers. */
  panels?: Panel[];
  /** A room seen from above with objects (G4G-06). */
  room?: RoomFigure;
  /** A solid of unit cubes (G4G-08), shown above choice, count and multi answers. */
  voxels?: VoxelSpec;
  /** A net on a grid (G4G-07), shown above choice, count and multi answers (the `netslots` task draws it itself). */
  net?: NetSpec;
  /** A coloured cube seen from a corner (G4G-07). */
  corner?: CornerSpec;
  /** A net the student may fold, shown only after the answer is submitted (never before: it would give the answer away). */
  foldReveal?: NetSpec;
  response: Geo4Response;
  /** Pure function of the student's value. Must never throw for any string. */
  evaluate: (value: string) => Evaluation;
  /** One correct answer in the encoding above (for open-ended tasks, any valid example). `evaluate(solution)` must be correct. */
  solution: string;
  /** The same answer as plain text for the results screen (letters, numbers), e.g. "AC, BD". */
  answerText: string;
  /** Short key shown under the instruction when helpful (e.g. "select ALL"). */
  noteKey?: string;
}

/** Wraps a question for the shared training engine. */
export function toTrainingQuestion(question: Geo4Question): TrainingQuestion<Geo4Question> {
  return {
    id: question.id,
    prompt: question.promptKey,
    answer: question.answerText,
    options: question.response.type === 'choice' ? question.response.options.map((o) => o.id) : [],
    payload: question,
    grade: (value: string) => question.evaluate(value).correct,
  };
}

export type Geo4Random = () => number;

export interface FamilyContext {
  random: Geo4Random;
  difficulty: Geo4Difficulty;
  index: number;
  /** Unique id for this question. */
  id: string;
}

export interface Geo4Family {
  /** Stable name. */
  family: string;
  /** Plain-English skill, used in the coverage matrix. */
  skill: string;
  difficulties: Geo4Difficulty[];
  /** Interaction kind(s) the family uses. */
  response: Geo4Response['type'] | string;
  make: (ctx: FamilyContext) => Geo4Question;
}

const newSeed = () => Math.floor(Math.random() * 0xffffffff);

/** Builds a seeded session cycling through a level's families, avoiding adjacent repeats of one family. */
export function buildGeo4Session(
  families: readonly Geo4Family[],
  { difficulty, count, seed }: { difficulty: Geo4Difficulty; count: number; seed?: number },
): TrainingQuestion<Geo4Question>[] {
  const pool = families.filter((f) => f.difficulties.includes(difficulty));
  if (pool.length === 0) throw new Error(`no families for ${difficulty}`);
  const sessionSeed = seed ?? newSeed();
  const random = createSeededRandom(sessionSeed);
  // Shuffled rotation so every family appears before any repeats.
  const order: Geo4Family[] = [];
  while (order.length < count) {
    const round = [...pool];
    for (let i = round.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [round[i], round[j]] = [round[j], round[i]];
    }
    if (order.length > 0 && round[0] === order[order.length - 1] && round.length > 1) [round[0], round[1]] = [round[1], round[0]];
    order.push(...round);
  }
  return order.slice(0, count).map((family, index) => {
    const question = family.make({ random, difficulty, index, id: `${family.family}-${difficulty}-${sessionSeed}-${index}` });
    assertQuestionIsSound(question);
    return toTrainingQuestion(question);
  });
}

/** Cheap structural checks every generated question must pass (generators add geometry-specific ones). */
export function assertQuestionIsSound(question: Geo4Question): void {
  const fail = (message: string): never => {
    throw new Error(`${question.id} (${question.family}): ${message}`);
  };
  if (!question.promptKey) fail('no prompt');
  if (question.response.type === 'choice') {
    const ids = question.response.options.map((o) => o.id);
    if (new Set(ids).size !== ids.length) fail('duplicate option ids');
    if (ids.length < 2) fail('fewer than two options');
  }
  const noAnswer = question.evaluate('\u0000 no such answer \u0000');
  if (noAnswer.correct) fail('an impossible answer was graded correct');
  if (!noAnswer.messageKey) fail('wrong answers carry no explanation');
  if (!question.evaluate(question.solution).correct) fail('the stated solution is not accepted');
}

export interface DefineGeo4ActivityInput {
  id: string;
  i18nPrefix: string;
  /** Bump when generation rules change materially. */
  rulesVersion: number;
  families: readonly Geo4Family[];
}

/** All five Grade 4 geometry practice activities share one capability shape: 5/10/20 questions, three levels, no timed challenge. */
export function defineGeo4Activity({ id, i18nPrefix, rulesVersion, families }: DefineGeo4ActivityInput): TrainingActivityDefinition<Geo4Question> {
  const capabilities: TrainingCapabilities = {
    questionCounts: [5, 10, 20],
    defaultQuestionCount: 10,
    difficulties: [
      { id: 'basic', labelKey: 'training.difficulty.basic', descriptionKey: `${i18nPrefix}.difficulty.basic` },
      { id: 'intermediate', labelKey: 'training.difficulty.intermediate', descriptionKey: `${i18nPrefix}.difficulty.intermediate` },
      { id: 'advanced', labelKey: 'training.difficulty.hard', descriptionKey: `${i18nPrefix}.difficulty.advanced` },
    ],
    defaultDifficultyId: 'basic',
    supportsChallenge: false,
    challengeQuestionCounts: [],
    paceRecordMinAccuracy: 1,
    rulesVersion,
  };
  return {
    id,
    i18nPrefix,
    capabilities,
    generateQuestions: ({ difficultyId, count }) =>
      buildGeo4Session(families, { difficulty: (difficultyId as Geo4Difficulty) ?? 'basic', count }),
  };
}

// --- shared answer helpers ---------------------------------------------------------

export const encodeIds = (ids: readonly string[]): string => [...new Set(ids)].sort().join(',');
export const decodeIds = (value: string): string[] => (value === '' ? [] : value.split(',').filter(Boolean));

/** Same members, any order. */
export function sameIds(a: readonly string[], b: readonly string[]): boolean {
  const x = new Set(a);
  const y = new Set(b);
  return x.size === y.size && [...x].every((id) => y.has(id));
}

/** Marks for a "select/draw these" task: right picks, wrong picks and the ones the student missed. */
export function setMarks(chosen: readonly string[], correct: readonly string[]): Record<string, Mark> {
  const marks: Record<string, Mark> = {};
  for (const id of chosen) marks[id] = correct.includes(id) ? 'correct' : 'wrong';
  for (const id of correct) if (!chosen.includes(id)) marks[id] = 'missing';
  return marks;
}

export function encodeGridPoints(points: readonly { x: number; y: number }[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(';');
}
export function decodeGridPoints(value: string): { x: number; y: number }[] {
  if (value === '') return [];
  return value.split(';').map((pair) => {
    const [x, y] = pair.split(',').map(Number);
    return { x, y };
  });
}
