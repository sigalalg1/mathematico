import { useTranslation } from 'react-i18next';
import type { PlaceBlocks } from '../types';

/*
 * Base-ten blocks, drawn from the same hundreds/tens/ones the question asked about: a flat is a hundred (10 x 10),
 * a rod is a ten, a cube is a one. Pieces that are "taken away" are struck out with a cross (not by colour alone).
 */

interface BaseTenProps extends PlaceBlocks {
  crossedTens?: number;
  crossedOnes?: number;
  /** Piece size in px of one flat edge. */
  size?: number;
}

function Cross({ width, height }: { width: number; height: number }) {
  return (
    <g className="g2-cross">
      <line x1={1} y1={1} x2={width - 1} y2={height - 1} />
      <line x1={width - 1} y1={1} x2={1} y2={height - 1} />
    </g>
  );
}

export function BaseTen({ hundreds, tens, ones, crossedTens = 0, crossedOnes = 0, size }: BaseTenProps) {
  const { t } = useTranslation();
  const edge = size ?? (hundreds > 4 ? 30 : 40);
  const rodWidth = Math.max(8, Math.round(edge / 4));
  const cube = Math.max(8, Math.round(edge / 4));
  return (
    <div className="g2-base10" dir="ltr" role="img" aria-label={t('grade2A.common.visual.blocks', { hundreds, tens, ones })} data-testid="g2-blocks">
      {hundreds > 0 && (
        <div className="g2-b10-group">
          {Array.from({ length: hundreds }, (_, flat) => (
            <svg key={flat} className="g2-flat" width={edge} height={edge} viewBox="0 0 40 40" aria-hidden="true">
              <rect x={0.5} y={0.5} width={39} height={39} rx={3} className="g2-flat-body" />
              {Array.from({ length: 9 }, (_, line) => (
                <g key={line}>
                  <line x1={(line + 1) * 4} x2={(line + 1) * 4} y1={0.5} y2={39.5} className="g2-b10-line" />
                  <line y1={(line + 1) * 4} y2={(line + 1) * 4} x1={0.5} x2={39.5} className="g2-b10-line" />
                </g>
              ))}
            </svg>
          ))}
        </div>
      )}
      {tens > 0 && (
        <div className="g2-b10-group">
          {Array.from({ length: tens }, (_, rod) => {
            const crossed = rod >= tens - crossedTens;
            return (
              <svg key={rod} className={crossed ? 'g2-rod2 is-crossed' : 'g2-rod2'} width={rodWidth} height={edge} viewBox={`0 0 ${rodWidth} ${edge}`} aria-hidden="true">
                <rect x={0.5} y={0.5} width={rodWidth - 1} height={edge - 1} rx={2} className="g2-rod2-body" />
                {Array.from({ length: 9 }, (_, line) => (
                  <line key={line} x1={0.5} x2={rodWidth - 0.5} y1={((line + 1) * edge) / 10} y2={((line + 1) * edge) / 10} className="g2-b10-line" />
                ))}
                {crossed && <Cross width={rodWidth} height={edge} />}
              </svg>
            );
          })}
        </div>
      )}
      {ones > 0 && (
        <div className="g2-b10-ones" style={{ gridTemplateColumns: `repeat(${Math.min(ones, 5)}, ${cube}px)` }}>
          {Array.from({ length: ones }, (_, unit) => {
            const crossed = unit >= ones - crossedOnes;
            return (
              <svg key={unit} className={crossed ? 'g2-cube is-crossed' : 'g2-cube'} width={cube} height={cube} viewBox={`0 0 ${cube} ${cube}`} aria-hidden="true">
                <rect x={0.5} y={0.5} width={cube - 1} height={cube - 1} rx={2} className="g2-cube-body" />
                {crossed && <Cross width={cube} height={cube} />}
              </svg>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BlockSum({ a, b }: { a: PlaceBlocks; b: PlaceBlocks }) {
  return (
    <div className="g2-block-sum" dir="ltr">
      <BaseTen {...a} size={a.hundreds + b.hundreds > 0 ? 36 : 32} />
      <span className="g2-op" aria-hidden="true">
        +
      </span>
      <BaseTen {...b} size={a.hundreds + b.hundreds > 0 ? 36 : 32} />
    </div>
  );
}

export function BlockPair({ a, b }: { a: PlaceBlocks; b: PlaceBlocks }) {
  const { t } = useTranslation();
  return (
    <div className="g2-pair" dir="ltr">
      {([['A', a], ['B', b]] as const).map(([label, group]) => (
        <figure key={label} className="g2-pair-group">
          <BaseTen {...group} size={group.hundreds > 0 ? 28 : 36} />
          <figcaption>{t(`grade2A.common.compare.group${label}`)}</figcaption>
        </figure>
      ))}
    </div>
  );
}
