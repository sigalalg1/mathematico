import type { CSSProperties } from 'react';
import { BASE_Z, PLACEMENTS, SLOT_Z, STAGE_ASPECT, baseBoxStyle, placementStyle } from './placement';
import { FOX_BASE_IMAGE, LOOK_SLOTS, findItem } from './manifest';

/*
 * The dress-up preview: the standing fox with the worn accessories on top. Everything is percentage-positioned inside
 * one aspect-ratio box (see placement.ts), so it looks the same at any size. `look` maps a slot to an item id.
 */

const stageVars = { aspectRatio: String(STAGE_ASPECT), '--fox-aspect': String(STAGE_ASPECT) } as CSSProperties;

export interface FoxStageProps {
  look: Record<string, string>;
  /** Accessible name of the whole picture. */
  label: string;
  className?: string;
}

export function FoxStage({ look, label, className }: FoxStageProps) {
  const layers = LOOK_SLOTS.map((slot) => {
    const item = look[slot] ? findItem(look[slot]) : undefined;
    const placement = item ? PLACEMENTS[item.id] : undefined;
    return item && placement ? { item, placement } : null;
  }).filter((layer): layer is NonNullable<typeof layer> => layer !== null);

  return (
    <div className={`fox-stage-box${className ? ` ${className}` : ''}`}>
      <div className="fox-stage" role="img" aria-label={label} data-testid="fox-stage" style={stageVars}>
        <img className="fox-stage-base" src={FOX_BASE_IMAGE} alt="" draggable={false} style={{ ...baseBoxStyle(), zIndex: BASE_Z }} />
        {layers.map(({ item, placement }) => (
          <img
            key={item.id}
            className="fox-stage-item"
            data-item={item.id}
            data-slot={item.slot}
            src={item.image}
            alt=""
            draggable={false}
            style={{ ...placementStyle(placement), zIndex: SLOT_Z[item.slot] }}
          />
        ))}
      </div>
    </div>
  );
}

/** One of the dance sprite strips (8 frames in a row, 227x300 each) filling the same box as the still fox. */
export function FoxDanceStage({ sprite, animate, label }: { sprite: string; animate: boolean; label: string }) {
  return (
    <div className="fox-stage-box">
      <div className="fox-stage" role="img" aria-label={label} data-testid="fox-stage-dance" style={stageVars}>
        <div
          className={`fox-stage-dance${animate ? ' is-animated' : ''}`}
          style={{ backgroundImage: `url(${sprite})` }}
          data-animated={animate ? 'true' : 'false'}
        />
      </div>
    </div>
  );
}
