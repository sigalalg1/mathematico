import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NetFigure } from '../../../solids/NetFigure';
import { NetFolder } from '../../../solids/NetFolder';
import { NET_COLORS, type NetColor } from '../../../../geometry4/question';
import {
  CUBE_NETS,
  NOT_CUBE_NETS,
  boxNets,
  completionFolds,
  coloringOfNet,
  diagnoseNet,
  foldedFaces,
  hasBlock,
  netArea,
  oppositeColor,
  overlappingPair,
  netConnected,
  rectsOfCells,
  slotCandidates,
  slotId,
  type NetRect,
  type Vec,
} from '../../../../geometry/solids';
import { ltr } from '../../../../geometry4/format';
import '../cuboids/cuboids.css';

const text = (dims: readonly number[]): string => ltr(dims.join(' × '));

function Stepper({ label, value, set, id, max = 5 }: { label: string; value: number; set: (n: number) => void; id: string; max?: number }) {
  return (
    <div className="cb-stepper" role="group" aria-label={label}>
      <button type="button" className="geo4-secondary cb-step" data-testid={`${id}-less`} aria-label={`${label} −`} disabled={value <= 1} onClick={() => set(value - 1)}>
        −
      </button>
      <span className="cb-step-value" data-testid={`${id}-value`} dir="ltr">
        {label} {value}
      </span>
      <button type="button" className="geo4-secondary cb-step" data-testid={`${id}-more`} aria-label={`${label} +`} disabled={value >= max} onClick={() => set(value + 1)}>
        +
      </button>
    </div>
  );
}

// --- 1: predict, then fold ------------------------------------------------------------------------------------------------------------------------

/** A few arrangements of six squares: some fold into a cube and some do not. */
const ARRANGEMENTS = (() => {
  const noBlock = NOT_CUBE_NETS.filter((c) => !hasBlock(c));
  const blocked = NOT_CUBE_NETS.filter(hasBlock);
  const cells = [CUBE_NETS[0], noBlock[0], CUBE_NETS[5], blocked[0], CUBE_NETS[9], noBlock[Math.floor(noBlock.length / 2)]];
  return cells.map((c) => rectsOfCells(c));
})();

/** Predict yes or no for each arrangement; only then does the fold (or the reason it cannot fold) appear. */
export function FoldPredictDemo() {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState<'yes' | 'no' | null>(null);
  const rects = ARRANGEMENTS[index];
  const verdict = diagnoseNet(rects, [1, 1, 1]);
  const reason = verdict.ok ? null : verdict.fault === 'conflict' ? 'block' : 'twoSame';
  return (
    <div className="cb-demo" data-testid="net-predict">
      <NetFigure net={{ rects, caption: String(index + 1) }} label={t('geometry4.nets.ui.netLabel')} testId="demo-net" />
      <p className="cb-fact">{t('geometry4.nets.demo.predict')}</p>
      <div className="cv-modes" role="group" aria-label={t('geometry4.nets.demo.predict')}>
        {(['yes', 'no'] as const).map((g) => (
          <button key={g} type="button" className="cv-btn" aria-pressed={guess === g} data-testid={`predict-${g}`} onClick={() => setGuess(g)}>
            {t(`geometry4.area.opt.${g}`)}
          </button>
        ))}
      </div>
      {guess !== null && (
        <>
          <p className={`cb-fact ${(guess === 'yes') === verdict.ok ? 'is-right' : 'is-off'}`} role="status" data-testid="predict-fact">
            {t((guess === 'yes') === verdict.ok ? 'geometry4.nets.demo.right' : 'geometry4.nets.demo.notYet')} {verdict.ok ? t('geometry4.nets.fb.cubeNet.yes') : t(`geometry4.nets.fb.cubeNet.no.${reason}`)}
          </p>
          <NetFolder rects={rects} label={t('geometry4.nets.ui.foldLabel')} testId="demo-fold" />
        </>
      )}
      <div className="cv-modes" role="group" aria-label={t('geometry4.nets.demo.otherNet')}>
        {ARRANGEMENTS.map((_, i) => (
          <button key={i} type="button" className="cv-btn" aria-pressed={index === i} data-testid={`arrangement-${i}`} onClick={() => { setIndex(i); setGuess(null); }}>
            {i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

// --- 2: the eleven cube nets -------------------------------------------------------------------------------------------------------------------------

export function ElevenNetsDemo() {
  const { t } = useTranslation();
  return (
    <div className="cb-demo" data-testid="net-eleven">
      <div className="nets-gallery">
        {CUBE_NETS.map((cells, i) => (
          <NetFigure key={i} net={{ rects: rectsOfCells(cells) }} compact label={t('geometry4.nets.demo.galleryItem', { n: i + 1 })} testId={`gallery-${i}`} />
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="eleven-fact">
        {t('geometry4.nets.demo.elevenFact', { n: CUBE_NETS.length })}
      </p>
    </div>
  );
}

// --- 3: colours ---------------------------------------------------------------------------------------------------------------------------------------

const DEMO_COLORS: NetColor[] = [NET_COLORS[0], NET_COLORS[1], NET_COLORS[2], NET_COLORS[3], NET_COLORS[4], NET_COLORS[5]];
const COLOR_NET = rectsOfCells(CUBE_NETS[3]);

/** A coloured net: tap a colour to see which colour is opposite it when the net is folded. */
export function ColorDemo() {
  const { t } = useTranslation();
  const [chosen, setChosen] = useState<NetColor | null>(null);
  const colors = useMemo(() => {
    const faces = foldedFaces(COLOR_NET)!;
    // one colour per face of the folded cube, in the order the panels fold
    return faces.map((_, i) => DEMO_COLORS[i]);
  }, []);
  const coloring = coloringOfNet(COLOR_NET, colors)!;
  return (
    <div className="cb-demo" data-testid="net-colors">
      <NetFigure net={{ rects: COLOR_NET, colors }} label={t('geometry4.nets.ui.netLabel')} testId="demo-colornet" />
      <div className="cv-modes" role="group" aria-label={t('geometry4.nets.demo.pickColor')}>
        {colors.map((c) => (
          <button key={c} type="button" className="cv-btn" aria-pressed={chosen === c} data-testid={`color-${c}`} onClick={() => setChosen(c)}>
            {t(`solids.net.color.${c}`)}
          </button>
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="color-fact">
        {chosen ? t('geometry4.nets.demo.oppositeFact', { c: t(`solids.net.color.${chosen}`), o: t(`solids.net.color.${oppositeColor(coloring, chosen)}`) }) : t('geometry4.nets.demo.pickColor')}
      </p>
      <NetFolder rects={COLOR_NET} colors={colors} label={t('geometry4.nets.ui.foldLabel')} testId="demo-colorfold" />
    </div>
  );
}

// --- 4: the net of a box ---------------------------------------------------------------------------------------------------------------------------------

/** Choose a box, see one of its nets on a grid, fold it, and see what happens when one panel is the wrong size. */
export function BoxNetDemo() {
  const { t } = useTranslation();
  const [dims, setDims] = useState<Vec>([2, 3, 4]);
  const [which, setWhich] = useState(0);
  const [broken, setBroken] = useState(false);
  const nets = useMemo(() => boxNets(dims), [dims]);
  const base = nets[which % nets.length];
  const rects: NetRect[] = useMemo(() => {
    if (!broken) return base;
    // make the first panel one unit wider: its sides no longer fit its neighbours
    for (const i of [0, 1, 2, 3, 4, 5]) {
      const next = base.map((r, j) => (j === i ? { ...r, w: r.w + 1 } : r));
      if (!overlappingPair(next) && netConnected(next)) return next;
    }
    return base;
  }, [base, broken]);
  const verdict = diagnoseNet(rects, dims);
  const set = (axis: number, n: number) => {
    setDims((d) => d.map((v, i) => (i === axis ? n : v)) as Vec);
    setWhich(0);
    setBroken(false);
  };
  const names = [t('geometry4.cuboids.demo.length'), t('geometry4.cuboids.demo.width'), t('geometry4.cuboids.demo.height')];
  return (
    <div className="cb-demo" data-testid="net-box">
      <NetFigure net={{ rects, grid: true }} label={t('geometry4.nets.ui.netGridLabel')} testId="demo-boxnet" />
      <div className="cb-steppers">
        {names.map((name, axis) => (
          <Stepper key={axis} id={`box-${axis}`} label={name} value={dims[axis]} set={(n) => set(axis, n)} />
        ))}
      </div>
      <div className="cv-modes">
        <button type="button" className="cv-btn" data-testid="box-another" onClick={() => { setWhich((w) => (w + 1) % nets.length); setBroken(false); }}>
          {t('geometry4.nets.demo.another')}
        </button>
        <button type="button" className="cv-btn" data-testid="box-break" aria-pressed={broken} onClick={() => setBroken((b) => !b)}>
          {t('geometry4.nets.demo.breakIt')}
        </button>
      </div>
      <p className={`cb-fact ${verdict.ok ? 'is-right' : 'is-off'}`} role="status" data-testid="box-fact">
        {verdict.ok ? t('geometry4.nets.demo.boxFolds', { dims: text(dims), area: netArea(rects) }) : t('geometry4.nets.fb.boxNet.no.mismatch', { dims: text(dims) })}
      </p>
      {verdict.ok && <NetFolder rects={rects} label={t('geometry4.nets.ui.foldLabel')} testId="demo-boxfold" />}
    </div>
  );
}

// --- 5: complete a net ---------------------------------------------------------------------------------------------------------------------------------------

const FULL: NetRect[] = rectsOfCells(CUBE_NETS[2]);

/** Two squares of a cube net taken away, keeping the rest in one piece with both gaps against it. */
const PARTIAL: NetRect[] = (() => {
  for (let a = 0; a < 6; a += 1) {
    for (let b = a + 1; b < 6; b += 1) {
      const rest = FULL.filter((_, i) => i !== a && i !== b);
      const offered = new Set(slotCandidates(rest, [1]).map((s) => s.id));
      if (netConnected(rest) && offered.has(slotId(FULL[a])) && offered.has(slotId(FULL[b]))) return rest;
    }
  }
  return FULL.slice(0, 5);
})();

/** Tap places for the missing squares; the validator says at once whether the net folds (exploring, not a test). */
export function CompleteDemo() {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string[]>([]);
  const partial = PARTIAL;
  const slots = useMemo(() => slotCandidates(partial, [1]), [partial]);
  const chosen = slots.filter((s) => picked.includes(s.id)).map((s) => s.rect);
  const missing = 6 - partial.length;
  const done = picked.length === missing;
  const folds = done && completionFolds(partial, chosen, [1, 1, 1]);
  const fault = done && !folds ? (diagnoseNet([...partial, ...chosen], [1, 1, 1]).fault ?? 'noBox') : null;
  return (
    <div className="cb-demo" data-testid="net-complete">
      <NetFigure
        net={{ rects: partial }}
        label={t('geometry4.nets.ui.slotsLabel', { pick: missing })}
        slots={slots}
        selected={picked}
        onToggleSlot={(id) => setPicked((current) => (current.includes(id) ? current.filter((x) => x !== id) : current.length >= missing ? current : [...current, id]))}
        testId="demo-slots"
      />
      <div className="cv-modes">
        <button type="button" className="cv-btn" data-testid="complete-reset" disabled={picked.length === 0} onClick={() => setPicked([])}>
          {t('geometry4.common.reset')}
        </button>
      </div>
      <p className={`cb-fact ${done ? (folds ? 'is-right' : 'is-off') : ''}`} role="status" data-testid="complete-fact">
        {done ? (folds ? t('geometry4.nets.fb.complete.ok', { dims: text([1, 1, 1]) }) : t(`geometry4.nets.fb.complete.${fault === 'overlap' ? 'overlap' : 'fold'}`, { dims: text([1, 1, 1]) })) : t('geometry4.nets.ui.slotsHint', { n: picked.length, pick: missing })}
      </p>
      {folds && <NetFolder rects={[...partial, ...chosen]} label={t('geometry4.nets.ui.foldLabel')} testId="demo-completefold" />}
    </div>
  );
}
