/**
 * "Learn and understand" for the Grade 7 algebra units (variables, words to
 * expressions, patterns, substitution, equality of expressions). Each lesson is
 * a few short steps; every step lets the student change a value and watch what
 * happens. All maths is computed from the same exact engine the practice uses.
 */
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { LessonSteps, type LessonStep } from './LessonSteps';
import { Block, Choice, Equation } from './MulDivLessons';
import { MathExpr } from '../MathExpr';
import { AlgFigureView } from '../AlgebraResponses';
import { algSegments, algText } from '../../../signedNumbers/algebra/algPrint';
import { superscripts, display, type Node } from '../../../signedNumbers/exprTree';
import { formatRational, rat, type Rational } from '../../../signedNumbers/rational';
import type { AlgFigure } from '../../../signedNumbers/question';
import { K, T, stageCells, substitute, valueAt } from '../../../signedNumbers/units/algKit';
import { traceLines } from '../../../signedNumbers/units/mulDivKit';
import './MulDivLessons.css';
import './AlgebraLessons.css';

const LRI = '⁦';
const PDI = '⁩';

/** Lesson sentences: interpolated maths is a left-to-right isolate and `^2` is a superscript. */
function useSay() {
  const { t } = useTranslation();
  return (key: string, values: Record<string, string | number> = {}): string =>
    superscripts(t(key, Object.fromEntries(Object.entries(values).map(([name, value]) => [name, `${LRI}${value}${PDI}`]))));
}

const num = (value: number | Rational): string => display(formatRational(typeof value === 'number' ? rat(value) : value));
const at = (text: string, env: Record<string, number>, vars: string[] = Object.keys(env)): Rational => valueAt(text, env, vars);

function Para({ children, note, testId }: { children: ReactNode; note?: boolean; testId?: string }) {
  return (
    <p className={`mdl-text${note ? ' mdl-note' : ''}`} data-testid={testId} role={note ? 'status' : undefined}>
      {children}
    </p>
  );
}

function ValueTable({ rows, testId, head }: { rows: string[][]; testId: string; head: string[] }) {
  return (
    <div className="al-table-wrap">
      <table className="mdl-table" data-testid={testId}>
        <thead>
          <tr>
            {head.map((cell, index) => (
              <th key={index} scope="col">
                <MathExpr>{cell}</MathExpr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>
                  <MathExpr>{cell}</MathExpr>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// --- 1. the meaning of a variable ------------------------------------------------------------------------------------------------------

function MachineStep() {
  const { t } = useTranslation();
  const base = K('lesson.variable.steps.machine');
  const [tried, setTried] = useState<number[]>([2]);
  const x = tried[tried.length - 1];
  const out = at('3x+2', { x });
  const pick = (value: number) => setTried((current) => [...current.filter((entry) => entry !== value), value]);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[0, 1, 2, 3, 4, 5, -1]} value={x} onChange={pick} label={t(`${base}.pick`)} testId="alg-machine-x" render={(option) => <MathExpr>{num(option)}</MathExpr>} />
      <Equation testId="alg-machine-line">{`${num(x)} → ×3 → +2 → ${num(out)}`}</Equation>
      <ValueTable
        testId="alg-machine-table"
        head={['x', '3x + 2']}
        rows={[...tried].sort((a, b) => a - b).map((entry) => [num(entry), num(at('3x+2', { x: entry }))])}
      />
      <Para note>{t(`${base}.note`)}</Para>
    </Block>
  );
}

const ROLES = ['coefficient', 'variable', 'constant'] as const;

function RolesStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.variable.steps.roles');
  const [role, setRole] = useState<(typeof ROLES)[number]>('coefficient');
  const parts: { id: (typeof ROLES)[number] | 'plus'; text: string }[] = [
    { id: 'coefficient', text: '5' },
    { id: 'variable', text: 'n' },
    { id: 'plus', text: ' + ' },
    { id: 'constant', text: '3' },
  ];
  return (
    <Block>
      <Para>{say(`${base}.intro`, { expr: '5n + 3' })}</Para>
      <Choice options={[...ROLES]} value={role} onChange={setRole} label={t(`${base}.pick`)} testId="alg-role" render={(option) => t(`${base}.${option}`)} />
      <p className="mdl-equation al-parts" data-testid="alg-role-expr" dir="ltr">
        {parts.map((part) => (
          <span key={part.id} className={`al-part${part.id === role ? ' is-on' : ''}`} data-on={part.id === role}>
            {part.text}
          </span>
        ))}
      </p>
      <Para note testId="alg-role-note">
        {t(`${base}.note.${role}`)}
      </Para>
    </Block>
  );
}

function ThreeStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.variable.steps.three');
  const [x, setX] = useState(3);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 3, 4, 5]} value={x} onChange={setX} label={t(`${base}.pick`)} testId="alg-three-x" render={(option) => <MathExpr>{String(option)}</MathExpr>} />
      <ValueTable
        testId="alg-three-table"
        head={['', 'x = ' + num(x)]}
        rows={[
          ['3x', `3 × ${x} = ${x * 3}`],
          ['x + 3', `${x} + 3 = ${x + 3}`],
          ['x^3', `${x} × ${x} × ${x} = ${x ** 3}`],
        ]}
      />
      <Para note testId="alg-three-note">
        {say(`${base}.note`, { x, times: x * 3, plus: x + 3, power: x ** 3 })}
      </Para>
    </Block>
  );
}

function SameLetterStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.variable.steps.same');
  const [x, setX] = useState(2);
  const [y, setY] = useState(5);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 3, 4]} value={x} onChange={setX} label={t(`${base}.pickX`)} testId="alg-same-x" render={(option) => <MathExpr>{`x = ${option}`}</MathExpr>} />
      <Choice options={[2, 5, 8]} value={y} onChange={setY} label={t(`${base}.pickY`)} testId="alg-same-y" render={(option) => <MathExpr>{`y = ${option}`}</MathExpr>} />
      <Equation testId="alg-same-out">{`x + x + y = ${x} + ${x} + ${y} = ${x + x + y}`}</Equation>
      <Para note>{say(`${base}.note`, { x, y })}</Para>
    </Block>
  );
}

export function VariableLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.variable.steps');
  const steps: LessonStep[] = [
    { id: 'machine', title: t(`${base}.machine.title`), body: <MachineStep /> },
    { id: 'roles', title: t(`${base}.roles.title`), body: <RolesStep /> },
    { id: 'three', title: t(`${base}.three.title`), body: <ThreeStep /> },
    { id: 'same', title: t(`${base}.same.title`), body: <SameLetterStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 2. from words to expressions --------------------------------------------------------------------------------------------------------

const PHRASES: { id: string; expr: string }[] = [
  { id: 'sum', expr: 'x+5' },
  { id: 'minus', expr: 'x−5' },
  { id: 'minusRev', expr: '5−x' },
  { id: 'twice', expr: '2x' },
  { id: 'prodSum', expr: '5(x+3)' },
  { id: 'sumProd', expr: '5x+3' },
];

function TranslateStep() {
  const { t } = useTranslation();
  const base = K('lesson.words.steps.translate');
  const [id, setId] = useState('sum');
  const phrase = PHRASES.find((entry) => entry.id === id)!;
  const say = useSay();
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={PHRASES.map((entry) => entry.id)} value={id} onChange={setId} label={t(`${base}.pick`)} testId="alg-word" render={(option) => say(K(`ph.${option}`), { a: 5, b: 3, v: 'x' })} />
      <Equation testId="alg-word-expr">{algText(T(phrase.expr))}</Equation>
      <Para note testId="alg-word-note">
        {say(`${base}.note`, { value: num(at(phrase.expr, { x: 4 })) })}
      </Para>
    </Block>
  );
}

function OrderStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.words.steps.order');
  const [x, setX] = useState(8);
  const a = at('5−x', { x });
  const b = at('x−5', { x });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[2, 5, 8, 10]} value={x} onChange={setX} label={t(`${base}.pick`)} testId="alg-order-x" render={(option) => <MathExpr>{`x = ${option}`}</MathExpr>} />
      <ValueTable testId="alg-order-table" head={['', 'x = ' + x]} rows={[[`5 − x`, `5 − ${x} = ${num(a)}`], [`x − 5`, `${x} − 5 = ${num(b)}`]]} />
      <Para note testId="alg-order-note">
        {say(`${base}.${num(a) === num(b) ? 'sameHere' : 'different'}`, { x })}
      </Para>
    </Block>
  );
}

function BracketsStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.words.steps.brackets');
  const [x, setX] = useState(4);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 4, 6]} value={x} onChange={setX} label={t(`${base}.pick`)} testId="alg-brackets-x" render={(option) => <MathExpr>{`x = ${option}`}</MathExpr>} />
      <ValueTable
        testId="alg-brackets-table"
        head={['', 'x = ' + x]}
        rows={[
          [t(`${base}.twiceSum`), `2(${x} + 3) = ${2 * (x + 3)}`],
          [t(`${base}.sumTwice`), `2 × ${x} + 3 = ${2 * x + 3}`],
        ]}
      />
      <Para note>{say(`${base}.note`, { a: 2 * (x + 3), b: 2 * x + 3 })}</Para>
    </Block>
  );
}

function ContextStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.words.steps.context');
  const [x, setX] = useState(3);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 3, 5]} value={x} onChange={setX} label={t(`${base}.pick`)} testId="alg-ctx-x" render={(option) => <MathExpr>{`x = ${option}`}</MathExpr>} />
      <ValueTable
        testId="alg-ctx-table"
        head={['', 'x = ' + x]}
        rows={[
          ['2x + 2(x + 3)', `${2 * x} + ${2 * (x + 3)} = ${num(at('2x+2(x+3)', { x }))}`],
          ['4x + 6', `${4 * x} + 6 = ${num(at('4x+6', { x }))}`],
        ]}
      />
      <Para note>{say(`${base}.note`, { value: x })}</Para>
    </Block>
  );
}

/** 50 seedlings in two greenhouses (ch. 17 p. 198): `a` in A, so `50 − a` in B. */
function ConstraintStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = 'algebraUnit.constraint.lesson';
  const [a, setA] = useState(20);
  const rest = 50 - a;
  const total = 2 * a + 3 * rest;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[10, 20, 30, 40]} value={a} onChange={setA} label={t(`${base}.pick`)} testId="alg-con-a" render={(option) => <MathExpr>{`a = ${option}`}</MathExpr>} />
      <ValueTable
        testId="alg-con-table"
        head={['', `a = ${a}`]}
        rows={[
          [t(`${base}.bedA`), `a = ${a}`],
          [t(`${base}.bedB`), `50 − a = 50 − ${a} = ${rest}`],
          [t(`${base}.total`), `2a + 3(50 − a) = 2 · ${a} + 3 · ${rest} = ${total}`],
        ]}
      />
      <Para note testId="alg-con-note">
        {say(`${base}.note`, { a, rest, calc: `2 · ${a} + 3 · ${rest} = ${total}` })}
      </Para>
    </Block>
  );
}

export function WordsLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.words.steps');
  const steps: LessonStep[] = [
    { id: 'translate', title: t(`${base}.translate.title`), body: <TranslateStep /> },
    { id: 'order', title: t(`${base}.order.title`), body: <OrderStep /> },
    { id: 'brackets', title: t(`${base}.brackets.title`), body: <BracketsStep /> },
    { id: 'context', title: t(`${base}.context.title`), body: <ContextStep /> },
    { id: 'constraint', title: t('algebraUnit.constraint.lesson.title'), body: <ConstraintStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 3. patterns ------------------------------------------------------------------------------------------------------------------------------

function StagesStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.patterns.steps.stages');
  const [n, setN] = useState(3);
  const cells = stageCells({ kind: 'rows', grow: 2, fixed: 1 }, n);
  const figure: AlgFigure = { kind: 'dots', first: n, stages: [{ cells }] };
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 3, 4, 5]} value={n} onChange={setN} label={t(`${base}.pick`)} testId="alg-pat-stage" render={(option) => <MathExpr>{String(option)}</MathExpr>} />
      <div data-testid="alg-pat-figure" data-dots={cells.length}>
        <AlgFigureView figure={figure} />
      </div>
      <ValueTable testId="alg-pat-table" head={[t(`${base}.stage`), t(`${base}.dots`)]} rows={Array.from({ length: n }, (_, index) => [String(index + 1), String(2 * (index + 1) + 1)])} />
      <Para note testId="alg-pat-count">
        {say(`${base}.note`, { n, count: cells.length })}
      </Para>
    </Block>
  );
}

function DecomposeStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.patterns.steps.decompose');
  const [n, setN] = useState(4);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[2, 4, 6, 10]} value={n} onChange={setN} label={t(`${base}.pick`)} testId="alg-dec-n" render={(option) => <MathExpr>{`n = ${option}`}</MathExpr>} />
      <Equation testId="alg-dec-equation">{`2 × ${n} + 1 = ${2 * n + 1}`}</Equation>
      <Equation>{'2n + 1'}</Equation>
      <Para note>{say(`${base}.note`, { n, grow: 2 * n })}</Para>
    </Block>
  );
}

function NumberingStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.patterns.steps.numbering');
  const [first, setFirst] = useState<1 | 0>(1);
  const rule = first === 1 ? '2n + 1' : '2n + 3';
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 0]} value={first} onChange={(value) => setFirst(value as 1 | 0)} label={t(`${base}.pick`)} testId="alg-num" render={(option) => say(`${base}.from`, { first: option })} />
      <ValueTable
        testId="alg-num-table"
        head={[t(`${base}.stage`), t(`${base}.dots`)]}
        rows={[0, 1, 2].map((index) => [String(first + index), num(at(first === 1 ? '2n+1' : '2n+3', { n: first + index }, ['n']))])}
      />
      <Equation testId="alg-num-rule">{rule}</Equation>
      <Para note>{t(`${base}.note`)}</Para>
    </Block>
  );
}

function SamePatternStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.patterns.steps.same');
  const [n, setN] = useState(3);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 3, 5, 8]} value={n} onChange={setN} label={t(`${base}.pick`)} testId="alg-samepat-n" render={(option) => <MathExpr>{`n = ${option}`}</MathExpr>} />
      <ValueTable
        testId="alg-samepat-table"
        head={['', `n = ${n}`]}
        rows={[
          ['2n + 2', `2 × ${n} + 2 = ${2 * n + 2}`],
          ['2(n + 1)', `2 × (${n} + 1) = ${2 * (n + 1)}`],
        ]}
      />
      <Para note>{say(`${base}.note`, { n })}</Para>
    </Block>
  );
}

export function PatternsLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.patterns.steps');
  const steps: LessonStep[] = [
    { id: 'stages', title: t(`${base}.stages.title`), body: <StagesStep /> },
    { id: 'decompose', title: t(`${base}.decompose.title`), body: <DecomposeStep /> },
    { id: 'numbering', title: t(`${base}.numbering.title`), body: <NumberingStep /> },
    { id: 'same', title: t(`${base}.same.title`), body: <SamePatternStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 4. substitution ---------------------------------------------------------------------------------------------------------------------

const SUB_EXPRESSIONS = ['3x−x^2', '2x^2−3x', '5−x'];
const SUB_VALUES = [-2, 0, 3];

function ReplaceStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.substitution.steps.replace');
  const [expr, setExpr] = useState(1);
  const [value, setValue] = useState(-2);
  const tree: Node = T(SUB_EXPRESSIONS[expr]);
  const env = { x: rat(value) };
  const segs = algSegments(tree, { env });
  const worked = traceLines(substitute(tree, env)).slice(1);
  const answer = at(SUB_EXPRESSIONS[expr], { x: value });
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[0, 1, 2]} value={expr} onChange={setExpr} label={t(`${base}.pickExpr`)} testId="alg-sub-expr" render={(option) => <MathExpr>{algText(T(SUB_EXPRESSIONS[option]))}</MathExpr>} />
      <Choice options={SUB_VALUES} value={value} onChange={setValue} label={t(`${base}.pickValue`)} testId="alg-sub-val" render={(option) => <MathExpr>{`x = ${num(option)}`}</MathExpr>} />
      <Equation testId="alg-sub-original">{algText(tree)}</Equation>
      <p className="mdl-equation al-line" data-testid="alg-sub-line" dir="ltr">
        {segs.map((seg, index) => (
          <MathExpr key={index} size="lg" className={seg.hl ? 'al-hl' : undefined}>
            {seg.text}
          </MathExpr>
        ))}
      </p>
      <ol className="mdl-rows" data-testid="alg-sub-steps">
        {worked.map((line, index) => (
          <li key={index}>
            <MathExpr size="lg">{line}</MathExpr>
          </li>
        ))}
      </ol>
      <Para note testId="alg-sub-note">
        {say(`${base}.note`, { count: segs.filter((seg) => seg.hl).length, value: num(value), answer: num(answer) })}
      </Para>
    </Block>
  );
}

function BracketsSubStep() {
  const { t } = useTranslation();
  const base = K('lesson.substitution.steps.brackets');
  const [withBrackets, setWith] = useState(true);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={['with', 'without']} value={withBrackets ? 'with' : 'without'} onChange={(value) => setWith(value === 'with')} label={t(`${base}.pick`)} testId="alg-br" render={(option) => t(`${base}.${option}`)} />
      <Equation testId="alg-br-line">{withBrackets ? '(−2)^2 = (−2) × (−2) = 4' : '−2^2 = −(2 × 2) = −4'}</Equation>
      <Para note testId="alg-br-note">
        {t(`${base}.note.${withBrackets ? 'with' : 'without'}`)}
      </Para>
    </Block>
  );
}

function UndefinedStep() {
  const { t } = useTranslation();
  const base = K('lesson.substitution.steps.undefined');
  const [x, setX] = useState(2);
  const zero = x === 2;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[0, 1, 2, 3, 5]} value={x} onChange={setX} label={t(`${base}.pick`)} testId="alg-undef-x" render={(option) => <MathExpr>{`x = ${option}`}</MathExpr>} />
      <Equation testId="alg-undef-line">{zero ? `6 ÷ (${x} − 2) = 6 ÷ 0` : `6 ÷ (${x} − 2) = 6 ÷ ${x - 2} = ${num(rat(6, x - 2))}`}</Equation>
      <Para note testId="alg-undef-note">
        {t(`${base}.${zero ? 'undefined' : 'defined'}`)}
      </Para>
    </Block>
  );
}

function TableStep() {
  const { t } = useTranslation();
  const base = K('lesson.substitution.steps.table');
  const [shownRows, setShown] = useState<number[]>([]);
  const inputs = [-2, -1, 0, 1, 2];
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Equation>{'2x^2 − 3x'}</Equation>
      <div className="al-table-wrap">
        <table className="mdl-table" data-testid="alg-table">
          <tbody>
            {inputs.map((x) => (
              <tr key={x} data-testid={`alg-table-row-${x}`}>
                <td>
                  <MathExpr>{`x = ${num(x)}`}</MathExpr>
                </td>
                <td>
                  {shownRows.includes(x) ? (
                    <MathExpr>{num(at('2x^2−3x', { x }))}</MathExpr>
                  ) : (
                    <button type="button" className="mdl-chip" data-testid={`alg-table-reveal-${x}`} onClick={() => setShown((current) => [...current, x])}>
                      {t(`${base}.reveal`)}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Para note>{t(`${base}.note`)}</Para>
    </Block>
  );
}

/** Pairs of numbers with a + b = 3 (the textbook's own given, ch. 18 p. 216). */
const COMPOUND_PAIRS: [number, number][] = [
  [1, 2],
  [0, 3],
  [5, -2],
  [-4, 7],
];

const bracketed = (value: number): string => (value < 0 ? `(${num(value)})` : num(value));

function CompoundStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = 'algebraUnit.compound.lesson';
  const [index, setIndex] = useState(0);
  const [a, b] = COMPOUND_PAIRS[index];
  const mixed = 2 * a + b;
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Equation testId="alg-cmp-given">{'a + b = 3'}</Equation>
      <Choice
        options={[0, 1, 2, 3]}
        value={index}
        onChange={setIndex}
        label={t(`${base}.pick`)}
        testId="alg-cmp-pair"
        render={(option) => <MathExpr>{`a = ${num(COMPOUND_PAIRS[option][0])}, b = ${num(COMPOUND_PAIRS[option][1])}`}</MathExpr>}
      />
      <ValueTable
        testId="alg-cmp-table"
        head={['', `a = ${num(a)}, b = ${num(b)}`]}
        rows={[
          ['a + b', `${bracketed(a)} + ${bracketed(b)} = 3`],
          ['2(a + b)', '2 · 3 = 6'],
          ['2a + b', `2 · ${bracketed(a)} + ${bracketed(b)} = ${num(mixed)}`],
        ]}
      />
      <Para note testId="alg-cmp-note">
        {say(`${base}.note`, { block: 'a + b', three: 3, twice: '2(a + b)', six: 6, mixed: '2a + b', value: num(mixed) })}
      </Para>
    </Block>
  );
}

export function SubstitutionLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.substitution.steps');
  const steps: LessonStep[] = [
    { id: 'replace', title: t(`${base}.replace.title`), body: <ReplaceStep /> },
    { id: 'brackets', title: t(`${base}.brackets.title`), body: <BracketsSubStep /> },
    { id: 'undefined', title: t(`${base}.undefined.title`), body: <UndefinedStep /> },
    { id: 'table', title: t(`${base}.table.title`), body: <TableStep /> },
    { id: 'compound', title: t('algebraUnit.compound.lesson.title'), body: <CompoundStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}

// --- 5. equality of expressions ----------------------------------------------------------------------------------------------------

function ExploreStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.equality.steps.explore');
  const [x, setX] = useState(1);
  const a = at('x^2', { x });
  const b = at('2x', { x });
  const same = num(a) === num(b);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[0, 1, 2, 3, 4]} value={x} onChange={setX} label={t(`${base}.pick`)} testId="alg-eq-x" render={(option) => <MathExpr>{`x = ${option}`}</MathExpr>} />
      <ValueTable testId="alg-eq-table" head={['', `x = ${x}`]} rows={[['x^2', `${x} × ${x} = ${num(a)}`], ['2x', `2 × ${x} = ${num(b)}`]]} />
      <Para note testId="alg-eq-note">
        {say(`${base}.${same ? 'same' : 'differ'}`, { x })}
      </Para>
    </Block>
  );
}

function CounterStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.equality.steps.counter');
  const [x, setX] = useState<number | null>(null);
  const a = x === null ? null : at('3x+1', { x });
  const b = x === null ? null : at('2x+3', { x });
  const differs = a !== null && b !== null && num(a) !== num(b);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Equation>{'3x + 1 = 2x + 3'}</Equation>
      <Choice options={[0, 1, 2, 3, 4]} value={x ?? -99} onChange={setX} label={t(`${base}.pick`)} testId="alg-counter-x" render={(option) => <MathExpr>{`x = ${option}`}</MathExpr>} />
      {x !== null && a !== null && b !== null && (
        <Para testId="alg-counter-result">{say(`${base}.${differs ? 'found' : 'notFound'}`, { x, a: num(a), b: num(b) })}</Para>
      )}
      <Para note>{t(`${base}.note`)}</Para>
    </Block>
  );
}

function StructureStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.equality.steps.structure');
  const [x, setX] = useState(3);
  const figure: AlgFigure = { kind: 'dots', first: x, stages: [{ cells: stageCells({ kind: 'rows', grow: 2, fixed: 0 }, x) }] };
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 3, 4, 5]} value={x} onChange={setX} label={t(`${base}.pick`)} testId="alg-struct-x" render={(option) => <MathExpr>{`x = ${option}`}</MathExpr>} />
      <div data-testid="alg-struct-fig" data-dots={2 * x}>
        <AlgFigureView figure={figure} />
      </div>
      <Equation>{'x + x = 2x'}</Equation>
      <Para note>{say(`${base}.note`, { x, total: 2 * x })}</Para>
    </Block>
  );
}

function DistributeStep() {
  const { t } = useTranslation();
  const say = useSay();
  const base = K('lesson.equality.steps.distribute');
  const [x, setX] = useState(3);
  return (
    <Block>
      <Para>{t(`${base}.intro`)}</Para>
      <Choice options={[1, 2, 3, 5]} value={x} onChange={setX} label={t(`${base}.pick`)} testId="alg-dist-x" render={(option) => <MathExpr>{`x = ${option}`}</MathExpr>} />
      <AlgFigureView figure={{ kind: 'rect', height: '3', parts: [{ label: 'x', width: x }, { label: '2', width: 2 }] }} />
      <Equation testId="alg-dist-a">{`3(${x} + 2) = 3 × ${x + 2} = ${3 * (x + 2)}`}</Equation>
      <Equation testId="alg-dist-b">{`3 × ${x} + 3 × 2 = ${3 * x} + 6 = ${3 * x + 6}`}</Equation>
      <Para note>{say(`${base}.note`, { x })}</Para>
    </Block>
  );
}

export function EqualityLesson({ toPractice }: { toPractice: ReactNode }) {
  const { t } = useTranslation();
  const base = K('lesson.equality.steps');
  const steps: LessonStep[] = [
    { id: 'explore', title: t(`${base}.explore.title`), body: <ExploreStep /> },
    { id: 'counter', title: t(`${base}.counter.title`), body: <CounterStep /> },
    { id: 'structure', title: t(`${base}.structure.title`), body: <StructureStep /> },
    { id: 'distribute', title: t(`${base}.distribute.title`), body: <DistributeStep /> },
  ];
  return <LessonSteps steps={steps} onDone={toPractice} />;
}
