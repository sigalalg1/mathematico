import { Geo4PracticePage } from './Geo4PracticePage';
import { geo4CapacityActivity, geo4DensityActivity, geo4VolumeActivity } from '../../geometry4/units/volume/questions';

export function VolumePage() {
  return <Geo4PracticePage activity={geo4VolumeActivity} unit="volume" />;
}

export function CapacityPage() {
  return <Geo4PracticePage activity={geo4CapacityActivity} unit="capacity" />;
}

export function DensityPage() {
  return <Geo4PracticePage activity={geo4DensityActivity} unit="density" />;
}
