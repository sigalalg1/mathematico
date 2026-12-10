import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CuboidViewer } from '../../../solids/CuboidViewer';
import { Stepper } from '../../../solids/Stepper';
import { SolidView } from '../../../signedNumbers/SolidView';
import {
  DEFAULT_VIEW,
  UNITS,
  UnitError,
  boxVolume,
  convert,
  convertWhole,
  type EdgeLabel,
  type UnitId,
  type Vec,
} from '../../../../geometry/solids';
import { axisGroup, edgeById } from '../../../../geometry/solids';
import { formatRational, rat } from '../../../../signedNumbers/rational';
import { EVERYDAY } from '../../../../geometry4/units/volume/capacityFamilies';
import { ltr } from '../../../../geometry4/format';
import './volume.css';
import '../cuboids/cuboids.css';

const text = (dims: readonly number[]): string => ltr(dims.join(' × '));
const lengthLabels = (dims: Vec): EdgeLabel[] => [0, 1, 2].map((axis) => ({ edge: edgeById(axisGroup(axis as 0 | 1 | 2)[0]).name, text: String(dims[axis]), value: dims[axis] }));
const setAt = (dims: Vec, axis: number, n: number): Vec => dims.map((v, i) => (i === axis ? n : v)) as Vec;
const useUnit = () => {
  const { t } = useTranslation();
  return (unit: UnitId): string => t(`solids.unit.${unit}`);
};

// --- 1: ten rows, ten columns, ten layers -----------------------------------------------------------------------------------------------------------------------------------

/** A decimetre cube holds 1000 cubes of 1 cm: one layer of 10 × 10 is drawn, and the layers are counted (never 1000 drawn cubes). */
export function DmCubeDemo() {
  const { t } = useTranslation();
  const unit = useUnit();
  const [layers, setLayers] = useState(1);
  const side = convertWhole(1, 'dm', 'cm')!;
  const layer = side * side;
  return (
    <div className="cb-demo" data-testid="dm-cube">
      <svg className="vb-layer" viewBox="0 0 100 100" role="img" aria-label={t('geometry4.capacity.demo.dm.layerLabel', { n: layer })} data-testid="dm-layer">
        {Array.from({ length: side * side }, (_, i) => (
          <rect key={i} className={`vb-layer-cell${layers > 0 ? ' is-lit' : ''}`} x={(i % side) * 10} y={Math.floor(i / side) * 10} width={10} height={10} />
        ))}
      </svg>
      <Stepper id="dm-layers" label={t('geometry4.capacity.demo.dm.layers')} value={layers} set={setLayers} max={side} />
      <p className="cb-fact" role="status" data-testid="dm-fact">
        {t('geometry4.capacity.demo.dm.fact', { rows: side, cols: side, layer, k: layers, n: layers * layer, cm: unit('cm'), cm3: unit('cm3') })}
      </p>
      {layers === side && (
        <p className="cb-fact is-right" role="status" data-testid="dm-full">
          {t('geometry4.capacity.demo.dm.full', { n: convertWhole(1, 'dm3', 'cm3'), dm: unit('dm'), dm3: unit('dm3'), cm3: unit('cm3'), l: unit('L') })}
        </p>
      )}
    </div>
  );
}

// --- 2: the capacity lab ---------------------------------------------------------------------------------------------------------------------------------------------------------

/** A tank with its edges in dm: fill it by quarters and read the water in mL, in litres and in cups of 250 mL. */
export function CapacityLabDemo() {
  const { t } = useTranslation();
  const unit = useUnit();
  const [dims, setDims] = useState<Vec>([2, 2, 3]);
  const [quarters, setQuarters] = useState(2);
  const litres = boxVolume(dims); // 1 dm³ = 1 L
  const total = convertWhole(litres, 'L', 'mL')!;
  const inTank = (total * quarters) / 4;
  const names = [t('geometry4.volume.edge.l'), t('geometry4.volume.edge.w'), t('geometry4.volume.edge.h')];
  return (
    <div className="cb-demo" data-testid="capacity-lab">
      <SolidView
        figure={{
          kind: 'box',
          dims,
          view: DEFAULT_VIEW,
          edgeLabels: lengthLabels(dims),
          vertexLetters: false,
          summary: 'geometry4.capacity.demo.lab.summary',
          ...(quarters > 0 ? { water: { fraction: quarters / 4 } } : {}),
        }}
        testId="capacity-figure"
      />
      <div className="cb-steppers">
        {names.map((name, axis) => (
          <Stepper key={axis} id={`cl-${axis}`} label={name} value={dims[axis]} set={(n) => setDims((d) => setAt(d, axis, n))} max={5} unit={unit('dm')} />
        ))}
      </div>
      <div className="cv-modes" role="group" aria-label={t('geometry4.capacity.demo.lab.fill')}>
        {[0, 1, 2, 3, 4].map((q) => (
          <button key={q} type="button" className="cv-btn" aria-pressed={quarters === q} data-testid={`cl-fill-${q}`} onClick={() => setQuarters(q)}>
            {q}/4
          </button>
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="cl-fact">
        {t('geometry4.capacity.demo.lab.fact', {
          dims: text(dims),
          dm3: unit('dm3'),
          l: unit('L'),
          ml: unit('mL'),
          litres,
          total,
          water: inTank,
          waterL: formatRational(convert(rat(inTank), 'mL', 'L'), 'decimal'),
          cups: inTank / 250,
        })}
      </p>
      <p className="cb-pick-hint">{t('geometry4.capacity.note.thinWalls')}</p>
    </div>
  );
}

// --- 3: the unit ladder ---------------------------------------------------------------------------------------------------------------------------------------------------------------

const VOLUME_UNITS: UnitId[] = ['cm3', 'mL', 'dm3', 'L', 'm3'];

/** One quantity in every unit of volume, exactly; and a conversion to a length, an area or a mass is refused. */
export function UnitLadderDemo() {
  const { t } = useTranslation();
  const unit = useUnit();
  const [from, setFrom] = useState<UnitId>('dm3');
  const [value, setValue] = useState(2);
  const [wrong, setWrong] = useState<UnitId | null>(null);
  let refused: string | null = null;
  if (wrong) {
    try {
      convert(rat(value), from, wrong);
    } catch (error) {
      if (error instanceof UnitError) refused = error.message;
    }
  }
  return (
    <div className="cb-demo" data-testid="unit-ladder">
      <div className="cv-modes" role="group" aria-label={t('geometry4.capacity.demo.ladder.from')}>
        {VOLUME_UNITS.map((u) => (
          <button key={u} type="button" className="cv-btn" aria-pressed={from === u} data-testid={`ul-from-${u}`} onClick={() => { setFrom(u); setWrong(null); }}>
            {unit(u)}
          </button>
        ))}
      </div>
      <Stepper id="ul-value" label={t('geometry4.capacity.demo.ladder.amount')} value={value} set={(n) => { setValue(n); setWrong(null); }} max={9} unit={unit(from)} />
      <table className="vb-table" data-testid="ul-table">
        <tbody>
          {VOLUME_UNITS.map((u) => (
            <tr key={u} className={u === from || UNITS[u].size === UNITS[from].size ? 'is-match' : ''} data-testid={`ul-row-${u}`}>
              <th scope="row">{unit(u)}</th>
              <td>{formatRational(convert(rat(value), from, u), 'decimal')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cb-fact">{t('geometry4.capacity.demo.ladder.facts', { dm3: unit('dm3'), l: unit('L'), cm3: unit('cm3'), ml: unit('mL'), m3: unit('m3') })}</p>
      <div className="cv-modes" role="group" aria-label={t('geometry4.capacity.demo.ladder.try')}>
        {(['m2', 'm', 'kg'] as UnitId[]).map((u) => (
          <button key={u} type="button" className="cv-btn" aria-pressed={wrong === u} data-testid={`ul-try-${u}`} onClick={() => setWrong(u)}>
            {t('geometry4.capacity.demo.ladder.tryTo', { u: unit(u) })}
          </button>
        ))}
      </div>
      {wrong && (
        <p className="cb-fact is-off" role="status" data-testid="ul-refused">
          {refused ? t('geometry4.capacity.demo.ladder.refused', { from: unit(from), to: unit(wrong) }) : ''}
        </p>
      )}
    </div>
  );
}

// --- 4: floor area times height ------------------------------------------------------------------------------------------------------------------------------------------------

/** A room: the floor area in m² times the height in m is the volume in m³; m² and m³ are different things. */
export function FloorHeightDemo() {
  const { t } = useTranslation();
  const unit = useUnit();
  const [dims, setDims] = useState<Vec>([4, 3, 2]);
  const names = [t('geometry4.volume.edge.l'), t('geometry4.volume.edge.w'), t('geometry4.volume.edge.h')];
  const floor = dims[0] * dims[1];
  const volume = boxVolume(dims);
  return (
    <div className="cb-demo" data-testid="floor-height">
      <CuboidViewer dims={dims} initialView={DEFAULT_VIEW} initialMode="transparent" labels={lengthLabels(dims)} letters={false} testId="cuboid-viewer" />
      <div className="cb-steppers">
        {names.map((name, axis) => (
          <Stepper key={axis} id={`fh-${axis}`} label={name} value={dims[axis]} set={(n) => setDims((d) => setAt(d, axis, n))} max={9} unit={unit('m')} />
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="fh-fact">
        {t('geometry4.capacity.demo.floor.fact', { a: dims[0], b: dims[1], h: dims[2], floor, v: volume, m2: unit('m2'), m3: unit('m3'), m: unit('m') })}
      </p>
      <p className="cb-fact" data-testid="fh-litres">
        {t('geometry4.capacity.demo.floor.litres', { v: volume, n: convertWhole(volume, 'm3', 'L'), m3: unit('m3'), l: unit('L'), dm3: unit('dm3'), dm: convertWhole(volume, 'm3', 'dm3'), big: convertWhole(1, 'm3', 'cm3')?.toLocaleString('en-US'), cm3: unit('cm3') })}
      </p>
    </div>
  );
}

// --- 5: a sensible unit --------------------------------------------------------------------------------------------------------------------------------------------------------------

/** Pick the unit that suits the object: small things in cm³, medium ones in dm³, rooms in m³ (sizes are approximate). */
export function SensibleUnitDemo() {
  const { t } = useTranslation();
  const unit = useUnit();
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const item = EVERYDAY[index];
  const units: ('cm3' | 'dm3' | 'm3')[] = ['cm3', 'dm3', 'm3'];
  return (
    <div className="cb-demo" data-testid="sensible-unit">
      <p className="cb-fact" data-testid="su-thing">
        {t('geometry4.capacity.demo.sensible.ask', { thing: t(`geometry4.capacity.thing.${item.id}`) })}
      </p>
      <div className="cv-modes" role="group" aria-label={t('geometry4.capacity.demo.sensible.ask', { thing: t(`geometry4.capacity.thing.${item.id}`) })}>
        {units.map((u) => (
          <button key={u} type="button" className="cv-btn" aria-pressed={picked === u} data-testid={`su-pick-${u}`} onClick={() => setPicked(u)}>
            {unit(u)}
          </button>
        ))}
      </div>
      {picked && (
        <p className={`cb-fact ${picked === item.unit ? 'is-right' : 'is-off'}`} role="status" data-testid="su-fact">
          {t(picked === item.unit ? 'geometry4.capacity.fb.sensible.ok' : units.indexOf(picked as 'cm3') < units.indexOf(item.unit) ? 'geometry4.capacity.fb.sensible.tooSmall' : 'geometry4.capacity.fb.sensible.tooBig', {
            thing: t(`geometry4.capacity.thing.${item.id}`),
            u: unit(item.unit),
          })}
        </p>
      )}
      <div className="cv-modes">
        <button type="button" className="cv-btn" data-testid="su-next" onClick={() => { setIndex((index + 1) % EVERYDAY.length); setPicked(null); }}>
          {t('geometry4.capacity.demo.sensible.next')}
        </button>
      </div>
      <p className="cb-pick-hint">{t('geometry4.capacity.note.approx')}</p>
    </div>
  );
}
