import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useStandalone } from '../../hooks/useInstallApp';

/**
 * The in-app Back button. Installed (standalone) there is no browser bar, so the app brings its own; in a browser tab the
 * browser's Back is there and nothing is shown. It goes back in the app's own history, or home when the page was opened
 * directly (no earlier in-app page to go back to).
 */
export function AppBackButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const standalone = useStandalone();
  if (!standalone) return null;
  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate('/home');
  };
  return (
    <button type="button" className="back-link cx-back-button cx-app-back" onClick={goBack} data-testid="app-back">
      <span className="back-link-arrow" aria-hidden="true">
        ←
      </span>
      <span className="back-link-text">{t('primary.appBack')}</span>
    </button>
  );
}
