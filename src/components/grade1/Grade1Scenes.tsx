import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { G1Scene, ItemId } from '../../grade1/a04a07/common';
import { MINUS } from '../../grade1/a04a07/common';

/*
 * Pictures of the Grade 1 units A04-A07. Every picture is drawn from the same numbers the answer is computed
 * from (the question's `scene`), and carries a neutral accessible label that never states the answer.
 */

const COLORS: Record<ItemId, { body: string; accent: string }> = {
  apples: { body: 'var(--cx-orange)', accent: 'var(--cx-lime-dark)' },
  balloons: { body: 'var(--cx-purple)', accent: 'var(--cx-purple-dark)' },
  cookies: { body: 'var(--cx-yellow)', accent: 'var(--cx-orange)' },
  flowers: { body: 'var(--cx-lime)', accent: 'var(--cx-yellow)' },
  books: { body: 'var(--blue)', accent: 'var(--cx-ink)' },
  cars: { body: 'var(--purple)', accent: 'var(--cx-ink)' },
};

/** One small story object, drawn in code (no emoji, no bitmaps). */
export function ItemGlyph({ item, crossed = false }: { item: ItemId; crossed?: boolean }) {
  const { body, accent } = COLORS[item];
  let shape: ReactNode;
  switch (item) {
    case 'apples':
      shape = (
        <>
          <circle cx="16" cy="18" r="10" fill={body} />
          <path d="M16 8 Q17 3 21 3" stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'balloons':
      shape = (
        <>
          <ellipse cx="16" cy="12" rx="8" ry="10" fill={body} />
          <path d="M16 22 Q13 27 16 31" stroke={accent} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case 'cookies':
      shape = (
        <>
          <circle cx="16" cy="16" r="11" fill={body} />
          <circle cx="12" cy="13" r="1.8" fill={accent} />
          <circle cx="19" cy="12" r="1.8" fill={accent} />
          <circle cx="15" cy="20" r="1.8" fill={accent} />
          <circle cx="21" cy="19" r="1.8" fill={accent} />
        </>
      );
      break;
    case 'flowers':
      shape = (
        <>
          {[0, 72, 144, 216, 288].map((angle) => (
            <ellipse key={angle} cx="16" cy="8.5" rx="4.2" ry="6" fill={body} transform={`rotate(${angle} 16 14)`} />
          ))}
          <circle cx="16" cy="14" r="3.6" fill={accent} />
          <path d="M16 20 V30" stroke="var(--cx-lime-dark)" strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
      break;
    case 'books':
      shape = (
        <>
          <rect x="6" y="4" width="20" height="25" rx="3" fill={body} />
          <rect x="6" y="4" width="5" height="25" rx="2" fill={accent} opacity="0.55" />
          <rect x="14" y="10" width="9" height="3" rx="1.5" fill="#fff" opacity="0.8" />
        </>
      );
      break;
    case 'cars':
      shape = (
        <>
          <rect x="3" y="14" width="26" height="9" rx="3" fill={body} />
          <path d="M8 14 L11 8 H21 L25 14 Z" fill={body} />
          <circle cx="10" cy="24" r="3.4" fill={accent} />
          <circle cx="22" cy="24" r="3.4" fill={accent} />
        </>
      );
      break;
  }
  return (
    <svg className={`g1-item${crossed ? ' g1-item-crossed' : ''}`} viewBox="0 0 32 32" focusable="false" aria-hidden="true">
      {shape}
      {crossed && (
        <g stroke="var(--error)" strokeWidth="3.4" strokeLinecap="round">
          <path d="M5 5 L27 27" />
          <path d="M27 5 L5 27" />
        </g>
      )}
    </svg>
  );
}

/** Ten-frames: two rows of five per frame, `filled` dots in total. */
function TenFrame({ filled }: { filled: number }) {
  return (
    <svg className="g1-frame" viewBox="0 0 110 46" focusable="false" aria-hidden="true">
      <rect x="1.5" y="1.5" width="107" height="43" rx="6" fill="#fff" stroke="var(--cx-purple-line)" strokeWidth="2" />
      {Array.from({ length: 10 }, (_, i) => {
        const col = i % 5;
        const row = Math.floor(i / 5);
        const cx = 11 + col * 22;
        const cy = 12 + row * 22;
        return <circle key={i} cx={cx} cy={cy} r="8" fill={i < filled ? 'var(--cx-orange)' : 'var(--cx-cream-deep)'} stroke={i < filled ? 'var(--cx-orange)' : 'var(--cx-purple-line)'} strokeWidth="1.2" />;
      })}
    </svg>
  );
}

function Dots({ count }: { count: number }) {
  const { t } = useTranslation();
  const frames = Math.ceil(count / 10);
  return (
    <div className="g1-scene g1-frames" role="img" aria-label={t('grade1.kit.scene.dots')} data-testid="g1-scene-dots" data-count={count}>
      {Array.from({ length: frames }, (_, i) => (
        <TenFrame key={i} filled={Math.min(10, count - i * 10)} />
      ))}
    </div>
  );
}

function TenAndOnes({ ones }: { ones: number }) {
  const { t } = useTranslation();
  return (
    <div className="g1-scene g1-frames" role="img" aria-label={t('grade1.kit.scene.tenAndOnes')} data-testid="g1-scene-tenAndOnes" data-ones={ones}>
      <TenFrame filled={10} />
      <TenFrame filled={ones} />
    </div>
  );
}

const LINE_UNIT = 30;
const LINE_PAD = 20;

function NumberLine({ max, hops = [], marks = [], mystery }: Extract<G1Scene, { kind: 'numberLine' }>) {
  const { t } = useTranslation();
  const arrowId = `g1-arrow-${useId().replace(/:/g, '')}`;
  const x = (n: number) => LINE_PAD + n * LINE_UNIT;
  const width = LINE_PAD * 2 + max * LINE_UNIT;
  const lineY = 76;
  const labelled = new Set<number>();
  for (let n = 0; n <= max; n += max <= 10 ? 1 : 5) labelled.add(n);
  for (const h of hops) {
    labelled.add(h.from);
    labelled.add(h.to);
  }
  for (const m of marks) labelled.add(m);
  // A mystery point never gets its own label; its neighbours' labels may be hidden to keep it a real question.
  if (mystery !== undefined) labelled.delete(mystery);

  return (
    <svg
      className="g1-scene g1-line"
      viewBox={`0 0 ${width} 112`}
      role="img"
      aria-label={t('grade1.kit.scene.numberLine')}
      data-testid="g1-scene-line"
      data-hops={hops.map((h) => `${h.from}>${h.to}`).join(',')}
      data-marks={marks.join(',')}
      data-mystery={mystery ?? ''}
    >
      <defs>
        <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M1 1 L9 5 L1 9 Z" fill="var(--cx-purple)" />
        </marker>
      </defs>
      <line x1={x(0) - 8} x2={x(max) + 8} y1={lineY} y2={lineY} stroke="var(--cx-ink)" strokeWidth="3" strokeLinecap="round" />
      {Array.from({ length: max + 1 }, (_, n) => (
        <g key={n}>
          <line x1={x(n)} x2={x(n)} y1={lineY - 7} y2={lineY + 7} stroke="var(--cx-ink)" strokeWidth={n % 5 === 0 ? 3 : 2} />
          {labelled.has(n) && (
            <text x={x(n)} y={lineY + 30} textAnchor="middle" className="g1-line-label" direction="ltr">
              {n}
            </text>
          )}
        </g>
      ))}
      {hops.map((h) => {
        const up = h.to > h.from;
        const mid = (x(h.from) + x(h.to)) / 2;
        const lift = 26 + Math.min(14, Math.abs(h.to - h.from) * 2);
        const d = `M ${x(h.from)} ${lineY - 8} Q ${mid} ${lineY - 8 - lift * 1.6} ${x(h.to)} ${lineY - 8}`;
        return (
          <g key={`${h.from}-${h.to}`} data-testid="g1-hop">
            <path d={d} fill="none" stroke="var(--cx-purple)" strokeWidth="3" strokeLinecap="round" markerEnd={`url(#${arrowId})`} />
            {/* The size of a hop is only printed for the first step to ten, where it is a hint, not the answer. */}
            {marks.length > 0 && (
              <text x={mid} y={lineY - 8 - lift * 0.8 - 4} textAnchor="middle" className="g1-line-hop" direction="ltr">
                {up ? '+' : MINUS}
                {Math.abs(h.to - h.from)}
              </text>
            )}
          </g>
        );
      })}
      {marks.map((m) => (
        <circle key={m} cx={x(m)} cy={lineY} r="7" fill="var(--cx-orange)" stroke="#fff" strokeWidth="2" />
      ))}
      {mystery !== undefined && (
        <g>
          <circle cx={x(mystery)} cy={lineY} r="9" fill="var(--cx-orange)" stroke="#fff" strokeWidth="2.5" />
          <text x={x(mystery)} y={lineY - 16} textAnchor="middle" className="g1-line-q">
            ?
          </text>
        </g>
      )}
    </svg>
  );
}

function Groups({ item, groups, join }: Extract<G1Scene, { kind: 'groups' }>) {
  const { t } = useTranslation();
  return (
    <div className="g1-scene g1-groups" role="img" aria-label={t('grade1.kit.scene.groups')} data-testid="g1-scene-groups" data-groups={groups.map((g) => `${g.count}${g.crossed ? `-${g.crossed}` : ''}`).join('|')}>
      {groups.map((group, gi) => (
        <div className="g1-group-wrap" key={gi}>
          {gi > 0 && join === 'plus' && (
            <span className="g1-join" aria-hidden="true">
              +
            </span>
          )}
          <div className="g1-group">
            {Array.from({ length: group.count }, (_, i) => (
              <ItemGlyph key={i} item={item} crossed={i >= group.count - (group.crossed ?? 0)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function PartWhole({ whole, parts }: Extract<G1Scene, { kind: 'partWhole' }>) {
  const { t } = useTranslation();
  const cell = (value: number | null, role: string) => (
    <span className={`g1-pw-box${value === null ? ' g1-pw-unknown' : ''}`} data-role={role}>
      <span dir="ltr">{value === null ? '?' : value}</span>
    </span>
  );
  return (
    <div className="g1-scene g1-pw" role="img" aria-label={t('grade1.kit.scene.partWhole')} data-testid="g1-scene-partWhole" data-whole={whole ?? '?'} data-parts={parts.map((p) => p ?? '?').join(',')}>
      <div className="g1-pw-top">{cell(whole, 'whole')}</div>
      <svg className="g1-pw-links" viewBox="0 0 120 22" focusable="false" aria-hidden="true">
        <path d="M60 0 L24 22 M60 0 L96 22" stroke="var(--cx-purple-line)" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
      <div className="g1-pw-bottom">
        {cell(parts[0], 'part')}
        {cell(parts[1], 'part')}
      </div>
    </div>
  );
}

export function Grade1Scene({ scene }: { scene: G1Scene }) {
  switch (scene.kind) {
    case 'dots':
      return <Dots count={scene.count} />;
    case 'tenAndOnes':
      return <TenAndOnes ones={scene.ones} />;
    case 'numberLine':
      return <NumberLine {...scene} />;
    case 'groups':
      return <Groups {...scene} />;
    case 'partWhole':
      return <PartWhole {...scene} />;
  }
}
