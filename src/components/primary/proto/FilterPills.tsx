interface FilterPillsProps<T extends string | number> {
  /** Accessible name of the group. */
  label: string;
  options: readonly { value: T; label: string }[];
  selected: readonly T[];
  onToggle: (value: T) => void;
}

/** Toggle pills (grade filter). Single or multi select is decided by the caller. */
export function FilterPills<T extends string | number>({ label, options, selected, onToggle }: FilterPillsProps<T>) {
  return (
    <div className="cx-pills" role="group" aria-label={label}>
      {options.map((option) => {
        const on = selected.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            className={`cx-pill${on ? ' is-selected' : ''}`}
            aria-pressed={on}
            onClick={() => onToggle(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
