import { useTranslation } from 'react-i18next';
import { handAngles, numeralPosition, polar, type ClockTime } from '../clock';

const CENTER = { x: 100, y: 100 };

interface ClockFaceProps {
  time: ClockTime;
  /** Pixel size of the square face. */
  size?: number;
  compact?: boolean;
}

/** An analogue clock whose hands come from `handAngles(time)`: the same data as the answer. */
export function ClockFace({ time, size = 220, compact = false }: ClockFaceProps) {
  const { t } = useTranslation();
  const angles = handAngles(time);
  const hourTip = polar(CENTER, 46, angles.hour);
  const minuteTip = polar(CENTER, 72, angles.minute);
  return (
    <svg
      className="g1-clock"
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={t('grade1Late.dataTime.clock.alt')}
      data-hour={time.hour}
      data-minute={time.minute}
    >
      <circle className="g1-clock-face" cx={100} cy={100} r={95} />
      {Array.from({ length: 60 }, (_, tick) => {
        const major = tick % 5 === 0;
        const outer = polar(CENTER, 89, tick * 6);
        const inner = polar(CENTER, major ? 80 : 84, tick * 6);
        return <line key={tick} className={major ? 'g1-clock-tick is-major' : 'g1-clock-tick'} x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} />;
      })}
      {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
        const at = numeralPosition(CENTER, 66, n);
        return (
          <text key={n} className="g1-clock-numeral" x={at.x} y={at.y} fontSize={compact ? 24 : 20} textAnchor="middle" dominantBaseline="central">
            {n}
          </text>
        );
      })}
      <line className="g1-clock-hand is-hour" data-testid="g1-hour-hand" x1={CENTER.x} y1={CENTER.y} x2={hourTip.x} y2={hourTip.y} />
      <line className="g1-clock-hand is-minute" data-testid="g1-minute-hand" x1={CENTER.x} y1={CENTER.y} x2={minuteTip.x} y2={minuteTip.y} />
      <circle className="g1-clock-pin" cx={100} cy={100} r={6} />
    </svg>
  );
}
