/**
 * The architect challenge: place rectangular rooms on a bounded grid. Challenges are generated from
 * a known feasible partition (or hand-built and proven feasible by the exhaustive solver in the
 * tests), and the answer is judged by the CONSTRAINTS, so every arrangement that satisfies them is accepted.
 */
import type { Evaluation, Geo4Difficulty, Geo4Family, Geo4Question, Mark, RectSlot } from '../../question';
import {
  GRAND_PLAN,
  GRAND_WITNESS,
  decodePlan,
  encodePlan,
  generateChallenge,
  validatePlan,
  type ChallengeSpec,
  type ChallengeTier,
  type Rect,
  type RoomIssue,
  type RoomSpec,
} from '../../../geometry/grid';
import { k, rectsQuestion, unitText } from './common';

const nameKey = (room: RoomSpec): string => k(`rooms.${room.name}`);

export function slotsOf(spec: ChallengeSpec): RectSlot[] {
  return spec.rooms.map((room) => {
    const rules: NonNullable<RectSlot['rules']> = [];
    if (room.area !== undefined) rules.push({ key: k('rule.area'), params: { n: room.area, unit: unitText('m2') } });
    if (room.square) rules.push({ key: k('rule.square') });
    if (room.side !== undefined) rules.push({ key: k('rule.side'), params: { n: room.side } });
    if (room.equalTo !== undefined) {
      const other = spec.rooms.find((o) => o.id === room.equalTo)!;
      rules.push({ key: k('rule.equal'), params: { other: `i18n:${nameKey(other)}` } });
    }
    return { id: room.id, nameKey: nameKey(room), rules };
  });
}

const ISSUE_ORDER: RoomIssue[] = ['outside', 'onLocked', 'area', 'notSquare', 'side', 'notEqual', 'overlap'];

/** Judges a plan against the constraints and explains the first problem in plain words. */
export function planEvaluator(spec: ChallengeSpec) {
  const ids = spec.rooms.map((r) => r.id);
  return (value: string): Evaluation => {
    const plan = decodePlan(value, ids);
    const report = validatePlan(spec, plan);
    const marks: Record<string, Mark> = {};
    for (const room of spec.rooms) if (plan[room.id]) marks[room.id] = report.issues[room.id] ? 'wrong' : 'correct';
    if (report.ok) return { correct: true, messageKey: k('fb.plan.ok'), messageParams: { n: spec.rooms.length, area: report.placedArea }, marks };
    const missing = spec.rooms.filter((room) => report.issues[room.id]?.includes('missing'));
    if (missing.length === spec.rooms.length) return { correct: false, messageKey: k('fb.plan.none'), messageParams: { n: spec.rooms.length } };
    for (const issue of ISSUE_ORDER) {
      const room = spec.rooms.find((r) => report.issues[r.id]?.includes(issue));
      if (!room) continue;
      const rect = plan[room.id];
      const other = issue === 'notEqual' ? spec.rooms.find((o) => o.id === room.equalTo) : undefined;
      return {
        correct: false,
        messageKey: k(`fb.plan.${issue}`),
        messageParams: {
          room: `i18n:${nameKey(room)}`,
          want: room.area ?? room.side ?? 0,
          got: rect ? rect.w * rect.h : 0,
          w: rect?.w ?? 0,
          h: rect?.h ?? 0,
          other: other ? `i18n:${nameKey(other)}` : '',
          unit: unitText('m2'),
        },
        marks,
      };
    }
    if (missing.length > 0) return { correct: false, messageKey: k('fb.plan.missing'), messageParams: { n: missing.length }, marks };
    return { correct: false, messageKey: k('fb.plan.uncovered'), messageParams: { n: report.uncovered.length }, marks };
  };
}

function planQuestion(args: { id: string; family: string; difficulty: Geo4Difficulty; spec: ChallengeSpec; witness: Record<string, Rect>; promptKey: string }): Geo4Question {
  const { spec } = args;
  const total = spec.grid.cols * spec.grid.rows - spec.locked.length;
  return rectsQuestion({
    id: args.id,
    family: args.family,
    difficulty: args.difficulty,
    promptKey: args.promptKey,
    promptParams: { cols: spec.grid.cols, rows: spec.grid.rows, total, unit: unitText('m2') },
    noteKey: spec.locked.length > 0 ? k('note.planLocked') : k('note.plan'),
    response: { type: 'rects', cols: spec.grid.cols, rows: spec.grid.rows, locked: spec.locked, slots: slotsOf(spec), unit: unitText('m2') },
    evaluate: planEvaluator(spec),
    solution: encodePlan(args.witness),
    answerText: String(spec.rooms.length),
  });
}

const TIER_OF: Record<Geo4Difficulty, ChallengeTier> = { basic: 'basic', intermediate: 'intermediate', advanced: 'advanced' };

const roomPlan: Geo4Family = {
  family: 'roomPlan',
  skill: 'Architect challenge: assign rectangular rooms on a bounded grid by area and shape rules, with no overlap and the whole floor used (simple plans first).',
  difficulties: ['basic', 'intermediate', 'advanced'],
  response: 'rects',
  make: ({ random: r, id, difficulty }): Geo4Question => {
    const { spec, witness } = generateChallenge(r, TIER_OF[difficulty]);
    return planQuestion({ id, family: 'roomPlan', difficulty, spec, witness, promptKey: k('q.plan') });
  },
};

const grandPlan: Geo4Family = {
  family: 'grandPlan',
  skill: 'The 18 x 10 architect plan: hall 60, square cinema 36, library 40, services 12, and the remaining 32 squares as two equal square studios.',
  difficulties: ['advanced'],
  response: 'rects',
  make: ({ id, difficulty }): Geo4Question => planQuestion({ id, family: 'grandPlan', difficulty, spec: GRAND_PLAN, witness: GRAND_WITNESS, promptKey: k('q.grandPlan') }),
};

export const ROOM_FAMILIES: Geo4Family[] = [roomPlan, grandPlan];
