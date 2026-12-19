import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Panel } from '../../components/primary/proto';
import { getPickerGrades } from '../../topicsPicker/catalog';
import { MAX_CHILDREN, childDisplayName, childErrorKey } from '../../profile/childProfiles';
import { NICKNAME_MAX_LENGTH } from '../../profile/profileSettings';
import type { UseChildProfiles } from '../../profile/useChildProfiles';

type Notice = { kind: 'ok' | 'error'; key: string; values?: Record<string, unknown> } | null;

/** Confirmation: plain words, "keep" is the default focus, Tab stays inside, Escape cancels. */
function RemoveDialog({ name, busy, onCancel, onConfirm }: { name: string; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useTranslation();
  const keepRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    keepRef.current?.focus();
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
    <div className="cxe-backdrop" data-testid="child-remove-dialog">
      <div ref={dialogRef} className="cxe-dialog" role="dialog" aria-modal="true" aria-labelledby="child-remove-title" aria-describedby="child-remove-body">
        <h2 id="child-remove-title">{t('primary.profile.children.removeTitle', { name })}</h2>
        <p id="child-remove-body">{t('primary.profile.children.removeBody')}</p>
        <div className="cxe-dialog-actions">
          <button type="button" ref={keepRef} className="btn btn-primary" data-testid="child-remove-cancel" onClick={onCancel}>
            {t('primary.profile.children.removeCancel')}
          </button>
          <button type="button" className="btn account-reset-confirm" data-testid="child-remove-confirm" onClick={onConfirm} disabled={busy}>
            {t('primary.profile.children.removeConfirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** "Who is practicing now?": the parent's children on this account (signed in only). */
export function ChildProfilesCard({ profiles, onSwitched }: { profiles: UseChildProfiles; onSwitched?: () => void }) {
  const { t } = useTranslation();
  const { children, active, add, remove, select } = profiles;
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const nameId = useId();
  const gradeId = useId();
  const closeDialog = useCallback(() => setConfirmRemove(false), []);

  const fallback = (n: number) => t('primary.profile.children.fallbackName', { n });
  const labelOf = (index: number) => childDisplayName(children[index], index, fallback);
  const activeIndex = children.findIndex((c) => c.id === active?.id);
  const activeLabel = activeIndex >= 0 ? labelOf(activeIndex) : '';

  async function onAdd(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await add(name, grade);
    setBusy(false);
    if (result.ok) {
      setNotice({ kind: 'ok', key: 'added' });
      setAdding(false);
      setName('');
      setGrade(null);
    } else {
      setNotice({ kind: 'error', key: childErrorKey(result.error), values: { max: MAX_CHILDREN } });
    }
  }

  async function onRemove() {
    if (!active) return;
    setBusy(true);
    const result = await remove(active.id);
    setBusy(false);
    setConfirmRemove(false);
    setNotice(result.ok ? { kind: 'ok', key: 'removed' } : { kind: 'error', key: childErrorKey(result.error) });
    if (result.ok) onSwitched?.();
  }

  return (
    <Panel className="cx-children-card">
      <div data-testid="children-card">
        <h2>{t('primary.profile.children.title')}</h2>
        <p className="cx-field-note">{t('primary.profile.children.hint')}</p>
        <div className="cx-child-chips" role="group" aria-label={t('primary.profile.children.switcherLabel')}>
          {children.map((child, index) => {
            const isActive = child.id === active?.id;
            return (
              <button
                key={child.id}
                type="button"
                className={`cx-child-chip${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                data-testid={`child-chip-${child.id}`}
                onClick={() => {
                  if (isActive) return;
                  select(child.id);
                  setNotice(null);
                  onSwitched?.();
                }}
              >
                <span className="cx-child-chip-name">{labelOf(index)}</span>
                {child.grade !== null && <span className="cx-child-chip-grade">{t(`grades.${child.grade}`)}</span>}
                {isActive && <span className="cx-sr-only"> ({t('primary.profile.children.selected')})</span>}
              </button>
            );
          })}
        </div>
        {adding ? (
          <form className="cx-child-add" onSubmit={(event) => void onAdd(event)} noValidate data-testid="child-add-form">
            <div className="cx-field">
              <label className="cx-field-label" htmlFor={nameId}>
                {t('primary.profile.children.addName')}
              </label>
              <input
                id={nameId}
                className="cx-field-input"
                type="text"
                value={name}
                maxLength={NICKNAME_MAX_LENGTH}
                autoComplete="off"
                placeholder={t('primary.profile.children.addNamePlaceholder')}
                data-testid="child-add-name"
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="cx-field">
              <label className="cx-field-label" htmlFor={gradeId}>
                {t('primary.profile.children.gradeLabel')}
              </label>
              <GradeSelect id={gradeId} value={grade} onChange={setGrade} testId="child-add-grade" />
            </div>
            <div className="cx-account-actions">
              <button type="submit" className="btn btn-primary" disabled={busy} data-testid="child-add-submit">
                {t('primary.profile.children.addConfirm')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                data-testid="child-add-cancel"
                onClick={() => {
                  setAdding(false);
                  setNotice(null);
                }}
              >
                {t('primary.profile.children.cancel')}
              </button>
            </div>
          </form>
        ) : (
          <div className="cx-account-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={children.length >= MAX_CHILDREN}
              data-testid="child-add"
              onClick={() => {
                setAdding(true);
                setNotice(null);
              }}
            >
              {t('primary.profile.children.add')}
            </button>
            {children.length > 1 && (
              <button type="button" className="btn btn-secondary" data-testid="child-remove" onClick={() => setConfirmRemove(true)}>
                {t('primary.profile.children.remove', { name: activeLabel })}
              </button>
            )}
          </div>
        )}
        <p
          className={`cx-save-status${notice?.kind === 'error' ? ' is-error' : ''}`}
          role="status"
          aria-live="polite"
          data-testid="child-status"
        >
          {notice ? t(`primary.profile.children.${notice.key}`, notice.values) : ''}
        </p>
        {confirmRemove && <RemoveDialog name={activeLabel} busy={busy} onCancel={closeDialog} onConfirm={() => void onRemove()} />}
      </div>
    </Panel>
  );
}

export function GradeSelect({ id, value, onChange, testId }: { id: string; value: number | null; onChange: (grade: number | null) => void; testId: string }) {
  const { t } = useTranslation();
  return (
    <select
      id={id}
      className="cx-field-input"
      value={value === null ? '' : String(value)}
      data-testid={testId}
      onChange={(event) => onChange(event.target.value === '' ? null : Number(event.target.value))}
    >
      <option value="">{t('primary.profile.children.gradeNone')}</option>
      {getPickerGrades().map((g) => (
        <option key={g} value={g}>
          {t(`grades.${g}`)}
        </option>
      ))}
    </select>
  );
}
