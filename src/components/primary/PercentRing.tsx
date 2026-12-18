import './summaryReview.css';

interface PercentRingProps {
  percent: number;
  label: string;
  testId?: string;
}

const RADIUS = 42;
const CIRC = 2 * Math.PI * RADIUS;

/** Donut showing the correct share in green; the number sits in the middle. */
export function PercentRing({ percent, label, testId }: PercentRingProps) {
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="sr-ring" role="img" aria-label={label} data-testid={testId}>
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle className="sr-ring-track" cx="50" cy="50" r={RADIUS} />
        <circle
          className="sr-ring-fill"
          cx="50"
          cy="50"
          r={RADIUS}
          strokeDasharray={`${(CIRC * p) / 100} ${CIRC}`}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <span className="sr-ring-num" aria-hidden="true" dir="ltr">
        {p}%
      </span>
    </div>
  );
}
