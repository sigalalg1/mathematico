/** A run of decimals; the missing one is a dashed "?" tile. */
export function SequenceStrip({ terms }: { terms: (string | null)[] }) {
  return (
    <ol className="g1-sequence g5-sequence" dir="ltr" data-testid="g5-sequence">
      {terms.map((term, index) => (
        <li key={index} className={term === null ? 'g1-seq-tile is-blank' : 'g1-seq-tile'}>
          {term === null ? '?' : term}
        </li>
      ))}
    </ol>
  );
}
