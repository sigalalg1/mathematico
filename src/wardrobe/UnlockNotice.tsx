import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { findItem } from './manifest';
import './wardrobe.css';

/*
 * One short, combined notice when a practice opens items: "נפתח לך כדורגל!" with the picture(s), and two buttons.
 * Shown once per practice (never stacked), over the page, so it does not change the summary's layout.
 */
export function UnlockNotice({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const primary = useRef<HTMLButtonElement>(null);
  const items = ids.map((id) => findItem(id)).filter((item): item is NonNullable<typeof item> => Boolean(item));

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    primary.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (items.length === 0) return null;
  const title =
    items.length === 1 ? t('myFox.unlockOne', { name: t(`myFox.items.${items[0].id}`) }) : t('myFox.unlockMany', { count: items.length });

  return (
    <div className="fox-unlock-backdrop" data-testid="fox-unlock">
      <div className="fox-unlock" role="dialog" aria-modal="true" aria-label={t('myFox.unlockLabel')}>
        <div className="fox-unlock-art" aria-hidden="true">
          {items.slice(0, 6).map((item) => (
            <img key={item.id} src={item.image} alt="" draggable={false} />
          ))}
        </div>
        <p className="fox-unlock-title">{title}</p>
        {items.length > 1 && <p className="fox-unlock-names">{items.map((item) => t(`myFox.items.${item.id}`)).join(', ')}</p>}
        <div className="fox-unlock-actions">
          <button ref={primary} type="button" className="btn btn-primary" onClick={() => navigate('/activity?tab=fox')} data-testid="fox-unlock-go">
            {t('myFox.toFox')}
          </button>
          <button type="button" className="btn btn-soft" onClick={onClose} data-testid="fox-unlock-later">
            {t('myFox.later')}
          </button>
        </div>
      </div>
    </div>
  );
}
