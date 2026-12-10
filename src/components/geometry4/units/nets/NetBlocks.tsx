import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ColorCube, NetFigure } from '../../../solids/NetFigure';
import { NetFolder } from '../../../solids/NetFolder';
import { encodeIds, type ChoiceOption, type Geo4Question } from '../../../../geometry4/question';
import type { BlockProps } from '../../blockTypes';

/** The figures a question carries above its answer: a net on a grid and a cube seen from a corner. (The `netslots` task draws its own net.) */
export function QuestionNets({ question: q }: { question: Geo4Question }) {
  const { t } = useTranslation();
  if (q.response.type === 'netslots') return null;
  return (
    <>
      {q.net && <NetFigure net={q.net} label={t(q.net.grid ? 'geometry4.nets.ui.netGridLabel' : 'geometry4.nets.ui.netLabel')} testId="question-net" />}
      {q.corner && <ColorCube corner={q.corner} label={t('geometry4.nets.ui.cornerLabel', cornerNames(q.corner, t))} testId="question-corner" />}
    </>
  );
}

const cornerNames = (corner: NonNullable<Geo4Question['corner']>, t: (key: string) => string) => ({
  top: corner.top ? t(`solids.net.color.${corner.top}`) : '?',
  front: corner.front ? t(`solids.net.color.${corner.front}`) : '?',
  right: corner.right ? t(`solids.net.color.${corner.right}`) : '?',
});

/** The small picture inside an answer button: a net or a coloured corner. */
export function OptionFigure({ option }: { option: ChoiceOption }) {
  const { t } = useTranslation();
  const name = option.label ?? option.id;
  return (
    <>
      {option.net && <NetFigure net={option.net} compact label={t('geometry4.nets.ui.optionNet', { name })} testId={`opt-net-${option.id}`} />}
      {option.corner && <ColorCube corner={option.corner} compact label={t('geometry4.nets.ui.optionCorner', { name })} testId={`opt-corner-${option.id}`} />}
    </>
  );
}

/** After the answer is in: fold the net and see it become the box. Never shown before, because folding would give the answer away. */
export function FoldReveal({ question: q }: { question: Geo4Question }) {
  const { t } = useTranslation();
  if (!q.foldReveal) return null;
  return (
    <div className="nets-reveal" data-testid="fold-reveal">
      <p className="geo4-note">{t('geometry4.nets.ui.foldIt')}</p>
      <NetFolder rects={q.foldReveal.rects} colors={q.foldReveal.colors} label={t('geometry4.nets.ui.foldLabel')} />
    </div>
  );
}

/** Tap the places where the missing panels go. Any completion that folds is right: the check is the validator, not a stored layout. */
export function NetSlotsBlock({ question: q, locked, marks, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string[]>([]);
  if (q.response.type !== 'netslots' || !q.net) return null;
  const { slots, pick } = q.response;
  const toggle = (id: string) => {
    onEdit();
    setPicked((current) => {
      if (current.includes(id)) return current.filter((x) => x !== id);
      if (current.length >= pick) return pick === 1 ? [id] : current;
      return [...current, id];
    });
  };
  return (
    <>
      <p className="geo4-hint" data-testid="slots-hint">{t('geometry4.nets.ui.slotsHint', { n: picked.length, pick })}</p>
      <NetFigure
        net={q.net}
        label={t('geometry4.nets.ui.slotsLabel', { pick })}
        slots={slots}
        selected={picked}
        marks={marks}
        onToggleSlot={toggle}
        disabled={locked}
        testId="net-slots"
      />
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-undo" disabled={locked || picked.length === 0} onClick={() => { onEdit(); setPicked((c) => c.slice(0, -1)); }}>
          {t('geometry4.common.undo')}
        </button>
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || picked.length === 0} onClick={() => { onEdit(); setPicked([]); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || picked.length !== pick} onClick={() => submit(encodeIds(picked))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}
