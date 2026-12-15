import { fmt } from '../common';

/** A run of numbers with the thousands separator; the missing one is a dashed "?" tile. */
export function SequenceStrip({ terms }: { terms: (number | null)[] }) {
  return (
    <ol className="g1-sequence g3-sequence" dir="ltr" data-testid="g3-sequence">
      {terms.map((term, index) => (
        <li key={index} className={term === null ? 'g1-seq-tile is-blank' : 'g1-seq-tile'}>
          {term === null ? '?' : fmt(term)}
        </li>
      ))}
    </ol>
  );
}
