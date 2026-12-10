import { Route, Routes } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { GradePage } from './pages/GradePage';
import { ArithmeticFluencyPage } from './pages/ArithmeticFluencyPage';
import { ArithmeticFluencyActivityPage } from './pages/ArithmeticFluencyActivityPage';
import { CoordinateSystemPage } from './pages/CoordinateSystemPage';
import { DivisionWithRemainderPage } from './pages/DivisionWithRemainderPage';
import { SimpleFractionsPage } from './pages/SimpleFractionsPage';
import { MultiplicationPage } from './pages/MultiplicationPage';
import { MonkeyBalloonShooterPage } from './pages/MonkeyBalloonShooterPage';
import { MultiplicationTablesPage } from './pages/MultiplicationTablesPage';
import { CoordinateVocabularyPage } from './pages/CoordinateVocabularyPage';
import { MeetTheAxesPage } from './pages/MeetTheAxesPage';
import { HitTheTargetPage } from './pages/HitTheTargetPage';
import { LaunchSpaceshipPage } from './pages/LaunchSpaceshipPage';
import { QuadrantChallengePage } from './pages/QuadrantChallengePage';
import { CoordinateDetectivePage } from './pages/CoordinateDetectivePage';
import { FindThePointPage } from './pages/FindThePointPage';
import { DistancesSegmentsPage } from './pages/DistancesSegmentsPage';
import { ShapesOnPlanePage } from './pages/ShapesOnPlanePage';
import { CoordinateMissionPage } from './pages/CoordinateMissionPage';
import { DrawByCoordinatesPage } from './pages/DrawByCoordinatesPage';
import { CoordinateScalePage } from './pages/CoordinateScalePage';
import { SignedNumbersPage } from './pages/SignedNumbersPage';
import { NumberLinePlacePage } from './pages/NumberLinePlacePage';
import { CompareSignedPage } from './pages/CompareSignedPage';
import { AbsoluteValuePage } from './pages/AbsoluteValuePage';
import { SignedAddSubPage } from './pages/SignedAddSubPage';
import { SignedAdditionPage } from './pages/SignedAdditionPage';
import { SignedSubtractionPage } from './pages/SignedSubtractionPage';
import { SignedNotationPage } from './pages/SignedNotationPage';
import { SignedAddSubReviewPage } from './pages/SignedAddSubReviewPage';
import { SignedMultiplicationPage } from './pages/SignedMultiplicationPage';
import { SignedDivisionPage } from './pages/SignedDivisionPage';
import { SignedPowersPage } from './pages/SignedPowersPage';
import {
  AlgebraEqualityPage,
  AlgebraLessonPage,
  AlgebraPatternsRulesPage,
  AlgebraSubstitutePage,
  AlgebraVariablePage,
  AlgebraWordsPage,
} from './pages/AlgebraUnitPages';
import {
  AngleBisectorPage,
  AngleLessonPage,
  AngleLinearPage,
  AngleReviewPage,
  AngleSumPage,
  AngleVerticalPage,
} from './pages/AngleUnitPages';
import {
  AreaLessonPage,
  AreaReviewPage,
  PerpendicularDiagonalsPage,
  RectanglesAreaPage,
  RightTriangleAreaPage,
  TriangleHeightAreaPage,
} from './pages/AreaUnitPages';
import {
  CuboidAndCubePage,
  CuboidLessonPage,
  CuboidNetsPage,
  CuboidReviewPage,
  CuboidSurfacePage,
  CuboidVolumePage,
} from './pages/CuboidUnitPages';
import { CongruentPage, ReflectionPage, RotationPage, TransformLessonPage, TransformReviewPage, TranslationPage } from './pages/TransformUnitPages';
import { QuadAngleSumPage, TriAngleSumPage, TriEquilateralPage, TriIsoscelesPage, TriReviewPage, TriangleLessonPage } from './pages/TriangleUnitPages';
import { SignedRootsPage } from './pages/SignedRootsPage';
import {
  CoordinateLessonPage,
  CoordinatePerimAreaPage,
  CoordinateQuadrantsPage,
  CoordinateReadingPage,
  CoordinateSegmentsPage,
} from './pages/CoordinateUnitPages';
import { SignedFourOpsPage } from './pages/SignedFourOpsPage';
import { SignedPrecedencePage } from './pages/SignedPrecedencePage';
import { SignedMulDivReviewPage } from './pages/SignedMulDivReviewPage';
import { SignedOpsLessonPage } from './pages/SignedOpsLessonPage';
import { SignRulesPage } from './pages/SignRulesPage';
import { AlgebraPage } from './pages/AlgebraPage';
import { AlgebraPatternsPage } from './pages/AlgebraPatternsPage';
import { AlgebraExpressionsPage } from './pages/AlgebraExpressionsPage';
import { AlgebraSubstitutionPage } from './pages/AlgebraSubstitutionPage';
import { AlgebraEquivalentPage } from './pages/AlgebraEquivalentPage';
import { AlgebraLikeTermsPage } from './pages/AlgebraLikeTermsPage';
import { AlgebraEquationMeaningPage } from './pages/AlgebraEquationMeaningPage';
import { AlgebraSolvingPage } from './pages/AlgebraSolvingPage';
import { AlgebraWordProblemsPage } from './pages/AlgebraWordProblemsPage';
import { DecimalExamPrepPage } from './pages/DecimalExamPrepPage';
import { DecimalPlaceValuePage } from './pages/DecimalPlaceValuePage';
import { Geometry4Page } from './pages/geometry4/Geometry4Page';
import { ConceptsPage as Geo4ConceptsPage } from './pages/geometry4/ConceptsPage';
import { ConceptsLessonPage as Geo4ConceptsLessonPage } from './pages/geometry4/ConceptsLessonPage';
import { LinesPage as Geo4LinesPage } from './pages/geometry4/LinesPage';
import { LinesLessonPage as Geo4LinesLessonPage } from './pages/geometry4/LinesLessonPage';
import { PolygonsPage as Geo4PolygonsPage } from './pages/geometry4/PolygonsPage';
import { PolygonsLessonPage as Geo4PolygonsLessonPage } from './pages/geometry4/PolygonsLessonPage';
import { TrianglesPage as Geo4TrianglesPage } from './pages/geometry4/TrianglesPage';
import { TrianglesLessonPage as Geo4TrianglesLessonPage } from './pages/geometry4/TrianglesLessonPage';
import { DiagonalsPage as Geo4DiagonalsPage } from './pages/geometry4/DiagonalsPage';
import { DiagonalsLessonPage as Geo4DiagonalsLessonPage } from './pages/geometry4/DiagonalsLessonPage';
import { QuadrilateralsPage as Geo4QuadrilateralsPage } from './pages/geometry4/QuadrilateralsPage';
import { QuadrilateralsLessonPage as Geo4QuadrilateralsLessonPage } from './pages/geometry4/QuadrilateralsLessonPage';
import { AreaPage as Geo4AreaPage } from './pages/geometry4/AreaPage';
import { AreaLessonPage as Geo4AreaLessonPage } from './pages/geometry4/AreaLessonPage';
import { PerimeterPage as Geo4PerimeterPage } from './pages/geometry4/PerimeterPage';
import { PerimeterLessonPage as Geo4PerimeterLessonPage } from './pages/geometry4/PerimeterLessonPage';
import { ReflectionPage as Geo4ReflectionPage } from './pages/geometry4/ReflectionPage';
import { ReflectionLessonPage as Geo4ReflectionLessonPage } from './pages/geometry4/ReflectionLessonPage';
import { RotationPage as Geo4RotationPage } from './pages/geometry4/RotationPage';
import { RotationLessonPage as Geo4RotationLessonPage } from './pages/geometry4/RotationLessonPage';
import { FamiliarShapesPage as Geo4FamiliarShapesPage } from './pages/geometry4/FamiliarShapesPage';
import { FamiliarShapesLessonPage as Geo4FamiliarShapesLessonPage } from './pages/geometry4/FamiliarShapesLessonPage';
import { CuboidsPage as Geo4CuboidsPage, CuboidDiagonalsPage as Geo4CuboidDiagonalsPage } from './pages/geometry4/CuboidsPage';
import { CuboidsLessonPage as Geo4CuboidsLessonPage, CuboidDiagonalsLessonPage as Geo4CuboidDiagonalsLessonPage } from './pages/geometry4/CuboidsLessonPage';
import { NetsPage as Geo4NetsPage, SurfaceAreaPage as Geo4SurfaceAreaPage } from './pages/geometry4/SurfaceNetsPage';
import { NetsLessonPage as Geo4NetsLessonPage, SurfaceAreaLessonPage as Geo4SurfaceAreaLessonPage } from './pages/geometry4/SurfaceNetsLessonPage';
import { CapacityPage as Geo4CapacityPage, DensityPage as Geo4DensityPage, VolumePage as Geo4VolumePage } from './pages/geometry4/VolumePage';
import { CapacityLessonPage as Geo4CapacityLessonPage, DensityLessonPage as Geo4DensityLessonPage, VolumeLessonPage as Geo4VolumeLessonPage } from './pages/geometry4/VolumeLessonPage';
import { DecimalDecompositionPage } from './pages/DecimalDecompositionPage';
import { DecimalOrderingPage } from './pages/DecimalOrderingPage';
import { DecimalRoundingPage } from './pages/DecimalRoundingPage';
import { DecimalArithmeticPage } from './pages/DecimalArithmeticPage';
import { DecimalParityPage } from './pages/DecimalParityPage';
import { DecimalConstraintsPage } from './pages/DecimalConstraintsPage';
import { DecimalWordProblemsPage } from './pages/DecimalWordProblemsPage';
import { DecimalDiagnosticPage } from './pages/DecimalDiagnosticPage';
import { DecimalMockExamPage } from './pages/DecimalMockExamPage';
import { AccountPage } from './pages/AccountPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { PrivacyPage, TermsPage } from './pages/LegalPages';
import { ActivityPage } from './pages/ActivityPage';
import { useDocumentDirection } from './i18n/useDocumentDirection';
import { PenaltyShootoutPage } from './pages/PenaltyShootoutPage';
import { FractionsPart1Page } from './pages/FractionsPart1Page';
import { FractionsPart1ActivityPage } from './pages/FractionsPart1ActivityPage';
import { GeometryAnglesTrianglesPage } from './pages/GeometryAnglesTrianglesPage';
import { GeometryActivityPage } from './pages/GeometryActivityPage';
import { GeometryGrade7Page } from './pages/GeometryGrade7Page';
import { AnglesIdentifyPage } from './pages/AnglesIdentifyPage';
import { AnglesTypesPage } from './pages/AnglesTypesPage';
import { AnglesNotationPage } from './pages/AnglesNotationPage';
import { AnglesComparePage } from './pages/AnglesComparePage';
import { AnglesConstructPage } from './pages/AnglesConstructPage';
import { AnglesMeasurePage } from './pages/AnglesMeasurePage';
import { BasketballMonkeyPage } from './pages/BasketballMonkeyPage';
import { NumberLineSkillsPage } from './pages/NumberLineSkillsPage';
import { OppositeNumbersPage } from './pages/OppositeNumbersPage';
import { SignedLessonPage } from './pages/SignedLessonPage';
import { DevEnvironmentBanner } from './components/DevEnvironmentBanner';
import { LicensedRoutes } from './licensing/Gate';

function App() {
  useDocumentDirection();

  return (
    <>
      <DevEnvironmentBanner />
      <Routes>
        {/* Licensing: gates registered activity paths; a no-op while VITE_LICENSING is off. */}
        <Route element={<LicensedRoutes />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/grade/:gradeId" element={<GradePage />} />
        <Route path="/grade/2/arithmetic-fluency" element={<ArithmeticFluencyPage />} />
        <Route path="/grade/2/arithmetic-fluency/:activityId" element={<ArithmeticFluencyActivityPage />} />
        <Route path="/grade/4/division-with-remainder" element={<DivisionWithRemainderPage />} />
        <Route path="/grade/3/geometry-angles-triangles" element={<GeometryAnglesTrianglesPage />} />
        <Route path="/grade/3/geometry-angles-triangles/:activityId" element={<GeometryActivityPage />} />
        <Route path="/grade/4/penalty-shootout" element={<PenaltyShootoutPage />} />
        <Route path="/grade/4/simple-fractions" element={<SimpleFractionsPage />} />
        <Route path="/grade/4/geometry" element={<Geometry4Page />} />
        <Route path="/grade/4/geometry/concepts" element={<Geo4ConceptsPage />} />
        <Route path="/grade/4/geometry/concepts/learn" element={<Geo4ConceptsLessonPage />} />
        <Route path="/grade/4/geometry/parallel-perpendicular" element={<Geo4LinesPage />} />
        <Route path="/grade/4/geometry/parallel-perpendicular/learn" element={<Geo4LinesLessonPage />} />
        <Route path="/grade/4/geometry/polygons" element={<Geo4PolygonsPage />} />
        <Route path="/grade/4/geometry/polygons/learn" element={<Geo4PolygonsLessonPage />} />
        <Route path="/grade/4/geometry/triangles" element={<Geo4TrianglesPage />} />
        <Route path="/grade/4/geometry/triangles/learn" element={<Geo4TrianglesLessonPage />} />
        <Route path="/grade/4/geometry/diagonals" element={<Geo4DiagonalsPage />} />
        <Route path="/grade/4/geometry/diagonals/learn" element={<Geo4DiagonalsLessonPage />} />
        <Route path="/grade/4/geometry/quadrilaterals" element={<Geo4QuadrilateralsPage />} />
        <Route path="/grade/4/geometry/quadrilaterals/learn" element={<Geo4QuadrilateralsLessonPage />} />
        <Route path="/grade/4/geometry/area" element={<Geo4AreaPage />} />
        <Route path="/grade/4/geometry/area/learn" element={<Geo4AreaLessonPage />} />
        <Route path="/grade/4/geometry/perimeter" element={<Geo4PerimeterPage />} />
        <Route path="/grade/4/geometry/perimeter/learn" element={<Geo4PerimeterLessonPage />} />
        <Route path="/grade/4/geometry/reflection" element={<Geo4ReflectionPage />} />
        <Route path="/grade/4/geometry/reflection/learn" element={<Geo4ReflectionLessonPage />} />
        <Route path="/grade/4/geometry/rotation" element={<Geo4RotationPage />} />
        <Route path="/grade/4/geometry/rotation/learn" element={<Geo4RotationLessonPage />} />
        <Route path="/grade/4/geometry/symmetry-shapes" element={<Geo4FamiliarShapesPage />} />
        <Route path="/grade/4/geometry/symmetry-shapes/learn" element={<Geo4FamiliarShapesLessonPage />} />
        <Route path="/grade/4/geometry/cuboids" element={<Geo4CuboidsPage />} />
        <Route path="/grade/4/geometry/cuboids/learn" element={<Geo4CuboidsLessonPage />} />
        <Route path="/grade/4/geometry/cuboid-diagonals" element={<Geo4CuboidDiagonalsPage />} />
        <Route path="/grade/4/geometry/cuboid-diagonals/learn" element={<Geo4CuboidDiagonalsLessonPage />} />
        <Route path="/grade/4/geometry/surface-area" element={<Geo4SurfaceAreaPage />} />
        <Route path="/grade/4/geometry/surface-area/learn" element={<Geo4SurfaceAreaLessonPage />} />
        <Route path="/grade/4/geometry/nets" element={<Geo4NetsPage />} />
        <Route path="/grade/4/geometry/nets/learn" element={<Geo4NetsLessonPage />} />
        <Route path="/grade/4/geometry/volume" element={<Geo4VolumePage />} />
        <Route path="/grade/4/geometry/volume/learn" element={<Geo4VolumeLessonPage />} />
        <Route path="/grade/4/geometry/capacity" element={<Geo4CapacityPage />} />
        <Route path="/grade/4/geometry/capacity/learn" element={<Geo4CapacityLessonPage />} />
        <Route path="/grade/4/geometry/density" element={<Geo4DensityPage />} />
        <Route path="/grade/4/geometry/density/learn" element={<Geo4DensityLessonPage />} />
        <Route path="/grade/4/fractions-part-1" element={<FractionsPart1Page />} />
        <Route path="/grade/4/fractions-part-1/:activityId" element={<FractionsPart1ActivityPage />} />
        <Route path="/grade/4/multiplication" element={<MultiplicationPage />} />
        <Route path="/grade/4/multiplication/multiplication-tables" element={<MultiplicationTablesPage />} />
        <Route path="/grade/4/multiplication/basketball-monkey" element={<BasketballMonkeyPage />} />
        <Route path="/grade/4/multiplication/monkey-balloon-shooter" element={<MonkeyBalloonShooterPage />} />
        <Route path="/grade/7/coordinate-system" element={<CoordinateSystemPage />} />
        <Route path="/grade/7/coordinate-system/coordinate-vocabulary" element={<CoordinateVocabularyPage />} />
        <Route path="/grade/7/coordinate-system/meet-the-axes" element={<MeetTheAxesPage />} />
        <Route path="/grade/7/coordinate-system/hit-the-target" element={<HitTheTargetPage />} />
        <Route path="/grade/7/coordinate-system/launch-the-spaceship" element={<LaunchSpaceshipPage />} />
        <Route path="/grade/7/coordinate-system/quadrant-challenge" element={<QuadrantChallengePage />} />
        <Route path="/grade/7/coordinate-system/coordinate-detective" element={<CoordinateDetectivePage />} />
        <Route path="/grade/7/coordinate-system/find-the-point" element={<FindThePointPage />} />
        <Route path="/grade/7/coordinate-system/distances-segments" element={<DistancesSegmentsPage />} />
        <Route path="/grade/7/coordinate-system/shapes-on-plane" element={<ShapesOnPlanePage />} />
        <Route path="/grade/7/coordinate-system/coordinate-mission" element={<CoordinateMissionPage />} />
        <Route path="/grade/7/coordinate-system/draw-by-coordinates" element={<DrawByCoordinatesPage />} />
        <Route path="/grade/7/coordinate-system/coordinate-scale" element={<CoordinateScalePage />} />
        <Route path="/grade/7/coordinate-system/segment-lengths-lesson" element={<CoordinateLessonPage mode="segments" />} />
        <Route path="/grade/7/coordinate-system/segment-lengths" element={<CoordinateSegmentsPage />} />
        <Route path="/grade/7/coordinate-system/perimeter-area-lesson" element={<CoordinateLessonPage mode="perimArea" />} />
        <Route path="/grade/7/coordinate-system/perimeter-area" element={<CoordinatePerimAreaPage />} />
        <Route path="/grade/7/coordinate-system/four-quadrants-lesson" element={<CoordinateLessonPage mode="quadrants" />} />
        <Route path="/grade/7/coordinate-system/four-quadrants" element={<CoordinateQuadrantsPage />} />
        <Route path="/grade/7/coordinate-system/read-the-plane" element={<CoordinateReadingPage />} />
        <Route path="/grade/7/signed-numbers" element={<SignedNumbersPage />} />
        <Route path="/grade/7/signed-numbers/number-line-lesson" element={<SignedLessonPage mode="numberLine" />} />
        <Route path="/grade/7/signed-numbers/absolute-value-lesson" element={<SignedLessonPage mode="absolute" />} />
        <Route path="/grade/7/signed-numbers/opposite-numbers-lesson" element={<SignedLessonPage mode="opposite" />} />
        <Route path="/grade/7/signed-numbers/number-line-skills" element={<NumberLineSkillsPage />} />
        <Route path="/grade/7/signed-numbers/opposite-numbers" element={<OppositeNumbersPage />} />
        <Route path="/grade/7/signed-numbers/find-the-spot" element={<NumberLinePlacePage />} />
        <Route path="/grade/7/signed-numbers/which-is-greater" element={<CompareSignedPage />} />
        <Route path="/grade/7/signed-numbers/distance-from-zero" element={<AbsoluteValuePage />} />
        <Route path="/grade/7/signed-numbers/steps-on-the-line" element={<SignedAddSubPage />} />
        <Route path="/grade/7/signed-numbers/addition-lesson" element={<SignedOpsLessonPage mode="addition" />} />
        <Route path="/grade/7/signed-numbers/addition" element={<SignedAdditionPage />} />
        <Route path="/grade/7/signed-numbers/subtraction-lesson" element={<SignedOpsLessonPage mode="subtraction" />} />
        <Route path="/grade/7/signed-numbers/subtraction" element={<SignedSubtractionPage />} />
        <Route path="/grade/7/signed-numbers/abbreviated-notation-lesson" element={<SignedOpsLessonPage mode="notation" />} />
        <Route path="/grade/7/signed-numbers/abbreviated-notation" element={<SignedNotationPage />} />
        <Route path="/grade/7/signed-numbers/add-sub-review" element={<SignedAddSubReviewPage />} />
        <Route path="/grade/7/signed-numbers/multiplication-lesson" element={<SignedOpsLessonPage mode="multiplication" />} />
        <Route path="/grade/7/signed-numbers/multiplication" element={<SignedMultiplicationPage />} />
        <Route path="/grade/7/signed-numbers/division-lesson" element={<SignedOpsLessonPage mode="division" />} />
        <Route path="/grade/7/signed-numbers/division" element={<SignedDivisionPage />} />
        <Route path="/grade/7/signed-numbers/order-of-operations-lesson" element={<SignedOpsLessonPage mode="orderOps" />} />
        <Route path="/grade/7/signed-numbers/four-operations" element={<SignedFourOpsPage />} />
        <Route path="/grade/7/signed-numbers/order-of-operations" element={<SignedPrecedencePage />} />
        <Route path="/grade/7/signed-numbers/mul-div-review" element={<SignedMulDivReviewPage />} />
        <Route path="/grade/7/signed-numbers/powers-lesson" element={<SignedOpsLessonPage mode="powers" />} />
        <Route path="/grade/7/signed-numbers/powers" element={<SignedPowersPage />} />
        <Route path="/grade/7/algebra/variable-meaning-lesson" element={<AlgebraLessonPage mode="variable" />} />
        <Route path="/grade/7/algebra/variable-meaning" element={<AlgebraVariablePage />} />
        <Route path="/grade/7/algebra/words-to-expressions-lesson" element={<AlgebraLessonPage mode="words" />} />
        <Route path="/grade/7/algebra/words-to-expressions" element={<AlgebraWordsPage />} />
        <Route path="/grade/7/algebra/number-patterns-lesson" element={<AlgebraLessonPage mode="patterns" />} />
        <Route path="/grade/7/algebra/number-patterns" element={<AlgebraPatternsRulesPage />} />
        <Route path="/grade/7/algebra/substituting-lesson" element={<AlgebraLessonPage mode="substitution" />} />
        <Route path="/grade/7/algebra/substituting" element={<AlgebraSubstitutePage />} />
        <Route path="/grade/7/algebra/equal-expressions-lesson" element={<AlgebraLessonPage mode="equality" />} />
        <Route path="/grade/7/algebra/equal-expressions" element={<AlgebraEqualityPage />} />
        <Route path="/grade/7/signed-numbers/square-roots-lesson" element={<SignedOpsLessonPage mode="roots" />} />
        <Route path="/grade/7/signed-numbers/square-roots" element={<SignedRootsPage />} />
        <Route path="/grade/7/signed-numbers/the-sign-rule" element={<SignRulesPage />} />
        <Route path="/grade/7/algebra" element={<AlgebraPage />} />
        <Route path="/grade/7/algebra/patterns-and-variables" element={<AlgebraPatternsPage />} />
        <Route path="/grade/7/algebra/build-an-expression" element={<AlgebraExpressionsPage />} />
        <Route path="/grade/7/algebra/substitution" element={<AlgebraSubstitutionPage />} />
        <Route path="/grade/7/algebra/equivalent-expressions" element={<AlgebraEquivalentPage />} />
        <Route path="/grade/7/algebra/combining-like-terms" element={<AlgebraLikeTermsPage />} />
        <Route path="/grade/7/algebra/understanding-equations" element={<AlgebraEquationMeaningPage />} />
        <Route path="/grade/7/algebra/solving-equations" element={<AlgebraSolvingPage />} />
        <Route path="/grade/7/algebra/from-words-to-equations" element={<AlgebraWordProblemsPage />} />
        <Route path="/grade/7/geometry" element={<GeometryGrade7Page />} />
        <Route path="/grade/7/geometry/rays-and-angles" element={<AnglesIdentifyPage />} />
        <Route path="/grade/7/geometry/angle-types" element={<AnglesTypesPage />} />
        <Route path="/grade/7/geometry/angle-notation" element={<AnglesNotationPage />} />
        <Route path="/grade/7/geometry/compare-angles" element={<AnglesComparePage />} />
        <Route path="/grade/7/geometry/construct-an-angle" element={<AnglesConstructPage />} />
        <Route path="/grade/7/geometry/measure-an-angle" element={<AnglesMeasurePage />} />
        <Route path="/grade/7/geometry/angle-sum-lesson" element={<AngleLessonPage mode="sum" />} />
        <Route path="/grade/7/geometry/angle-sum" element={<AngleSumPage />} />
        <Route path="/grade/7/geometry/angle-bisector-lesson" element={<AngleLessonPage mode="bis" />} />
        <Route path="/grade/7/geometry/angle-bisector" element={<AngleBisectorPage />} />
        <Route path="/grade/7/geometry/linear-pair-lesson" element={<AngleLessonPage mode="lin" />} />
        <Route path="/grade/7/geometry/linear-pair" element={<AngleLinearPage />} />
        <Route path="/grade/7/geometry/vertical-angles-lesson" element={<AngleLessonPage mode="vert" />} />
        <Route path="/grade/7/geometry/vertical-angles" element={<AngleVerticalPage />} />
        <Route path="/grade/7/geometry/angle-properties-review" element={<AngleReviewPage />} />
        <Route path="/grade/7/geometry/equilateral-triangle-lesson" element={<TriangleLessonPage mode="eq" />} />
        <Route path="/grade/7/geometry/equilateral-triangle" element={<TriEquilateralPage />} />
        <Route path="/grade/7/geometry/isosceles-triangle-lesson" element={<TriangleLessonPage mode="iso" />} />
        <Route path="/grade/7/geometry/isosceles-triangle" element={<TriIsoscelesPage />} />
        <Route path="/grade/7/geometry/triangle-angle-sum-lesson" element={<TriangleLessonPage mode="sum" />} />
        <Route path="/grade/7/geometry/triangle-angle-sum" element={<TriAngleSumPage />} />
        <Route path="/grade/7/geometry/quadrilateral-angle-sum-lesson" element={<TriangleLessonPage mode="quad" />} />
        <Route path="/grade/7/geometry/quadrilateral-angle-sum" element={<QuadAngleSumPage />} />
        <Route path="/grade/7/geometry/triangles-quadrilaterals-review" element={<TriReviewPage />} />
        <Route path="/grade/7/geometry/congruent-shapes-lesson" element={<TransformLessonPage mode="cong" />} />
        <Route path="/grade/7/geometry/congruent-shapes" element={<CongruentPage />} />
        <Route path="/grade/7/geometry/translation-lesson" element={<TransformLessonPage mode="tr" />} />
        <Route path="/grade/7/geometry/translation" element={<TranslationPage />} />
        <Route path="/grade/7/geometry/reflection-lesson" element={<TransformLessonPage mode="rf" />} />
        <Route path="/grade/7/geometry/reflection" element={<ReflectionPage />} />
        <Route path="/grade/7/geometry/rotation-lesson" element={<TransformLessonPage mode="rot" />} />
        <Route path="/grade/7/geometry/rotation" element={<RotationPage />} />
        <Route path="/grade/7/geometry/congruence-transformations-review" element={<TransformReviewPage />} />
        <Route path="/grade/7/geometry/rectangles-area-lesson" element={<AreaLessonPage mode="rect" />} />
        <Route path="/grade/7/geometry/rectangles-area" element={<RectanglesAreaPage />} />
        <Route path="/grade/7/geometry/right-triangle-area-lesson" element={<AreaLessonPage mode="rt" />} />
        <Route path="/grade/7/geometry/right-triangle-area" element={<RightTriangleAreaPage />} />
        <Route path="/grade/7/geometry/triangle-height-area-lesson" element={<AreaLessonPage mode="tri" />} />
        <Route path="/grade/7/geometry/triangle-height-area" element={<TriangleHeightAreaPage />} />
        <Route path="/grade/7/geometry/perpendicular-diagonals-lesson" element={<AreaLessonPage mode="pd" />} />
        <Route path="/grade/7/geometry/perpendicular-diagonals" element={<PerpendicularDiagonalsPage />} />
        <Route path="/grade/7/geometry/perimeter-area-review" element={<AreaReviewPage />} />
        <Route path="/grade/7/geometry/cuboid-and-cube-lesson" element={<CuboidLessonPage mode="solid" />} />
        <Route path="/grade/7/geometry/cuboid-and-cube" element={<CuboidAndCubePage />} />
        <Route path="/grade/7/geometry/cuboid-nets-lesson" element={<CuboidLessonPage mode="net" />} />
        <Route path="/grade/7/geometry/cuboid-nets" element={<CuboidNetsPage />} />
        <Route path="/grade/7/geometry/cuboid-surface-area-lesson" element={<CuboidLessonPage mode="surface" />} />
        <Route path="/grade/7/geometry/cuboid-surface-area" element={<CuboidSurfacePage />} />
        <Route path="/grade/7/geometry/cuboid-volume-lesson" element={<CuboidLessonPage mode="volume" />} />
        <Route path="/grade/7/geometry/cuboid-volume" element={<CuboidVolumePage />} />
        <Route path="/grade/7/geometry/cuboids-cubes-review" element={<CuboidReviewPage />} />
        <Route path="/grade/4/decimal-place-value" element={<DecimalExamPrepPage />} />
        <Route path="/grade/4/decimal-place-value/place-value-and-conversions" element={<DecimalPlaceValuePage />} />
        <Route path="/grade/4/decimal-place-value/build-and-break-numbers" element={<DecimalDecompositionPage />} />
        <Route path="/grade/4/decimal-place-value/comparing-and-sequences" element={<DecimalOrderingPage />} />
        <Route path="/grade/4/decimal-place-value/rounding-and-estimation" element={<DecimalRoundingPage />} />
        <Route path="/grade/4/decimal-place-value/addition-and-subtraction" element={<DecimalArithmeticPage />} />
        <Route path="/grade/4/decimal-place-value/reasoning-without-calculating" element={<DecimalParityPage />} />
        <Route path="/grade/4/decimal-place-value/missing-numbers-and-puzzles" element={<DecimalConstraintsPage />} />
        <Route path="/grade/4/decimal-place-value/word-problems" element={<DecimalWordProblemsPage />} />
        <Route path="/grade/4/decimal-place-value/diagnostic" element={<DecimalDiagnosticPage />} />
        <Route path="/grade/4/decimal-place-value/mock-exam" element={<DecimalMockExamPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/activity" element={<ActivityPage />} />
        </Route>
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
      </Routes>
    </>
  );
}

export default App;
