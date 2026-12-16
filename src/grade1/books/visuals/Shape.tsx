import type { BShape } from '../types';

const STAR_POINTS = Array.from({ length: 10 }, (_, i) => {
  const radius = i % 2 === 0 ? 1 : 0.45;
  const angle = (Math.PI / 5) * i - Math.PI / 2;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
});

/** A flat shape centred at (x, y) with radius r. Shapes differ by outline, never by colour alone. */
export function ShapeGlyph({ shape, x = 0, y = 0, r = 14 }: { shape: BShape; x?: number; y?: number; r?: number }) {
  const className = `b1-shape b1-shape-${shape}`;
  switch (shape) {
    case 'circle':
      return <circle className={className} cx={x} cy={y} r={r} />;
    case 'square':
      return <rect className={className} x={x - r * 0.9} y={y - r * 0.9} width={r * 1.8} height={r * 1.8} rx={r * 0.18} />;
    case 'triangle':
      return <polygon className={className} points={`${x},${y - r} ${x + r * 1.05},${y + r * 0.85} ${x - r * 1.05},${y + r * 0.85}`} />;
    case 'star':
      return <polygon className={className} points={STAR_POINTS.map(([px, py]) => `${(x + px * r * 1.15).toFixed(2)},${(y + py * r * 1.15).toFixed(2)}`).join(' ')} />;
    case 'diamond':
      return <polygon className={className} points={`${x},${y - r * 1.1} ${x + r * 0.8},${y} ${x},${y + r * 1.1} ${x - r * 0.8},${y}`} />;
    case 'heart':
      return (
        <path
          className={className}
          d={`M${x} ${y + r * 0.95} C${x - r * 1.5} ${y - r * 0.1} ${x - r * 0.8} ${y - r * 1.05} ${x} ${y - r * 0.35} C${x + r * 0.8} ${y - r * 1.05} ${x + r * 1.5} ${y - r * 0.1} ${x} ${y + r * 0.95}Z`}
        />
      );
  }
}

/** A single shape as a small stand-alone picture (answer buttons). */
export function ShapeIcon({ shape, size = 44 }: { shape: BShape; size?: number }) {
  return (
    <svg className="b1-shape-icon" viewBox="-20 -20 40 40" width={size} height={size} aria-hidden="true" focusable="false">
      <ShapeGlyph shape={shape} r={15} />
    </svg>
  );
}
