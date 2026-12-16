import { renderFracText } from './renderFracText';

/** Text with stacked fractions, kept left to right so numbers read the same on a Hebrew page. */
export function FracText({ text, size = 'md', className }: { text: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <span className={`g5-text${className ? ` ${className}` : ''}`} dir="ltr">
      {renderFracText(text, size)}
    </span>
  );
}
