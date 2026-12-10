import { Geo4PracticePage } from './Geo4PracticePage';
import { geo4CuboidDiagonalsActivity, geo4CuboidsActivity } from '../../geometry4/units/cuboids/questions';

export function CuboidsPage() {
  return <Geo4PracticePage activity={geo4CuboidsActivity} unit="cuboids" />;
}

export function CuboidDiagonalsPage() {
  return <Geo4PracticePage activity={geo4CuboidDiagonalsActivity} unit="cuboidDiagonals" />;
}
