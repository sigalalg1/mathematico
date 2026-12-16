import type { TrainingActivityDefinition } from '../types/training';
import { multiplicationTablesActivity } from '../data/games/multiplicationTablesData';
import { fractionsPart1TrainingActivities } from '../data/games/fractionsPart1Training';
import { basketballMonkeyActivity } from '../data/games/basketballMonkeyData';
import { arithmeticFluencyActivities } from '../data/games/arithmeticFluencyData';
import { algebraExpressionsActivity } from '../data/games/algebraExpressionsData';
import { algebraSubstitutionActivity } from '../data/games/algebraSubstitutionData';
import { algebraLikeTermsActivity } from '../data/games/algebraLikeTermsData';
import { absoluteValueActivity } from '../signedNumbers/units/absoluteQuestions';
import { numberLineActivity } from '../signedNumbers/units/numberLineQuestions';
import { oppositeNumbersActivity } from '../signedNumbers/units/oppositeQuestions';
import { additionActivity } from '../signedNumbers/units/additionQuestions';
import { subtractionActivity } from '../signedNumbers/units/subtractionQuestions';
import { notationActivity } from '../signedNumbers/units/notationQuestions';
import { addSubReviewActivity } from '../signedNumbers/units/addSubReviewQuestions';
import { multiplicationActivity } from '../signedNumbers/units/multiplicationQuestions';
import { divisionActivity } from '../signedNumbers/units/divisionQuestions';
import { fourOpsActivity } from '../signedNumbers/units/fourOpsQuestions';
import { precedenceActivity } from '../signedNumbers/units/precedenceQuestions';
import { mulDivReviewActivity } from '../signedNumbers/units/mulDivReviewQuestions';
import { powersActivity } from '../signedNumbers/units/powersQuestions';
import { variableActivity } from '../signedNumbers/units/algVariableQuestions';
import { wordsActivity } from '../signedNumbers/units/algWordsQuestions';
import { patternsActivity } from '../signedNumbers/units/algPatternsQuestions';
import { substitutionActivity } from '../signedNumbers/units/algSubstitutionQuestions';
import { equalityActivity } from '../signedNumbers/units/algEqualityQuestions';
import { rootsActivity } from '../signedNumbers/units/rootsQuestions';
import { segmentsActivity } from '../signedNumbers/units/coordSegmentsQuestions';
import { perimAreaActivity } from '../signedNumbers/units/coordPerimAreaQuestions';
import { quadrantsActivity } from '../signedNumbers/units/coordQuadrantsQuestions';
import { readingActivity } from '../signedNumbers/units/coordReadingQuestions';
import { sumActivity } from '../signedNumbers/units/angleSumQuestions';
import { bisectorActivity } from '../signedNumbers/units/angleBisectorQuestions';
import { linearActivity } from '../signedNumbers/units/angleLinearQuestions';
import { verticalActivity } from '../signedNumbers/units/angleVerticalQuestions';
import { reviewActivity } from '../signedNumbers/units/angleReviewQuestions';
import { eqActivity } from '../signedNumbers/units/triEquilateralQuestions';
import { isoActivity } from '../signedNumbers/units/triIsoscelesQuestions';
import { triSumActivity } from '../signedNumbers/units/triAngleSumQuestions';
import { quadActivity } from '../signedNumbers/units/quadAngleSumQuestions';
import { triReviewActivity } from '../signedNumbers/units/triReviewQuestions';
import { congruentActivity } from '../signedNumbers/units/transCongruentQuestions';
import { translateActivity } from '../signedNumbers/units/transTranslateQuestions';
import { reflectActivity } from '../signedNumbers/units/transReflectQuestions';
import { rotateActivity } from '../signedNumbers/units/transRotateQuestions';
import { transReviewActivity } from '../signedNumbers/units/transReviewQuestions';
import { rectActivity } from '../signedNumbers/units/areaRectQuestions';
import { rtActivity } from '../signedNumbers/units/areaRightTriQuestions';
import { triAreaActivity } from '../signedNumbers/units/areaTriQuestions';
import { diagActivity } from '../signedNumbers/units/areaDiagQuestions';
import { paReviewActivity } from '../signedNumbers/units/areaReviewQuestions';
import { solidActivity } from '../signedNumbers/units/solidFeatureQuestions';
import { netActivity } from '../signedNumbers/units/solidNetQuestions';
import { surfaceActivity } from '../signedNumbers/units/solidSurfaceQuestions';
import { volumeActivity } from '../signedNumbers/units/solidVolumeQuestions';
import { cbReviewActivity } from '../signedNumbers/units/solidReviewQuestions';
import { signRulesActivity } from '../data/games/signRulesData';
import { anglesIdentifyActivity } from '../data/games/anglesIdentifyData';
import { anglesTypesActivity } from '../data/games/anglesTypesData';
import { anglesNotationActivity } from '../data/games/anglesNotationData';
import { anglesCompareActivity } from '../data/games/anglesCompareData';
import { anglesConstructActivity } from '../data/games/anglesConstructData';
import { geo4ConceptsActivity } from '../geometry4/units/concepts/questions';
import { geo4LinesActivity } from '../geometry4/units/lines/questions';
import { geo4PolygonsActivity } from '../geometry4/units/polygons/questions';
import { geo4TrianglesActivity } from '../geometry4/units/triangles/questions';
import { geo4DiagonalsActivity } from '../geometry4/units/diagonals/questions';
import { geo4QuadrilateralsActivity } from '../geometry4/units/quadrilaterals/questions';
import { geo4AreaActivity } from '../geometry4/units/area/questions';
import { geo4PerimeterActivity } from '../geometry4/units/perimeter/questions';
import { geo4FamiliarShapesActivity, geo4ReflectionActivity, geo4RotationActivity } from '../geometry4/units/symmetry/questions';
import { geo4CuboidDiagonalsActivity, geo4CuboidsActivity } from '../geometry4/units/cuboids/questions';
import { geo4NetsActivity, geo4SurfaceAreaActivity } from '../geometry4/units/surface/questions';
import { geo4CapacityActivity, geo4DensityActivity, geo4VolumeActivity } from '../geometry4/units/volume/questions';
import { anglesMeasureActivity } from '../data/games/anglesMeasureData';
import { grade1A01A03Activities } from '../grade1/activities';
import { grade1A04A07Activities } from '../grade1/a04a07/registry';
import { grade1LateActivities } from '../grade1Late/registry';
import { grade1BooksActivities } from '../grade1/books/registry';
import { grade2MeasuresActivities } from '../grade2/measures/registry';
import { grade2bActivities } from '../grade2/b/registry';
import { grade2Book8Activities } from '../grade2/book8/registry';
import { grade2Books57Activities } from '../grade2/books57/registry';
import { grade2AActivities } from '../grade2/a/registry';
import { grade3bActivities } from '../grade3/b/registry';
import { grade3cActivities } from '../grade3/c/registry';
import { grade3AActivities } from '../grade3/a/registry';
import { grade5FractionsActivities } from '../grade5/fractions/registry';
import { grade5NumbersActivities } from '../grade5/numbers/registry';
import { grade5DecActivities } from '../grade5/decimals/registry';

/**
 * Every activity that opts into the training system. Adding a new one is a
 * single entry here plus its own definition module — no training code changes.
 */
const PRIMARY_ACTIVITIES: TrainingActivityDefinition<unknown>[] = [
  multiplicationTablesActivity,
  basketballMonkeyActivity,
  ...fractionsPart1TrainingActivities,
  ...arithmeticFluencyActivities,
  ...grade1A01A03Activities,
  ...grade1A04A07Activities,
  geo4ConceptsActivity,
  geo4LinesActivity,
  geo4PolygonsActivity,
  geo4TrianglesActivity,
  geo4DiagonalsActivity,
  geo4QuadrilateralsActivity,
  geo4AreaActivity,
  geo4PerimeterActivity,
  geo4ReflectionActivity,
  geo4RotationActivity,
  geo4FamiliarShapesActivity,
  geo4CuboidsActivity,
  geo4CuboidDiagonalsActivity,
  geo4SurfaceAreaActivity,
  geo4NetsActivity,
  geo4VolumeActivity,
  geo4CapacityActivity,
  geo4DensityActivity,
  ...grade1LateActivities,
  ...(grade1BooksActivities as TrainingActivityDefinition<unknown>[]),
  ...grade2MeasuresActivities,
  ...grade2bActivities,
  ...grade2Book8Activities,
  ...grade2Books57Activities,
  ...(grade2AActivities as TrainingActivityDefinition<unknown>[]),
  ...(grade3bActivities as TrainingActivityDefinition<unknown>[]),
  ...(grade3cActivities as TrainingActivityDefinition<unknown>[]),
  ...(grade3AActivities as TrainingActivityDefinition<unknown>[]),
  ...(grade5FractionsActivities as TrainingActivityDefinition<unknown>[]),
  ...(grade5NumbersActivities as TrainingActivityDefinition<unknown>[]),
  ...(grade5DecActivities as TrainingActivityDefinition<unknown>[]),
];

/** Grade 7-9 activities (today: grade 7). */
const MIDDLE_ACTIVITIES: TrainingActivityDefinition<unknown>[] = [
  algebraExpressionsActivity,
  algebraSubstitutionActivity,
  algebraLikeTermsActivity,
  numberLineActivity,
  absoluteValueActivity,
  oppositeNumbersActivity,
  additionActivity,
  subtractionActivity,
  notationActivity,
  addSubReviewActivity,
  multiplicationActivity,
  divisionActivity,
  fourOpsActivity,
  precedenceActivity,
  mulDivReviewActivity,
  powersActivity,
  variableActivity,
  wordsActivity,
  patternsActivity,
  substitutionActivity,
  equalityActivity,
  rootsActivity,
  segmentsActivity,
  perimAreaActivity,
  quadrantsActivity,
  readingActivity,
  sumActivity,
  bisectorActivity,
  linearActivity,
  verticalActivity,
  reviewActivity,
  eqActivity,
  isoActivity,
  triSumActivity,
  quadActivity,
  triReviewActivity,
  congruentActivity,
  translateActivity,
  reflectActivity,
  rotateActivity,
  transReviewActivity,
  rectActivity,
  rtActivity,
  triAreaActivity,
  diagActivity,
  paReviewActivity,
  solidActivity,
  netActivity,
  surfaceActivity,
  volumeActivity,
  cbReviewActivity,
  signRulesActivity,
  anglesIdentifyActivity,
  anglesTypesActivity,
  anglesNotationActivity,
  anglesCompareActivity,
  anglesConstructActivity,
  anglesMeasureActivity,
];

// `VITE_BAND` is a build-time constant: in a band build the other band's list is
// a dead branch, so its question generators are not bundled.
const BUILD_BAND = import.meta.env.VITE_BAND;
const TRAINING_ACTIVITIES: TrainingActivityDefinition<unknown>[] = [
  ...(BUILD_BAND === 'middle' ? [] : PRIMARY_ACTIVITIES),
  ...(BUILD_BAND === 'primary' ? [] : MIDDLE_ACTIVITIES),
];

export function getTrainingActivity(activityId: string): TrainingActivityDefinition<unknown> | undefined {
  return TRAINING_ACTIVITIES.find((activity) => activity.id === activityId);
}

export function listTrainingActivities(): TrainingActivityDefinition<unknown>[] {
  return TRAINING_ACTIVITIES;
}
