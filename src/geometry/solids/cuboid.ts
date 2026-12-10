/**
 * Neutral cuboid topology shared by Grade 4 and Grade 7 (G4G-06).
 *
 * It sits on the exact box model of G7A-12 (`src/signedNumbers/solids/solidModel.ts`: eight vertices
 * indexed by bits, `FACES`, `EDGES`, the camera and the visibility rules) and adds what a Grade 4
 * activity needs without changing any of it:
 *
 *  - stable vertex ids that ARE the binary coordinate triple ("000" ... "111", x then y then z),
 *  - ids for faces ("x0" is the face at x = 0, "x1" the opposite one, then y, z) and edges ("000-100",
 *    the two vertex ids in sorted order; the same format names any segment between two vertices),
 *  - incidence (the edges and faces of a vertex, the edges of a face, the faces of an edge),
 *    opposite faces, axis groups of edges and face dimensions,
 *  - square faces and the classification of a pair of vertices (edge, face diagonal, body diagonal)
 *    by the number of differing coordinates,
 *  - the multiset test for six panels that can form a cuboid, the sufficiency test for labelled
 *    edges, aligned stacking and placement in a room.
 *
 * Mathematical coordinates are kept apart from the screen projection (that stays in solidModel).
 * Nothing here knows about a grade, a language or a drawing style.
 */
import { EDGES, FACES, VERTEX_NAMES, edgeVisible, faceVisible, vertexVisible, type Vec, type View } from '../../signedNumbers/solids/solidModel';

export type Axis = 0 | 1 | 2;
export type VertexId = string;
export type FaceId = string;
export type EdgeId = string;

export const AXIS_LETTERS = ['x', 'y', 'z'] as const;

// --- ids -----------------------------------------------------------------------------------------------------------------------

/** "101": bit x, bit y, bit z of a vertex index of the solid model. */
export const vertexIdOf = (index: number): VertexId => `${index & 1}${(index >> 1) & 1}${(index >> 2) & 1}`;
export const vertexIndexOf = (id: VertexId): number => Number(id[0]) | (Number(id[1]) << 1) | (Number(id[2]) << 2);
export const isVertexId = (id: string): boolean => /^[01]{3}$/.test(id);

export const VERTEX_IDS: VertexId[] = Array.from({ length: 8 }, (_, i) => vertexIdOf(i));
/** The textbook letter (A..H) of a vertex. */
export const vertexLetter = (id: VertexId): string => VERTEX_NAMES[vertexIndexOf(id)];
export const vertexByLetter = (letter: string): VertexId => {
  const index = VERTEX_NAMES.indexOf(letter);
  if (index < 0) throw new Error(`no vertex ${letter}`);
  return vertexIdOf(index);
};
/** The mathematical position of a vertex in a box with these dimensions. */
export const vertexPoint = (id: VertexId, dims: Vec): Vec => [Number(id[0]) * dims[0], Number(id[1]) * dims[1], Number(id[2]) * dims[2]];

export const faceIdOf = (axis: Axis, side: 0 | 1): FaceId => `${AXIS_LETTERS[axis]}${side}`;
export const FACE_IDS: FaceId[] = FACES.map((face) => faceIdOf(face.axis, face.side));
export const faceAxis = (id: FaceId): Axis => AXIS_LETTERS.indexOf(id[0] as 'x') as Axis;
export const faceSide = (id: FaceId): 0 | 1 => (id[1] === '1' ? 1 : 0);
export const oppositeFace = (id: FaceId): FaceId => faceIdOf(faceAxis(id), faceSide(id) === 1 ? 0 : 1);
/** The textbook name of a face, by its vertex letters (`ABFE`). */
export const faceName = (id: FaceId): string => FACES[faceAxis(id) * 2 + faceSide(id)].name;
export const faceByName = (name: string): FaceId => {
  const face = FACES.find((candidate) => candidate.name === name || [...candidate.name].sort().join('') === [...name].sort().join(''));
  if (!face) throw new Error(`no face ${name}`);
  return faceIdOf(face.axis, face.side);
};

/** An edge or any segment between two vertices: the two ids in sorted order, joined by "-". */
export const segmentId = (a: VertexId, b: VertexId): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
export const splitSegment = (id: string): [VertexId, VertexId] => {
  const [a, b] = id.split('-');
  return [a, b];
};
export const isSegmentId = (id: string): boolean => /^[01]{3}-[01]{3}$/.test(id);
/** The segment named by two letters (`AB`). */
export const segmentByLetters = (name: string): string => segmentId(vertexByLetter(name[0]), vertexByLetter(name[1]));
export const segmentName = (id: string): string => splitSegment(id).map(vertexLetter).join('');

// --- the solid ---------------------------------------------------------------------------------------------------------------

export interface CuboidFace {
  id: FaceId;
  axis: Axis;
  side: 0 | 1;
  vertices: VertexId[];
  edges: EdgeId[];
  /** The two axes the face spreads along; its sides are these dimensions. */
  spans: [Axis, Axis];
  name: string;
}

export interface CuboidEdge {
  id: EdgeId;
  axis: Axis;
  vertices: [VertexId, VertexId];
  faces: [FaceId, FaceId];
  name: string;
}

export const CUBOID_EDGES: CuboidEdge[] = EDGES.map((edge) => ({
  id: segmentId(vertexIdOf(edge.from), vertexIdOf(edge.to)),
  axis: edge.axis,
  vertices: [vertexIdOf(edge.from), vertexIdOf(edge.to)] as [VertexId, VertexId],
  faces: [FACE_IDS[edge.faces[0]], FACE_IDS[edge.faces[1]]] as [FaceId, FaceId],
  name: edge.name,
}));

export const EDGE_IDS: EdgeId[] = CUBOID_EDGES.map((edge) => edge.id);

export const CUBOID_FACES: CuboidFace[] = FACES.map((face) => {
  const vertices = face.verts.map(vertexIdOf);
  const ring = vertices.map((v, i) => segmentId(v, vertices[(i + 1) % 4]));
  return {
    id: faceIdOf(face.axis, face.side),
    axis: face.axis,
    side: face.side,
    vertices,
    edges: ring,
    spans: ([0, 1, 2] as Axis[]).filter((axis) => axis !== face.axis) as [Axis, Axis],
    name: face.name,
  };
});

export const edgeById = (id: EdgeId): CuboidEdge => {
  const edge = CUBOID_EDGES.find((candidate) => candidate.id === id);
  if (!edge) throw new Error(`no edge ${id}`);
  return edge;
};
export const faceById = (id: FaceId): CuboidFace => CUBOID_FACES.find((face) => face.id === id)!;

export const incidentEdges = (vertex: VertexId): EdgeId[] => CUBOID_EDGES.filter((edge) => edge.vertices.includes(vertex)).map((edge) => edge.id);
export const incidentFaces = (vertex: VertexId): FaceId[] => CUBOID_FACES.filter((face) => face.vertices.includes(vertex)).map((face) => face.id);
export const edgesOfFace = (face: FaceId): EdgeId[] => [...faceById(face).edges];
export const verticesOfFace = (face: FaceId): VertexId[] => [...faceById(face).vertices];
export const facesOfEdge = (edge: EdgeId): FaceId[] => [...edgeById(edge).faces];

/** The four edges in the same direction (an axis group), the edge itself included. */
export const axisGroup = (axis: Axis): EdgeId[] => CUBOID_EDGES.filter((edge) => edge.axis === axis).map((edge) => edge.id);
export const edgeAxis = (id: EdgeId): Axis => edgeById(id).axis;

export const edgeLength = (id: EdgeId, dims: Vec): number => dims[edgeById(id).axis];
/** Every edge as long as this one (an equal-length group: it contains several axis groups when dimensions repeat). */
export const equalLengthEdges = (id: EdgeId, dims: Vec): EdgeId[] => CUBOID_EDGES.filter((edge) => dims[edge.axis] === edgeLength(id, dims)).map((edge) => edge.id);

/** The two side lengths of a face. */
export const faceDims = (face: FaceId, dims: Vec): [number, number] => {
  const [a, b] = faceById(face).spans;
  return [dims[a], dims[b]];
};
export const isSquareFace = (face: FaceId, dims: Vec): boolean => {
  const [a, b] = faceDims(face, dims);
  return a === b;
};
export const squareFaces = (dims: Vec): FaceId[] => FACE_IDS.filter((face) => isSquareFace(face, dims));
export const squareFaceCount = (dims: Vec): number => squareFaces(dims).length;
export const isCube = (dims: Vec): boolean => dims[0] === dims[1] && dims[1] === dims[2];
export type SquareClass = 'cube' | 'two' | 'none';
export const squareClassOf = (dims: Vec): SquareClass => (isCube(dims) ? 'cube' : squareFaceCount(dims) === 2 ? 'two' : 'none');

// --- what a view hides (the solid model's rules, by id) ---------------------------------------------------------------------

export const hiddenVertexIds = (view: View): VertexId[] => VERTEX_IDS.filter((id) => !vertexVisible(vertexIndexOf(id), view));
export const hiddenEdgeIds = (view: View): EdgeId[] => CUBOID_EDGES.filter((_, i) => !edgeVisible(EDGES[i], view)).map((edge) => edge.id);
export const hiddenFaceIds = (view: View): FaceId[] => CUBOID_FACES.filter((_, i) => !faceVisible(FACES[i], view)).map((face) => face.id);

// --- pairs of vertices and diagonals -------------------------------------------------------------------------------------------

export type PairKind = 'edge' | 'face' | 'body';

/** The number of coordinates in which two vertex ids differ: 1 for an edge, 2 for a face diagonal, 3 for a body diagonal. */
export const differingCoordinates = (a: VertexId, b: VertexId): number => [0, 1, 2].filter((k) => a[k] !== b[k]).length;

/** Classifies two DIFFERENT vertices; the order does not matter. Returns null for the same vertex twice. */
export const classifyPair = (a: VertexId, b: VertexId): PairKind | null => {
  const n = differingCoordinates(a, b);
  return n === 1 ? 'edge' : n === 2 ? 'face' : n === 3 ? 'body' : null;
};

/** All 28 unordered pairs of vertices, as segment ids. */
export const ALL_PAIRS: string[] = (() => {
  const out: string[] = [];
  for (let i = 0; i < 8; i += 1) for (let j = i + 1; j < 8; j += 1) out.push(segmentId(VERTEX_IDS[i], VERTEX_IDS[j]));
  return out.sort();
})();

export const pairsOfKind = (kind: PairKind): string[] => ALL_PAIRS.filter((id) => classifyPair(...splitSegment(id)) === kind);
/** The 12 edges, the 12 face diagonals and the 4 body diagonals. */
export const bodyDiagonals = (): string[] => pairsOfKind('body');
export const faceDiagonals = (): string[] => pairsOfKind('face');
export const faceDiagonalsOf = (face: FaceId): string[] => faceDiagonals().filter((id) => splitSegment(id).every((v) => faceById(face).vertices.includes(v)));
/** The vertex at the far end of the body diagonal from `vertex`. */
export const oppositeVertex = (vertex: VertexId): VertexId => [...vertex].map((bit) => (bit === '0' ? '1' : '0')).join('');
export const pairsFrom = (vertex: VertexId, kind: PairKind): string[] => pairsOfKind(kind).filter((id) => splitSegment(id).includes(vertex));

// --- six panels -------------------------------------------------------------------------------------------------------------

/** A rectangular panel as [shorter side, longer side]: a square is a rectangle, and a turned panel is the same panel. */
export type Panel = [number, number];
export const panelOf = (w: number, h: number): Panel => (w <= h ? [w, h] : [h, w]);
const panelKey = (p: Panel): string => `${p[0]}x${p[1]}`;
export const panelsKey = (panels: readonly Panel[]): string => panels.map((p) => panelKey(panelOf(p[0], p[1]))).sort().join('|');

/** The six panels of a box: two copies each of ab, ac and bc (a multiplicity of four or six when dimensions coincide). */
export const panelsOf = (dims: Vec): Panel[] => {
  const [a, b, c] = dims;
  return [panelOf(a, b), panelOf(a, b), panelOf(a, c), panelOf(a, c), panelOf(b, c), panelOf(b, c)];
};

/** Can these six panels be the faces of one cuboid? Returns its dimensions (ascending), or null. Six arbitrary rectangles are not enough. */
export function panelsFormCuboid(panels: readonly Panel[]): Vec | null {
  if (panels.length !== 6 || panels.some((p) => !(p[0] > 0 && p[1] > 0))) return null;
  const values = [...new Set(panels.flat())].sort((x, y) => x - y);
  const have = panelsKey(panels);
  for (const a of values) for (const b of values) for (const c of values) {
    if (a <= b && b <= c && panelsKey(panelsOf([a, b, c])) === have) return [a, b, c];
  }
  return null;
}

// --- labelled edges: is the data enough? -------------------------------------------------------------------------------------

export interface EdgeData {
  edge: EdgeId;
  value: number;
}
export type Sufficiency = { status: 'determined'; dims: Vec } | { status: 'insufficient'; known: Axis[] } | { status: 'inconsistent' };

/** From labels on edges alone: the three dimensions are known exactly when every axis has a label. Labels on parallel edges repeat the same axis. */
export function dimensionsFromLabels(labels: readonly EdgeData[]): Sufficiency {
  const byAxis = new Map<Axis, number>();
  for (const { edge, value } of labels) {
    const axis = edgeAxis(edge);
    const had = byAxis.get(axis);
    if (had !== undefined && had !== value) return { status: 'inconsistent' };
    byAxis.set(axis, value);
  }
  if (byAxis.size === 3) return { status: 'determined', dims: [byAxis.get(0)!, byAxis.get(1)!, byAxis.get(2)!] };
  return { status: 'insufficient', known: [...byAxis.keys()].sort() };
}

// --- stacking ---------------------------------------------------------------------------------------------------------------

/**
 * Heights a box `top` can add when it is stood on the top face of `bottom` with its edges parallel to the
 * bottom's and the two faces meeting exactly (aligned, compatible footprints). Each way of standing it that
 * matches the footprint gives the box's third dimension as its height.
 */
export function stackHeights(bottomBase: [number, number], top: Vec): number[] {
  const heights = new Set<number>();
  const want = panelKey(panelOf(bottomBase[0], bottomBase[1]));
  for (const axis of [0, 1, 2] as Axis[]) {
    const spans = ([0, 1, 2] as Axis[]).filter((a) => a !== axis);
    if (panelKey(panelOf(top[spans[0]], top[spans[1]])) === want) heights.add(top[axis]);
  }
  return [...heights].sort((a, b) => a - b);
}

// --- placing objects in a room -----------------------------------------------------------------------------------------------

export interface Room {
  w: number;
  d: number;
  h: number;
}
/** An object standing on the floor with edges parallel to the walls: the corner nearest the origin and its footprint and height, as stated. */
export interface Placed {
  id: string;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
}
export type PlacementProblem = 'outside' | 'overlap' | 'tooTall';

/** What is wrong with a placement, decided by containment in the room and overlap in the plan (touching is allowed). */
export function placementProblems(room: Room, items: readonly Placed[]): PlacementProblem[] {
  const out = new Set<PlacementProblem>();
  for (const item of items) {
    if (item.x < 0 || item.y < 0 || item.x + item.w > room.w || item.y + item.d > room.d) out.add('outside');
    if (item.h > room.h) out.add('tooTall');
  }
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      if (Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.d, b.y + b.d) > Math.max(a.y, b.y)) out.add('overlap');
    }
  }
  return [...out].sort();
}
