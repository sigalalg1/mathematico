import { Fragment, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Geo4Question } from '../../geometry4/question';
import { GeoCanvas } from './GeoCanvas';
import type { BlockProps } from './blockTypes';
import './MatrixBlock.css';

interface Spot {
  row: string;
  col: string;
}

const GLYPH = { correct: '✓', wrong: '✕', missing: '＋' } as const;

/**
 * The triangle double-classification table (Unit 4). Tap a triangle, then tap a
 * box of the table to put it there (tap a placed triangle to pick it up again);
 * dragging a triangle onto a box works too. Every control is a real button, so
 * the keyboard works. Encodes the answer as `item:row/col` pairs, sorted and
 * comma-joined. The table never says which boxes are impossible.
 */
export function MatrixBlock({ question: q, locked, marks, submit, onEdit }: BlockProps<Geo4Question>) {
  const { t } = useTranslation();
  const [placed, setPlaced] = useState<Record<string, Spot>>({});
  const [selected, setSelected] = useState<string | null>(null);
  if (q.response.type !== 'matrix') return null;
  const { items, rows, cols } = q.response;
  const numberOf = (id: string) => items.findIndex((item) => item.id === id) + 1;
  const rowName = (row: string) => t(`geometry4.triangles.matrix.row.${row}`);
  const colName = (col: string) => t(`geometry4.triangles.matrix.col.${col}`);
  const allPlaced = items.every((item) => placed[item.id]);

  const put = (id: string, spot: Spot) => {
    onEdit();
    setPlaced((current) => ({ ...current, [id]: spot }));
    setSelected(null);
  };
  const onCell = (spot: Spot) => {
    if (locked || selected === null) return;
    put(selected, spot);
  };
  const pickItem = (id: string) => {
    if (locked) return;
    setSelected((current) => (current === id ? null : id));
  };
  const onDrop = (event: DragEvent, spot: Spot) => {
    event.preventDefault();
    const id = event.dataTransfer.getData('text/plain');
    if (!locked && items.some((item) => item.id === id)) put(id, spot);
  };

  const renderItem = (id: string, small: boolean) => {
    const item = items.find((candidate) => candidate.id === id)!;
    const mark = marks[id];
    const spot = placed[id];
    const where = spot ? t('geometry4.triangles.matrix.inBox', { row: rowName(spot.row), col: colName(spot.col) }) : t('geometry4.triangles.matrix.notPlaced');
    return (
      <button
        key={id}
        type="button"
        className={`geo4-mx-item${small ? ' is-small' : ''}${selected === id ? ' is-selected' : ''}${mark ? ` is-${mark}` : ''}`}
        data-testid={`matrix-item-${id}`}
        aria-pressed={selected === id}
        aria-label={t('geometry4.triangles.matrix.itemLabel', { n: numberOf(id), where })}
        disabled={locked}
        draggable={!locked}
        onDragStart={(event) => {
          event.dataTransfer.setData('text/plain', id);
          event.dataTransfer.effectAllowed = 'move';
          setSelected(id);
        }}
        onClick={() => pickItem(id)}
      >
        <GeoCanvas scene={item.scene} label={t('geometry4.triangles.matrix.itemName', { n: numberOf(id) })} className="geo4-mx-thumb" />
        <span className="geo4-mx-badge" aria-hidden="true">{numberOf(id)}</span>
        {mark && <span className={`geo4-mx-glyph is-${mark}`} aria-hidden="true">{GLYPH[mark]}</span>}
      </button>
    );
  };

  const renderRow = (row: string) => (
    <>
      <div className="geo4-mx-head is-row" data-testid={`matrix-row-${row}`}>{rowName(row)}</div>
      {cols.map((col) => {
        const spot = { row, col };
        const inside = items.filter((item) => placed[item.id]?.row === row && placed[item.id]?.col === col);
        return (
          <div
            key={col}
            className={`geo4-mx-cell${selected !== null ? ' is-target' : ''}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => onDrop(event, spot)}
          >
            <button
              type="button"
              className="geo4-mx-cell-button"
              data-testid={`matrix-cell-${row}-${col}`}
              aria-label={t('geometry4.triangles.matrix.cellLabel', { row: rowName(row), col: colName(col), count: inside.length })}
              disabled={locked}
              onClick={() => onCell(spot)}
            />
            <div className="geo4-mx-cell-items">{inside.map((item) => renderItem(item.id, true))}</div>
          </div>
        );
      })}
    </>
  );

  const tray = items.filter((item) => !placed[item.id]);
  const hint = selected !== null ? t('geometry4.triangles.matrix.hintSelected', { n: numberOf(selected) }) : t('geometry4.triangles.matrix.hint');

  return (
    <div className="geo4-mx" data-testid="matrix-block">
      <p className="geo4-hint" aria-live="polite">{hint}</p>
      <div className="geo4-mx-tray" aria-label={t('geometry4.triangles.matrix.trayLabel')} data-testid="matrix-tray">
        {tray.map((item) => renderItem(item.id, false))}
        {tray.length === 0 && <span className="geo4-mx-empty">{t('geometry4.triangles.matrix.allPlaced')}</span>}
      </div>
      <div className="geo4-mx-table" role="group" aria-label={t('geometry4.triangles.matrix.tableLabel')} style={{ gridTemplateColumns: `minmax(64px, 0.9fr) repeat(${cols.length}, minmax(0, 1fr))` }}>
        <div className="geo4-mx-corner" aria-hidden="true">
          <span className="geo4-mx-corner-top">{t('geometry4.triangles.matrix.cornerAngles')}</span>
          <span className="geo4-mx-corner-bottom">{t('geometry4.triangles.matrix.cornerSides')}</span>
        </div>
        {cols.map((col) => (
          <div key={col} className="geo4-mx-head" data-testid={`matrix-col-${col}`}>{colName(col)}</div>
        ))}
        {rows.map((row) => (
          <Fragment key={row}>{renderRow(row)}</Fragment>
        ))}
      </div>
      <div className="geo4-actions">
        <button type="button" className="geo4-secondary" data-testid="geo4-reset" disabled={locked || Object.keys(placed).length === 0} onClick={() => { onEdit(); setPlaced({}); setSelected(null); }}>
          {t('geometry4.common.reset')}
        </button>
        <button
          type="button"
          className="geo4-primary"
          data-testid="geo4-check"
          disabled={locked || !allPlaced}
          onClick={() => submit(items.map((item) => `${item.id}:${placed[item.id].row}/${placed[item.id].col}`).sort().join(','))}
        >
          {t('geometry4.common.check')}
        </button>
      </div>
    </div>
  );
}
