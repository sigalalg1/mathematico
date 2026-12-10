/**
 * Cuboid unit, part 2 (G4G-06, B10-B20): equal and parallel edges, the three dimensions at a vertex,
 * transferring known lengths, enough data or not, stacking aligned cuboids, panels and dimensions,
 * estimating real sizes and placing objects in a room. No length is ever read from the perspective.
 */
import type { ChoiceOption, Geo4Family, Geo4Question, RoomFigure } from '../../question';
import { choiceQuestion } from '../polygons/common';
import { countQuestion, unitText } from '../area/common';
import {
  CUBOID_EDGES,
  axisGroup,
  dimensionsFromLabels,
  edgeAxis,
  edgeById,
  edgeLength,
  equalLengthEdges,
  incidentEdges,
  panelsFormCuboid,
  panelsKey,
  panelsOf,
  placementProblems,
  stackHeights,
  VERTEX_IDS,
  type Axis,
  type EdgeId,
  type Panel,
  type Placed,
  type PlacementProblem,
  type Room,
  type Vec,
} from '../../../geometry/solids';
import { dimsText, exactSet, int, k, lengthLabel, pick, randomDims, shuffled, solidOf, solidPickQuestion, unknownLabel, type Rand } from './common';

const AXES: Axis[] = [0, 1, 2];
const nameOf = (id: EdgeId): string => edgeById(id).name;
const labelOn = (id: EdgeId, dims: Vec) => ({ edge: nameOf(id), text: String(edgeLength(id, dims)), value: edgeLength(id, dims) });

// --- B10-B11: equal length, or parallel ----------------------------------------------------------------------------------------

const equalEdges: Geo4Family = {
  family: 'equalEdges',
  skill: 'B10-B11: pick the edges parallel to an edge, or as long as it; with repeated dimensions these are different groups',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'solid',
  make: ({ random: r, difficulty, id }) => {
    const repeated = difficulty !== 'basic' && r() < 0.7;
    const dims = randomDims(r, repeated ? pick(r, ['two', 'two', 'cube'] as const) : 'distinct', 1, 8);
    const target = pick(r, CUBOID_EDGES).id;
    const axis = edgeAxis(target);
    const byLength = repeated ? r() < 0.6 : r() < 0.4;
    const correct = (byLength ? equalLengthEdges(target, dims) : axisGroup(axis)).filter((e) => e !== target);
    const labels = AXES.map((a) => lengthLabel(r, a, dims, a === axis ? [nameOf(target)] : []));
    const key = byLength ? 'equal' : 'parallel';
    const params = { e: nameOf(target), len: dims[axis], n: correct.length };
    return solidPickQuestion({
      id,
      family: 'equalEdges',
      difficulty,
      promptKey: k(`prompt.edges.${key}`),
      promptParams: { e: nameOf(target) },
      noteKey: k('note.notToScale'),
      solid: solidOf(dims, r, { labels, highlightEdges: [nameOf(target)] }),
      kind: 'edge',
      max: 11,
      solution: correct,
      answerText: String(correct.length),
      judge: exactSet(correct, k(`fb.edges.ok.${key}`), params, () => ({ messageKey: k(`fb.edges.no.${key}`), messageParams: params })),
    });
  },
};

// --- B12-B14: from three edges to every edge --------------------------------------------------------------------------------------

const transferLength: Geo4Family = {
  family: 'transferLength',
  skill: 'B12-B14: three edges at a vertex give the three dimensions; use them to find the length of any other edge',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, difficulty === 'advanced' ? pick(r, ['distinct', 'two'] as const) : 'distinct', 1, 9);
    const atVertex = difficulty === 'basic' || r() < 0.4;
    let given: EdgeId[];
    if (atVertex) {
      given = incidentEdges(pick(r, VERTEX_IDS));
    } else {
      // one edge of each direction, not all meeting at one vertex
      for (;;) {
        given = AXES.map((a) => pick(r, axisGroup(a)));
        const shared = VERTEX_IDS.some((v) => given.every((e) => incidentEdges(v).includes(e)));
        if (!shared) break;
      }
    }
    const rest = CUBOID_EDGES.map((e) => e.id).filter((e) => !given.includes(e));
    const asked = pick(r, rest);
    const q = countQuestion({
      id,
      family: 'transferLength',
      difficulty,
      promptKey: k(atVertex ? 'prompt.transfer.vertex' : 'prompt.transfer.scattered'),
      promptParams: { e: nameOf(asked) },
      noteKey: k('note.notToScale'),
      answer: edgeLength(asked, dims),
      feedbackKey: k('fb.transfer'),
      feedbackParams: { e: nameOf(asked), n: edgeLength(asked, dims) },
    });
    return { ...q, solid: solidOf(dims, r, { labels: [...given.map((e) => labelOn(e, dims)), unknownLabel(nameOf(asked), dims, edgeAxis(asked))] }) };
  },
};

const enoughData: Geo4Family = {
  family: 'enoughData',
  skill: 'B14-B15: decide whether the labelled edges give all three dimensions (three labels can repeat the same direction)',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, difficulty === 'advanced' ? pick(r, ['distinct', 'two'] as const) : 'distinct', 1, 9);
    const shape = pick(r, ['all3', 'all3extra', 'parallelPair', 'sameAxis', 'twoAxes']);
    const distinctOn = (axis: Axis, n: number): EdgeId[] => shuffled(r, axisGroup(axis)).slice(0, n);
    const [a0, a1, a2] = shuffled(r, AXES);
    const labelled: EdgeId[] =
      shape === 'all3' ? AXES.map((a) => pick(r, axisGroup(a))) :
      shape === 'all3extra' ? [...distinctOn(a0, 2), pick(r, axisGroup(a1)), pick(r, axisGroup(a2))] :
      shape === 'parallelPair' ? [...distinctOn(a0, 2), pick(r, axisGroup(a1))] :
      shape === 'sameAxis' ? distinctOn(a0, 3) :
      [pick(r, axisGroup(a0)), pick(r, axisGroup(a1))];
    const result = dimensionsFromLabels(labelled.map((edge) => ({ edge, value: edgeLength(edge, dims) })));
    const enough = result.status === 'determined';
    const known = result.status === 'insufficient' ? result.known.length : 3;
    return {
      ...choiceQuestion({
        id,
        family: 'enoughData',
        difficulty,
        promptKey: k('prompt.enough'),
        noteKey: k('note.notToScale'),
        options: [
          { id: 'yes', labelKey: k('opt.yesEnough') },
          { id: 'no', labelKey: k('opt.noEnough') },
        ],
        correctId: enough ? 'yes' : 'no',
        columns: 1,
        explain: () => ({ messageKey: k(enough ? 'fb.enough.yes' : 'fb.enough.no'), messageParams: { n: known } }),
        answerText: enough ? 'yes' : 'no',
      }),
      solid: solidOf(dims, r, { labels: labelled.map((e) => labelOn(e, dims)) }),
    };
  },
};

// --- B16-B17: stacking aligned cuboids --------------------------------------------------------------------------------------------

/** A top box standing on the face a x b of the bottom, listed in a random order of dimensions (the footprint is turned or not). */
function stackCase(r: Rand): { base: [number, number]; h1: number; top: Vec; h2: number; bottom: Vec } {
  for (;;) {
    const a = int(r, 2, 6);
    const b = int(r, 2, 6);
    if (a === b) continue;
    const h1 = int(r, 1, 6);
    const h2 = int(r, 1, 6);
    const top = shuffled(r, [a, b, h2]) as Vec;
    const heights = stackHeights([a, b], top);
    if (heights.length === 1 && heights[0] === h2 && h2 !== a && h2 !== b) return { base: [a, b], h1, top, h2, bottom: [a, b, h1] };
  }
}

const stacking: Geo4Family = {
  family: 'stacking',
  skill: 'B16-B17: stack aligned cuboids with matching faces: the total height, the dimensions of the whole, which box fits on top',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'count/choice',
  make: ({ random: r, difficulty, id }): Geo4Question => {
    const variant = difficulty === 'basic' ? 'height' : pick(r, ['height', 'dims', 'fits', 'fits']);
    const c = stackCase(r);
    const whole: Vec = [c.base[0], c.base[1], c.h1 + c.h2];
    if (variant === 'height') {
      const q = countQuestion({
        id,
        family: 'stacking',
        difficulty,
        promptKey: k('prompt.stack.height'),
        promptParams: { bottom: dimsText(c.bottom), top: dimsText(c.top), base: dimsText(c.base) },
        noteKey: k('note.notToScale'),
        answer: whole[2],
        feedbackKey: k('fb.stack.height'),
        feedbackParams: { h1: c.h1, h2: c.h2, n: whole[2] },
      });
      return { ...q, solid: solidOf(whole, r, { labels: [lengthLabel(r, 0, whole), lengthLabel(r, 1, whole), unknownLabel('AE', whole, 2)] }) };
    }
    if (variant === 'dims') {
      const wrongs: Vec[] = [[c.base[0], c.base[1], Math.max(c.h1, c.h2)], [c.base[0], c.base[1], c.h1 * c.h2 === whole[2] ? whole[2] + 2 : c.h1 * c.h2]];
      const all = shuffled(r, [whole, ...wrongs]);
      const options: ChoiceOption[] = all.map((d, i) => ({ id: `o${i}`, label: dimsText(d) }));
      return choiceQuestion({
        id,
        family: 'stacking',
        difficulty,
        promptKey: k('prompt.stack.dims'),
        promptParams: { bottom: dimsText(c.bottom), top: dimsText(c.top), base: dimsText(c.base) },
        options,
        correctId: options[all.indexOf(whole)].id,
        columns: 1,
        explain: () => ({ messageKey: k('fb.stack.dims'), messageParams: { h1: c.h1, h2: c.h2, dims: dimsText(whole) } }),
        answerText: dimsText(whole),
      });
    }
    // fits: which top box can stand on the bottom so that their faces match exactly
    const tops: Vec[] = [c.top];
    while (tops.length < 3) {
      const cand: Vec = [c.base[0] + pick(r, [-1, 1]), c.base[1] + (r() < 0.5 ? 0 : 1), int(r, 2, 7)];
      const dup = tops.some((t) => t.join() === cand.join());
      if (!dup && cand.every((n) => n >= 1) && stackHeights(c.base, cand).length === 0) tops.push(shuffled(r, cand) as Vec);
    }
    // a trap with the same footprint AREA but other sides
    const area = c.base[0] * c.base[1];
    const sameArea = [1, 2, 3, 4, 6, 8, 9, 12].find((s) => area % s === 0 && area / s !== s && !(s === c.base[0] || s === c.base[1]) && !(area / s === c.base[0] || area / s === c.base[1]));
    if (sameArea !== undefined) tops[1] = shuffled(r, [sameArea, area / sameArea, c.h2]) as Vec;
    const all = shuffled(r, tops);
    const matching = all.filter((t) => stackHeights(c.base, t).length > 0);
    if (matching.length !== 1) throw new Error('stacking: exactly one box must fit');
    const options: ChoiceOption[] = all.map((d, i) => ({ id: `o${i}`, label: dimsText(d) }));
    return {
      ...choiceQuestion({
        id,
        family: 'stacking',
        difficulty,
        promptKey: k('prompt.stack.fits'),
        promptParams: { bottom: dimsText(c.bottom), base: dimsText(c.base) },
        options,
        correctId: options[all.indexOf(matching[0])].id,
        columns: 1,
        explain: (picked) => {
          const chosen = picked ? all[options.findIndex((o) => o.id === picked)] : matching[0];
          const ok = stackHeights(c.base, chosen).length > 0;
          return { messageKey: k(ok ? 'fb.stack.fitsYes' : 'fb.stack.fitsNo'), messageParams: { base: dimsText(c.base), top: dimsText(chosen) } };
        },
        answerText: dimsText(matching[0]),
      }),
      solid: solidOf(c.bottom, r, { labels: [lengthLabel(r, 0, c.bottom), lengthLabel(r, 1, c.bottom), lengthLabel(r, 2, c.bottom)] }),
    };
  },
};

// --- B18: panels to dimensions -----------------------------------------------------------------------------------------------------

const panelsToDims: Geo4Family = {
  family: 'panelsToDims',
  skill: 'B18: from the six panels of a box, find its dimensions (multiplicities included)',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const dims = randomDims(r, difficulty === 'intermediate' ? 'distinct' : pick(r, ['distinct', 'two', 'cube'] as const), 1, 8);
    const panels: Panel[] = shuffled(r, panelsOf(dims));
    const sorted = [...dims].sort((x, y) => x - y) as Vec;
    const candidates: Vec[] = [sorted];
    for (let guard = 0; candidates.length < 3 && guard < 200; guard += 1) {
      const d = [...sorted] as Vec;
      d[int(r, 0, 2)] += pick(r, [-1, 1, 2]);
      const s = d.sort((x, y) => x - y) as Vec;
      if (s.every((n) => n >= 1) && panelsKey(panelsOf(s)) !== panelsKey(panels) && !candidates.some((c) => c.join() === s.join())) candidates.push(s);
    }
    const all = shuffled(r, candidates);
    const options: ChoiceOption[] = all.map((d, i) => ({ id: `o${i}`, label: dimsText(d) }));
    const right = options.filter((_, i) => panelsKey(panelsOf(all[i])) === panelsKey(panels));
    if (right.length !== 1) throw new Error('panelsToDims: ambiguous');
    const formed = panelsFormCuboid(panels)!;
    return {
      ...choiceQuestion({
        id,
        family: 'panelsToDims',
        difficulty,
        promptKey: k('prompt.panelsToDims'),
        options,
        correctId: right[0].id,
        columns: 1,
        explain: () => ({ messageKey: k('fb.panelsToDims'), messageParams: { dims: dimsText(formed) } }),
        answerText: dimsText(formed),
      }),
      panels,
    };
  },
};

// --- B19: estimating real sizes ---------------------------------------------------------------------------------------------------------

interface Thing {
  id: string;
  unit: 'cm' | 'm';
  /** Plausible ranges of length, width and height in the unit. */
  range: [[number, number], [number, number], [number, number]];
}
const THINGS: Thing[] = [
  { id: 'shoebox', unit: 'cm', range: [[25, 40], [15, 25], [8, 16]] },
  { id: 'fridge', unit: 'cm', range: [[50, 80], [55, 80], [140, 190]] },
  { id: 'classroom', unit: 'm', range: [[6, 10], [5, 8], [2, 4]] },
  { id: 'cerealBox', unit: 'cm', range: [[15, 25], [5, 10], [25, 35]] },
  { id: 'brick', unit: 'cm', range: [[18, 25], [8, 12], [4, 8]] },
  { id: 'bookshelf', unit: 'cm', range: [[60, 100], [25, 40], [140, 200]] },
  { id: 'pool', unit: 'm', range: [[8, 25], [4, 12], [1, 3]] },
];
const plausible = (thing: Thing, dims: Vec): boolean => dims.every((n, i) => n >= thing.range[i][0] && n <= thing.range[i][1]);

const estimateDims: Geo4Family = {
  family: 'estimateDims',
  skill: 'B19: estimate the length, width and height of a real object or room in a sensible unit',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const thing = pick(r, THINGS);
    const right = thing.range.map(([lo, hi]) => int(r, lo, hi)) as Vec;
    const wrongs: Vec[] = [];
    wrongs.push(right.map((n) => n * 10) as Vec);
    const reversed = [right[2], right[1], right[0]] as Vec;
    wrongs.push(!plausible(thing, reversed) ? reversed : (right.map((n, i) => (i === 2 ? n * 4 : n)) as Vec));
    wrongs.push(right.map((n) => Math.max(1, Math.round(n / 10))) as Vec);
    const chosen = shuffled(r, wrongs).slice(0, 2);
    const all = shuffled(r, [right, ...chosen]);
    const options: ChoiceOption[] = all.map((d, i) => ({ id: `o${i}`, label: dimsText(d) }));
    const good = options.filter((_, i) => plausible(thing, all[i]));
    if (good.length !== 1 || new Set(all.map((d) => d.join())).size !== 3) throw new Error('estimateDims: ambiguous options');
    return choiceQuestion({
      id,
      family: 'estimateDims',
      difficulty,
      promptKey: k('prompt.estimate'),
      promptParams: { thing: `i18n:${k(`est.${thing.id}`)}`, unit: unitText(thing.unit) },
      options,
      correctId: good[0].id,
      columns: 1,
      explain: () => ({ messageKey: k('fb.estimate'), messageParams: { thing: `i18n:${k(`est.${thing.id}`)}`, unit: unitText(thing.unit), dims: dimsText(right) } }),
      answerText: dimsText(right),
    });
  },
};

// --- B20: objects in a room -------------------------------------------------------------------------------------------------------------

const ROOM_OUTCOMES: ('fits' | PlacementProblem)[] = ['fits', 'outside', 'overlap', 'tooTall'];

function roomScenario(r: Rand, want: (typeof ROOM_OUTCOMES)[number]): RoomFigure {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const room: Room = { w: int(r, 6, 9), d: int(r, 5, 7), h: int(r, 2, 3) };
    const wa = int(r, 2, 3);
    const da = int(r, 1, 3);
    const wb = int(r, 1, 3);
    const db = int(r, 1, 3);
    const a: Placed = { id: 'A', x: 0, y: int(r, 0, room.d - da), w: wa, d: da, h: int(r, 1, room.h) };
    const b: Placed = { id: 'B', x: wa + int(r, 0, 1), y: int(r, 0, room.d - db), w: wb, d: db, h: int(r, 1, room.h) };
    if (want === 'outside') b.x = room.w - wb + 1;
    if (want === 'overlap') {
      b.x = wa - 1;
      b.y = Math.min(a.y, room.d - db);
    }
    if (want === 'tooTall') b.h = room.h + 1;
    const items = r() < 0.5 ? [a, b] : [b, a];
    const problems = placementProblems(room, items);
    const volumeItems = items.reduce((sum, it) => sum + it.w * it.d * it.h, 0);
    const expected = want === 'fits' ? [] : [want];
    if (JSON.stringify(problems) === JSON.stringify(expected) && volumeItems < room.w * room.d * room.h) return { room, items };
  }
  throw new Error(`roomScenario: no ${want} case`);
}

const roomPlacement: Geo4Family = {
  family: 'roomPlacement',
  skill: 'B20: do objects with stated sizes and orientations fit in a room: containment in the floor plan and height, no overlap',
  difficulties: ['intermediate', 'advanced'],
  response: 'choice',
  make: ({ random: r, difficulty, id }) => {
    const want = pick(r, ROOM_OUTCOMES);
    const scenario = roomScenario(r, want);
    const actual = placementProblems(scenario.room, scenario.items);
    const outcome = actual.length === 0 ? 'fits' : actual[0];
    const options: ChoiceOption[] = ROOM_OUTCOMES.map((o) => ({ id: o, labelKey: k(`opt.room.${o}`) }));
    return {
      ...choiceQuestion({
        id,
        family: 'roomPlacement',
        difficulty,
        promptKey: k('prompt.room'),
        noteKey: difficulty === 'advanced' ? k('note.roomVolume') : undefined,
        options,
        correctId: outcome,
        columns: 1,
        explain: () => ({ messageKey: k(`fb.room.${outcome}`), messageParams: { w: scenario.room.w, d: scenario.room.d, h: scenario.room.h } }),
        answerText: outcome,
      }),
      room: scenario,
    };
  },
};

export const DIMENSION_FAMILIES: Geo4Family[] = [equalEdges, transferLength, enoughData, stacking, panelsToDims, estimateDims, roomPlacement];
