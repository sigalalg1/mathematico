import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { encodePieces, type Piece } from '../../geometry4/trianglePieces';
import { PieceBoard } from './units/quadrilaterals/PieceBoard';
import type { BlockProps } from './blockTypes';

/** Answer control for `compose` questions: place triangles on the snap board, then check. */
export function ComposeBlock({ question: q, locked, submit, onEdit }: BlockProps) {
  const { t } = useTranslation();
  const [pieces, setPieces] = useState<Piece[]>([]);
  if (q.response.type !== 'compose') return null;
  const { cols, rows, pieces: wanted } = q.response;
  return (
    <>
      <p className="geo4-hint" data-testid="compose-hint">{t('geometry4.quadrilaterals.board.hint')}</p>
      <PieceBoard
        board={{ cols, rows }}
        pieces={pieces}
        disabled={locked}
        label={t('geometry4.quadrilaterals.board.label')}
        onChange={(next) => {
          onEdit();
          setPieces(next);
        }}
      />
      <p className={`geo4-note quad-count${pieces.length === wanted ? ' is-ready' : ''}`} role="status" aria-live="polite" data-testid="compose-count">
        {t('geometry4.quadrilaterals.board.count', { used: pieces.length, n: wanted })}
      </p>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || pieces.length === 0} onClick={() => { onEdit(); setPieces([]); }}>
          {t('geometry4.common.reset')}
        </button>
        <button type="button" className="geo4-primary" data-testid="geo4-check" disabled={locked || pieces.length === 0} onClick={() => submit(encodePieces(pieces))}>
          {t('geometry4.common.check')}
        </button>
      </div>
    </>
  );
}
