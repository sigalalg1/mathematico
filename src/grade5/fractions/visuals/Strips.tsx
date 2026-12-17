import { useTranslation } from 'react-i18next';

interface StripsProps {
  wholes: number;
  parts: number;
  testId?: string;
}

/** `wholes` equal strips under one another, each cut into `parts` cells; the first cell of every strip is coloured (one person's share). */
export function Strips({ wholes, parts, testId = 'g5-strips' }: StripsProps) {
  const { t } = useTranslation();
  const width = 336;
  const height = 26;
  const gap = 8;
  const cell = width / parts;
  const total = wholes * height + (wholes - 1) * gap;
  return (
    <svg className="g5-bar g5-strips" viewBox={`0 0 ${width + 4} ${total + 4}`} role="img" aria-label={t('grade5Fractions.common.visual.strips', { wholes, parts })} data-testid={testId} data-wholes={wholes} data-parts={parts}>
      {Array.from({ length: wholes }, (_, row) => {
        const y = 2 + row * (height + gap);
        return (
          <g key={row}>
            {Array.from({ length: parts }, (_, index) => (
              <rect key={index} x={2 + index * cell} y={y} width={cell} height={height} className={index === 0 ? 'g5-bar-cell is-shaded' : 'g5-bar-cell'} />
            ))}
            {Array.from({ length: parts - 1 }, (_, index) => (
              <line key={`m${index}`} x1={2 + (index + 1) * cell} x2={2 + (index + 1) * cell} y1={y} y2={y + height} className="g5-bar-line" />
            ))}
            <rect x={2} y={y} width={width} height={height} className="g5-bar-frame" />
          </g>
        );
      })}
    </svg>
  );
}
