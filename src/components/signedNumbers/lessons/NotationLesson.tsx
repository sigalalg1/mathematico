import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { MathExpr } from '../MathExpr';
import { abs, eq, formatRational, neg, parseRational, r, type Rational } from '../../../signedNumbers/rational';
import { abbreviate, chainValue, formatAbbreviated, formatOperand, makeChain, resultSign, type ChainTerm, type Sign } from '../../../signedNumbers/expression';
import './NotationLesson.css';

const MINUS = '−';
const signChar = (sign: Sign): string => (sign === '-' ? MINUS : '+');
const operandSign = (operand: Rational): Sign => (operand.n < 0 ? '-' : '+');
const termSign = (term: ChainTerm): Sign => resultSign(term.op, term.operand);
/** The term once its brackets are gone: `-3`, `+5`; the first term has no leading plus. */
const abbreviatedTerm = (term: ChainTerm, index: number): string => {
  const value = abbreviate([term])[0];
  return index === 0 || value.n < 0 ? formatRational(value) : `+${formatRational(value)}`;
};

// Fixed examples: the lesson's own, never generated.
const EXAMPLE_FULL = makeChain([r('-7'), r('-3'), r('5'), r('2')], ['-', '+', '-']); // (-7)-(-3)+(+5)-(+2) -> -7+3+5-2 -> -1
const EXAMPLE_PARTIAL = makeChain([r('4'), r('-6'), r('3'), r('-1')], ['+', '-', '+']); // (+4)+(-6)-(+3)+(-1)
const EXAMPLE_ALONE = makeChain([r('-2'), r('-8'), r('-5'), r('4')], ['-', '+', '-']); // (-2)-(-8)+(-5)-(+4)

// --- one term, with its two signs marked ---------------------------------------------------------------

function TermText({ term, marked }: { term: ChainTerm; marked: boolean }) {
  const text = formatRational(abs(term.operand));
  return (
    <span className="nl-term-text" dir="ltr">
      {term.op !== null && <span className={`nl-sign nl-sign-op${marked ? ' is-marked' : ''}`} data-testid="nl-op-sign">{signChar(term.op)}</span>}
      <span aria-hidden="true">(</span>
      <span className={`nl-sign nl-sign-num${marked ? ' is-marked' : ''}`} data-testid="nl-num-sign">
        {signChar(operandSign(term.operand))}
      </span>
      <span>{text}</span>
      <span aria-hidden="true">)</span>
    </span>
  );
}

interface TermRowProps {
  terms: ChainTerm[];
  selected: number | null;
  done?: (Sign | null)[];
  marks: boolean;
  onSelect: (index: number) => void;
}

function TermRow({ terms, selected, done, marks, onSelect }: TermRowProps) {
  const { t } = useTranslation();
  return (
    <div className="nl-row" role="group" aria-label={t('signedFoundation.lesson.notation.steps.signs.tap')} dir="ltr">
      {terms.map((term, index) => {
        const resolved = done?.[index] != null;
        return (
          <button
            key={index}
            type="button"
            className={`nl-term${selected === index ? ' is-selected' : ''}${resolved ? ' is-done' : ''}`}
            data-testid={`nl-term-${index}`}
            aria-pressed={selected === index}
            disabled={resolved}
            onClick={() => onSelect(index)}
          >
            {resolved ? <span className="nl-term-text">{abbreviatedTerm(terms[index], index)}</span> : <TermText term={term} marked={marks && selected === index} />}
          </button>
        );
      })}
    </div>
  );
}

function Legend() {
  const { t } = useTranslation();
  return (
    <ul className="nl-legend">
      <li>
        <span className="nl-swatch nl-swatch-op" aria-hidden="true" />
        {t('signedFoundation.lesson.notation.legendOp')}
      </li>
      <li>
        <span className="nl-swatch nl-swatch-num" aria-hidden="true" />
        {t('signedFoundation.lesson.notation.legendNum')}
      </li>
    </ul>
  );
}

// --- step 1: the two signs --------------------------------------------------------------------------------------

function SignsExplorer() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<number | null>(null);
  const term = selected === null ? null : EXAMPLE_FULL[selected];
  const base = 'signedFoundation.lesson.notation';
  return (
    <div className="nl-block">
      <p className="nl-text">{t(`${base}.steps.signs.intro`)}</p>
      <TermRow terms={EXAMPLE_FULL} selected={selected} marks onSelect={setSelected} />
      <Legend />
      <p className="nl-text nl-note" data-testid="nl-explain" role="status">
        {term === null
          ? t(`${base}.steps.signs.tap`)
          : term.op === null
            ? t(`${base}.steps.signs.selectedFirst`, { term: formatOperand(term.operand), num: t(`${base}.numName.${term.operand.n < 0 ? 'minus' : 'plus'}`) })
            : t(`${base}.steps.signs.selected`, {
                term: `${term.op}${formatOperand(term.operand)}`,
                op: t(`${base}.opName.${term.op === '-' ? 'minus' : 'plus'}`),
                num: t(`${base}.numName.${term.operand.n < 0 ? 'minus' : 'plus'}`),
              })}
      </p>
      <p className="nl-text">{t(`${base}.steps.signs.different`)}</p>
    </div>
  );
}

// --- step 2: subtraction is adding the opposite ----------------------------------------------------------------------

const OPPOSITE_EXAMPLES: ChainTerm[] = [
  { op: '-', operand: r('-3') },
  { op: '-', operand: r('2') },
  { op: '+', operand: r('-4') },
];

function OppositeStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.notation.steps.opposite';
  const [example, setExample] = useState(0);
  const [stage, setStage] = useState(0);
  const term = OPPOSITE_EXAMPLES[example];
  const subtracting = term.op === '-';
  const forms = [
    `${term.op}${formatOperand(term.operand)}`,
    subtracting ? `+${formatOperand(neg(term.operand))}` : `${term.op}${formatOperand(term.operand)}`,
    `${termSign(term) === '-' ? '-' : '+'}${formatRational(abs(abbreviate([term])[0]))}`,
  ];
  const captions = [t(`${base}.form0`), subtracting ? t(`${base}.form1`) : t(`${base}.form1add`), t(`${base}.form2`)];
  return (
    <div className="nl-block">
      <p className="nl-text">{t(`${base}.intro`)}</p>
      <div className="nl-pick" role="group" aria-label={t(`${base}.pick`)}>
        <span className="nl-text">{t(`${base}.pick`)}</span>
        {OPPOSITE_EXAMPLES.map((item, index) => (
          <button
            key={index}
            type="button"
            className={`nl-chip${example === index ? ' is-selected' : ''}`}
            data-testid={`nl-opp-ex-${index}`}
            aria-pressed={example === index}
            onClick={() => {
              setExample(index);
              setStage(0);
            }}
          >
            <MathExpr>{`${item.op}${formatOperand(item.operand)}`}</MathExpr>
          </button>
        ))}
      </div>
      <ol className="nl-forms" data-testid="nl-opp-forms">
        {forms.slice(0, stage + 1).map((form, index) => (
          <li key={index} className={`nl-form${index === stage ? ' is-current' : ''}`}>
            <MathExpr size="lg">{form}</MathExpr>
            <span className="nl-caption">{captions[index]}</span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn btn-primary nl-action"
        data-testid="nl-opp-next"
        onClick={() => setStage((current) => (current >= 2 ? 0 : current + 1))}
      >
        {t(stage >= 2 ? `${base}.again` : `${base}.next`)}
      </button>
      <p className="nl-text nl-note">{t(`${base}.note`)}</p>
    </div>
  );
}

// --- steps 3-5: rewrite term by term, with hints that fade ---------------------------------------------------------------

type Hint = 'full' | 'partial' | 'none';

function RewriteExercise({ terms, hint }: { terms: ChainTerm[]; hint: Hint }) {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.notation.rewrite';
  const [done, setDone] = useState<(Sign | null)[]>(() => terms.map(() => null));
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const finished = done.every((entry) => entry !== null);
  const term = selected === null ? null : terms[selected];

  const hintText = (): string | null => {
    if (!term || selected === null || hint === 'none') return null;
    if (hint === 'partial') return t(`${base}.hintPartial`);
    const number = formatRational(term.operand);
    if (term.op === null) return t(`${base}.hintFirst`);
    if (term.op === '+') return t(`${base}.hintAdd`, { number });
    return t(`${base}.hintSubtract`, { number, opposite: formatRational(neg(term.operand)) });
  };

  const pick = (choice: Sign) => {
    if (!term || selected === null) return;
    const right = termSign(term);
    if (choice === right) {
      setDone((current) => current.map((entry, at) => (at === selected ? choice : entry)));
      setMessage({ ok: true, text: t(`${base}.right`, { term: abbreviatedTerm(term, selected) }) });
      setSelected(null);
      return;
    }
    const numberSign = operandSign(term.operand);
    let text: string;
    if (term.op === null) text = t(`${base}.wrongFirst`);
    else if (choice === term.op && choice !== numberSign) text = t(`${base}.wrongOpOnly`);
    else if (choice === numberSign && choice !== term.op) text = t(`${base}.wrongNumOnly`);
    else text = t(`${base}.wrongBoth`, { number: formatRational(term.operand) });
    setMessage({ ok: false, text });
  };

  const written = terms.map((item, index) => (done[index] !== null ? abbreviatedTerm(item, index) : `${item.op ?? ''}${formatOperand(item.operand)}`)).join('');
  const abbr = formatAbbreviated(abbreviate(terms));
  return (
    <div className="nl-block">
      <TermRow terms={terms} selected={selected} done={done} marks={hint !== 'none'} onSelect={(index) => { setSelected(index); setMessage(null); }} />
      {hint !== 'none' && <Legend />}
      {!finished && (
        <>
          <p className="nl-text">{term ? t(`${base}.pick`) : t(`${base}.tapFirst`)}</p>
          {hintText() && (
            <p className="nl-text nl-note" data-testid="nl-hint">
              {hintText()}
            </p>
          )}
          {term && (
            <div className="nl-picks" role="group" aria-label={t(`${base}.pick`)}>
              {(['+', '-'] as Sign[]).map((choice) => (
                <button key={choice} type="button" className="nl-pick" data-testid={`nl-pick-${choice === '+' ? 'plus' : 'minus'}`} aria-label={t(`${base}.${choice === '+' ? 'plus' : 'minus'}`)} onClick={() => pick(choice)}>
                  {signChar(choice)}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {message && (
        <p className={`nl-feedback ${message.ok ? 'is-right' : 'is-wrong'}`} data-testid="nl-feedback" role="status">
          {message.text}
        </p>
      )}
      <p className="nl-written">
        <span className="nl-caption">{t(`${base}.written`)}</span>
        <span data-testid="nl-written" dir="ltr">
          <MathExpr size="lg">{written}</MathExpr>
        </span>
      </p>
      {finished && (
        <p className="nl-feedback is-right" data-testid="nl-done" role="status">
          {t(`${base}.done`, { abbr })}
        </p>
      )}
    </div>
  );
}

// --- step 6: evaluate ---------------------------------------------------------------------------------------------------

function EvaluateStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.notation.steps.evaluate';
  const [text, setText] = useState('');
  const [result, setResult] = useState<'right' | 'wrong' | null>(null);
  const total = chainValue(EXAMPLE_FULL);
  const abbr = formatAbbreviated(abbreviate(EXAMPLE_FULL));
  const check = () => {
    const value = parseRational(text);
    setResult(value !== null && eq(value, total) ? 'right' : 'wrong');
  };
  return (
    <div className="nl-block">
      <p className="nl-text">{t(`${base}.intro`)}</p>
      <p className="nl-written">
        <span data-testid="nl-abbr" dir="ltr">
          <MathExpr size="lg">{`${formatOperandChain()} → ${abbr}`}</MathExpr>
        </span>
      </p>
      <p className="nl-text">{t(`${base}.prompt`, { abbr })}</p>
      <div className="nl-eval">
        <input
          className="nl-input"
          data-testid="nl-eval-input"
          type="text"
          inputMode="text"
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          value={text}
          aria-label={t(`${base}.prompt`, { abbr })}
          onChange={(event) => {
            setText(event.target.value);
            setResult(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') check();
          }}
        />
        <button type="button" className="btn btn-primary nl-action" data-testid="nl-eval-check" disabled={parseRational(text) === null} onClick={check}>
          {t('signedFoundation.common.check')}
        </button>
      </div>
      {result && (
        <p className={`nl-feedback ${result === 'right' ? 'is-right' : 'is-wrong'}`} data-testid="nl-eval-feedback" role="status">
          {result === 'right' ? t(`${base}.right`, { answer: formatRational(total) }) : t(`${base}.wrong`)}
        </p>
      )}
      <p className="nl-text nl-note">{t(`${base}.warning`)}</p>
    </div>
  );
}

const formatOperandChain = (): string => EXAMPLE_FULL.map((term) => `${term.op ?? ''}${formatOperand(term.operand)}`).join('');

// --- the lesson -----------------------------------------------------------------------------------------------------------------

export function NotationLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.notation.steps';
  const steps: LessonStep[] = [
    { id: 'signs', title: t(`${base}.signs.title`), body: <SignsExplorer /> },
    { id: 'opposite', title: t(`${base}.opposite.title`), body: <OppositeStep /> },
    {
      id: 'guidedFull',
      title: t(`${base}.guidedFull.title`),
      body: (
        <>
          <p className="nl-text">{t(`${base}.guidedFull.intro`)}</p>
          <RewriteExercise key="full" terms={EXAMPLE_FULL} hint="full" />
        </>
      ),
    },
    {
      id: 'guidedPartial',
      title: t(`${base}.guidedPartial.title`),
      body: (
        <>
          <p className="nl-text">{t(`${base}.guidedPartial.intro`)}</p>
          <RewriteExercise key="partial" terms={EXAMPLE_PARTIAL} hint="partial" />
        </>
      ),
    },
    {
      id: 'alone',
      title: t(`${base}.alone.title`),
      body: (
        <>
          <p className="nl-text">{t(`${base}.alone.intro`)}</p>
          <RewriteExercise key="alone" terms={EXAMPLE_ALONE} hint="none" />
        </>
      ),
    },
    { id: 'evaluate', title: t(`${base}.evaluate.title`), body: <EvaluateStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
