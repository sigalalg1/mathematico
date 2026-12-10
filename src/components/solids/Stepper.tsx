import '../geometry4/units/cuboids/cuboids.css';

/** A whole-number stepper with big buttons (shared by the Grade 4 labs): minus, the value with its label, plus. */
export function Stepper({ label, value, set, id, min = 1, max = 20, unit }: { label: string; value: number; set: (n: number) => void; id: string; min?: number; max?: number; unit?: string }) {
  return (
    <div className="cb-stepper" role="group" aria-label={label}>
      <button type="button" className="geo4-secondary cb-step" data-testid={`${id}-less`} aria-label={`${label} −`} disabled={value <= min} onClick={() => set(value - 1)}>
        −
      </button>
      <span className="cb-step-value" data-testid={`${id}-value`} dir="ltr">
        {label} {value}
        {unit ? ` ${unit}` : ''}
      </span>
      <button type="button" className="geo4-secondary cb-step" data-testid={`${id}-more`} aria-label={`${label} +`} disabled={value >= max} onClick={() => set(value + 1)}>
        +
      </button>
    </div>
  );
}
