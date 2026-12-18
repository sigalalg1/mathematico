import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CheshbonixMark } from './CheshbonixLogo';
import './headerFoxEntry.css';

/*
 * The header fox is the entry to "השועל שלי" (the existing tab stays). It is a link, so the keyboard reaches it and a tap
 * navigates on touch screens. On hover or keyboard focus the fox grows a little, winks once (an 8-frame sprite of the head,
 * cut from the owner's wink sheet; the same headband fox as the mark, not the equipped look) and a caption appears under it.
 * All of it is CSS: the caption and the grown fox are drawn without changing the box, so nothing shifts. Under
 * prefers-reduced-motion the fox does not grow or wink, only the caption shows.
 */
export function HeaderFoxEntry() {
  const { t } = useTranslation();
  const label = t('myFox.upgradeFox');
  return (
    <Link className="cx-fox-entry" to="/activity?tab=fox" aria-label={label} data-testid="header-fox-link">
      <span className="cx-fox-entry-fox" aria-hidden="true">
        <CheshbonixMark />
        <span className="cx-fox-entry-wink" data-testid="header-fox-wink" />
      </span>
      <span className="cx-fox-entry-caption" aria-hidden="true" data-testid="header-fox-caption">
        {label}
      </span>
    </Link>
  );
}
