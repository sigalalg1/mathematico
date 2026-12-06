import { NumberLine, type NumberLineHop, type NumberLineMarker, type NumberLineSpan } from '../NumberLine';
import { formatRational, toNumber } from '../../signedNumbers/rational';
import { intervalCount, labeledIndices, tickAt, tickIndexOf } from '../../signedNumbers/numberLineModel';
import type { LineSpec } from '../../signedNumbers/question';

interface SignedLineProps {
  line: LineSpec;
  /** Reveals `line.reveal` (the worked answer) — only ever true after the student has answered. */
  revealed?: boolean;
  /** Named points become tappable and are drawn as buttons. */
  selectable?: boolean;
  selectedId?: string | null;
  correctIds?: string[];
  locked?: boolean;
  onSelect?: (id: string) => void;
  /** Mark these point ids as wrong (after a wrong pick). */
  placement?: React.ComponentProps<typeof NumberLine>['placement'];
  ariaLabel?: string;
}

/** Turns the data description of a line into the shared, presentation-only `NumberLine`. */
export function SignedLine({
  line,
  revealed = false,
  selectable = false,
  selectedId = null,
  correctIds = [],
  locked = false,
  onSelect,
  placement,
  ariaLabel,
}: SignedLineProps) {
  const { scale } = line;
  const count = intervalCount(scale) ?? 0;
  const style = line.labelStyle ?? 'auto';
  const labelled = new Set(labeledIndices(scale, line.labels));
  const zeroIndex = tickIndexOf(scale, { n: 0, d: 1 });
  if (line.forceZeroLabel !== false && zeroIndex !== null && line.labels.kind === 'some') labelled.add(zeroIndex);
  if (line.forceZeroLabel === false && zeroIndex !== null && !line.labelOverrides?.[zeroIndex]) labelled.delete(zeroIndex);

  const tickLabel = (_value: number, index: number): string | null => {
    const override = line.labelOverrides?.[index];
    if (override !== undefined) return override;
    if (index < 0 || index > count || !labelled.has(index)) return null;
    return formatRational(tickAt(scale, index), style);
  };

  const points = line.points ?? [];
  const markers: NumberLineMarker[] = selectable
    ? []
    : points.map((point) => ({ id: point.id, value: toNumber(point.value), label: point.label, variant: 'start' }));

  const spans: NumberLineSpan[] = [];
  const hops: NumberLineHop[] = [];
  if (revealed) {
    (line.reveal ?? []).forEach((annotation, index) => {
      if (annotation.kind === 'span') {
        spans.push({
          id: `reveal-${index}`,
          from: toNumber(annotation.from),
          to: toNumber(annotation.to),
          label: annotation.label,
          variant: 'correct',
        });
      } else if (annotation.kind === 'hop') {
        hops.push({
          id: `reveal-${index}`,
          from: toNumber(annotation.from),
          to: toNumber(annotation.to),
          label: annotation.label,
          variant: 'correct',
        });
      } else {
        markers.push({
          id: `reveal-${index}`,
          value: toNumber(annotation.value),
          label: annotation.label,
          variant: 'correct',
        });
      }
    });
  }

  const answeredCorrectPoint = revealed ? (correctIds.find((id) => id === selectedId) ?? null) : null;

  return (
    <NumberLine
      size="lg"
      min={toNumber(scale.min)}
      max={toNumber(scale.max)}
      step={toNumber(scale.step)}
      showTicks={line.showTicks !== false}
      orientation={line.orientation ?? 'horizontal'}
      tickLabel={tickLabel}
      thinLabels={line.labels.kind === 'all' && !line.labelOverrides}
      markers={markers}
      spans={spans}
      hops={hops}
      ariaLabel={ariaLabel}
      clickablePoints={
        selectable
          ? points.map((point) => ({ id: point.id, value: toNumber(point.value), label: point.label }))
          : []
      }
      onSelectPoint={onSelect}
      selectedPointId={selectedId}
      correctPointId={answeredCorrectPoint ?? (revealed ? (correctIds[0] ?? null) : null)}
      pointsAnswered={revealed}
      pointsLocked={locked}
      placement={placement}
    />
  );
}
