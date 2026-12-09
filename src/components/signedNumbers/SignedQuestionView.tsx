import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MathExpr } from './MathExpr';
import { NumberEntry } from './NumberEntry';
import { SignedLine } from './SignedLine';
import { ExprView } from './ExprView';
import { StoryLedgerTable } from './StoryLedgerTable';
import { OpenResponse, PickOpResponse, SolveResponse, TypedExprResponse } from './MulDivResponses';
import { AlgExprResponse, AlgFigureView } from './AlgebraResponses';
import { MultiResponse, PointsResponse } from './PlaneResponses';
import { PlaneView } from './PlaneView';
import { AngleView } from './AngleView';
import { PolyView } from './PolyView';
import { SolidView } from './SolidView';
import { BankResponse, BuildResponse, CellsResponse, Counters, ExpressionResponse, SignsResponse } from './OperationResponses';
import {
  formatRational,
  parseRational,
  rat,
  toNumber,
  type NumberStyle,
  type Rational,
} from '../../signedNumbers/rational';
import { display, superscripts } from '../../signedNumbers/exprTree';
import { ptText } from '../../signedNumbers/plane/planeModel';
import { intervalCount } from '../../signedNumbers/numberLineModel';
import {
  NO_SOLUTION,
  encodeOrder,
  encodeSet,
  encodeTable,
  findMisconception,
  rowSolutions,
  type ChoiceOption,
  type ResponseSpec,
  type SignedQuestion,
  type TableAnswerRow,
  type TableColumn,
} from '../../signedNumbers/question';
import type { TrainingQuestionRenderProps } from '../../training/components/TrainingPlayScreen';
import { isolateRuns } from './isolateRuns';
import './SignedQuestionView.css';

const LRI = '⁦';
const PDI = '⁩';

/** Wraps interpolated maths in a left-to-right isolate so a `-3` can never be bidi-reordered inside a Hebrew sentence. */
function isolate(values: Record<string, string | number> | undefined): Record<string, string> {
  // A hyphen in front of a number is printed as a real minus sign, as everywhere else in the app.
  return Object.fromEntries(Object.entries(values ?? {}).map(([key, value]) => [key, `${LRI}${String(value).replace(/(^|[^\p{L}\p{N}])-(?=\d)/gu, '$1−')}${PDI}`]));
}

/** Phrases a prompt embeds (`{{phrase}}`), each translated with its own maths isolated. */
function resolveRefs(refs: SignedQuestion['promptRefs'], t: (key: string, values?: Record<string, string>) => string): Record<string, string> {
  return Object.fromEntries(Object.entries(refs ?? {}).map(([name, ref]) => [name, t(ref.key, isolate(ref.values))]));
}

/** The text of `value` in a given style, or the raw text when it is not a number. */
const show = (value: Rational, style: NumberStyle) => formatRational(value, style);

export function SignedQuestionView({
  question: trainingQuestion,
  phase,
  lastAnswer,
  submit,
}: TrainingQuestionRenderProps<SignedQuestion>) {
  const question = trainingQuestion.payload!;
  const { t } = useTranslation();
  const answered = phase === 'feedback' || phase === 'retry';
  const wrong = answered && lastAnswer !== null && !lastAnswer.isCorrect;
  const right = answered && lastAnswer?.isCorrect === true;
  const locked = phase === 'feedback';
  const misconception = wrong && lastAnswer ? findMisconception(question, lastAnswer.value) : null;

  return (
    <section className="sn-scene" data-family={question.family} data-unit={question.unit} data-testid="sn-scene">
      <p className="sn-prompt" data-testid="sn-prompt">
        {superscripts(isolateRuns(question.promptKey, t(question.promptKey, { ...isolate(question.promptValues), ...resolveRefs(question.promptRefs, t) })))}
      </p>
      {question.figure && <AlgFigureView figure={question.figure} />}
      {question.plane && !(question.response.type === 'points' && question.response.tap) && <PlaneView figure={question.plane} revealed={answered} />}
      {question.angle && <AngleView figure={question.angle} revealed={answered} />}
      {question.poly && <PolyView figure={question.poly} revealed={answered} />}
      {question.solid && <SolidView figure={question.solid} revealed={answered} />}
      <QuestionExpression question={question} />
      {question.ledger && <StoryLedgerTable ledger={question.ledger} />}

      {question.counters && <Counters {...question.counters} />}

      <ResponseArea
        // A new question is a fresh component, so typed text and placed points never leak across questions.
        key={question.id}
        question={question}
        answered={answered}
        right={right}
        locked={locked}
        lastValue={lastAnswer?.value ?? null}
        submit={submit}
      />

      <div className="sn-feedback-slot" role="status" aria-live="polite">
        {answered && lastAnswer && (
          <div className={`sn-feedback ${right ? 'is-correct' : 'is-wrong'}`} data-testid="sn-feedback">
            <p className="sn-feedback-title">{t(right ? 'signedFoundation.common.correct' : 'signedFoundation.common.notQuite')}</p>
            {misconception && <p className="sn-feedback-misconception">{superscripts(isolateRuns(misconception.key, t(misconception.key, isolate(misconception.values))))}</p>}
            <p className="sn-feedback-explain">{superscripts(isolateRuns(question.explanationKey, t(question.explanationKey, isolate(question.explanationValues))))}</p>
            {question.steps && question.steps.length > 0 && (
              <ul className="sn-steps">
                {question.steps.map((step, index) => (
                  <li key={index}>
                    <MathExpr>{step}</MathExpr>
                  </li>
                ))}
              </ul>
            )}
            {wrong && (
              <p className="sn-feedback-answer">
                {t(
                  question.response.type === 'algExpr' || (question.response.type === 'points' && question.response.mode !== 'set' && question.response.rule?.kind !== 'is')
                    ? 'algebraUnit.common.oneAnswer'
                    : 'signedFoundation.common.answerIs',
                )}{' '}
                <AnswerText question={question} />
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** The maths under the prompt: a drawn tree (fraction bars, brackets), several lines, or one expression. */
function QuestionExpression({ question }: { question: SignedQuestion }) {
  const type = question.response.type;
  // The interactive responses draw the expression themselves, so it can be tapped.
  if (type === 'solve' || type === 'pickOp') return null;
  if (question.tree) {
    return (
      <div className="sn-tree" data-testid="sn-tree">
        <ExprView node={question.tree} size="lg" />
      </div>
    );
  }
  if (!question.expression) return null;
  const lines = question.expression.split('\n');
  if (lines.length > 1) {
    return (
      <div className="sn-lines" data-testid="sn-lines">
        {lines.map((line, index) => (
          <MathExpr key={index} className="sn-line" size="lg">
            {line}
          </MathExpr>
        ))}
      </div>
    );
  }
  return (
    <MathExpr className={`sn-expression${question.expression.length > 16 ? ' is-long' : ''}`} size="lg">
      {question.expression}
    </MathExpr>
  );
}

/** The correct answer, in words where it is a word ("No such number", "True") and as maths otherwise. */
function AnswerText({ question }: { question: SignedQuestion }) {
  const { t } = useTranslation();
  const { response } = question;
  if (response.type === 'choice') {
    const option = response.options.find((candidate) => candidate.id === response.correctIds[0]);
    if (option?.labelKey) return <>{superscripts(isolateRuns(option.labelKey, t(option.labelKey, isolate(option.labelValues))))}</>;
    if (option?.tree) return <ExprView node={option.tree} size="md" />;
  }
  if (response.type === 'multi') {
    const right = response.options.filter((candidate) => response.correctIds.includes(candidate.id));
    return (
      <>
        {right.map((option, index) => (
          <span key={option.id}>
            {index > 0 && '; '}
            {option.labelKey ? superscripts(isolateRuns(option.labelKey, t(option.labelKey, isolate(option.labelValues)))) : <MathExpr>{option.label ?? option.id}</MathExpr>}
          </span>
        ))}
      </>
    );
  }
  if (response.type === 'points' && response.mode === 'set') return <MathExpr>{display(response.example.map(ptText).join('  '))}</MathExpr>;
  if (response.type === 'points') return <MathExpr>{display(question.answerText)}</MathExpr>;
  if (response.type === 'set' && response.solutions.length === 0) return <>{t('signedFoundation.common.noSolution')}</>;
  if (question.answerText === 'undefined') return <>{t('signedFoundation.signedMulDiv.undefinedWord')}</>;
  return <MathExpr>{question.answerText}</MathExpr>;
}

interface ResponseAreaProps {
  question: SignedQuestion;
  answered: boolean;
  right: boolean;
  locked: boolean;
  lastValue: string | null;
  submit: (answer: string) => void;
}

function ResponseArea(props: ResponseAreaProps) {
  const { question } = props;
  const spec = question.response;
  switch (spec.type) {
    case 'choice':
      return <ChoiceResponse {...props} spec={spec} />;
    case 'pickPoint':
      return <PickPointResponse {...props} spec={spec} />;
    case 'numeric':
      return <NumericResponse {...props} spec={spec} />;
    case 'set':
      return <SetResponse {...props} spec={spec} />;
    case 'pair':
      return <PairResponse {...props} spec={spec} />;
    case 'place':
      return <PlaceResponse {...props} spec={spec} />;
    case 'order':
      return <OrderResponse {...props} spec={spec} />;
    case 'table':
      return <TableResponse {...props} spec={spec} />;
    case 'signs':
      return <SignsResponse {...props} spec={spec} />;
    case 'expression':
      return <ExpressionResponse {...props} spec={spec} />;
    case 'build':
      return <BuildResponse {...props} spec={spec} />;
    case 'cells':
      return <CellsResponse {...props} spec={spec} />;
    case 'bank':
      return <BankResponse {...props} spec={spec} />;
    case 'pickOp':
      return <PickOpResponse {...props} spec={spec} />;
    case 'solve':
      return <SolveResponse {...props} spec={spec} />;
    case 'open':
      return <OpenResponse {...props} spec={spec} />;
    case 'typedExpr':
      return <TypedExprResponse {...props} spec={spec} />;
    case 'algExpr':
      return <AlgExprResponse {...props} spec={spec} />;
    case 'points':
      return <PointsResponse {...props} spec={spec} />;
    case 'multi':
      return <MultiResponse {...props} spec={spec} />;
  }
}

type Props<T extends ResponseSpec['type']> = ResponseAreaProps & { spec: Extract<ResponseSpec, { type: T }> };

function Line({ question, answered, ...rest }: { question: SignedQuestion; answered: boolean } & Partial<React.ComponentProps<typeof SignedLine>>) {
  const { t } = useTranslation();
  if (!question.line) return null;
  return <SignedLine line={question.line} revealed={answered} ariaLabel={t('signedFoundation.common.lineLabel')} {...rest} />;
}

// --- choice ----------------------------------------------------------------

function optionLabel(option: ChoiceOption, t: (key: string, values?: Record<string, string>) => string) {
  if (option.tree) return <ExprView node={option.tree} size="md" />;
  return option.labelKey ? superscripts(isolateRuns(option.labelKey, t(option.labelKey, isolate(option.labelValues)))) : <MathExpr>{option.label ?? option.id}</MathExpr>;
}

function ChoiceResponse({ question, spec, answered, locked, lastValue, submit }: Props<'choice'>) {
  const { t } = useTranslation();
  return (
    <>
      <Line question={question} answered={answered} />
      <div className="sn-options" role="group" aria-label={t('signedFoundation.common.choices')}>
        {spec.options.map((option) => {
          const isCorrect = spec.correctIds.includes(option.id);
          const state = answered && isCorrect ? ' is-correct' : answered && lastValue === option.id ? ' is-wrong' : '';
          return (
            <button
              key={option.id}
              type="button"
              className={`sn-option${state}`}
              data-testid={`sn-option-${option.id}`}
              aria-pressed={lastValue === option.id}
              disabled={locked}
              onClick={() => submit(option.id)}
            >
              {optionLabel(option, t)}
            </button>
          );
        })}
      </div>
    </>
  );
}

// --- pick a point on the line -----------------------------------------------

function PickPointResponse({ question, spec, answered, locked, lastValue, submit }: Props<'pickPoint'>) {
  if (!question.line) return null;
  return (
    <SignedLine
      line={question.line}
      revealed={answered}
      selectable
      selectedId={lastValue}
      correctIds={spec.correctIds}
      locked={locked}
      onSelect={submit}
    />
  );
}

// --- one number ---------------------------------------------------------------

function CheckButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className="sn-check" data-testid="sn-check" disabled={disabled} onClick={onClick}>
      {t('signedFoundation.common.check')}
    </button>
  );
}

function NumericResponse({ question, answered, right, locked, submit }: Props<'numeric'>) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const valid = parseRational(text) !== null;
  const send = () => valid && !locked && submit(text.trim());
  return (
    <>
      <Line question={question} answered={answered} />
      <div className={`sn-entry-row${answered ? (right ? ' is-correct' : ' is-wrong') : ''}`}>
        <NumberEntry value={text} onChange={setText} onSubmit={send} disabled={locked} label={t('signedFoundation.common.enterNumber')} />
        <CheckButton disabled={!valid || locked} onClick={send} />
      </div>
      <p className="sn-hint">{t('signedFoundation.common.typeNumber')}</p>
    </>
  );
}

// --- several numbers (all solutions, or none) ---------------------------------------

function SetResponse({ question, spec, answered, right, locked, submit }: Props<'set'>) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [values, setValues] = useState<Rational[]>([]);
  const [none, setNone] = useState(false);
  const typed = parseRational(text);

  function add() {
    if (!typed) return;
    setNone(false);
    setValues((current) => (current.some((value) => value.n === typed.n && value.d === typed.d) ? current : [...current, typed]));
    setText('');
  }
  const canCheck = none || values.length > 0 || typed !== null;
  function send() {
    if (locked) return;
    const all = typed && !values.some((value) => value.n === typed.n && value.d === typed.d) ? [...values, typed] : values;
    submit(none ? NO_SOLUTION : encodeSet(all, spec.style));
  }

  return (
    <>
      <Line question={question} answered={answered} />
      <div className={`sn-set${answered ? (right ? ' is-correct' : ' is-wrong') : ''}`}>
        <div className="sn-entry-row">
          <NumberEntry value={text} onChange={setText} onSubmit={add} disabled={locked || none} label={t('signedFoundation.common.enterNumber')} />
          <button type="button" className="sn-add" data-testid="sn-add" onClick={add} disabled={!typed || locked || none}>
            {t('signedFoundation.common.addAnswer')}
          </button>
        </div>
        <ul className="sn-chips" aria-label={t('signedFoundation.common.yourAnswers')}>
          {values.map((value) => (
            <li key={show(value, spec.style)}>
              <button
                type="button"
                className="sn-chip"
                disabled={locked}
                aria-label={t('signedFoundation.common.removeAnswer', { value: show(value, spec.style) })}
                onClick={() => setValues((current) => current.filter((candidate) => candidate !== value))}
              >
                <MathExpr>{show(value, spec.style)}</MathExpr> <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className={`sn-none${none ? ' is-on' : ''}`}
          data-testid="sn-none"
          aria-pressed={none}
          disabled={locked}
          onClick={() => {
            setNone((current) => !current);
            setValues([]);
            setText('');
          }}
        >
          {t('signedFoundation.common.noSolution')}
        </button>
        <CheckButton disabled={!canCheck || locked} onClick={send} />
      </div>
    </>
  );
}

// --- a pair of numbers --------------------------------------------------------------

function PairResponse({ question, answered, right, locked, submit }: Props<'pair'>) {
  const { t } = useTranslation();
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const valid = parseRational(first) !== null && parseRational(second) !== null;
  const send = () => valid && !locked && submit(JSON.stringify([first.trim(), second.trim()]));
  return (
    <>
      <Line question={question} answered={answered} />
      <div className={`sn-pair${answered ? (right ? ' is-correct' : ' is-wrong') : ''}`}>
        <NumberEntry value={first} onChange={setFirst} disabled={locked} label={t('signedFoundation.common.firstNumber')} testId="sn-entry-a" />
        <NumberEntry value={second} onChange={setSecond} onSubmit={send} disabled={locked} label={t('signedFoundation.common.secondNumber')} testId="sn-entry-b" />
      </div>
      <CheckButton disabled={!valid || locked} onClick={send} />
    </>
  );
}

// --- place a point (tap the line or drag the dot) ---------------------------------------

function PlaceResponse({ question, spec, answered, right, locked, submit }: Props<'place'>) {
  const { t } = useTranslation();
  const line = question.line!;
  const [index, setIndex] = useState<number | null>(null);
  const steps = useMemo(() => {
    const whole = intervalCount(line.scale) ?? 1;
    // How many snap intervals fit in one tick interval (1 = snap to ticks, 2 = halves).
    const perTick = Math.max(1, Math.round(toNumber(line.scale.step) / toNumber(spec.snap)));
    return whole * perTick;
  }, [line.scale, spec.snap]);

  /** Exact value of snap position `position`: min + position × snap, in rationals (no float drift). */
  const valueAt = (position: number): Rational =>
    rat(
      line.scale.min.n * spec.snap.d + position * spec.snap.n * line.scale.min.d,
      line.scale.min.d * spec.snap.d,
    );

  const chosen = index === null ? null : valueAt(index);
  const send = () => chosen && !locked && submit(formatRational(chosen, spec.style));
  const state: 'idle' | 'correct' | 'incorrect' = !answered ? 'idle' : right ? 'correct' : 'incorrect';

  return (
    <>
      <p className="sn-hint">{t('signedFoundation.common.tapLine')}</p>
      <SignedLine
        line={line}
        revealed={answered}
        placement={{
          steps,
          index,
          onChange: (next) => {
            if (!locked) setIndex(next);
          },
          locked,
          state,
          label: chosen ? show(chosen, spec.style) : undefined,
          ariaLabel: t('signedFoundation.common.placeLabel'),
          valueText: (position) => show(valueAt(position), spec.style),
        }}
      />
      <CheckButton disabled={chosen === null || locked} onClick={send} />
    </>
  );
}

// --- put numbers in order ------------------------------------------------------------------

function OrderResponse({ question, spec, answered, right, locked, submit }: Props<'order'>) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string[]>([]);
  const remaining = spec.items.filter((item) => !picked.includes(item.id));
  const complete = picked.length === spec.items.length;
  const labelOf = (id: string) => spec.items.find((item) => item.id === id)?.label ?? id;
  const send = () => complete && !locked && submit(encodeOrder(picked));
  const ends = spec.direction === 'asc' ? ['smallest', 'largest'] : ['largest', 'smallest'];

  return (
    <>
      <Line question={question} answered={answered} />
      <p className="sn-hint">{t('signedFoundation.common.order.pick')}</p>
      <ol className={`sn-slots${answered ? (right ? ' is-correct' : ' is-wrong') : ''}`} data-testid="sn-slots">
        {spec.items.map((_item, position) => {
          const id = picked[position];
          return (
            <li key={position} className={`sn-slot${id ? ' is-filled' : ''}`}>
              {id ? (
                <MathExpr>{labelOf(id)}</MathExpr>
              ) : (
                <span className="sn-slot-empty" aria-label={t('signedFoundation.common.order.slot', { position: position + 1 })}>
                  {position + 1}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p className="sn-order-ends" aria-hidden="true">
        <span>{t(`signedFoundation.common.order.${ends[0]}`)}</span>
        <span>{t(`signedFoundation.common.order.${ends[1]}`)}</span>
      </p>
      <div className="sn-tiles">
        {remaining.map((item) => (
          <button
            key={item.id}
            type="button"
            className="sn-tile"
            data-testid={`sn-tile-${item.id}`}
            disabled={locked}
            onClick={() => setPicked((current) => [...current, item.id])}
          >
            <MathExpr>{item.label}</MathExpr>
          </button>
        ))}
      </div>
      <div className="sn-actions">
        <button type="button" className="sn-secondary" disabled={picked.length === 0 || locked} onClick={() => setPicked((current) => current.slice(0, -1))}>
          {t('signedFoundation.common.order.undo')}
        </button>
        <CheckButton disabled={!complete || locked} onClick={send} />
      </div>
    </>
  );
}

// --- complete a table -------------------------------------------------------------------------

const COLUMNS: TableColumn[] = ['number', 'opposite', 'abs'];

function TableResponse({ question, spec, answered, right, locked, submit }: Props<'table'>) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<TableAnswerRow[]>(() => spec.rows.map(() => ({ cells: {} })));

  const rowComplete = (rowIndex: number) => {
    const row = rows[rowIndex];
    if (row.none) return true;
    return COLUMNS.every((column) => {
      const given = spec.rows[rowIndex].given[column];
      return given !== undefined || parseRational(row.cells[column] ?? '') !== null;
    });
  };
  const complete = spec.rows.every((_, index) => rowComplete(index));
  const send = () => complete && !locked && submit(encodeTable(rows));
  const update = (rowIndex: number, patch: (row: TableAnswerRow) => TableAnswerRow) =>
    setRows((current) => current.map((row, index) => (index === rowIndex ? patch(row) : row)));

  return (
    <>
      <Line question={question} answered={answered} />
      <div className="sn-table-wrap">
        <table className={`sn-table${answered ? (right ? ' is-correct' : ' is-wrong') : ''}`} data-testid="sn-table">
          <thead>
            <tr>
              {COLUMNS.map((column) => (
                <th key={column} scope="col">
                  {t(`signedFoundation.common.table.${column}`)}
                </th>
              ))}
              <th scope="col" className="sn-table-none-head">
                {t('signedFoundation.common.table.noneRow')}
              </th>
            </tr>
          </thead>
          <tbody>
            {spec.rows.map((rowSpec, rowIndex) => {
              const row = rows[rowIndex];
              const impossible = rowSolutions(rowSpec.given).length === 0;
              return (
                <tr key={rowIndex} data-impossible={answered && impossible ? 'true' : undefined}>
                  {COLUMNS.map((column) => {
                    const given = rowSpec.given[column];
                    return (
                      <td key={column}>
                        {given !== undefined ? (
                          <MathExpr>{show(given, spec.style)}</MathExpr>
                        ) : (
                          <input
                            className="sn-cell"
                            data-testid={`sn-cell-${rowIndex}-${column}`}
                            type="text"
                            inputMode="decimal"
                            dir="ltr"
                            autoComplete="off"
                            spellCheck={false}
                            disabled={locked || row.none}
                            value={row.cells[column] ?? ''}
                            aria-label={`${t(`signedFoundation.common.table.${column}`)} ${rowIndex + 1}`}
                            placeholder="?"
                            onChange={(event) => update(rowIndex, (current) => ({ ...current, cells: { ...current.cells, [column]: event.target.value } }))}
                          />
                        )}
                      </td>
                    );
                  })}
                  <td>
                    <input
                      type="checkbox"
                      className="sn-none-box"
                      data-testid={`sn-none-${rowIndex}`}
                      checked={Boolean(row.none)}
                      disabled={locked}
                      aria-label={`${t('signedFoundation.common.table.noneRow')} ${rowIndex + 1}`}
                      onChange={(event) => update(rowIndex, (current) => ({ ...current, none: event.target.checked, cells: event.target.checked ? {} : current.cells }))}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <CheckButton disabled={!complete || locked} onClick={send} />
    </>
  );
}

