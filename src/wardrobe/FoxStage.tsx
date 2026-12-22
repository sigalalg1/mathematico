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
  /** A small second copy (the header chip): its own class and test id, and no per-item attributes, so page queries stay unique. */
  mini?: boolean;
}

export function FoxStage({ look, label, className, mini = false }: FoxStageProps) {
  const layers = LOOK_SLOTS.map((slot) => {
    const item = look[slot] ? findItem(look[slot]) : undefined;
    const placement = item ? PLACEMENTS[item.id] : undefined;
    return item && placement ? { item, placement } : null;
  }).filter((layer): layer is NonNullable<typeof layer> => layer !== null);

  return (
    <div className={`fox-stage-box${className ? ` ${className}` : ''}`}>
      <div className={mini ? 'fox-stage-mini' : 'fox-stage'} role="img" aria-label={label} data-testid={mini ? 'fox-stage-mini' : 'fox-stage'} style={stageVars}>
        <img className="fox-stage-base" src={FOX_BASE_IMAGE} alt="" draggable={false} style={{ ...baseBoxStyle(), zIndex: BASE_Z }} />
        {layers.flatMap(({ item, placement }) =>
          [placement, ...(placement.also ?? [])].map((p, index) => (
            <img
              key={`${item.id}-${index}`}
              className="fox-stage-item"
              {...(mini ? {} : index === 0 ? { 'data-item': item.id } : { 'data-item-copy': item.id })}
              data-slot={mini ? undefined : item.slot}
              src={item.wornImage ?? item.image}
              alt=""
              draggable={false}
              style={{ ...placementStyle(p), zIndex: SLOT_Z[item.slot] }}
            />
          )),
        )}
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

/**
 * The ready-made "fox uses the item" picture (animated webp, square) in the same stage area as the dress-up fox. It is only
 * mounted while it is shown, so nothing is fetched before the child asks. With reduced motion the still is shown instead.
 * A load failure is reported so the screen can go back to the dress-up fox.
 */
export function FoxAnimStage({ src, still, animate, label, onError }: { src: string; still: string; animate: boolean; label: string; onError: () => void }) {
  return (
    <div className="fox-stage-box">
      <div className="fox-stage fox-stage-anim" role="img" aria-label={label} data-testid="fox-stage-anim" data-animated={animate ? 'true' : 'false'} style={{ aspectRatio: '1' }}>
        <img className="fox-anim-img" src={animate ? src : still} alt="" draggable={false} onError={onError} data-testid="fox-anim-img" />
      </div>
    </div>
  );
}
