import { useTranslation } from 'react-i18next';
import { handAngles, numeralPosition, polar, type ClockTime } from '../../../grade1Late/clock';

const CENTER = { x: 100, y: 100 };

interface ClockFaceProps {
  time: ClockTime;
  /** Pixel size of the square face. */
  size?: number;
  compact?: boolean;
}

/**
 * An analogue clock whose hands come from `handAngles(time)` (the Grade 1
 * geometry helper): the same data as the answer. The face is always drawn
 * left to right, 12 on top, also on a right-to-left page.
 */
export function ClockFace({ time, size = 200, compact = false }: ClockFaceProps) {
  const { t } = useTranslation();
  const angles = handAngles(time);
  const hourTip = polar(CENTER, 46, angles.hour);
  const minuteTip = polar(CENTER, 72, angles.minute);
  return (
    <svg
      className="g2m-clock"
      viewBox="0 0 200 200"
      width={size}
      height={size}
      direction="ltr"
      role="img"
      aria-label={t('grade2Time.clock.alt')}
      data-hour={time.hour}
      data-minute={time.minute}
    >
      <circle className="g2m-clock-face" cx={100} cy={100} r={95} />
      {Array.from({ length: 60 }, (_, tick) => {
        const major = tick % 5 === 0;
        const outer = polar(CENTER, 89, tick * 6);
        const inner = polar(CENTER, major ? 80 : 84, tick * 6);
        return <line key={tick} className={major ? 'g2m-clock-tick is-major' : 'g2m-clock-tick'} x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} />;
      })}
      {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
        const at = numeralPosition(CENTER, 66, n);
        return (
          <text key={n} className="g2m-clock-numeral" x={at.x} y={at.y} fontSize={compact ? 24 : 20} textAnchor="middle" dominantBaseline="central">
            {n}
          </text>
        );
      })}
      <line className="g2m-clock-hand is-hour" data-testid="g2-hour-hand" x1={CENTER.x} y1={CENTER.y} x2={hourTip.x} y2={hourTip.y} />
      <line className="g2m-clock-hand is-minute" data-testid="g2-minute-hand" x1={CENTER.x} y1={CENTER.y} x2={minuteTip.x} y2={minuteTip.y} />
      <circle className="g2m-clock-pin" cx={100} cy={100} r={6} />
    </svg>
  );
}
