import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Mark } from '../../../../geometry4/question';
import type { SymFig } from '../../../../geometry4/symFigure';
import { SymFigure } from './SymFigure';
import { normalizeTurn, useFold } from './symHooks';

interface FoldToolProps {
  fig: SymFig;
  label: string;
  marks?: Record<string, Mark>;
  children?: ReactNode;
}

/** The figure with one button per fold line (vertical, horizontal, two diagonals). Shows the overlay; never says whether the halves match. */
export function FoldTool({ fig, label, marks }: FoldToolProps) {
  const { t } = useTranslation();
  const { fold, toggle, reset } = useFold();
  const folds = fig.folds ?? [];
  return (
    <div className="sym-tool" data-testid="sym-fold-tool">
      <SymFigure fig={fig} label={label} fold={fold} marks={marks} />
      <div className="sym-tool-row" role="group" aria-label={t('geometry4.symmetry.fold.group')}>
        {folds.map((f) => (
          <button key={f.id} type="button" className="sym-btn" aria-pressed={fold?.id === f.id && fold.progress >= 0.5} data-testid={`sym-fold-${f.id}`} onClick={() => toggle(f.id)}>
            {t(`geometry4.symmetry.fold.${f.id}`)}
          </button>
        ))}
        <button type="button" className="sym-btn" data-testid="sym-fold-reset" disabled={fold === null} onClick={reset}>
          {t('geometry4.symmetry.fold.reset')}
        </button>
      </div>
    </div>
  );
}

interface TurnToolProps {
  fig: SymFig;
  label: string;
  /** Snap step of the slider and the step buttons, in degrees. */
  step: number;
  value: number;
  onChange: (deg: number) => void;
  disabled?: boolean;
  /** Guided mode only: say whether the figure fits at this angle. Never passed during independent assessment. */
  fit?: boolean | null;
  /** Quick snap buttons (only the angles that are whole steps are shown). */
  snaps?: number[];
  /** Size of the step buttons when it differs from the slider's snap step. */
  buttonStep?: number;
}

/** The figure turning about its marked centre over its ghost outline: slider that snaps, step buttons, quick snap angles; a keyboard needs no drag. */
export function TurnTool({ fig, label, step, value, onChange, disabled = false, fit = null, snaps = [60, 90, 120, 180], buttonStep = step }: TurnToolProps) {
  const { t } = useTranslation();
  const set = (deg: number) => onChange(normalizeTurn(deg));
  return (
    <div className="sym-tool" data-testid="sym-turn-tool">
      <SymFigure fig={fig} label={label} turnDeg={value} />
      <div className="sym-tool-row">
        <button type="button" className="sym-btn" data-testid="sym-turn-minus" disabled={disabled || value <= 0} aria-label={t('geometry4.symmetry.turn.minus', { step: buttonStep })} onClick={() => set(value - buttonStep)}>
          −{buttonStep}°
        </button>
        <span className="sym-angle" role="status" aria-live="polite" data-testid="sym-turn-angle" aria-label={t('geometry4.symmetry.turn.angleLabel', { deg: value })}>
          {value}°
        </span>
        <button type="button" className="sym-btn" data-testid="sym-turn-plus" disabled={disabled || value >= 360} aria-label={t('geometry4.symmetry.turn.plus', { step: buttonStep })} onClick={() => set(value + buttonStep)}>
          +{buttonStep}°
        </button>
      </div>
      <input
        className="sym-slider"
        type="range"
        min={0}
        max={360}
        step={step}
        value={value}
        disabled={disabled}
        data-testid="sym-turn-slider"
        aria-label={t('geometry4.symmetry.turn.slider')}
        aria-valuetext={t('geometry4.symmetry.turn.angleLabel', { deg: value })}
        onChange={(event) => set(Number(event.target.value))}
      />
      <div className="sym-tool-row" role="group" aria-label={t('geometry4.symmetry.turn.snaps')}>
        {snaps
          .filter((a) => a % step === 0)
          .map((a) => (
            <button key={a} type="button" className="sym-btn" aria-pressed={value === a} disabled={disabled} data-testid={`sym-turn-snap-${a}`} onClick={() => set(a)}>
              {a}°
            </button>
          ))}
        <button type="button" className="sym-btn" data-testid="sym-turn-reset" disabled={disabled || value === 0} onClick={() => set(0)}>
          {t('geometry4.symmetry.turn.reset')}
        </button>
      </div>
      {fit !== null && (
        <p className={`sym-fit ${fit ? 'is-yes' : 'is-no'}`} role="status" aria-live="polite" data-testid="sym-turn-fit">
          {t(fit ? 'geometry4.symmetry.turn.fits' : 'geometry4.symmetry.turn.noFit')}
        </p>
      )}
    </div>
  );
}

/** A figure that turns (slider, as a tool) or folds (buttons, as a tool) or is just drawn; used above choice, count and multi answers. */
export function ToolFigure({ fig, label, marks }: { fig: SymFig; label: string; marks?: Record<string, Mark> }) {
  const [deg, setDeg] = useState(0);
  const turns = fig.polys.some((p) => p.turns);
  if (turns) return <TurnTool fig={fig} label={label} step={3} buttonStep={15} snaps={[45, 60, 72, 90, 120, 180]} value={deg} onChange={setDeg} />;
  if ((fig.folds?.length ?? 0) > 0) return <FoldTool fig={fig} label={label} marks={marks} />;
  return <SymFigure fig={fig} label={label} marks={marks} />;
}
