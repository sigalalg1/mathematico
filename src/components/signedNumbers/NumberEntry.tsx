import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';

interface NumberEntryProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  disabled?: boolean;
  /** Accessible name of the field. */
  label: string;
  /** Offer a "/" key for fractions. */
  allowFraction?: boolean;
  testId?: string;
}

/**
 * A number field that works on a phone: the numeric keypad has no minus key
 * on many devices, so the sign gets its own large button next to the field.
 * Typing is free-form (`-3`, `-2.5`, `-5/2`); what it means is decided by the
 * validator, not by this input.
 */
export function NumberEntry({ value, onChange, onSubmit, disabled, label, allowFraction = true, testId }: NumberEntryProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);

  function toggleSign() {
    const trimmed = value.trim();
    onChange(trimmed.startsWith('-') ? trimmed.slice(1) : `-${trimmed}`);
    inputRef.current?.focus();
  }
  function insertSlash() {
    if (!value.includes('/')) onChange(`${value}/`);
    inputRef.current?.focus();
  }
  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      onSubmit?.();
    }
  }

  return (
    <div className="sn-entry">
      <button type="button" className="sn-entry-key" onClick={toggleSign} disabled={disabled} aria-label={t('signedFoundation.common.signKey')}>
        ±
      </button>
      <input
        ref={inputRef}
        className="sn-entry-input"
        data-testid={testId ?? 'sn-entry'}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        dir="ltr"
        value={value}
        disabled={disabled}
        aria-label={label}
        placeholder="?"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKey}
      />
      {allowFraction && (
        <button type="button" className="sn-entry-key" onClick={insertSlash} disabled={disabled} aria-label={t('signedFoundation.common.fractionKey')}>
          /
        </button>
      )}
    </div>
  );
}
