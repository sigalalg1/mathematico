import type { FinishOutcome, RunningHandles } from './bridge';
import { ADD_TOKENS_AMOUNT, SET_BALANCE_AMOUNTS, addTokens, dailyCap, hasFoxBackup, resetDailyCap, resetFoxState, setBalance, undoFoxChange, unlockAllItems } from './foxAdapter';

/**
 * The test-mode actions, in ONE list. Each is { id, labelKey, available(), run() }; the panel renders whatever
 * is in `TEST_ACTIONS` and nothing else, so adding an action means adding one entry here.
 *
 * Rules every action follows: it changes only LOCAL state of the current profile/tab, never calls a server
 * write API itself, is idempotent (a second run changes nothing and says so) and is reversible where it can be.
 *
 * Token actions live in `TOKEN_ACTIONS`; to add another, add one entry there (and its texts to the testMode fragment).
 */

export type TestActionGroup = 'exam' | 'practice' | 'fox' | 'info' | 'tokens';

export interface TestActionContext {
  /** The wardrobe scope of the current profile (see foxScopeOf). */
  scope: string;
  /** True for the device's guest profile; fox actions are limited to it so nothing is synced to an account. */
  isGuest: boolean;
  running: RunningHandles;
}

export interface TestActionResult {
  ok: boolean;
  /** i18n key under `testMode.result` with its values. */
  messageKey: string;
  values?: Record<string, string | number>;
}

export interface TestAction {
  id: string;
  group: TestActionGroup;
  /** i18n key of the button text. */
  labelKey: string;
  available: (ctx: TestActionContext) => boolean;
  run: (ctx: TestActionContext) => TestActionResult;
}

const examFinish = (id: string, outcome: FinishOutcome, labelKey: string): TestAction => ({
  id,
  group: 'exam',
  labelKey,
  available: (ctx) => ctx.running.exam !== null,
  run: (ctx) => {
    const handle = ctx.running.exam;
    if (!handle) return { ok: false, messageKey: 'testMode.result.noExam' };
    const report = handle.finish(outcome);
    return { ok: true, messageKey: 'testMode.result.examFinished', values: { filled: report.filled, total: report.total } };
  },
});

const practiceFinish = (id: string, outcome: Exclude<FinishOutcome, 'allSkipped'>, labelKey: string): TestAction => ({
  id,
  group: 'practice',
  labelKey,
  available: (ctx) => ctx.running.practice !== null,
  run: (ctx) => {
    const handle = ctx.running.practice;
    if (!handle) return { ok: false, messageKey: 'testMode.result.noPractice' };
    const report = handle.finish(outcome);
    return { ok: true, messageKey: 'testMode.result.practiceFinished', values: { filled: report.filled, total: report.total } };
  },
});

const EXAM_ACTIONS: TestAction[] = [
  examFinish('exam-finish-correct', 'allCorrect', 'testMode.actions.examCorrect'),
  examFinish('exam-finish-some-wrong', 'someWrong', 'testMode.actions.examSomeWrong'),
  examFinish('exam-finish-skipped', 'allSkipped', 'testMode.actions.examSkipped'),
];

const PRACTICE_ACTIONS: TestAction[] = [
  practiceFinish('practice-finish-correct', 'allCorrect', 'testMode.actions.practiceCorrect'),
  practiceFinish('practice-finish-some-wrong', 'someWrong', 'testMode.actions.practiceSomeWrong'),
];

const FOX_ACTIONS: TestAction[] = [
  {
    id: 'fox-unlock-all',
    group: 'fox',
    labelKey: 'testMode.actions.foxUnlockAll',
    available: (ctx) => ctx.isGuest,
    run: (ctx) => {
      const opened = unlockAllItems(ctx.scope);
      return opened === 0 ? { ok: true, messageKey: 'testMode.result.foxAlreadyOpen' } : { ok: true, messageKey: 'testMode.result.foxUnlocked', values: { count: opened } };
    },
  },
  {
    id: 'fox-reset',
    group: 'fox',
    labelKey: 'testMode.actions.foxReset',
    available: (ctx) => ctx.isGuest,
    run: (ctx) => (resetFoxState(ctx.scope) ? { ok: true, messageKey: 'testMode.result.foxReset' } : { ok: true, messageKey: 'testMode.result.foxAlreadyEmpty' }),
  },
  {
    id: 'fox-undo',
    group: 'fox',
    labelKey: 'testMode.actions.foxUndo',
    available: (ctx) => ctx.isGuest && hasFoxBackup(ctx.scope),
    run: (ctx) => (undoFoxChange(ctx.scope) ? { ok: true, messageKey: 'testMode.result.foxUndone' } : { ok: false, messageKey: 'testMode.result.nothingToUndo' }),
  },
];

/** Tokens (#146). Local profile only; guest profile only, like the other fox actions. */
const TOKEN_ACTIONS: TestAction[] = [
  {
    id: 'tokens-add-100',
    group: 'tokens',
    labelKey: 'testMode.actions.tokensAdd',
    available: (ctx) => ctx.isGuest,
    run: (ctx) => ({ ok: true, messageKey: 'testMode.result.tokensAdded', values: { amount: ADD_TOKENS_AMOUNT, balance: addTokens(ctx.scope, ADD_TOKENS_AMOUNT) } }),
  },
  ...SET_BALANCE_AMOUNTS.map(
    (amount): TestAction => ({
      id: `tokens-set-${amount}`,
      group: 'tokens',
      labelKey: `testMode.actions.tokensSet${amount}`,
      available: (ctx) => ctx.isGuest,
      run: (ctx) =>
        setBalance(ctx.scope, amount)
          ? { ok: true, messageKey: 'testMode.result.tokensSet', values: { balance: amount } }
          : { ok: true, messageKey: 'testMode.result.tokensAlreadySet', values: { balance: amount } },
    }),
  ),
  {
    id: 'tokens-reset-daily-cap',
    group: 'tokens',
    labelKey: 'testMode.actions.tokensResetCap',
    available: (ctx) => ctx.isGuest,
    run: (ctx) => (resetDailyCap(ctx.scope) ? { ok: true, messageKey: 'testMode.result.capReset', values: { cap: dailyCap() } } : { ok: true, messageKey: 'testMode.result.capAlready' }),
  },
];

const INFO_ACTIONS: TestAction[] = [
  {
    id: 'info-build',
    group: 'info',
    labelKey: 'testMode.actions.buildInfo',
    available: () => true,
    run: () => ({ ok: true, messageKey: 'testMode.result.buildInfo', values: buildInfo() }),
  },
];

export const TEST_ACTIONS: readonly TestAction[] = [...EXAM_ACTIONS, ...PRACTICE_ACTIONS, ...FOX_ACTIONS, ...TOKEN_ACTIONS, ...INFO_ACTIONS];

export const TEST_ACTION_GROUPS: readonly TestActionGroup[] = ['exam', 'practice', 'fox', 'tokens', 'info'];

/** Version identifiers: the band, the build mode and the hashed entry script (changes with every build). */
export function buildInfo(): { band: string; mode: string; env: string; entry: string } {
  const script = typeof document === 'undefined' ? null : document.querySelector<HTMLScriptElement>('script[type="module"][src]');
  const entry = script?.getAttribute('src')?.split('/').pop() ?? '-';
  return {
    band: String(import.meta.env.VITE_BAND ?? 'all'),
    mode: String(import.meta.env.MODE),
    env: String(import.meta.env.VITE_APP_ENV ?? '-'),
    entry,
  };
}
