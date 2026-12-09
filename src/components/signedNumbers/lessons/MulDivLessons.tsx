import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { MathExpr } from '../MathExpr';
import { localizeMathOps } from '../../../i18n/mathOps';
import { StepSolver } from '../StepSolver';
import { bin, display, fr, num, parseExpr, type Node } from '../../../signedNumbers/exprTree';
import { formatRational, rat, type Rational } from '../../../signedNumbers/rational';
import './MulDivLessons.css';

/** Short lesson text that is plain maths, with every minus drawn as U+2212 and negatives bracketed. */
const show = (value: Rational): string => display(value.n < 0 ? `(${formatRational(value)})` : formatRational(value));
const plain = (value: Rational): string => display(formatRational(value));
const times = (a: Rational, b: Rational): Rational => rat(a.n * b.n, a.d * b.d);

function treeOf(text: string): Node {
  const parsed = parseExpr(text);
  if (!parsed.ok) throw new Error(`lesson expression cannot be read: ${text}`);
  return parsed.node;
}

export function Block({ children }: { children: ReactNode }) {
  return <div className="mdl-block">{children}</div>;
}

export function Choice<T extends string | number>({
  options,
  value,
  onChange,
  label,
  testId,
  render,
}: {
  options: T[];
  value: T;
  onChange: (next: T) => void;
  label: string;
  testId: string;
  render: (option: T) => ReactNode;
}) {
  const { i18n } = useTranslation();
  const shown = (option: T): ReactNode => {
    const content = render(option);
    return typeof content === 'string' ? localizeMathOps(content, i18n.language) : content;
  };
  return (
    <div className="mdl-choice" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option)}
          type="button"
          className={`mdl-chip${option === value ? ' is-selected' : ''}`}
          aria-pressed={option === value}
          data-testid={`${testId}-${option}`}
          onClick={() => onChange(option)}
        >
          {shown(option)}
        </button>
      ))}
    </div>
  );
}

export function Equation({ children, testId }: { children: string; testId?: string }) {
  return (
    <p className="mdl-equation" data-testid={testId}>
      <MathExpr size="lg">{children}</MathExpr>
    </p>
  );
}

// --- the sign pair used by both multiplication and division ------------------------------------------------------

function SignPair({ base, big, small, op }: { base: string; big: number; small: number; op: '×' | '÷' }) {
  const { t } = useTranslation();
  const [firstNegative, setFirstNegative] = useState(false);
  const [secondNegative, setSecondNegative] = useState(false);
  const a = firstNegative ? -big : big;
  const b = secondNegative ? -small : small;
  const result = op === '×' ? a * b : a / b;
  const positive = firstNegative === secondNegative;
  const toggle = (negative: boolean, set: (value: boolean) => void, name: 'first' | 'second') => (
    <button
      type="button"
      className={`mdl-chip${negative ? ' is-selected' : ''}`}
      aria-pressed={negative}
      data-testid={`mdl-sign-${name}`}
      onClick={() => set(!negative)}
    >
      {t(`${base}.${name}`)}: {t(`${base}.${negative ? 'negative' : 'positive'}`)}
    </button>
  );
  return (
    <Block>
      <div className="mdl-choice">
        {toggle(firstNegative, setFirstNegative, 'first')}
        {toggle(secondNegative, setSecondNegative, 'second')}
      </div>
      <Equation testId="mdl-sign-equation">{display(`${a < 0 ? `(${a})` : a} ${op} ${b < 0 ? `(${b})` : b} = ${result}`)}</Equation>
      <p className="mdl-text mdl-note" role="status" data-testid="mdl-sign-explain">
        {t(`${base}.${positive ? 'same' : 'different'}`)}
      </p>
    </Block>
  );
}

// --- multiplication ----------------------------------------------------------------------------------------------

function PatternStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.multiplication.steps.pattern';
  const [rows, setRows] = useState(1);
  const factors = Array.from({ length: rows }, (_, index) => 3 - index);
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <ul className="mdl-rows" data-testid="mdl-pattern">
        {factors.map((factor) => (
          <li key={factor}>
            <MathExpr size="lg">{display(`${factor < 0 ? `(${factor})` : factor} × (−2) = ${factor * -2}`)}</MathExpr>
          </li>
        ))}
      </ul>
      <div className="mdl-choice">
        <button type="button" className="btn btn-secondary" data-testid="mdl-pattern-next" disabled={rows >= 7} onClick={() => setRows(rows + 1)}>
          {t(`${base}.next`)}
        </button>
        <button type="button" className="btn btn-secondary" data-testid="mdl-pattern-reset" disabled={rows === 1} onClick={() => setRows(1)}>
          {t(`${base}.reset`)}
        </button>
      </div>
      <p className="mdl-text mdl-note" role="status" data-testid="mdl-pattern-note">
        {t(`${base}.${rows >= 5 ? 'crossed' : rows >= 2 ? 'goes' : 'start'}`)}
      </p>
    </Block>
  );
}

function ParityStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.multiplication.steps.parity';
  const sizes = [2, 3, 2, 1, 5];
  const [negative, setNegative] = useState<boolean[]>([true, false, false, false, false]);
  const count = negative.filter(Boolean).length;
  const product = sizes.reduce((p, s) => p * s, 1) * (count % 2 === 0 ? 1 : -1);
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <div className="mdl-choice" role="group" aria-label={t(`${base}.tap`)}>
        {sizes.map((size, index) => (
          <button
            key={index}
            type="button"
            className={`mdl-chip${negative[index] ? ' is-selected' : ''}`}
            aria-pressed={negative[index]}
            data-testid={`mdl-parity-${index}`}
            onClick={() => setNegative(negative.map((value, at) => (at === index ? !value : value)))}
          >
            <MathExpr>{display(negative[index] ? `(−${size})` : `${size}`)}</MathExpr>
          </button>
        ))}
      </div>
      <Equation testId="mdl-parity-product">{display(`${sizes.map((size, index) => (negative[index] ? `(−${size})` : `${size}`)).join(' × ')} = ${product}`)}</Equation>
      <p className="mdl-text mdl-note" role="status" data-testid="mdl-parity-note">
        {t(`${base}.${count % 2 === 0 ? 'even' : 'odd'}`, { count })}
      </p>
    </Block>
  );
}

const FACTORS = ['-2', '-1', '-1/2', '0', '1/2', '1', '2'];

function MagnitudeStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.multiplication.steps.magnitude';
  const [pick, setPick] = useState('-2');
  const [fn, fd = 1] = pick.split('/').map(Number);
  const factor = rat(fn, fd);
  const product = times(factor, rat(6));
  const size = Math.abs(factor.n) / factor.d;
  const kind = size === 0 ? 'zero' : size < 1 ? 'smaller' : size === 1 ? 'equal' : 'larger';
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={FACTORS} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="mdl-factor" render={(option) => <MathExpr>{display(option)}</MathExpr>} />
      <Equation testId="mdl-magnitude-equation">{`${show(factor)} × 6 = ${plain(product)}`}</Equation>
      <p className="mdl-text mdl-note" role="status" data-testid="mdl-magnitude-note">
        {t(`${base}.${kind}`)}
      </p>
    </Block>
  );
}

function LawsStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.multiplication.steps.laws';
  const [smart, setSmart] = useState(false);
  const lines = smart ? ['(−4) × (−25) × 7', '100 × 7', '700'] : ['(−4) × 7 × (−25)', '(−28) × (−25)', '700'];
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice
        options={['left', 'smart']}
        value={smart ? 'smart' : 'left'}
        onChange={(next) => setSmart(next === 'smart')}
        label={t(`${base}.pick`)}
        testId="mdl-laws"
        render={(option) => t(`${base}.${option}`)}
      />
      <ol className="mdl-rows" data-testid="mdl-laws-lines">
        {lines.map((line) => (
          <li key={line}>
            <MathExpr size="lg">{display(line)}</MathExpr>
          </li>
        ))}
      </ol>
      <p className="mdl-text mdl-note">{t(`${base}.${smart ? 'smartNote' : 'leftNote'}`)}</p>
    </Block>
  );
}

export function MultiplicationLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.multiplication.steps';
  const steps: LessonStep[] = [
    { id: 'pattern', title: t(`${base}.pattern.title`), body: <PatternStep /> },
    {
      id: 'signs',
      title: t(`${base}.signs.title`),
      body: (
        <>
          <p className="mdl-text">{t(`${base}.signs.intro`)}</p>
          <SignPair base={`${base}.signs`} big={6} small={4} op="×" />
        </>
      ),
    },
    { id: 'parity', title: t(`${base}.parity.title`), body: <ParityStep /> },
    { id: 'magnitude', title: t(`${base}.magnitude.title`), body: <MagnitudeStep /> },
    { id: 'laws', title: t(`${base}.laws.title`), body: <LawsStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- division ----------------------------------------------------------------------------------------------------

const FACTS: [number, number, number][] = [
  [-3, 4, -12],
  [-5, -2, 10],
  [6, -4, -24],
];

function FactFamilyStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.division.steps.family';
  const [pick, setPick] = useState(0);
  const [a, b, p] = FACTS[pick];
  const wrap = (value: number) => (value < 0 ? `(${value})` : `${value}`);
  const lines = [`${wrap(a)} × ${wrap(b)} = ${p}`, `${wrap(b)} × ${wrap(a)} = ${p}`, `${wrap(p)} ÷ ${wrap(a)} = ${b}`, `${wrap(p)} ÷ ${wrap(b)} = ${a}`];
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice
        options={[0, 1, 2]}
        value={pick}
        onChange={setPick}
        label={t(`${base}.pick`)}
        testId="mdl-fact"
        render={(index) => <MathExpr>{display(`${wrap(FACTS[index][0])} × ${wrap(FACTS[index][1])}`)}</MathExpr>}
      />
      <ul className="mdl-rows" data-testid="mdl-family">
        {lines.map((line) => (
          <li key={line}>
            <MathExpr size="lg">{display(line)}</MathExpr>
          </li>
        ))}
      </ul>
      <p className="mdl-text mdl-note">{t(`${base}.note`)}</p>
    </Block>
  );
}

const RECIPROCALS = ['4', '-4', '1/2', '-2/3', '0'];

function ReciprocalStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.division.steps.reciprocal';
  const [pick, setPick] = useState('4');
  const [n, d = 1] = pick.split('/').map(Number);
  const x = rat(n, d);
  const opposite = rat(-n, d);
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={RECIPROCALS} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="mdl-recip" render={(option) => <MathExpr>{display(option)}</MathExpr>} />
      <table className="mdl-table" data-testid="mdl-recip-table">
        <tbody>
          <tr>
            <th scope="row">{t(`${base}.opposite`)}</th>
            <td>
              <MathExpr>{`${plain(opposite)}`}</MathExpr>
            </td>
            <td>
              <MathExpr>{display(`${show(x)} + ${show(opposite)} = 0`)}</MathExpr>
            </td>
          </tr>
          <tr>
            <th scope="row">{t(`${base}.reciprocal`)}</th>
            {n === 0 ? (
              <td colSpan={2} data-testid="mdl-recip-none">
                {t(`${base}.none`)}
              </td>
            ) : (
              <>
                <td>
                  <MathExpr>{plain(rat(d * Math.sign(n), Math.abs(n)))}</MathExpr>
                </td>
                <td>
                  <MathExpr>{display(`${show(x)} × ${show(rat(d * Math.sign(n), Math.abs(n)))} = 1`)}</MathExpr>
                </td>
              </>
            )}
          </tr>
        </tbody>
      </table>
    </Block>
  );
}

const ZERO_CASES = ['zeroOver', 'overZero', 'zeroZero'] as const;
const ZERO_TEXT: Record<(typeof ZERO_CASES)[number], string> = { zeroOver: '0 ÷ 5', overZero: '5 ÷ 0', zeroZero: '0 ÷ 0' };

function ZeroStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.division.steps.zero';
  const [pick, setPick] = useState<(typeof ZERO_CASES)[number]>('zeroOver');
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={[...ZERO_CASES]} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="mdl-zero" render={(option) => <MathExpr>{ZERO_TEXT[option]}</MathExpr>} />
      <Equation testId="mdl-zero-result">{`${ZERO_TEXT[pick]} = ${pick === 'zeroOver' ? '0' : t('signedFoundation.signedMulDiv.undefinedWord')}`}</Equation>
      <p className="mdl-text mdl-note" role="status" data-testid="mdl-zero-note">
        {t(`${base}.${pick}`)}
      </p>
    </Block>
  );
}

const NOT_LAWS = ['commutative', 'associative'] as const;
const NOT_TEXT = {
  commutative: { left: '12 ÷ 4', right: '4 ÷ 12', leftValue: '3', rightValue: '1/3' },
  associative: { left: '24 ÷ 4 ÷ 2', right: '24 ÷ (4 ÷ 2)', leftValue: '3', rightValue: '12' },
};

function NotLawsStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.division.steps.laws';
  const [pick, setPick] = useState<(typeof NOT_LAWS)[number]>('commutative');
  const item = NOT_TEXT[pick];
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={[...NOT_LAWS]} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="mdl-notlaw" render={(option) => t(`${base}.${option}`)} />
      <Equation testId="mdl-notlaw-left">{`${item.left} = ${item.leftValue}`}</Equation>
      <Equation testId="mdl-notlaw-right">{`${item.right} = ${item.rightValue}`}</Equation>
      <p className="mdl-text mdl-note">{t(`${base}.differ`)}</p>
    </Block>
  );
}

export function DivisionLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.division.steps';
  const steps: LessonStep[] = [
    { id: 'family', title: t(`${base}.family.title`), body: <FactFamilyStep /> },
    {
      id: 'signs',
      title: t(`${base}.signs.title`),
      body: (
        <>
          <p className="mdl-text">{t(`${base}.signs.intro`)}</p>
          <SignPair base={`${base}.signs`} big={12} small={3} op="÷" />
        </>
      ),
    },
    { id: 'reciprocal', title: t(`${base}.reciprocal.title`), body: <ReciprocalStep /> },
    { id: 'zero', title: t(`${base}.zero.title`), body: <ZeroStep /> },
    { id: 'laws', title: t(`${base}.laws.title`), body: <NotLawsStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- four operations and order of operations ---------------------------------------------------------------------

const OPS = ['+', '-', '×', '÷'] as const;

function BridgeStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.orderOps.steps.bridge';
  const [op, setOp] = useState<(typeof OPS)[number]>('+');
  const results = { '+': -8, '-': -16, '×': -48, '÷': -3 };
  const name = { '+': 'add', '-': 'subtract', '×': 'multiply', '÷': 'divide' }[op];
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={[...OPS]} value={op} onChange={setOp} label={t(`${base}.pick`)} testId="mdl-op" render={(option) => <MathExpr size="lg">{display(option)}</MathExpr>} />
      <Equation testId="mdl-op-equation">{display(`(−12) ${op} 4 = ${results[op]}`)}</Equation>
      <p className="mdl-text mdl-note" role="status" data-testid="mdl-op-note">
        {t(`${base}.${name}`)}
      </p>
    </Block>
  );
}

export function SolverStep({ base, expression, given, extra }: { base: string; expression: string; given?: Node; extra?: ReactNode }) {
  const { t } = useTranslation();
  const [finished, setFinished] = useState<string | null>(null);
  const tree = useMemo(() => given ?? treeOf(expression), [expression, given]);
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      {extra}
      <StepSolver tree={tree} style="auto" guided fixedMode onFinish={setFinished} />
      {finished !== null && (
        <p className="mdl-text mdl-note" role="status" data-testid="mdl-solver-done">
          {t(`${base}.done`)}
        </p>
      )}
    </Block>
  );
}

const BRACKET_CASES = ['sum', 'diff', 'opposite'] as const;
const BRACKET_LINES: Record<(typeof BRACKET_CASES)[number], string[]> = {
  sum: ['10 − (3 + 2)', '10 − 5', '5'],
  diff: ['10 − 3 + 2', '7 + 2', '9'],
  opposite: ['−(3 − 8)', '−(−5)', '5'],
};

function MinusStep() {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.orderOps.steps.minus';
  const [pick, setPick] = useState<(typeof BRACKET_CASES)[number]>('sum');
  return (
    <Block>
      <p className="mdl-text">{t(`${base}.intro`)}</p>
      <Choice options={[...BRACKET_CASES]} value={pick} onChange={setPick} label={t(`${base}.pick`)} testId="mdl-minus" render={(option) => <MathExpr>{BRACKET_LINES[option][0]}</MathExpr>} />
      <ol className="mdl-rows" data-testid="mdl-minus-lines">
        {BRACKET_LINES[pick].map((line) => (
          <li key={line}>
            <MathExpr size="lg">{line}</MathExpr>
          </li>
        ))}
      </ol>
      <p className="mdl-text mdl-note" role="status" data-testid="mdl-minus-note">
        {t(`${base}.${pick}`)}
      </p>
    </Block>
  );
}

export function OrderOpsLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = 'signedFoundation.lesson.orderOps.steps';
  const barTree = useMemo(() => fr(bin('+', num(-6), num(18)), bin('-', num(5), num(2))), []);
  const steps: LessonStep[] = [
    { id: 'bridge', title: t(`${base}.bridge.title`), body: <BridgeStep /> },
    { id: 'precedence', title: t(`${base}.precedence.title`), body: <SolverStep key="precedence" base={`${base}.precedence`} expression="8 − 3 × 2" /> },
    { id: 'equal', title: t(`${base}.equal.title`), body: <SolverStep key="equal" base={`${base}.equal`} expression="24 ÷ 3 × 2" /> },
    { id: 'minus', title: t(`${base}.minus.title`), body: <MinusStep /> },
    {
      id: 'bar',
      title: t(`${base}.bar.title`),
      body: <SolverStep key="bar" base={`${base}.bar`} expression="bar" given={barTree} />,
    },
    { id: 'undefined', title: t(`${base}.undefined.title`), body: <SolverStep key="undefined" base={`${base}.undefined`} expression="0 × (1 ÷ 0)" /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
