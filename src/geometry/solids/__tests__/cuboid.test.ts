import { describe, expect, it } from 'vitest';
import {
  ALL_PAIRS,
  CUBOID_EDGES,
  CUBOID_FACES,
  EDGE_IDS,
  FACE_IDS,
  VERTEX_IDS,
  axisGroup,
  bodyDiagonals,
  classifyPair,
  differingCoordinates,
  dimensionsFromLabels,
  edgeLength,
  edgesOfFace,
  equalLengthEdges,
  faceDiagonals,
  faceDiagonalsOf,
  faceDims,
  hiddenEdgeIds,
  hiddenFaceIds,
  hiddenVertexIds,
  incidentEdges,
  incidentFaces,
  isSquareFace,
  oppositeFace,
  oppositeVertex,
  pairsOfKind,
  panelOf,
  panelsFormCuboid,
  panelsOf,
  placementProblems,
  segmentId,
  splitSegment,
  squareClassOf,
  squareFaceCount,
  stackHeights,
  vertexByLetter,
  vertexIdOf,
  vertexIndexOf,
  vertexLetter,
  verticesOfFace,
  PITCHES,
  YAWS,
  type Panel,
  type Vec,
} from '../index';

describe('stable ids and topology', () => {
  it('has eight binary vertex ids that round-trip with the solid model indices', () => {
    expect(VERTEX_IDS).toEqual(['000', '100', '010', '110', '001', '101', '011', '111']);
    for (let i = 0; i < 8; i += 1) expect(vertexIndexOf(vertexIdOf(i))).toBe(i);
    expect(new Set(VERTEX_IDS.map(vertexLetter)).size).toBe(8);
    for (const id of VERTEX_IDS) expect(vertexByLetter(vertexLetter(id))).toBe(id);
  });

  it('has twelve edges and six faces, each edge between vertices that differ in one coordinate', () => {
    expect(EDGE_IDS).toHaveLength(12);
    expect(new Set(EDGE_IDS).size).toBe(12);
    expect(FACE_IDS.sort()).toEqual(['x0', 'x1', 'y0', 'y1', 'z0', 'z1']);
    for (const edge of CUBOID_EDGES) {
      const [a, b] = edge.vertices;
      expect(differingCoordinates(a, b)).toBe(1);
      expect(a[edge.axis]).not.toBe(b[edge.axis]);
    }
  });

  it('incidence: 3 edges and 3 faces at every vertex, 4 edges and 4 vertices per face, 2 faces per edge, 4 edges per axis', () => {
    for (const v of VERTEX_IDS) {
      expect(incidentEdges(v)).toHaveLength(3);
      expect(incidentFaces(v)).toHaveLength(3);
      expect(new Set(incidentEdges(v).map((e) => CUBOID_EDGES.find((x) => x.id === e)!.axis)).size).toBe(3);
    }
    for (const face of CUBOID_FACES) {
      expect(edgesOfFace(face.id)).toHaveLength(4);
      expect(verticesOfFace(face.id)).toHaveLength(4);
      // every edge of a face has both ends on the face
      for (const e of edgesOfFace(face.id)) expect(splitSegment(e).every((v) => face.vertices.includes(v))).toBe(true);
    }
    for (const edge of CUBOID_EDGES) expect(new Set(edge.faces).size).toBe(2);
    for (const axis of [0, 1, 2] as const) expect(axisGroup(axis)).toHaveLength(4);
  });

  it('opposite faces share nothing and are the other side of the same axis', () => {
    for (const face of CUBOID_FACES) {
      const opposite = CUBOID_FACES.find((f) => f.id === oppositeFace(face.id))!;
      expect(oppositeFace(opposite.id)).toBe(face.id);
      expect(face.vertices.filter((v) => opposite.vertices.includes(v))).toEqual([]);
      expect(opposite.axis).toBe(face.axis);
    }
  });

  it('the face names of the solid model agree with the vertex letters of the ids', () => {
    for (const face of CUBOID_FACES) expect([...face.name].sort()).toEqual(face.vertices.map(vertexLetter).sort());
  });

  it('each view hides exactly three faces, three edges and one vertex', () => {
    for (const yaw of YAWS) for (const pitch of PITCHES) {
      const view = { yaw, pitch };
      expect(hiddenFaceIds(view)).toHaveLength(3);
      expect(hiddenEdgeIds(view)).toHaveLength(3);
      expect(hiddenVertexIds(view)).toHaveLength(1);
    }
  });
});

describe('pairs of vertices: edge, face diagonal, body diagonal', () => {
  it('28 unordered pairs split into 12 edges, 12 face diagonals and 4 body diagonals', () => {
    expect(ALL_PAIRS).toHaveLength(28);
    expect(new Set(ALL_PAIRS).size).toBe(28);
    expect(pairsOfKind('edge')).toHaveLength(12);
    expect(pairsOfKind('face')).toHaveLength(12);
    expect(pairsOfKind('body')).toHaveLength(4);
    expect([...pairsOfKind('edge')].sort()).toEqual([...EDGE_IDS].sort());
  });

  it('is symmetric, rejects a repeated vertex, and counts differing coordinates 1, 2, 3', () => {
    for (const a of VERTEX_IDS) {
      expect(classifyPair(a, a)).toBeNull();
      for (const b of VERTEX_IDS) {
        if (a === b) continue;
        expect(classifyPair(a, b)).toBe(classifyPair(b, a));
        expect(segmentId(a, b)).toBe(segmentId(b, a));
        expect(classifyPair(a, b)).toBe(['edge', 'face', 'body'][differingCoordinates(a, b) - 1]);
      }
    }
  });

  it('agrees with the faces the vertices share: 2 for an edge, 1 for a face diagonal, none for a body diagonal', () => {
    for (const id of ALL_PAIRS) {
      const [a, b] = splitSegment(id);
      const shared = incidentFaces(a).filter((f) => incidentFaces(b).includes(f)).length;
      expect(shared).toBe({ edge: 2, face: 1, body: 0 }[classifyPair(a, b)!]);
    }
  });

  it('a body diagonal joins opposite vertices, each face has two diagonals, and every vertex has one body diagonal', () => {
    for (const id of bodyDiagonals()) {
      const [a, b] = splitSegment(id);
      expect(oppositeVertex(a)).toBe(b);
    }
    for (const face of CUBOID_FACES) {
      const diagonals = faceDiagonalsOf(face.id);
      expect(diagonals).toHaveLength(2);
      for (const d of diagonals) expect(faceDiagonals()).toContain(d);
    }
    for (const v of VERTEX_IDS) expect(bodyDiagonals().filter((d) => splitSegment(d).includes(v))).toHaveLength(1);
  });

  it('(model check, never shown to students) the four body diagonals are equal and longest in every box', () => {
    const len = (a: string, b: string, dims: Vec) => Math.hypot(...[0, 1, 2].map((k) => (Number(a[k]) - Number(b[k])) * dims[k]));
    for (const dims of [[1, 2, 3], [4, 4, 7], [5, 5, 5], [2, 9, 3]] as Vec[]) {
      const bodies = bodyDiagonals().map((d) => len(...splitSegment(d), dims));
      expect(Math.max(...bodies) - Math.min(...bodies)).toBeLessThan(1e-9);
      const others = [...pairsOfKind('edge'), ...pairsOfKind('face')].map((d) => len(...splitSegment(d), dims));
      expect(bodies[0]).toBeGreaterThan(Math.max(...others));
      // the two diagonals of every face are equal
      for (const face of CUBOID_FACES) {
        const [p, q] = faceDiagonalsOf(face.id).map((d) => len(...splitSegment(d), dims));
        expect(Math.abs(p - q)).toBeLessThan(1e-9);
      }
    }
  });
});

describe('dimensions, square faces and edge groups', () => {
  const permutations = (d: Vec): Vec[] => [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map((p) => p.map((i) => d[i]) as Vec);

  it('counts 0, 2 or 6 square faces, whatever the order of the dimensions, never 1, 3, 4 or 5', () => {
    const seen = new Set<number>();
    for (let a = 1; a <= 5; a += 1) for (let b = 1; b <= 5; b += 1) for (let c = 1; c <= 5; c += 1) {
      const n = squareFaceCount([a, b, c]);
      seen.add(n);
      for (const p of permutations([a, b, c])) expect(squareFaceCount(p)).toBe(n);
      const distinct = new Set([a, b, c]).size;
      expect(n).toBe(distinct === 3 ? 0 : distinct === 2 ? 2 : 6);
      expect(squareClassOf([a, b, c])).toBe(distinct === 1 ? 'cube' : distinct === 2 ? 'two' : 'none');
    }
    expect([...seen].sort()).toEqual([0, 2, 6]);
  });

  it('face dimensions pair the other two axes; square faces come in opposite pairs', () => {
    const dims: Vec = [3, 5, 3];
    for (const face of CUBOID_FACES) {
      const [p, q] = faceDims(face.id, dims);
      expect([p, q].sort()).toEqual([0, 1, 2].filter((a) => a !== face.axis).map((a) => dims[a]).sort());
      expect(isSquareFace(face.id, dims)).toBe(isSquareFace(oppositeFace(face.id), dims));
    }
  });

  it('equal-length edges differ from parallel edges when dimensions repeat', () => {
    const dims: Vec = [4, 4, 6];
    const edge = axisGroup(0)[0];
    expect(axisGroup(0)).toHaveLength(4);
    expect(equalLengthEdges(edge, dims)).toHaveLength(8);
    expect(equalLengthEdges(axisGroup(2)[0], dims)).toHaveLength(4);
    expect(equalLengthEdges(edge, [3, 4, 5])).toEqual(axisGroup(0));
    for (const e of EDGE_IDS) expect(edgeLength(e, dims)).toBe(dims[CUBOID_EDGES.find((x) => x.id === e)!.axis]);
  });
});

describe('six panels', () => {
  it('a box makes two panels of each of three sizes, with multiplicities when dimensions coincide', () => {
    expect(panelsOf([2, 3, 5]).map((p) => p.join('x')).sort()).toEqual(['2x3', '2x3', '2x5', '2x5', '3x5', '3x5']);
    expect(panelsOf([3, 3, 5]).map((p) => p.join('x')).sort()).toEqual(['3x3', '3x3', '3x5', '3x5', '3x5', '3x5']);
    expect(panelsOf([4, 4, 4]).map((p) => p.join('x'))).toEqual(Array(6).fill('4x4'));
  });

  it('accepts exactly the panels of a box, turned or not, and finds its dimensions', () => {
    for (let a = 1; a <= 5; a += 1) for (let b = a; b <= 5; b += 1) for (let c = b; c <= 5; c += 1) {
      const panels = panelsOf([c, a, b]).map((p) => (p[0] === p[1] ? p : ([p[1], p[0]] as Panel)));
      expect(panelsFormCuboid(panels)).toEqual([a, b, c]);
    }
  });

  it('six arbitrary rectangles, wrong multiplicities and a single wrong size are not a box', () => {
    expect(panelsFormCuboid([[1, 2], [2, 3], [3, 4], [4, 5], [1, 5], [2, 5]])).toBeNull();
    // three of one size, one of another
    expect(panelsFormCuboid([panelOf(2, 3), panelOf(2, 3), panelOf(2, 3), panelOf(2, 5), panelOf(3, 5), panelOf(3, 5)])).toBeNull();
    const right = panelsOf([2, 3, 5]);
    expect(panelsFormCuboid([...right.slice(0, 5), panelOf(3, 6)])).toBeNull();
    expect(panelsFormCuboid(right.slice(0, 5))).toBeNull();
    expect(panelsFormCuboid([[0, 2], ...right.slice(1)])).toBeNull();
    // squares are rectangles: 2x2 and 2x5 panels make a 2 x 2 x 5 box
    expect(panelsFormCuboid([[2, 2], [2, 2], [2, 5], [2, 5], [2, 5], [2, 5]])).toEqual([2, 2, 5]);
    // but not with two squares and only two long panels
    expect(panelsFormCuboid([[2, 2], [2, 2], [2, 5], [2, 5], [2, 6], [2, 6]])).toBeNull();
  });
});

describe('labelled edges: is the data enough?', () => {
  const e = (axis: 0 | 1 | 2, i: number) => axisGroup(axis)[i];
  it('needs a label in all three directions', () => {
    expect(dimensionsFromLabels([{ edge: e(0, 0), value: 4 }, { edge: e(1, 0), value: 3 }, { edge: e(2, 0), value: 5 }])).toEqual({ status: 'determined', dims: [4, 3, 5] });
    expect(dimensionsFromLabels([{ edge: e(0, 0), value: 4 }, { edge: e(0, 2), value: 4 }, { edge: e(1, 0), value: 3 }])).toEqual({ status: 'insufficient', known: [0, 1] });
    expect(dimensionsFromLabels([{ edge: e(0, 0), value: 4 }, { edge: e(0, 1), value: 4 }, { edge: e(0, 3), value: 4 }])).toEqual({ status: 'insufficient', known: [0] });
  });
  it('flags labels that disagree on parallel edges', () => {
    expect(dimensionsFromLabels([{ edge: e(0, 0), value: 4 }, { edge: e(0, 1), value: 5 }])).toEqual({ status: 'inconsistent' });
  });
  it('three labels that look different can still be one direction repeated', () => {
    expect(dimensionsFromLabels(axisGroup(2).slice(0, 3).map((edge) => ({ edge, value: 7 }))).status).toBe('insufficient');
  });
});

describe('stacking and rooms', () => {
  it('stands a box on a face only when the two sides match, in either turn', () => {
    expect(stackHeights([3, 4], [4, 3, 5])).toEqual([5]);
    expect(stackHeights([3, 4], [5, 4, 3])).toEqual([5]);
    expect(stackHeights([3, 4], [2, 6, 5])).toEqual([]);
    // equal area, other sides: no
    expect(stackHeights([2, 6], [3, 4, 5])).toEqual([]);
    // a box with two matching faces stands either way at the same height
    expect(stackHeights([3, 3], [3, 3, 3])).toEqual([3]);
    expect(stackHeights([2, 3], [2, 3, 3])).toEqual([3]);
  });

  it('a placement fits when inside the floor, under the ceiling and without overlap; touching is allowed', () => {
    const room = { w: 6, d: 5, h: 3 };
    const a = { id: 'A', x: 0, y: 0, w: 3, d: 2, h: 2 };
    const b = { id: 'B', x: 3, y: 0, w: 2, d: 2, h: 3 };
    expect(placementProblems(room, [a, b])).toEqual([]);
    expect(placementProblems(room, [a, { ...b, x: 2 }])).toEqual(['overlap']);
    expect(placementProblems(room, [a, { ...b, x: 5 }])).toEqual(['outside']);
    expect(placementProblems(room, [a, { ...b, h: 4 }])).toEqual(['tooTall']);
    expect(placementProblems(room, [{ ...a, y: -1 }])).toEqual(['outside']);
  });

  it('volume alone does not decide: a slim long object fits the volume but not the room', () => {
    const room = { w: 4, d: 4, h: 3 };
    const long = { id: 'A', x: 0, y: 0, w: 5, d: 1, h: 1 };
    expect(long.w * long.d * long.h).toBeLessThan(room.w * room.d * room.h);
    expect(placementProblems(room, [long])).toEqual(['outside']);
  });
});
