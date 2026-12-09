import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExprView } from './ExprView';
import { MathExpr } from './MathExpr';
import { NumberEntry } from './NumberEntry';
import { formatRational, parseRational, type NumberStyle } from '../../signedNumbers/rational';
import { display, getAt, isUndefined, toText, type Node, type Path } from '../../signedNumbers/exprTree';
import {
  UNDEFINED_ANSWER,
  applyStep,
  checkStepAnswer,
  describeOperation,
  finalValue,
  hintFor,
  isReady,
  reset,
  startSolver,
  undo,
  whyNotReady,
  type SolverState,
  type StepFeedback,
} from '../../signedNumbers/exprSolver';
import './StepSolver.css';

export interface StepSolverProps {
  tree: Node;
  style: NumberStyle;
  /** Start in step-by-step mode (otherwise in "just the answer" mode). The student can switch. */
  guided: boolean;
  /** Called once with the final answer text (a number, or `undefined`). */
  onFinish: (answer: string) => void;
  /** Answer already given: the solver stops accepting input. */
  locked?: boolean;
  /** Hide the mode switch (used in the lessons, which are always guided). */
  fixedMode?: boolean;
}

type Message = { tone: 'good' | 'bad' | 'info'; key: string; values?: Record<string, string> } | null;

const LRI = '⁦';
const PDI = '⁩';
const ltr = (value: string): string => `${LRI}${value}${PDI}`;
const K = (name: string): string => `signedFoundation.precedence.solver.${name}`;
/** Messages that only powers and roots have live in the powers copy. */
const POWER_FEEDBACK: StepFeedback[] = ['negativeRadicand', 'notExact', 'overflow', 'multipliedInstead', 'rootNotNegative', 'halvedInstead'];
const feedbackKey = (feedback: StepFeedback): string => (POWER_FEEDBACK.includes(feedback) ? `signedFoundation.powers.solver.feedback.${feedback}` : K(`feedback.${feedback}`));
const notReadyKey = (reason: string): string => (reason === 'powerFirst' || reason === 'radicand' ? `signedFoundation.powers.solver.notReady.${reason}` : K(`notReady.${reason}`));

/**
 * The interactive step-by-step evaluator. The student taps the operation that
 * may come next (any legal one — independent brackets can go in either
 * order), types its exact result (or says "undefined"), and only that
 * subexpression is replaced. Every earlier expression stays visible, with
 * undo, reset, two levels of hints and an independent "just the answer" mode.
 */
export function StepSolver({ tree, style, guided, onFinish, locked = false, fixedMode = false }: StepSolverProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'guided' | 'final'>(guided ? 'guided' : 'final');
  const [state, setState] = useState<SolverState>(() => startSolver(tree));
  const [chosen, setChosen] = useState<Path | null>(null);
  const [text, setText] = useState('');
  const [message, setMessage] = useState<Message>(null);
  const [wrongPath, setWrongPath] = useState<Path | null>(null);
  const [hint, setHint] = useState<{ path: Path; level: 1 | 2 } | null>(null);
  const [finalText, setFinalText] = useState('');
  const running = state.outcome === 'running';

  const currentTree = state.current;
  const operation = useMemo(() => (chosen ? describeOperation(currentTree, chosen) : null), [chosen, currentTree]);

  function clearTransient() {
    setWrongPath(null);
    setHint(null);
  }

  function pick(path: Path) {
    if (locked || !running) return;
    clearTransient();
    if (!isReady(state.current, path)) {
      setWrongPath(path);
      setMessage({ tone: 'bad', key: notReadyKey(whyNotReady(state.current, path)) });
      return;
    }
    setChosen(path);
    setText('');
    setMessage({ tone: 'info', key: K('chosen') });
  }

  function nonOperation() {
    if (locked || !running) return;
    setMessage({ tone: 'bad', key: K('notReady.notOperation') });
  }

  function submitStep(answer: string) {
    if (!chosen || locked) return;
    const { feedback, value } = checkStepAnswer(state.current, chosen, answer);
    if (feedback !== 'correct') {
      setMessage({ tone: 'bad', key: feedbackKey(feedback) });
      return;
    }
    const next = applyStep(state, chosen, value);
    setState(next);
    setChosen(null);
    setText('');
    clearTransient();
    if (next.outcome === 'undefined') {
      setMessage({ tone: 'good', key: K('finishedUndefined') });
      onFinish(UNDEFINED_ANSWER);
    } else if (next.outcome === 'value') {
      const result = finalValue(next);
      setMessage({ tone: 'good', key: K('finishedValue') });
      if (result && !isUndefined(result)) onFinish(formatRational(result, style));
    } else {
      setMessage({ tone: 'good', key: K('stepDone') });
    }
  }

  function showHint() {
    if (locked || !running) return;
    const level: 1 | 2 = chosen ? 2 : hint?.level === 1 ? 2 : 1;
    const path = chosen ?? hintFor(state, 1)?.path;
    if (!path) return;
    setHint({ path, level });
    if (level === 1) setMessage({ tone: 'info', key: K('hint.which') });
    else setMessage({ tone: 'info', key: K('hint.compute'), values: { op: ltr(display(toText(getAt(state.current, path)!))) } });
  }

  function doUndo() {
    if (locked) return;
    setState(undo(state));
    setChosen(null);
    clearTransient();
    setMessage({ tone: 'info', key: K('undone') });
  }

  function doReset() {
    if (locked) return;
    setState(reset(state));
    setChosen(null);
    clearTransient();
    setMessage({ tone: 'info', key: K('resetDone') });
  }

  const finalReady = finalText.trim().toLowerCase() === UNDEFINED_ANSWER || parseRational(finalText) !== null;

  return (
    <div className="solver" data-testid="solver" data-mode={mode} data-outcome={state.outcome}>
      {!fixedMode && (
        <div className="solver-modes" role="group" aria-label={t(K('modeLabel'))}>
          {(['guided', 'final'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={`solver-mode${mode === value ? ' is-on' : ''}`}
              data-testid={`solver-mode-${value}`}
              aria-pressed={mode === value}
              disabled={locked || state.history.length > 0}
              onClick={() => setMode(value)}
            >
              {t(K(`mode.${value}`))}
            </button>
          ))}
        </div>
      )}

      {mode === 'guided' ? (
        <>
          <p className="solver-instruction" data-testid="solver-instruction">
            {t(K(chosen ? 'enterInstruction' : running ? 'pickInstruction' : 'doneInstruction'))}
          </p>
          <div className="solver-board" data-testid="solver-expression">
            <ExprView
              node={state.current}
              size="lg"
              onPick={running && !locked ? pick : undefined}
              onNonOperation={running && !locked ? nonOperation : undefined}
              selected={chosen}
              highlight={hint ? [hint.path] : undefined}
              wrong={wrongPath}
              disabled={locked || chosen !== null}
            />
            {state.outcome === 'undefined' && <p className="solver-undefined">{t(K('undefinedBadge'))}</p>}
          </div>

          {chosen && operation && (
            <div className="solver-step" data-testid="solver-step">
              <p className="solver-compute">
                {t(K('compute'))} <MathExpr>{display(toText(getAt(state.current, chosen)!))}</MathExpr>
              </p>
              <div className="solver-entry-row">
                <NumberEntry value={text} onChange={setText} onSubmit={() => parseRational(text) && submitStep(text)} disabled={locked} label={t(K('resultLabel'))} testId="solver-step-input" />
                <button type="button" className="sn-check" data-testid="solver-step-check" disabled={parseRational(text) === null || locked} onClick={() => submitStep(text.trim())}>
                  {t('signedFoundation.common.check')}
                </button>
              </div>
              <div className="solver-entry-row">
                <button type="button" className="solver-undefined-button" data-testid="solver-undefined" disabled={locked} onClick={() => submitStep(UNDEFINED_ANSWER)}>
                  {t(K('sayUndefined'))}
                </button>
                <button type="button" className="sn-secondary" data-testid="solver-cancel" disabled={locked} onClick={() => { setChosen(null); clearTransient(); setMessage(null); }}>
                  {t(K('chooseAnother'))}
                </button>
              </div>
            </div>
          )}

          <div className="solver-tools">
            <button type="button" className="sn-secondary" data-testid="solver-hint" disabled={locked || !running} onClick={showHint}>
              {t(K('hintButton'))}
            </button>
            <button type="button" className="sn-secondary" data-testid="solver-undo" disabled={locked || state.history.length === 0} onClick={doUndo}>
              {t(K('undoButton'))}
            </button>
            <button type="button" className="sn-secondary" data-testid="solver-reset" disabled={locked || state.history.length === 0} onClick={doReset}>
              {t(K('resetButton'))}
            </button>
          </div>

          {message && (
            <p className={`solver-message is-${message.tone}`} data-testid="solver-feedback" role="status">
              {t(message.key, message.values)}
            </p>
          )}

          {state.history.length > 0 && (
            <ol className="solver-history" data-testid="solver-history" aria-label={t(K('historyLabel'))}>
              <li>
                <MathExpr>{display(toText(state.initial))}</MathExpr>
              </li>
              {state.history.map((entry, index) => {
                const after = state.history[index + 1]?.before ?? state.current;
                return (
                  <li key={index}>
                    <span className="solver-history-op">{t(K('historyStep'), { n: index + 1 })}</span>
                    <MathExpr>{isUndefined(entry.value) && index === state.history.length - 1 ? `${display(toText(getAt(entry.before, entry.path)!))} = ${t(K('undefinedWord'))}` : display(toText(after))}</MathExpr>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      ) : (
        <>
          <p className="solver-instruction">{t(K('finalInstruction'))}</p>
          <div className="solver-board" data-testid="solver-expression">
            <ExprView node={tree} size="lg" />
          </div>
          <div className="solver-entry-row">
            <NumberEntry value={finalText} onChange={setFinalText} onSubmit={() => finalReady && !locked && onFinish(finalText.trim())} disabled={locked} label={t('signedFoundation.common.enterNumber')} testId="solver-final-input" />
            <button type="button" className="sn-check" data-testid="sn-check" disabled={!finalReady || locked} onClick={() => onFinish(finalText.trim())}>
              {t('signedFoundation.common.check')}
            </button>
          </div>
          <button type="button" className="solver-undefined-button" data-testid="solver-final-undefined" disabled={locked} onClick={() => onFinish(UNDEFINED_ANSWER)}>
            {t(K('sayUndefined'))}
          </button>
        </>
      )}
    </div>
  );
}

