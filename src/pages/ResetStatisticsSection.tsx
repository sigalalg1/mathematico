import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/useAuth';
import { resetStatistics, type ResetOutcome } from '../tracking/resetStatistics';

/** Confirmation: plain words, cancel is the default focus, Tab stays inside, Escape cancels. */
function ResetDialog({ busy, onCancel, onConfirm }: { busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useTranslation();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
      if (!items || items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="cxe-backdrop" data-testid="reset-stats-dialog">
      <div ref={dialogRef} className="cxe-dialog" role="dialog" aria-modal="true" aria-labelledby="reset-stats-title" aria-describedby="reset-stats-body">
        <h2 id="reset-stats-title">{t('primary.resetStats.dialogTitle')}</h2>
        <p id="reset-stats-body">{t('primary.resetStats.dialogBody')}</p>
        <div className="cxe-dialog-actions">
          <button type="button" ref={cancelRef} className="btn btn-primary" data-testid="reset-stats-cancel" onClick={onCancel}>
            {t('primary.resetStats.cancel')}
          </button>
          <button type="button" className="btn account-reset-confirm" data-testid="reset-stats-confirm" onClick={onConfirm} disabled={busy}>
            {busy ? t('primary.resetStats.working') : t('primary.resetStats.confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Parent area: clears practice results and achievements, for guests (this device) and signed-in accounts. */
export function ResetStatisticsSection() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ResetOutcome | null>(null);
  const close = useCallback(() => setOpen(false), []);

  async function confirm() {
    setBusy(true);
    const result = await resetStatistics(user?.id ?? null);
    setBusy(false);
    setOutcome(result);
    setOpen(false);
  }

  return (
    <section className="account-reset" aria-labelledby="reset-stats-heading" data-testid="reset-stats-section">
      <h2 className="account-subtitle" id="reset-stats-heading">
        {t('primary.resetStats.title')}
      </h2>
      <p className="account-guest-note">{t('primary.resetStats.intro')}</p>
      <button type="button" className="btn account-reset-start" data-testid="reset-stats-open" onClick={() => { setOutcome(null); setOpen(true); }}>
        {t('primary.resetStats.start')}
      </button>
      {outcome === 'done' && (
        <p className="account-message" role="status" data-testid="reset-stats-success">
          {t('primary.resetStats.success')}
        </p>
      )}
      {outcome === 'localOnlyCloudFailed' && (
        <p className="account-error" role="alert" data-testid="reset-stats-error">
          {t('primary.resetStats.cloudFailed')}
        </p>
      )}
      {open && <ResetDialog busy={busy} onCancel={close} onConfirm={confirm} />}
    </section>
  );
}
