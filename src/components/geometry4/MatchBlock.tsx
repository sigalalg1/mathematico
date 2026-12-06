import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ChoiceOption, Geo4Question, Mark } from '../../geometry4/question';
import { MathText } from '../MathText';
import { GeoCanvas } from './GeoCanvas';
import type { BlockProps } from './blockTypes';
import './MatchBlock.css';

const GLYPH: Record<Mark, string> = { correct: '✓', wrong: '✕', missing: '＋' };
const leftBadge = (index: number): string => String(index + 1);
const rightBadge = (index: number): string => String.fromCharCode(65 + index);

/** Encodes the pairs as documented in question.ts: `left:right`, sorted and comma-joined. */
const encodeMatch = (pairs: Record<string, string>): string =>
  Object.entries(pairs)
    .map(([l, r]) => `${l}:${r}`)
    .sort()
    .join(',');

/**
 * Tap-to-pair matching. Tap an item on one side, then an item on the other side to join them;
 * tap a joined item to separate the pair again. Pairs are shown with matching badges (numbers on
 * the left, letters on the right) and, after checking, a ✓ / ✕ / ＋ on every pair.
 */
export function MatchBlock({ question: q, locked, marks, submit, onEdit }: BlockProps<Geo4Question>) {
  const { t } = useTranslation();
  const [pairs, setPairs] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<{ side: 'left' | 'right'; id: string } | null>(null);
  if (q.response.type !== 'match') return null;
  const { left, right } = q.response;
  const rightOwner = (id: string): string | undefined => Object.keys(pairs).find((l) => pairs[l] === id);
  const complete = Object.keys(pairs).length === left.length;

  const edit = (next: Record<string, string>) => {
    onEdit();
    setPairs(next);
    setPending(null);
  };

  const tap = (side: 'left' | 'right', id: string) => {
    if (locked) return;
    const owner = side === 'left' ? (pairs[id] !== undefined ? id : undefined) : rightOwner(id);
    if (owner !== undefined) {
      const next = { ...pairs };
      delete next[owner];
      edit(next);
      return;
    }
    if (pending && pending.side !== side) {
      const l = side === 'left' ? id : pending.id;
      const r = side === 'right' ? id : pending.id;
      edit({ ...pairs, [l]: r });
      return;
    }
    onEdit();
    setPending(pending && pending.side === side && pending.id === id ? null : { side, id });
  };

  const textOf = (option: ChoiceOption, fallback: string): string => (option.labelKey ? t(option.labelKey) : (option.label ?? fallback));

  const renderItem = (option: ChoiceOption, index: number, side: 'left' | 'right') => {
    const badge = side === 'left' ? leftBadge(index) : rightBadge(index);
    const partnerId = side === 'left' ? pairs[option.id] : rightOwner(option.id);
    const partnerIndex = partnerId === undefined ? -1 : (side === 'left' ? right : left).findIndex((o) => o.id === partnerId);
    const partnerBadge = partnerIndex < 0 ? null : side === 'left' ? rightBadge(partnerIndex) : leftBadge(partnerIndex);
    const pairIndex = side === 'left' ? index : partnerIndex;
    const isPending = pending?.side === side && pending.id === option.id;
    const mark = marks[option.id];
    const name = textOf(option, badge);
    return (
      <button
        key={option.id}
        type="button"
        className={`geo4-match-item is-${side}${partnerBadge ? ' is-paired' : ''}${isPending ? ' is-pending' : ''}${mark ? ` is-${mark}` : ''}`}
        data-testid={`geo4-match-${side}-${option.id}`}
        data-pair={partnerBadge ? pairIndex % 4 : undefined}
        aria-pressed={partnerBadge !== null || isPending}
        aria-label={`${badge}. ${name}${partnerBadge ? ` → ${partnerBadge}` : ''}`}
        disabled={locked}
        onClick={() => tap(side, option.id)}
      >
        <span className="geo4-match-badge" aria-hidden="true">{badge}</span>
        <span className="geo4-match-body">
          {option.scene && <GeoCanvas scene={option.scene} label={name} className="geo4-match-thumb" />}
          {option.labelKey && <span className="geo4-match-text">{t(option.labelKey)}</span>}
          {option.label && <MathText>{option.label}</MathText>}
        </span>
        {partnerBadge && (
          <span className="geo4-match-partner" aria-hidden="true">
            {side === 'left' ? `→ ${partnerBadge}` : `← ${partnerBadge}`}
          </span>
        )}
        {mark && <span className={`geo4-match-glyph is-${mark}`} aria-hidden="true">{GLYPH[mark]}</span>}
      </button>
    );
  };

  return (
    <>
      <div className="geo4-match" data-testid="geo4-match">
        <div className="geo4-match-col" data-side="left">
          {left.map((option, i) => renderItem(option, i, 'left'))}
        </div>
        <div className="geo4-match-col" data-side="right">
          {right.map((option, i) => renderItem(option, i, 'right'))}
        </div>
      </div>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || Object.keys(pairs).length === 0} onClick={() => edit({})}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || !complete} onClick={() => submit(encodeMatch(pairs))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}
