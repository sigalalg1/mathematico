import { useTranslation } from 'react-i18next';
import { MathExpr } from './MathExpr';
import type { StoryLedger } from '../../signedNumbers/question';
import './StoryLedgerTable.css';

const LRI = '⁦';
const PDI = '⁩';

/** The small table a word problem refers to: heads are words, numeric cells are always left-to-right maths. */
export function StoryLedgerTable({ ledger }: { ledger: StoryLedger }) {
  const { t } = useTranslation();
  return (
    <div className="sn-story-wrap">
      <table className="sn-story-table" data-testid="sn-story-table">
        <thead>
          <tr>
            {ledger.heads.map((head) => (
              <th key={head} scope="col">
                {t(head)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ledger.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => {
                const values = Object.fromEntries(Object.entries(cell.values ?? {}).map(([name, value]) => [name, `${LRI}${String(value)}${PDI}`]));
                return cell.key ? (
                  cellIndex === 0 ? (
                    <th key={cellIndex} scope="row">
                      {t(cell.key, values)}
                    </th>
                  ) : (
                    <td key={cellIndex}>{t(cell.key, values)}</td>
                  )
                ) : (
                  <td key={cellIndex}>
                    <MathExpr>{(cell.text ?? '').replace(/(^|[^\p{L}\p{N}])-(?=\d)/gu, '$1−')}</MathExpr>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
