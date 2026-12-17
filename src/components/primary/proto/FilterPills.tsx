import type { ReactNode } from 'react';

interface FilterPillsProps<T extends string | number> {
  /** Accessible name of the group. */
  label: string;
  /** `ariaLabel` gives a short visible label (a Hebrew letter) a full accessible name; `disabled` marks an option with no content. */
  options: readonly { value: T; label: string; ariaLabel?: string; disabled?: boolean; badge?: ReactNode; locked?: boolean }[];
  selected: readonly T[];
  onToggle: (value: T) => void;
  /** Short visible caption in front of the pills ("כיתה"), as in the prototype's filter row. */
  caption?: string;
}

/** Toggle pills (grade filter). Single or multi select is decided by the caller. */
export function FilterPills<T extends string | number>({ label, options, selected, onToggle, caption }: FilterPillsProps<T>) {
  return (
    <div className="cx-pills" role="group" aria-label={label}>
      {caption && (
        <span className="cx-filter-label" aria-hidden="true">
          {caption}
        </span>
      )}
      {options.map((option) => {
        const on = selected.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            className={`cx-pill${on ? ' is-selected' : ''}`}
            aria-pressed={on}
            data-locked={option.locked ? 'true' : undefined}
            aria-label={option.ariaLabel}
            disabled={option.disabled}
            onClick={() => onToggle(option.value)}
          >
            {option.label}
            {option.badge}
          </button>
        );
      })}
    </div>
  );
}
