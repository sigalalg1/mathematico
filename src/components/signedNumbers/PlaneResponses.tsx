/**
 * Answer controls for the coordinate units: points typed as numbers (and, where
 * asked, placed by tapping the plane) and "choose every one that fits".
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NumberEntry } from './NumberEntry';
import { MathExpr } from './MathExpr';
import { PlaneView } from './PlaneView';
import { display, superscripts } from '../../signedNumbers/exprTree';
import { formatRational, parseRational } from '../../signedNumbers/rational';
import { encodeMulti, type ChoiceOption, type SignedQuestion } from '../../signedNumbers/question';
import { encodePoints, ptText, type Pt } from '../../signedNumbers/plane/planeModel';
import './PlaneView.css';

type PointsSpec = Extract<SignedQuestion['response'], { type: 'points' }>;
type MultiSpec = Extract<SignedQuestion['response'], { type: 'multi' }>;

interface BaseProps {
  question: SignedQuestion;
  answered: boolean;
  right: boolean;
  locked: boolean;
  submit: (answer: string) => void;
}

const LRI = '⁦';
const PDI = '⁩';
const stateClass = (answered: boolean, right: boolean) => (answered ? (right ? ' is-correct' : ' is-wrong') : '');

export function PointsResponse({ question, spec, answered, right, locked, submit }: BaseProps & { spec: PointsSpec }) {
  const { t } = useTranslation();
  const [xText, setXText] = useState('');
  const [yText, setYText] = useState('');
  const [points, setPoints] = useState<Pt[]>([]);
  const x = parseRational(xText);
  const y = parseRational(yText);
  const typed: Pt | null = x && y ? { x, y } : null;
  const many = spec.mode !== 'one';
  // `list` and `many` ask for an exact number of points; `set` takes as many as the student finds.
  const counted = spec.mode === 'list' || spec.mode === 'many';
  const need = counted ? (spec.count ?? 4) : 1;
  const same = (a: Pt, b: Pt) => a.x.n === b.x.n && a.x.d === b.x.d && a.y.n === b.y.n && a.y.d === b.y.d;

  const addTyped = () => {
    if (!typed || locked) return;
    if (!points.some((p) => same(p, typed))) setPoints((current) => (counted && current.length >= need ? current : [...current, typed]));
    setXText('');
    setYText('');
  };
  const all: Pt[] = many ? (typed && !points.some((p) => same(p, typed)) && (!counted || points.length < need) ? [...points, typed] : points) : typed ? [typed] : [];
  const ready = counted ? all.length === need : all.length > 0;
  const send = () => ready && !locked && submit(encodePoints(all));

  const pickFromPlane = (point: Pt) => {
    setXText(formatRational(point.x));
    setYText(formatRational(point.y));
  };

  return (
    <>
      {question.plane && spec.tap && (
        <PlaneView
          figure={question.plane}
          revealed={answered}
          interaction={{ snap: question.plane.x.step, onPick: pickFromPlane, picked: typed ? [typed] : [], disabled: locked }}
        />
      )}
      <p className="sn-hint">{t(spec.tap ? 'coordUnit.common.tapHint' : 'coordUnit.common.typeHint')}</p>
      <div className={`sn-points${stateClass(answered, right)}`} data-testid="sn-points">
        <div className="sn-points-fields">
          <label className="sn-open-field">
            <span className="sn-open-name">x =</span>
            <NumberEntry value={xText} onChange={setXText} onSubmit={many ? addTyped : send} disabled={locked} label={t('coordUnit.common.xField')} testId="sn-pt-x" />
          </label>
          <label className="sn-open-field">
            <span className="sn-open-name">y =</span>
            <NumberEntry value={yText} onChange={setYText} onSubmit={many ? addTyped : send} disabled={locked} label={t('coordUnit.common.yField')} testId="sn-pt-y" />
          </label>
        </div>
        {many && (
          <>
            <button type="button" className="sn-add" data-testid="sn-pt-add" onClick={addTyped} disabled={!typed || locked || (counted && points.length >= need)}>
              {t('coordUnit.common.addPoint')}
            </button>
            <ul className="sn-chips" aria-label={t('coordUnit.common.yourPoints')} data-testid="sn-pt-list">
              {points.map((p, index) => (
                <li key={`${index}-${encodePoints([p])}`}>
                  <button
                    type="button"
                    className="sn-chip"
                    data-testid={`sn-pt-chip-${index}`}
                    disabled={locked}
                    aria-label={t('coordUnit.common.removePoint', { point: `${LRI}${display(ptText(p))}${PDI}` })}
                    onClick={() => setPoints((current) => current.filter((_, at) => at !== index))}
                  >
                    <MathExpr>{display(ptText(p))}</MathExpr> ×
                  </button>
                </li>
              ))}
            </ul>
            {counted && (
              <p className="sn-hint" data-testid="sn-pt-count">
                {t('coordUnit.common.pointsCount', { have: Math.min(all.length, need), need })}
              </p>
            )}
          </>
        )}
      </div>
      <button type="button" className="sn-check" data-testid="sn-check" disabled={!ready || locked} onClick={send}>
        {t('signedFoundation.common.check')}
      </button>
    </>
  );
}

function optionText(option: ChoiceOption, t: (key: string, values?: Record<string, string>) => string) {
  if (!option.labelKey) return <MathExpr>{option.label ?? option.id}</MathExpr>;
  const values = Object.fromEntries(Object.entries(option.labelValues ?? {}).map(([name, value]) => [name, `${LRI}${String(value).replace(/(^|[^\p{L}\p{N}])-(?=\d)/gu, '$1−')}${PDI}`]));
  return superscripts(t(option.labelKey, values));
}

export function MultiResponse({ spec, answered, locked, submit }: BaseProps & { spec: MultiSpec }) {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<string[]>([]);
  const toggle = (id: string) => setChosen((current) => (current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]));
  return (
    <>
      <p className="sn-hint">{t('coordUnit.common.multiHint')}</p>
      <div className="sn-options sn-multi" role="group" aria-label={t('signedFoundation.common.choices')}>
        {spec.options.map((option) => {
          const isCorrect = spec.correctIds.includes(option.id);
          const picked = chosen.includes(option.id);
          const state = answered ? (isCorrect ? ' is-correct' : picked ? ' is-wrong' : '') : picked ? ' is-picked' : '';
          return (
            <button
              key={option.id}
              type="button"
              className={`sn-option${state}`}
              data-testid={`sn-multi-${option.id}`}
              aria-pressed={picked}
              disabled={locked}
              onClick={() => toggle(option.id)}
            >
              <span className="sn-multi-box" aria-hidden="true">
                {picked ? '☑' : '☐'}
              </span>{' '}
              {optionText(option, t)}
            </button>
          );
        })}
      </div>
      <button type="button" className="sn-check" data-testid="sn-check" disabled={chosen.length === 0 || locked} onClick={() => submit(encodeMulti(chosen))}>
        {t('signedFoundation.common.check')}
      </button>
    </>
  );
}
