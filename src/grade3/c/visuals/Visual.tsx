import type { ReactNode } from 'react';
import type { G3Visual } from '../types';
import { ClockFace } from './ClockFace';
import { LongDivision } from './LongDivision';
import { AreaModel, BarSplit, ClockPair, LetterTable, Letters, Schedule } from './Pictures';

/** The picture of a question or lesson step. `renderInput` is only used by the long-division layout when it asks for boxes. */
export function Visual({ visual, renderInput }: { visual: G3Visual; renderInput?: Parameters<typeof LongDivision>[0]['renderInput'] }): ReactNode {
  switch (visual.kind) {
    case 'area':
      return <AreaModel a={visual.a} parts={visual.parts} inside={visual.inside} blank={visual.blank} bigFirst={visual.bigFirst} />;
    case 'bar':
      return <BarSplit total={visual.total} parts={visual.parts} />;
    case 'longdiv':
      return <LongDivision divisor={visual.divisor} dividend={visual.dividend} steps={visual.steps} mode={visual.mode} renderInput={renderInput} />;
    case 'clock':
      return <ClockFace time={{ hour: visual.hour, minute: visual.minute }} size={220} />;
    case 'clockPair':
      return <ClockPair start={visual.start} end={visual.end} />;
    case 'schedule':
      return <Schedule rows={visual.rows} />;
    case 'letters':
      return <Letters text={visual.text} />;
    case 'letterTable':
      return <LetterTable from={visual.from} to={visual.to} />;
    case 'none':
      return null;
  }
}
