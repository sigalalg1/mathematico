import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Stepper } from '../../../solids/Stepper';
import {
  MATERIALS,
  WATER_GRAMS_PER_LITRE,
  byMassDescending,
  convert,
  convertWhole,
  identifyMaterial,
  massOf,
  materialById,
  type MaterialId,
  type UnitId,
} from '../../../../geometry/solids';
import { formatRational, rat } from '../../../../signedNumbers/rational';
import './volume.css';
import '../cuboids/cuboids.css';

const useNames = () => {
  const { t } = useTranslation();
  return {
    material: (id: MaterialId): string => t(`geometry4.density.material.${id}`),
    unit: (unit: UnitId): string => t(`solids.unit.${unit}`),
  };
};

// --- 1: water ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------

/** Water is about 1 g in each cm³: 1 mL is about 1 g, so 1 L is about 1000 g = 1 kg. */
export function WaterDemo() {
  const { t } = useTranslation();
  const { unit } = useNames();
  const [litres, setLitres] = useState(2);
  const ml = convertWhole(litres, 'L', 'mL')!;
  const grams = massOf(materialById('water'), convertWhole(ml, 'mL', 'cm3')!);
  return (
    <div className="cb-demo" data-testid="water-demo">
      <Stepper id="wd-litres" label={t('geometry4.density.demo.water.litres')} value={litres} set={setLitres} max={9} unit={unit('L')} />
      <p className="cb-fact" role="status" data-testid="wd-fact">
        {t('geometry4.density.demo.water.fact', { l: litres, ml, g: grams, kg: convertWhole(grams, 'g', 'kg'), per: WATER_GRAMS_PER_LITRE, lu: unit('L'), mlu: unit('mL'), gu: unit('g'), ku: unit('kg') })}
      </p>
      <p className="cb-pick-hint">{t('geometry4.density.note.approx')}</p>
    </div>
  );
}

// --- 2: the material lab ---------------------------------------------------------------------------------------------------------------------------------------------------------------

const VOLUMES = [1, 2, 5, 10, 50, 100, 250];

/** Choose a material and a volume, predict what the scale will show, then reveal it; and see every material at the same size. */
export function MaterialLabDemo() {
  const { t } = useTranslation();
  const { material, unit } = useNames();
  const [id, setId] = useState<MaterialId>('gold');
  const [volume, setVolume] = useState(10);
  const [guess, setGuess] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const m = materialById(id);
  const mass = massOf(m, volume);
  const guesses = [...new Set([volume, volume + m.density, mass])].sort((a, b) => a - b);
  const reset = () => {
    setGuess(null);
    setRevealed(false);
  };
  const ranked = byMassDescending(MATERIALS.map((x) => x.id));
  return (
    <div className="cb-demo" data-testid="material-lab">
      <div className="cv-modes" role="group" aria-label={t('geometry4.density.demo.lab.material')}>
        {MATERIALS.map((x) => (
          <button key={x.id} type="button" className="cv-btn" aria-pressed={id === x.id} data-testid={`ml-material-${x.id}`} onClick={() => { setId(x.id); reset(); }}>
            {material(x.id)}
          </button>
        ))}
      </div>
      <div className="cv-modes" role="group" aria-label={t('geometry4.density.demo.lab.volume')}>
        {VOLUMES.map((v) => (
          <button key={v} type="button" className="cv-btn" aria-pressed={volume === v} data-testid={`ml-volume-${v}`} onClick={() => { setVolume(v); reset(); }}>
            {v} {unit('cm3')}
          </button>
        ))}
      </div>
      <p className="cb-fact">{t('geometry4.density.demo.lab.predict', { material: material(id), v: volume, d: m.density, cm3: unit('cm3'), g: unit('g') })}</p>
      <div className="cv-modes" role="group" aria-label={t('geometry4.density.demo.lab.guess')}>
        {guesses.map((n) => (
          <button key={n} type="button" className="cv-btn" aria-pressed={guess === n} data-testid={`ml-guess-${n}`} onClick={() => setGuess(n)}>
            {n} {unit('g')}
          </button>
        ))}
      </div>
      <div className="cv-modes">
        <button type="button" className="cv-btn" data-testid="ml-reveal" onClick={() => setRevealed(true)}>
          {t('geometry4.density.demo.lab.reveal')}
        </button>
      </div>
      {revealed && (
        <p className={`cb-fact ${guess === null ? '' : guess === mass ? 'is-right' : 'is-off'}`} role="status" data-testid="ml-scale">
          {t('geometry4.density.demo.lab.scale', { v: volume, d: m.density, n: mass, g: unit('g'), cm3: unit('cm3'), kg: formatRational(convert(rat(mass), 'g', 'kg'), 'decimal'), ku: unit('kg') })}
          {guess !== null && ` ${t(guess === mass ? 'geometry4.density.demo.lab.right' : 'geometry4.density.demo.lab.off', { guess })}`}
        </p>
      )}
      <table className="vb-table" data-testid="ml-table">
        <tbody>
          {ranked.map((x) => (
            <tr key={x} className={x === id ? 'is-match' : ''}>
              <th scope="row">{material(x)}</th>
              <td>
                {volume} {unit('cm3')}
              </td>
              <td>
                {massOf(materialById(x), volume)} {unit('g')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cb-pick-hint">{t('geometry4.density.note.exercise')}</p>
    </div>
  );
}

// --- 3: which material -------------------------------------------------------------------------------------------------------------------------------------------------------------------

const SAMPLES: [number, number][] = [
  [80, 10],
  [190, 10],
  [95, 5],
  [90, 10],
  [85, 10],
  [250, 25],
];

/** Divide the mass by the volume to get the mass of 1 cm³, and look it up; a number that is in no row is no material of the table. */
export function IdentifyDemo() {
  const { t } = useTranslation();
  const { material, unit } = useNames();
  const [index, setIndex] = useState(0);
  const [mass, volume] = SAMPLES[index];
  const found = identifyMaterial(mass, volume);
  return (
    <div className="cb-demo" data-testid="identify-demo">
      <div className="cv-modes" role="group" aria-label={t('geometry4.density.demo.identify.pick')}>
        {SAMPLES.map(([g, v], i) => (
          <button key={`${g}-${v}`} type="button" className="cv-btn" aria-pressed={index === i} data-testid={`id-sample-${i}`} onClick={() => setIndex(i)}>
            {g} {unit('g')} / {v} {unit('cm3')}
          </button>
        ))}
      </div>
      <p className={`cb-fact ${found ? 'is-right' : 'is-off'}`} role="status" data-testid="id-fact">
        {found
          ? t('geometry4.density.demo.identify.found', { g: mass, v: volume, d: found.density, material: material(found.id), gu: unit('g'), cm3: unit('cm3') })
          : t('geometry4.density.demo.identify.none', { g: mass, v: volume, gu: unit('g'), cm3: unit('cm3') })}
      </p>
      <table className="vb-table" data-testid="id-table">
        <tbody>
          {MATERIALS.map((x) => (
            <tr key={x.id} className={found?.id === x.id ? 'is-match' : ''}>
              <th scope="row">{material(x.id)}</th>
              <td>
                {x.density} {unit('g')}/{unit('cm3')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// --- 4: grams and kilograms ------------------------------------------------------------------------------------------------------------------------------------------------------------

const MASSES = [250, 1000, 1500, 4750, 12000];

/** The same mass written in grams and in kilograms: 1000 g = 1 kg, exactly. */
export function MixedUnitsDemo() {
  const { t } = useTranslation();
  const { unit } = useNames();
  const [grams, setGrams] = useState(4750);
  const kg = formatRational(convert(rat(grams), 'g', 'kg'), 'decimal');
  return (
    <div className="cb-demo" data-testid="mixed-units">
      <div className="cv-modes" role="group" aria-label={t('geometry4.density.demo.mixed.pick')}>
        {MASSES.map((g) => (
          <button key={g} type="button" className="cv-btn" aria-pressed={grams === g} data-testid={`mu-mass-${g}`} onClick={() => setGrams(g)}>
            {g} {unit('g')}
          </button>
        ))}
      </div>
      <p className="cb-fact" role="status" data-testid="mu-fact">
        {t('geometry4.density.demo.mixed.fact', { g: grams, kg, gu: unit('g'), ku: unit('kg') })}
      </p>
    </div>
  );
}
