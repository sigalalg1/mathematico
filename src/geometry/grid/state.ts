/**
 * Interaction state of the grid engine, as pure reducers (no React): selecting
 * cells, locked cells, drawing rectangles by two corner taps, undo and reset.
 * The UI keeps one of these in `useState` and calls the functions; tests call
 * them directly.
 */
import { cellKey, inBounds, rectFromCorners, rectInGrid, rectKeys, type Cell, type CellSet, type GridSpec, type Rect } from './cells';

export interface GridModel {
  grid: GridSpec;
  /** Cells that cannot be selected or built on (a stairwell, a pillar, a wall). */
  locked: CellSet;
}

export const makeModel = (grid: GridSpec, locked: Iterable<string> = []): GridModel => ({ grid, locked: new Set(locked) });

// ------------------------------------------------------------------ selecting cells

export interface SelectionState {
  selected: ReadonlySet<string>;
  /** Earlier selections, oldest first, for undo. */
  history: ReadonlyArray<ReadonlySet<string>>;
}

export const emptySelection = (): SelectionState => ({ selected: new Set(), history: [] });

const pushSelection = (state: SelectionState, next: Set<string>): SelectionState => ({ selected: next, history: [...state.history, state.selected] });

/** Tap a cell: select it, or unselect it when it is already selected. Locked and outside cells are ignored. */
export function toggleCell(model: GridModel, state: SelectionState, cell: Cell): SelectionState {
  if (!inBounds(model.grid, cell.c, cell.r)) return state;
  const key = cellKey(cell.c, cell.r);
  if (model.locked.has(key)) return state;
  const next = new Set(state.selected);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return pushSelection(state, next);
}

/** Selects every free cell of a rectangle at once (locked cells stay as they are). */
export function selectRect(model: GridModel, state: SelectionState, rect: Rect): SelectionState {
  if (!rectInGrid(model.grid, rect)) return state;
  const next = new Set(state.selected);
  for (const key of rectKeys(rect)) if (!model.locked.has(key)) next.add(key);
  return next.size === state.selected.size ? state : pushSelection(state, next);
}

export function undoSelection(state: SelectionState): SelectionState {
  const history = state.history;
  if (history.length === 0) return state;
  return { selected: history[history.length - 1], history: history.slice(0, -1) };
}

export const resetSelection = (state: SelectionState): SelectionState => (state.selected.size === 0 ? state : pushSelection(state, new Set()));

// ------------------------------------------------------------------ drawing rectangles

export interface DrawState {
  /** One rectangle per slot (a room, a part). */
  rects: Readonly<Record<string, Rect>>;
  /** The first corner of a rectangle being drawn. */
  anchor: Cell | null;
  history: ReadonlyArray<Readonly<Record<string, Rect>>>;
}

export const emptyDraw = (): DrawState => ({ rects: {}, anchor: null, history: [] });

export type DrawError = 'locked' | 'outside';

export interface DrawStep {
  state: DrawState;
  /** Why the tap was refused (the state is then unchanged except that a refused second corner drops the anchor). */
  error?: DrawError;
  /** The rectangle just completed. */
  made?: Rect;
}

/**
 * Tap a cell while drawing into `slot`. The first tap marks a corner; the second completes the rectangle
 * (it replaces whatever the slot held).
 */
export function tapToDraw(model: GridModel, state: DrawState, slot: string, cell: Cell): DrawStep {
  if (!inBounds(model.grid, cell.c, cell.r)) return { state, error: 'outside' };
  if (model.locked.has(cellKey(cell.c, cell.r))) return { state, error: 'locked' };
  if (state.anchor === null) return { state: { ...state, anchor: cell } };
  // Tapping the first corner again makes a 1 x 1 rectangle; undo drops a pending corner.
  const rect = rectFromCorners(state.anchor, cell);
  if (rectKeys(rect).some((key) => model.locked.has(key))) return { state: { ...state, anchor: null }, error: 'locked' };
  return { state: { rects: { ...state.rects, [slot]: rect }, anchor: null, history: [...state.history, state.rects] }, made: rect };
}

/** Takes a slot's rectangle away. */
export function removeRect(state: DrawState, slot: string): DrawState {
  if (state.rects[slot] === undefined) return { ...state, anchor: null };
  const rects = { ...state.rects };
  delete rects[slot];
  return { rects, anchor: null, history: [...state.history, state.rects] };
}

export function undoDraw(state: DrawState): DrawState {
  if (state.anchor !== null) return { ...state, anchor: null };
  const history = state.history;
  if (history.length === 0) return state;
  return { rects: history[history.length - 1], anchor: null, history: history.slice(0, -1) };
}

export const resetDraw = (state: DrawState): DrawState =>
  Object.keys(state.rects).length === 0 && state.anchor === null ? state : { rects: {}, anchor: null, history: [...state.history, state.rects] };
