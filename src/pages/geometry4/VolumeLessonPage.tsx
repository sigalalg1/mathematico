import { Geo4LessonShell, StepLesson, type LessonStep } from '../../components/geometry4/StepLesson';
import { DoublingDemo, FitDemo, LayerLabDemo, SameVolumeDemo, VoxelBuilderDemo } from '../../components/geometry4/units/volume/VolumeDemos';
import { CapacityLabDemo, DmCubeDemo, FloorHeightDemo, SensibleUnitDemo, UnitLadderDemo } from '../../components/geometry4/units/volume/CapacityDemos';
import { IdentifyDemo, MaterialLabDemo, MixedUnitsDemo, WaterDemo } from '../../components/geometry4/units/volume/DensityDemos';

const key = (unit: string, id: string, part: 'title' | 'body') => `geometry4.${unit}.lesson.${id}.${part}`;
const step = (unit: string, id: string, demo: LessonStep['demo']): LessonStep => ({ id, titleKey: key(unit, id, 'title'), bodyKey: key(unit, id, 'body'), demo });

const VOLUME_STEPS: LessonStep[] = [
  step('volume', 'builder', <VoxelBuilderDemo />),
  step('volume', 'layers', <LayerLabDemo />),
  step('volume', 'same', <SameVolumeDemo />),
  step('volume', 'double', <DoublingDemo />),
  step('volume', 'fit', <FitDemo />),
];

const CAPACITY_STEPS: LessonStep[] = [
  step('capacity', 'dm', <DmCubeDemo />),
  step('capacity', 'lab', <CapacityLabDemo />),
  step('capacity', 'ladder', <UnitLadderDemo />),
  step('capacity', 'floor', <FloorHeightDemo />),
  step('capacity', 'sensible', <SensibleUnitDemo />),
];

const DENSITY_STEPS: LessonStep[] = [
  step('density', 'water', <WaterDemo />),
  step('density', 'lab', <MaterialLabDemo />),
  step('density', 'identify', <IdentifyDemo />),
  step('density', 'mixed', <MixedUnitsDemo />),
];

/** Guided lesson: build solids cube by cube, layers, boxes of equal volume, doubling the edges, enough volume versus a real fit. */
export function VolumeLessonPage() {
  return (
    <Geo4LessonShell unit="volume">
      <StepLesson steps={VOLUME_STEPS} />
    </Geo4LessonShell>
  );
}

/** Guided lesson: the decimetre cube, litres and millilitres, the unit ladder, cubic metres, and a sensible unit. */
export function CapacityLessonPage() {
  return (
    <Geo4LessonShell unit="capacity">
      <StepLesson steps={CAPACITY_STEPS} />
    </Geo4LessonShell>
  );
}

/** Guided lesson: water, the material lab, which material is it, grams and kilograms. */
export function DensityLessonPage() {
  return (
    <Geo4LessonShell unit="density">
      <StepLesson steps={DENSITY_STEPS} />
    </Geo4LessonShell>
  );
}
