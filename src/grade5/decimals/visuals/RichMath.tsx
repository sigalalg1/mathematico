import type { ReactNode } from 'react';
import { FractionNotation } from '../../../components/FractionNotation';
import { MathText } from '../../../components/MathText';

const FRACTION = /(\d+ \d+\/\d+|\d+\/\d+)/g;

/**
 * Writes an expression left to right. `3/4` and `2 3/4` become stacked fractions (a mixed number is the whole part
 * next to the fraction), everything else stays plain text. No slash is ever shown as a fraction.
 */
export function RichMath({ text, className, size = 'md' }: { text: string; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  const parts: ReactNode[] = text.split(FRACTION).map((part, index) => {
    const mixed = /^(\d+) (\d+)\/(\d+)$/.exec(part);
    if (mixed) {
      return (
        <span key={index} className="g5-mixed">
          <span className="g5-mixed-whole">{mixed[1]}</span>
          <FractionNotation numerator={Number(mixed[2])} denominator={Number(mixed[3])} size={size} />
        </span>
      );
    }
    const simple = /^(\d+)\/(\d+)$/.exec(part);
    if (simple) return <FractionNotation key={index} numerator={Number(simple[1])} denominator={Number(simple[2])} size={size} />;
    return part ? <span key={index}>{part}</span> : null;
  });
  return (
    <MathText className={`g5-rich${className ? ` ${className}` : ''}`}>
      {parts}
    </MathText>
  );
}
