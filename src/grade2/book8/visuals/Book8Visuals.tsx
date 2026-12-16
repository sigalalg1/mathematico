import { useTranslation } from 'react-i18next';
import { MathText } from '../../../components/MathText';
import { Visual as BaseVisual } from '../../b/visuals/Pictures';
import type { B8Visual, Hidden } from '../types';

/*
 * Drawings of the book 8 activities. Every drawing reads only the visual of
 * the question payload, which is built from the numbers of the answer.
 */

const cell = (value: Hidden) => (value === null ? '?' : String(value));
const cellClass = (value: Hidden, base: string) => (value === null ? `${base} is-unknown` : base);

function Template({ containers, each, total }: { containers: Hidden; each: Hidden; total: Hidden }) {
  const { t } = useTranslation();
  const rows: [string, Hidden][] = [
    ['containers', containers],
    ['each', each],
    ['total', total],
  ];
  return (
    <table className="b8-template" data-testid="b8-template">
      <tbody>
        {rows.map(([key, value]) => (
          <tr key={key}>
            <th scope="row">{t(`grade2book8.visual.template.${key}`)}</th>
            <td className={cellClass(value, 'b8-cell')}>
              <MathText>{cell(value)}</MathText>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Table({ corner, colHeads, rowHeads, cells }: { corner: string; colHeads: Hidden[]; rowHeads: Hidden[]; cells: Hidden[][] }) {
  const { t } = useTranslation();
  return (
    <div className="b8-table-wrap" dir="ltr">
      <table className="b8-table" data-testid="b8-table" aria-label={t('grade2book8.visual.table')}>
        <thead>
          <tr>
            <th className="b8-corner" scope="col">
              {corner}
            </th>
            {colHeads.map((head, i) => (
              <th key={i} scope="col" className={cellClass(head, 'b8-head')}>
                {cell(head)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cells.map((line, r) => (
            <tr key={r}>
              <th scope="row" className={cellClass(rowHeads[r], 'b8-head')}>
                {cell(rowHeads[r])}
              </th>
              {line.map((value, c) => (
                <td key={c} className={cellClass(value, 'b8-cell')}>
                  {cell(value)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Column({ op, top, bottom, result }: { op: string; top: string; bottom: string; result: string }) {
  const { t } = useTranslation();
  const hole = (text: string) =>
    text.split('').map((ch, i) => (
      <span key={i} className={ch === '?' ? 'b8-digit is-unknown' : 'b8-digit'}>
        {ch}
      </span>
    ));
  return (
    <div className="b8-column" dir="ltr" data-testid="b8-column" role="img" aria-label={t('grade2book8.visual.column')}>
      <div className="b8-column-row">
        <span className="b8-column-op" />
        {hole(top)}
      </div>
      <div className="b8-column-row">
        <span className="b8-column-op">{op}</span>
        {hole(bottom)}
      </div>
      <div className="b8-column-line" />
      <div className="b8-column-row">
        <span className="b8-column-op" />
        {hole(result)}
      </div>
    </div>
  );
}

function NumberLine({ from, to, step, marker }: { from: number; to: number; step: number; marker: number }) {
  const { t } = useTranslation();
  const ticks = (to - from) / step;
  const width = 340;
  const left = 20;
  const x = (value: number) => left + ((value - from) / (to - from)) * (width - 2 * left);
  return (
    <svg className="g2b-svg" viewBox={`0 0 ${width} 96`} width="100%" role="img" aria-label={t('grade2book8.visual.line', { from, to, step })} data-testid="b8-line">
      <line className="g2b-axis" x1={left} x2={width - left} y1={56} y2={56} />
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const value = from + i * step;
        const major = i === 0 || i === ticks;
        return <line key={value} className="g2b-tick" x1={x(value)} x2={x(value)} y1={major ? 46 : 50} y2={major ? 66 : 62} />;
      })}
      <text className="g2b-tick-label" x={x(from)} y={88} textAnchor="middle">
        {from}
      </text>
      <text className="g2b-tick-label" x={x(to)} y={88} textAnchor="middle">
        {to}
      </text>
      <g data-testid="b8-line-marker">
        <path className="b8-marker" d={`M ${x(marker)} 50 l -7 -16 h 14 z`} />
        <text className="g2b-tick-label is-unknown" x={x(marker)} y={24} textAnchor="middle">
          ?
        </text>
      </g>
    </svg>
  );
}

function Board({ rows }: { rows: Hidden[][] }) {
  const { t } = useTranslation();
  return (
    <table className="b8-board" dir="ltr" data-testid="b8-board" aria-label={t('grade2book8.visual.board')}>
      <tbody>
        {rows.map((line, r) => (
          <tr key={r}>
            {line.map((value, c) => (
              <td key={c} className={cellClass(value, 'b8-cell')}>
                {cell(value)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Chain({ start, steps }: { start: Hidden; steps: { op: string; n: number; value: Hidden }[] }) {
  const { t } = useTranslation();
  return (
    <ol className="b8-chain" dir="ltr" data-testid="b8-chain" aria-label={t('grade2book8.visual.chain')}>
      <li className={cellClass(start, 'b8-chain-box')}>{cell(start)}</li>
      {steps.map((step, i) => (
        <li key={i} className="b8-chain-link">
          <span className="b8-chain-arrow" aria-hidden="true">
            <span className="b8-chain-op">{`${step.op}${step.n}`}</span>
            {'→'}
          </span>
          <span className={cellClass(step.value, 'b8-chain-box')}>{cell(step.value)}</span>
        </li>
      ))}
    </ol>
  );
}

function Pyramid({ rows }: { rows: Hidden[][] }) {
  const { t } = useTranslation();
  return (
    <div className="b8-pyramid" dir="ltr" data-testid="b8-pyramid" role="img" aria-label={t('grade2book8.visual.pyramid')}>
      {rows.map((line, r) => (
        <div key={r} className="b8-pyramid-row">
          {line.map((value, c) => (
            <span key={c} className={cellClass(value, 'b8-cell b8-pyramid-cell')}>
              {cell(value)}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export function Book8Visual({ visual }: { visual: B8Visual }) {
  const { t } = useTranslation();
  switch (visual.kind) {
    case 'none':
      return null;
    case 'template':
      return <Template containers={visual.containers} each={visual.each} total={visual.total} />;
    case 'table':
      return <Table corner={visual.corner} colHeads={visual.colHeads} rowHeads={visual.rowHeads} cells={visual.cells} />;
    case 'column':
      return <Column op={visual.op} top={visual.top} bottom={visual.bottom} result={visual.result} />;
    case 'numberLine':
      return <NumberLine from={visual.from} to={visual.to} step={visual.step} marker={visual.marker} />;
    case 'board':
      return <Board rows={visual.rows} />;
    case 'lines':
      return (
        <ul className="b8-lines" dir="ltr" data-testid="b8-lines">
          {visual.lines.map((line) => (
            <li key={line}>
              <MathText>{line}</MathText>
            </li>
          ))}
        </ul>
      );
    case 'chain':
      return <Chain start={visual.start} steps={visual.steps} />;
    case 'sequence':
      return <BaseVisual visual={{ kind: 'sequence', terms: visual.terms }} />;
    case 'pyramid':
      return <Pyramid rows={visual.rows} />;
    case 'conditions':
      return (
        <ul className="b8-clues" data-testid="b8-clues">
          {visual.items.map((item) => (
            <li key={item.key}>{t(item.key, { n: item.n })}</li>
          ))}
        </ul>
      );
  }
}
