import type { ClipboardEvent } from 'react';
import { SearchIcon } from './protoIcons';

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  id?: string;
  /** Lets the page take a paste that is not a search (e.g. a whole message). */
  onPaste?: (event: ClipboardEvent<HTMLInputElement>) => void;
}

/** Search input with a leading magnifier (prototype filter bar). */
export function SearchField({ value, onChange, placeholder, label, id, onPaste }: SearchFieldProps) {
  return (
    <div className="cx-search">
      <SearchIcon className="cx-search-icon" />
      <input
        id={id}
        className="cx-search-input"
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={label}
        onChange={(event) => onChange(event.target.value)}
        onPaste={onPaste}
      />
    </div>
  );
}
