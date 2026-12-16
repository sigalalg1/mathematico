/** A stacked fraction, optionally with a whole part in front (a mixed number); `?` in a part is drawn as an empty box. */
export function Stacked({ whole, n, d, size = 'md' }: { whole?: number | null; n: number | string; d: number | string; size?: 'sm' | 'md' | 'lg' }) {
  const part = (value: number | string) => (value === '?' ? <span className="g5-blank" aria-hidden="true" /> : value);
  return (
    <span className={`g5-frac g5-frac-${size}`} dir="ltr" data-testid="g5-frac" role="math" aria-label={`${whole ? `${whole} ` : ''}${n}/${d}`}>
      {whole !== null && whole !== undefined && <span className="g5-frac-whole">{whole}</span>}
      <span className="g5-frac-stack" aria-hidden="true">
        <span className="g5-frac-n">{part(n)}</span>
        <span className="g5-frac-bar" />
        <span className="g5-frac-d">{part(d)}</span>
      </span>
    </span>
  );
}
