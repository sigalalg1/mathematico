import { useTranslation } from 'react-i18next';
import { Book8Visual } from '../../book8/visuals/Book8Visuals';
import { ClockFace } from '../../measures/visuals/ClockFace';
import { LengthBars } from '../../measures/visuals/LengthVisuals';
import { time24 } from '../common';
import type { B57Visual, Hidden, JumpStep, TickMarker } from '../types';

/*
 * Drawings of the books 5-7 activities. Every drawing reads only the visual of the
 * question payload, which is built from the numbers of the answer. Numbers are
 * always drawn left to right, also on a right-to-left page.
 */

const cell = (value: Hidden) => (value === null ? '?' : String(value));
const cellClass = (value: Hidden, base: string) => (value === null ? `${base} is-unknown` : base);
const to12 = (hour24: number) => (hour24 % 12 === 0 ? 12 : hour24 % 12);

function PartWhole({ whole, parts, equal }: { whole: Hidden; parts: Hidden[]; equal?: boolean }) {
  const { t } = useTranslation();
  const n = parts.length;
  return (
    <div className="b57-pw" data-testid="b57-partwhole" data-equal={equal ? 'true' : 'false'} role="img" aria-label={t('grade2books57.visual.partWhole')} dir="ltr" style={{ width: `min(100%, ${n * 92}px)` }}>
      <span className={cellClass(whole, 'b8-cell b57-pw-whole')}>{cell(whole)}</span>
      <svg className="b57-pw-lines" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
        {parts.map((_, i) => (
          <line key={i} x1={50} y1={0} x2={((i + 0.5) / n) * 100} y2={24} />
        ))}
      </svg>
      <div className="b57-pw-parts" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {parts.map((part, i) => (
          <span key={i} className={cellClass(part, 'b8-cell b57-pw-part')}>
            {cell(part)}
          </span>
        ))}
      </div>
    </div>
  );
}

function Difference({ big, small, diff }: { big: Hidden; small: Hidden; diff: Hidden }) {
  const { t } = useTranslation();
  return (
    <div className="b57-diff" data-testid="b57-difference" role="img" aria-label={t('grade2books57.visual.difference')} dir="ltr">
      <div className="b57-diff-ends">
        <span className={cellClass(big, 'b8-cell b57-diff-cell')}>{cell(big)}</span>
        <span className={cellClass(small, 'b8-cell b57-diff-cell')}>{cell(small)}</span>
      </div>
      <svg className="b57-diff-arc" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
        <path d="M25 0 V 12 H 75 V 0" />
        <path d="M50 12 V 26" />
      </svg>
      <div className="b57-diff-mid">
        <span className={cellClass(diff, 'b8-cell b57-diff-cell')}>{cell(diff)}</span>
        <span className="b57-diff-caption">{t('grade2books57.visual.diffCaption')}</span>
      </div>
    </div>
  );
}

function TenFrames({ a, b }: { a: number; b: number }) {
  const { t } = useTranslation();
  const frame = (count: number, key: string) => (
    <figure className="b57-frame-figure" key={key}>
      <div className="b57-frame" data-count={count}>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={i < count ? 'b57-slot is-full' : 'b57-slot'} />
        ))}
      </div>
      <figcaption className="b57-frame-count">{count}</figcaption>
    </figure>
  );
  return (
    <div className="b57-frames" data-testid="b57-frames" role="img" aria-label={t('grade2books57.visual.tenFrames', { a, b })} dir="ltr">
      {frame(a, 'a')}
      {frame(b, 'b')}
    </div>
  );
}

const JUMP_WIDTH = 340;

function Jumps({ start, steps }: { start: number; steps: JumpStep[] }) {
  const { t } = useTranslation();
  const points: Hidden[] = [start, ...steps.map((step) => step.to)];
  const left = 28;
  const gap = (JUMP_WIDTH - 2 * left) / steps.length;
  const x = (i: number) => left + i * gap;
  return (
    <svg className="g2b-svg b57-jumps" viewBox={`0 0 ${JUMP_WIDTH} 112`} width="100%" role="img" aria-label={t('grade2books57.visual.jumps')} data-testid="b57-jumps" direction="ltr">
      <line className="g2b-axis" x1={8} x2={JUMP_WIDTH - 8} y1={70} y2={70} />
      {steps.map((step, i) => {
        const mid = (x(i) + x(i + 1)) / 2;
        const label = step.delta === null ? '?' : step.delta < 0 ? `−${Math.abs(step.delta)}` : `+${step.delta}`;
        return (
          <g key={i}>
            <path className="b57-arc" d={`M ${x(i)} 68 Q ${mid} 8 ${x(i + 1)} 68`} />
            <text className={step.delta === null ? 'b57-jump-label is-unknown' : 'b57-jump-label'} x={mid} y={30} textAnchor="middle">
              {label}
            </text>
          </g>
        );
      })}
      {points.map((point, i) => (
        <g key={i}>
          <circle className="b57-point" cx={x(i)} cy={70} r={4} />
          <text className={point === null ? 'g2b-tick-label is-unknown' : 'g2b-tick-label'} x={x(i)} y={98} textAnchor="middle">
            {cell(point)}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Ticks({ from, to, step, major, labels, marker, boxes }: { from: number; to: number; step: number; major: number; labels: number[]; marker: TickMarker | null; boxes: number[] }) {
  const { t } = useTranslation();
  const width = 340;
  const left = 22;
  const x = (value: number) => left + ((value - from) / (to - from)) * (width - 2 * left);
  const ticks = Math.round((to - from) / step);
  return (
    <svg className="g2b-svg b57-ticks" viewBox={`0 0 ${width} 112`} width="100%" role="img" aria-label={t('grade2books57.visual.ticks', { from, to })} data-testid="b57-ticks" direction="ltr">
      <line className="g2b-axis" x1={left - 10} x2={width - left + 10} y1={60} y2={60} />
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const value = from + i * step;
        const isMajor = value % major === 0;
        return <line key={value} className={isMajor ? 'b57-tick is-major' : 'b57-tick'} x1={x(value)} x2={x(value)} y1={isMajor ? 48 : 52} y2={isMajor ? 72 : 68} />;
      })}
      {labels.map((value) => (
        <text key={value} className="g2b-tick-label" x={x(value)} y={92} textAnchor="middle">
          {value}
        </text>
      ))}
      {boxes.map((value) => (
        <rect key={`box-${value}`} className="b57-box" x={x(value) - 15} y={78} width={30} height={26} rx={5} />
      ))}
      {marker && (
        <g data-testid="b57-ticks-marker" data-value={marker.value}>
          <path className="b8-marker" d={`M ${x(marker.value)} 46 l -7 -16 h 14 z`} />
          <text className={marker.label === '?' ? 'g2b-tick-label is-unknown' : 'g2b-tick-label b57-marker-value'} x={x(marker.value)} y={22} textAnchor="middle">
            {marker.label === '?' ? '?' : marker.value}
          </text>
        </g>
      )}
    </svg>
  );
}

function Dots({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="b57-dot" />
      ))}
    </>
  );
}

function GroupRow({ container, groups }: { container: string; groups: number[] }) {
  return (
    <div className={`b57-groups is-${container}`} dir="ltr">
      {groups.map((count, i) => (
        <span key={i} className="b57-group" data-count={count}>
          <Dots count={count} />
        </span>
      ))}
    </div>
  );
}

function Groups({ container, groups }: { container: string; groups: number[] }) {
  const { t } = useTranslation();
  return (
    <div data-testid="b57-groups" role="img" aria-label={t('grade2books57.visual.groups', { counts: groups.join(', ') })}>
      <GroupRow container={container} groups={groups} />
    </div>
  );
}

function GroupSets({ container, sets }: { container: string; sets: { letter: string; groups: number[] }[] }) {
  const { t } = useTranslation();
  return (
    <div className="b57-sets" data-testid="b57-sets">
      {sets.map((set) => (
        <div key={set.letter} className="b57-set" role="img" aria-label={t('grade2books57.visual.groupSet', { letter: t(`grade2books57.common.letters.${set.letter}`), counts: set.groups.join(', ') })}>
          <span className="b57-set-letter">{t(`grade2books57.common.letters.${set.letter}`)}</span>
          <GroupRow container={container} groups={set.groups} />
        </div>
      ))}
    </div>
  );
}

function ArrayDots({ rows, cols }: { rows: number; cols: number }) {
  const { t } = useTranslation();
  return (
    <div className="b57-array" data-testid="b57-array" data-rows={rows} data-cols={cols} role="img" aria-label={t('grade2books57.visual.array', { rows, cols })} dir="ltr" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {Array.from({ length: rows * cols }, (_, i) => (
        <span key={i} className="b57-dot is-big" />
      ))}
    </div>
  );
}

const RULER_LEFT = 22;
const RULER_WIDTH = 330;

function RulerSegment({ from, to, max, labelEvery }: { from: number | null; to: number | null; max: number; labelEvery: number }) {
  const { t } = useTranslation();
  const unit = RULER_WIDTH / max;
  const xOf = (cm: number) => RULER_LEFT + cm * unit;
  const both = from !== null && to !== null;
  const single = from ?? to;
  return (
    <svg className="g2m-ruler" viewBox="0 0 380 104" role="img" aria-label={t('grade2books57.visual.ruler', { max })} data-testid="b57-ruler" data-from={from ?? ''} data-to={to ?? ''} direction="ltr">
      {both && <rect className="g2m-ruler-object" data-testid="b57-ruler-object" x={xOf(from)} y={8} width={xOf(to) - xOf(from)} height={24} rx={6} />}
      {both && (
        <>
          <line className="g2m-ruler-guide" x1={xOf(from)} y1={32} x2={xOf(from)} y2={52} />
          <line className="g2m-ruler-guide" x1={xOf(to)} y1={32} x2={xOf(to)} y2={52} />
        </>
      )}
      {!both && single !== null && (
        <>
          <line className="g2m-ruler-guide" x1={xOf(single)} y1={20} x2={xOf(single)} y2={52} />
          <circle className="b57-point" cx={xOf(single)} cy={20} r={6} />
        </>
      )}
      <rect className="g2m-ruler-body" x={RULER_LEFT - 8} y={50} width={RULER_WIDTH + 16} height={46} rx={6} />
      {Array.from({ length: max + 1 }, (_, cm) => {
        const major = cm % labelEvery === 0;
        return (
          <g key={cm}>
            <line className={major ? 'g2m-ruler-tick is-major' : 'g2m-ruler-tick'} x1={xOf(cm)} y1={50} x2={xOf(cm)} y2={major ? 70 : 62} />
            {major && (
              <text className="g2m-ruler-num" x={xOf(cm)} y={86} textAnchor="middle">
                {cm}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Path({ segments, total }: { segments: Hidden[]; total: Hidden }) {
  const { t } = useTranslation();
  const unit = t('grade2Length.unitShort.cm');
  const stepX = 300 / segments.length;
  const point = (i: number) => ({ x: 20 + i * stepX, y: i % 2 === 0 ? 74 : 24 });
  return (
    <div className="b57-path" data-testid="b57-path" dir="ltr" role="img" aria-label={t('grade2books57.visual.path')}>
      <svg viewBox="0 0 340 100" width="100%" direction="ltr">
        {segments.map((segment, i) => {
          const a = point(i);
          const b = point(i + 1);
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          return (
            <g key={i}>
              <line className="b57-segment" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              <text className={segment === null ? 'b57-segment-label is-unknown' : 'b57-segment-label'} x={mx} y={my + (i % 2 === 0 ? 20 : -10)} textAnchor="middle">
                {segment === null ? '?' : `${segment} ${unit}`}
              </text>
            </g>
          );
        })}
        {Array.from({ length: segments.length + 1 }, (_, i) => (
          <circle key={i} className="b57-point" cx={point(i).x} cy={point(i).y} r={4} />
        ))}
      </svg>
      <p className="b57-path-total">
        {t('grade2books57.visual.total')}{' '}
        <span className={total === null ? 'b57-total-value is-unknown' : 'b57-total-value'}>{total === null ? '?' : `${total} ${unit}`}</span>
      </p>
    </div>
  );
}

function Digital({ hour, minute }: { hour: number; minute: number | null }) {
  const { t } = useTranslation();
  const text = minute === null ? '?' : time24(hour, minute);
  return (
    <span className="b57-digital" data-testid="b57-digital" dir="ltr" role="img" aria-label={t('grade2books57.visual.digital', { time: text })}>
      {text}
    </span>
  );
}

function Events({ face, items }: { face: boolean; items: { key: string; hour: number; minute: number }[] }) {
  const { t } = useTranslation();
  return (
    <ul className="b57-events" data-testid="b57-events" aria-label={t('grade2books57.visual.events')}>
      {items.map((item) => (
        <li key={item.key} className="b57-event" data-key={item.key}>
          <span className="b57-event-name">{t(`grade2books57.measures.event.${item.key}`)}</span>
          {face ? <ClockFace time={{ hour: to12(item.hour), minute: item.minute }} size={84} compact /> : <Digital hour={item.hour} minute={item.minute} />}
        </li>
      ))}
    </ul>
  );
}

export function B57Visual({ visual }: { visual: B57Visual }) {
  const { t } = useTranslation();
  switch (visual.kind) {
    case 'partWhole':
      return <PartWhole whole={visual.whole} parts={visual.parts} equal={visual.equal} />;
    case 'difference':
      return <Difference big={visual.big} small={visual.small} diff={visual.diff} />;
    case 'tenFrames':
      return <TenFrames a={visual.a} b={visual.b} />;
    case 'jumps':
      return <Jumps start={visual.start} steps={visual.steps} />;
    case 'ticks':
      return <Ticks from={visual.from} to={visual.to} step={visual.step} major={visual.major} labels={visual.labels} marker={visual.marker} boxes={visual.boxes} />;
    case 'groups':
      return <Groups container={visual.container} groups={visual.groups} />;
    case 'groupSets':
      return <GroupSets container={visual.container} sets={visual.sets} />;
    case 'array':
      return <ArrayDots rows={visual.rows} cols={visual.cols} />;
    case 'ruler':
      return <RulerSegment from={visual.from} to={visual.to} max={visual.max} labelEvery={visual.labelEvery} />;
    case 'bars':
      return <LengthBars bars={visual.bars} cells={false} />;
    case 'path':
      return <Path segments={visual.segments} total={visual.total} />;
    case 'clock':
      return <ClockFace time={{ hour: visual.hour, minute: visual.minute }} size={200} />;
    case 'digital':
      return <Digital hour={visual.hour} minute={visual.minute} />;
    case 'events':
      return <Events face={visual.face} items={visual.items} />;
    case 'digitalPair':
      return (
        <div className="b57-pair" data-testid="b57-pair" role="group" aria-label={t('grade2books57.visual.digitalPair')}>
          <Digital hour={visual.start.hour} minute={visual.start.minute} />
          <span className="b57-pair-arrow" aria-hidden="true">
            →
          </span>
          {visual.end ? <Digital hour={visual.end.hour} minute={visual.end.minute} /> : <span className="b57-digital is-unknown">?</span>}
        </div>
      );
    default:
      return <Book8Visual visual={visual} />;
  }
}
