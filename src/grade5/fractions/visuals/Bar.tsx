import { useTranslation } from 'react-i18next';

interface BarProps {
  parts: number;
  shaded: number;
  /** Every part cut into this many finer cells (dotted lines); 1 for none. */
  split?: number;
  testId?: string;
}

/** A rectangle divided into equal cells with the first `shaded` cells coloured; the whole is always the same width. */
export function Bar({ parts, shaded, split = 1, testId = 'g5-bar' }: BarProps) {
  const { t } = useTranslation();
  const width = 336;
  const height = 52;
  const cells = parts * split;
  const cell = width / cells;
  const fine = split > 1;
  const filled = shaded * split;
  return (
    <svg className="g5-bar" viewBox={`0 0 ${width + 4} ${height + 4}`} role="img" aria-label={t('grade5Fractions.common.visual.bar', { shaded, parts })} data-testid={testId} data-parts={parts} data-shaded={shaded} data-split={split}>
      {Array.from({ length: cells }, (_, index) => (
        <rect key={index} x={2 + index * cell} y={2} width={cell} height={height} className={index < filled ? 'g5-bar-cell is-shaded' : 'g5-bar-cell'} />
      ))}
      {fine &&
        Array.from({ length: cells - 1 }, (_, index) => ((index + 1) % split === 0 ? null : <line key={index} x1={2 + (index + 1) * cell} x2={2 + (index + 1) * cell} y1={2} y2={height + 2} className="g5-bar-dotted" />))}
      {Array.from({ length: parts - 1 }, (_, index) => (
        <line key={`m${index}`} x1={2 + (index + 1) * (width / parts)} x2={2 + (index + 1) * (width / parts)} y1={2} y2={height + 2} className="g5-bar-line" />
      ))}
      <rect x={2} y={2} width={width} height={height} className="g5-bar-frame" />
    </svg>
  );
}
