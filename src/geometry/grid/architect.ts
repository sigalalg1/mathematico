/**
 * Room-plan ("architect") challenges on a bounded grid, built on the cell
 * engine. A challenge is a set of CONSTRAINTS (each room's area / square /
 * one side / equal to another room, locked cells, full coverage). A plan is
 * accepted when it satisfies every constraint; it is never compared with a
 * stored answer. A challenge is generated from a known feasible partition, so
 * it is feasible by construction, and `solveChallenge` proves feasibility
 * independently by exhaustive search.
 */
import {
  allCells,
  cellKey,
  decodeRect,
  encodeRect,
  isSquareRect,
  rectArea,
  rectInGrid,
  rectKeys,
  rectsOverlap,
  type GridSpec,
  type Rect,
} from './cells';

export interface RoomSpec {
  id: string;
  /** Name key of the room (hall, cinema, ...); the UI turns it into words. */
  name: string;
  /** Exact number of unit squares. */
  area?: number;
  square?: boolean;
  /** One of the two sides has exactly this length. */
  side?: number;
  /** Same area as another room (by id). */
  equalTo?: string;
}

export interface ChallengeSpec {
  grid: GridSpec;
  /** Locked cell keys: not part of any room. */
  locked: string[];
  rooms: RoomSpec[];
  /** Every unlocked cell must belong to a room. */
  fullCoverage: boolean;
}

export type RoomIssue = 'missing' | 'outside' | 'onLocked' | 'area' | 'notSquare' | 'side' | 'notEqual' | 'overlap';

export interface PlanReport {
  ok: boolean;
  /** Problems per room id (only rooms with problems appear). */
  issues: Record<string, RoomIssue[]>;
  /** Unlocked cells no room covers (only meaningful when every room is placed). */
  uncovered: string[];
  placed: number;
  /** Total of all room areas that are placed. */
  placedArea: number;
}

export type Plan = Readonly<Record<string, Rect | undefined>>;

const addIssue = (issues: Record<string, RoomIssue[]>, id: string, issue: RoomIssue) => {
  (issues[id] ??= []).push(issue);
};

/** Does one rectangle satisfy the room's own constraints (not the ones that involve other rooms)? */
export function meetsOwnRules(room: RoomSpec, rect: Rect): boolean {
  if (room.area !== undefined && rectArea(rect) !== room.area) return false;
  if (room.square && !isSquareRect(rect)) return false;
  if (room.side !== undefined && rect.w !== room.side && rect.h !== room.side) return false;
  return true;
}

/** Checks a plan against the constraints. Any arrangement that satisfies them is accepted. */
export function validatePlan(spec: ChallengeSpec, plan: Plan): PlanReport {
  const issues: Record<string, RoomIssue[]> = {};
  const locked = new Set(spec.locked);
  const rects = new Map<string, Rect>();
  for (const room of spec.rooms) {
    const rect = plan[room.id];
    if (!rect) {
      addIssue(issues, room.id, 'missing');
      continue;
    }
    if (!rectInGrid(spec.grid, rect)) {
      addIssue(issues, room.id, 'outside');
      continue;
    }
    rects.set(room.id, rect);
    if (rectKeys(rect).some((key) => locked.has(key))) addIssue(issues, room.id, 'onLocked');
    if (room.area !== undefined && rectArea(rect) !== room.area) addIssue(issues, room.id, 'area');
    if (room.square && !isSquareRect(rect)) addIssue(issues, room.id, 'notSquare');
    if (room.side !== undefined && rect.w !== room.side && rect.h !== room.side) addIssue(issues, room.id, 'side');
    if (room.equalTo !== undefined) {
      const other = rects.get(room.equalTo) ?? (plan[room.equalTo] && rectInGrid(spec.grid, plan[room.equalTo]!) ? plan[room.equalTo] : undefined);
      if (other && rectArea(other) !== rectArea(rect)) addIssue(issues, room.id, 'notEqual');
    }
  }
  const ids = [...rects.keys()];
  const covered = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      if (rectsOverlap(rects.get(ids[i])!, rects.get(ids[j])!)) {
        addIssue(issues, ids[i], 'overlap');
        addIssue(issues, ids[j], 'overlap');
      }
    }
    for (const key of rectKeys(rects.get(ids[i])!)) covered.set(key, (covered.get(key) ?? 0) + 1);
  }
  const uncovered = [...allCells(spec.grid)].filter((key) => !locked.has(key) && !covered.has(key));
  const placedArea = [...rects.values()].reduce((sum, rect) => sum + rectArea(rect), 0);
  const problem = Object.keys(issues).length > 0 || (spec.fullCoverage && uncovered.length > 0);
  return { ok: !problem && rects.size === spec.rooms.length, issues, uncovered, placed: rects.size, placedArea };
}

// ------------------------------------------------------------------ the answer encoding: "room:c,r,w,h;room:..."

export function encodePlan(plan: Plan): string {
  return Object.keys(plan)
    .filter((id) => plan[id] !== undefined)
    .sort()
    .map((id) => `${id}:${encodeRect(plan[id]!)}`)
    .join(';');
}

/** Parses a plan; unknown ids and malformed pieces are dropped, so any string is safe to grade. */
export function decodePlan(value: string, roomIds: readonly string[]): Plan {
  const plan: Record<string, Rect> = {};
  for (const part of value.split(';')) {
    const [id, text] = part.split(':');
    if (!id || text === undefined || !roomIds.includes(id)) continue;
    const rect = decodeRect(text);
    if (rect) plan[id] = rect;
  }
  return plan;
}

// ------------------------------------------------------------------ exhaustive solver (feasibility proof, hints, tests)

function candidatesFor(spec: ChallengeSpec, room: RoomSpec): Rect[] {
  const locked = new Set(spec.locked);
  const out: Rect[] = [];
  for (let w = 1; w <= spec.grid.cols; w += 1) {
    for (let h = 1; h <= spec.grid.rows; h += 1) {
      for (let r = 0; r + h <= spec.grid.rows; r += 1) {
        for (let c = 0; c + w <= spec.grid.cols; c += 1) {
          const rect = { c, r, w, h };
          if (meetsOwnRules(room, rect) && !rectKeys(rect).some((key) => locked.has(key))) out.push(rect);
        }
      }
    }
  }
  return out;
}

/** Every plan that satisfies the constraints (up to `limit`). Exact: nothing is skipped. */
export function solveChallenge(spec: ChallengeSpec, limit = 1): Record<string, Rect>[] {
  const solutions: Record<string, Rect>[] = [];
  const candidates = new Map(spec.rooms.map((room) => [room.id, candidatesFor(spec, room)]));
  const placed: Record<string, Rect> = {};
  const covered = new Set<string>(spec.locked);
  const free = allCells(spec.grid).size - spec.locked.length;
  const equalOk = (room: RoomSpec, rect: Rect): boolean => {
    if (room.equalTo !== undefined && placed[room.equalTo] && rectArea(placed[room.equalTo]) !== rectArea(rect)) return false;
    for (const other of spec.rooms) {
      if (other.equalTo === room.id && placed[other.id] && rectArea(placed[other.id]) !== rectArea(rect)) return false;
    }
    return true;
  };
  const place = (room: RoomSpec, rect: Rect): boolean => {
    const keys = rectKeys(rect);
    if (keys.some((key) => covered.has(key)) || !equalOk(room, rect)) return false;
    for (const key of keys) covered.add(key);
    placed[room.id] = rect;
    return true;
  };
  const unplace = (room: RoomSpec) => {
    for (const key of rectKeys(placed[room.id])) covered.delete(key);
    delete placed[room.id];
  };

  if (spec.fullCoverage) {
    const cells = [...allCells(spec.grid)].map((key) => key.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const walk = (from: number, usedArea: number): void => {
      if (solutions.length >= limit) return;
      let i = from;
      while (i < cells.length && covered.has(cellKey(cells[i][0], cells[i][1]))) i += 1;
      if (i === cells.length) {
        if (Object.keys(placed).length === spec.rooms.length) solutions.push({ ...placed });
        return;
      }
      const [c, r] = cells[i];
      const rest = spec.rooms.filter((room) => !placed[room.id]);
      if (rest.length === 0) return;
      // the rooms with a fixed area cannot exceed the free cells that remain
      const needed = rest.reduce((sum, room) => sum + (room.area ?? 0), 0);
      if (needed > free - usedArea) return;
      for (const room of rest) {
        for (const rect of candidates.get(room.id)!) {
          if (rect.c !== c || rect.r !== r) continue;
          if (!place(room, rect)) continue;
          walk(i + 1, usedArea + rectArea(rect));
          unplace(room);
          if (solutions.length >= limit) return;
        }
      }
    };
    walk(0, 0);
    return solutions;
  }

  const walkRooms = (index: number): void => {
    if (solutions.length >= limit) return;
    if (index === spec.rooms.length) {
      solutions.push({ ...placed });
      return;
    }
    const room = spec.rooms[index];
    for (const rect of candidates.get(room.id)!) {
      if (!place(room, rect)) continue;
      walkRooms(index + 1);
      unplace(room);
      if (solutions.length >= limit) return;
    }
  };
  walkRooms(0);
  return solutions;
}

export const isFeasible = (spec: ChallengeSpec): boolean => solveChallenge(spec, 1).length > 0;

// ------------------------------------------------------------------ generation from a known feasible partition

export type Random = () => number;
export type ChallengeTier = 'basic' | 'intermediate' | 'advanced';

export const ROOM_NAMES = ['hall', 'cinema', 'library', 'cafe', 'gym', 'shop', 'lab', 'office', 'kitchen', 'studioA', 'studioB', 'services'] as const;

const ri = (random: Random, min: number, max: number): number => min + Math.floor(random() * (max - min + 1));

/** Cuts a rectangle into `parts` pieces with straight cuts, every piece at least `minSide` wide and tall. */
export function guillotinePartition(random: Random, whole: Rect, parts: number, minSide = 2): Rect[] | null {
  let pieces: Rect[] = [whole];
  for (let guard = 0; pieces.length < parts && guard < 200; guard += 1) {
    const splittable = pieces.filter((p) => p.w >= 2 * minSide || p.h >= 2 * minSide);
    if (splittable.length === 0) return null;
    // cut the biggest pieces more often so the rooms stay balanced
    const sorted = [...splittable].sort((a, b) => rectArea(b) - rectArea(a));
    const piece = sorted[Math.min(sorted.length - 1, Math.floor(random() * random() * sorted.length))];
    const canV = piece.w >= 2 * minSide;
    const canH = piece.h >= 2 * minSide;
    const vertical = canV && (!canH || random() < piece.w / (piece.w + piece.h));
    let a: Rect;
    let b: Rect;
    if (vertical) {
      const x = ri(random, minSide, piece.w - minSide);
      a = { ...piece, w: x };
      b = { c: piece.c + x, r: piece.r, w: piece.w - x, h: piece.h };
    } else {
      const y = ri(random, minSide, piece.h - minSide);
      a = { ...piece, h: y };
      b = { c: piece.c, r: piece.r + y, w: piece.w, h: piece.h - y };
    }
    pieces = pieces.filter((p) => p !== piece).concat([a, b]);
  }
  return pieces.length === parts ? pieces.sort((p, q) => p.r - q.r || p.c - q.c) : null;
}

export interface GeneratedChallenge {
  spec: ChallengeSpec;
  /** The partition the challenge was generated from. Used only to prove feasibility, never to grade. */
  witness: Record<string, Rect>;
}

const TIERS: Record<ChallengeTier, { cols: [number, number]; rows: [number, number]; rooms: [number, number]; locked: number }> = {
  basic: { cols: [5, 6], rows: [4, 4], rooms: [2, 3], locked: 0 },
  intermediate: { cols: [7, 8], rows: [5, 6], rooms: [3, 4], locked: 0.5 },
  advanced: { cols: [10, 12], rows: [7, 8], rooms: [5, 6], locked: 0.6 },
};

/** A fresh challenge of one tier: cut a grid into rectangles, keep each as a room whose constraints describe it. */
export function generateChallenge(random: Random, tier: ChallengeTier): GeneratedChallenge {
  const t = TIERS[tier];
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const grid: GridSpec = { cols: ri(random, ...t.cols), rows: ri(random, ...t.rows) };
    const lockedBlock = random() < t.locked;
    const parts = ri(random, ...t.rooms) + (lockedBlock ? 1 : 0);
    const pieces = guillotinePartition(random, { c: 0, r: 0, w: grid.cols, h: grid.rows }, parts);
    if (!pieces) continue;
    let locked: Rect | null = null;
    let roomPieces = pieces;
    if (lockedBlock) {
      locked = [...pieces].sort((a, b) => rectArea(a) - rectArea(b))[0];
      roomPieces = pieces.filter((p) => p !== locked);
    }
    // shuffled names, so a challenge reads differently every time
    const names = [...ROOM_NAMES];
    for (let i = names.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }
    const rooms: RoomSpec[] = roomPieces.map((p, i) => ({ id: `r${i + 1}`, name: names[i], area: rectArea(p) }));
    const witness: Record<string, Rect> = {};
    roomPieces.forEach((p, i) => {
      const room = rooms[i];
      witness[room.id] = p;
      if (p.w === p.h && p.w >= 2) room.square = true;
      else if (tier !== 'basic' && random() < 0.5) room.side = random() < 0.5 ? p.w : p.h;
    });
    if (tier === 'advanced') {
      // a room may be described by "same area as" instead of a number
      for (let i = 0; i < rooms.length; i += 1) {
        const twin = rooms.findIndex((other, j) => j < i && other.area !== undefined && other.area === rooms[i].area && other.equalTo === undefined);
        if (twin >= 0 && random() < 0.7) {
          rooms[i].equalTo = rooms[twin].id;
          delete rooms[i].area;
        }
      }
    }
    const spec: ChallengeSpec = {
      grid,
      locked: locked ? rectKeys(locked) : [],
      rooms,
      fullCoverage: true,
    };
    if (!validatePlan(spec, witness).ok) continue;
    if (!isFeasible(spec)) continue;
    return { spec, witness };
  }
  throw new Error(`no ${tier} challenge could be generated`);
}

/**
 * The advanced model plan: an 18 x 10 floor of 180 squares. Hall 60, a square cinema of 36, library 40
 * and services 12 are given; the remaining 32 squares go to two equal square studios.
 * (One feasible arrangement is in `GRAND_WITNESS`; any plan that satisfies the rules is accepted.)
 */
export const GRAND_PLAN: ChallengeSpec = {
  grid: { cols: 18, rows: 10 },
  locked: [],
  fullCoverage: true,
  rooms: [
    { id: 'hall', name: 'hall', area: 60 },
    { id: 'cinema', name: 'cinema', area: 36, square: true },
    { id: 'library', name: 'library', area: 40 },
    { id: 'services', name: 'services', area: 12 },
    { id: 'studio1', name: 'studioA', square: true },
    { id: 'studio2', name: 'studioB', square: true, equalTo: 'studio1' },
  ],
};

export const GRAND_WITNESS: Record<string, Rect> = {
  hall: { c: 0, r: 0, w: 6, h: 10 },
  cinema: { c: 6, r: 0, w: 6, h: 6 },
  services: { c: 12, r: 0, w: 2, h: 6 },
  library: { c: 14, r: 0, w: 4, h: 10 },
  studio1: { c: 6, r: 6, w: 4, h: 4 },
  studio2: { c: 10, r: 6, w: 4, h: 4 },
};
