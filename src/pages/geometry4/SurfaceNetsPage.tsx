import { Geo4PracticePage } from './Geo4PracticePage';
import { geo4NetsActivity, geo4SurfaceAreaActivity } from '../../geometry4/units/surface/questions';

export function SurfaceAreaPage() {
  return <Geo4PracticePage activity={geo4SurfaceAreaActivity} unit="surfaceArea" />;
}

export function NetsPage() {
  return <Geo4PracticePage activity={geo4NetsActivity} unit="nets" />;
}
