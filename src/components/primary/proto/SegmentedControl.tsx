interface SegmentedControlProps<T extends string | number> {
  label: string;
  options: readonly { value: T; label?: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Joined option buttons (question count). Numbers inside are isolated left-to-right. */
export function SegmentedControl<T extends string | number>({ label, options, value, onChange }: SegmentedControlProps<T>) {
  return (
    <div className="cx-segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={value === option.value ? 'is-selected' : undefined}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          <bdi dir="ltr">{option.label ?? option.value}</bdi>
        </button>
      ))}
    </div>
  );
}
