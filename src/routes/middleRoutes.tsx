import { lazy } from 'react';
import { Route } from 'react-router-dom';

/** Grade 7-9 routes (today: grade 7). Every page is lazy so the primary build never downloads (or, with VITE_BAND=primary, bundles) them. */
export function middleRoutes() {
  const CoordinateSystemPage = lazy(() => import('../pages/CoordinateSystemPage').then((m) => ({ default: m.CoordinateSystemPage })));
  const CoordinateVocabularyPage = lazy(() => import('../pages/CoordinateVocabularyPage').then((m) => ({ default: m.CoordinateVocabularyPage })));
  const MeetTheAxesPage = lazy(() => import('../pages/MeetTheAxesPage').then((m) => ({ default: m.MeetTheAxesPage })));
  const HitTheTargetPage = lazy(() => import('../pages/HitTheTargetPage').then((m) => ({ default: m.HitTheTargetPage })));
  const LaunchSpaceshipPage = lazy(() => import('../pages/LaunchSpaceshipPage').then((m) => ({ default: m.LaunchSpaceshipPage })));
  const QuadrantChallengePage = lazy(() => import('../pages/QuadrantChallengePage').then((m) => ({ default: m.QuadrantChallengePage })));
  const CoordinateDetectivePage = lazy(() => import('../pages/CoordinateDetectivePage').then((m) => ({ default: m.CoordinateDetectivePage })));
  const FindThePointPage = lazy(() => import('../pages/FindThePointPage').then((m) => ({ default: m.FindThePointPage })));
  const DistancesSegmentsPage = lazy(() => import('../pages/DistancesSegmentsPage').then((m) => ({ default: m.DistancesSegmentsPage })));
  const ShapesOnPlanePage = lazy(() => import('../pages/ShapesOnPlanePage').then((m) => ({ default: m.ShapesOnPlanePage })));
  const CoordinateMissionPage = lazy(() => import('../pages/CoordinateMissionPage').then((m) => ({ default: m.CoordinateMissionPage })));
  const DrawByCoordinatesPage = lazy(() => import('../pages/DrawByCoordinatesPage').then((m) => ({ default: m.DrawByCoordinatesPage })));
  const CoordinateScalePage = lazy(() => import('../pages/CoordinateScalePage').then((m) => ({ default: m.CoordinateScalePage })));
  const CoordinateLessonPage = lazy(() => import('../pages/CoordinateUnitPages').then((m) => ({ default: m.CoordinateLessonPage })));
  const CoordinateSegmentsPage = lazy(() => import('../pages/CoordinateUnitPages').then((m) => ({ default: m.CoordinateSegmentsPage })));
  const CoordinatePerimAreaPage = lazy(() => import('../pages/CoordinateUnitPages').then((m) => ({ default: m.CoordinatePerimAreaPage })));
  const CoordinateQuadrantsPage = lazy(() => import('../pages/CoordinateUnitPages').then((m) => ({ default: m.CoordinateQuadrantsPage })));
  const CoordinateReadingPage = lazy(() => import('../pages/CoordinateUnitPages').then((m) => ({ default: m.CoordinateReadingPage })));
  const SignedNumbersPage = lazy(() => import('../pages/SignedNumbersPage').then((m) => ({ default: m.SignedNumbersPage })));
  const SignedLessonPage = lazy(() => import('../pages/SignedLessonPage').then((m) => ({ default: m.SignedLessonPage })));
  const NumberLineSkillsPage = lazy(() => import('../pages/NumberLineSkillsPage').then((m) => ({ default: m.NumberLineSkillsPage })));
  const OppositeNumbersPage = lazy(() => import('../pages/OppositeNumbersPage').then((m) => ({ default: m.OppositeNumbersPage })));
  const NumberLinePlacePage = lazy(() => import('../pages/NumberLinePlacePage').then((m) => ({ default: m.NumberLinePlacePage })));
  const CompareSignedPage = lazy(() => import('../pages/CompareSignedPage').then((m) => ({ default: m.CompareSignedPage })));
  const AbsoluteValuePage = lazy(() => import('../pages/AbsoluteValuePage').then((m) => ({ default: m.AbsoluteValuePage })));
  const SignedAddSubPage = lazy(() => import('../pages/SignedAddSubPage').then((m) => ({ default: m.SignedAddSubPage })));
  const SignedOpsLessonPage = lazy(() => import('../pages/SignedOpsLessonPage').then((m) => ({ default: m.SignedOpsLessonPage })));
  const SignedAdditionPage = lazy(() => import('../pages/SignedAdditionPage').then((m) => ({ default: m.SignedAdditionPage })));
  const SignedSubtractionPage = lazy(() => import('../pages/SignedSubtractionPage').then((m) => ({ default: m.SignedSubtractionPage })));
  const SignedNotationPage = lazy(() => import('../pages/SignedNotationPage').then((m) => ({ default: m.SignedNotationPage })));
  const SignedAddSubReviewPage = lazy(() => import('../pages/SignedAddSubReviewPage').then((m) => ({ default: m.SignedAddSubReviewPage })));
  const SignedMultiplicationPage = lazy(() => import('../pages/SignedMultiplicationPage').then((m) => ({ default: m.SignedMultiplicationPage })));
  const SignedDivisionPage = lazy(() => import('../pages/SignedDivisionPage').then((m) => ({ default: m.SignedDivisionPage })));
  const SignedFourOpsPage = lazy(() => import('../pages/SignedFourOpsPage').then((m) => ({ default: m.SignedFourOpsPage })));
  const SignedPrecedencePage = lazy(() => import('../pages/SignedPrecedencePage').then((m) => ({ default: m.SignedPrecedencePage })));
  const SignedMulDivReviewPage = lazy(() => import('../pages/SignedMulDivReviewPage').then((m) => ({ default: m.SignedMulDivReviewPage })));
  const SignedPowersPage = lazy(() => import('../pages/SignedPowersPage').then((m) => ({ default: m.SignedPowersPage })));
  const AlgebraLessonPage = lazy(() => import('../pages/AlgebraUnitPages').then((m) => ({ default: m.AlgebraLessonPage })));
  const AlgebraVariablePage = lazy(() => import('../pages/AlgebraUnitPages').then((m) => ({ default: m.AlgebraVariablePage })));
  const AlgebraWordsPage = lazy(() => import('../pages/AlgebraUnitPages').then((m) => ({ default: m.AlgebraWordsPage })));
  const AlgebraPatternsRulesPage = lazy(() => import('../pages/AlgebraUnitPages').then((m) => ({ default: m.AlgebraPatternsRulesPage })));
  const AlgebraSubstitutePage = lazy(() => import('../pages/AlgebraUnitPages').then((m) => ({ default: m.AlgebraSubstitutePage })));
  const AlgebraEqualityPage = lazy(() => import('../pages/AlgebraUnitPages').then((m) => ({ default: m.AlgebraEqualityPage })));
  const SignedRootsPage = lazy(() => import('../pages/SignedRootsPage').then((m) => ({ default: m.SignedRootsPage })));
  const SignRulesPage = lazy(() => import('../pages/SignRulesPage').then((m) => ({ default: m.SignRulesPage })));
  const AlgebraPage = lazy(() => import('../pages/AlgebraPage').then((m) => ({ default: m.AlgebraPage })));
  const AlgebraPatternsPage = lazy(() => import('../pages/AlgebraPatternsPage').then((m) => ({ default: m.AlgebraPatternsPage })));
  const AlgebraExpressionsPage = lazy(() => import('../pages/AlgebraExpressionsPage').then((m) => ({ default: m.AlgebraExpressionsPage })));
  const AlgebraSubstitutionPage = lazy(() => import('../pages/AlgebraSubstitutionPage').then((m) => ({ default: m.AlgebraSubstitutionPage })));
  const AlgebraEquivalentPage = lazy(() => import('../pages/AlgebraEquivalentPage').then((m) => ({ default: m.AlgebraEquivalentPage })));
  const AlgebraLikeTermsPage = lazy(() => import('../pages/AlgebraLikeTermsPage').then((m) => ({ default: m.AlgebraLikeTermsPage })));
  const AlgebraEquationMeaningPage = lazy(() => import('../pages/AlgebraEquationMeaningPage').then((m) => ({ default: m.AlgebraEquationMeaningPage })));
  const AlgebraSolvingPage = lazy(() => import('../pages/AlgebraSolvingPage').then((m) => ({ default: m.AlgebraSolvingPage })));
  const AlgebraWordProblemsPage = lazy(() => import('../pages/AlgebraWordProblemsPage').then((m) => ({ default: m.AlgebraWordProblemsPage })));
  const GeometryGrade7Page = lazy(() => import('../pages/GeometryGrade7Page').then((m) => ({ default: m.GeometryGrade7Page })));
  const AnglesIdentifyPage = lazy(() => import('../pages/AnglesIdentifyPage').then((m) => ({ default: m.AnglesIdentifyPage })));
  const AnglesTypesPage = lazy(() => import('../pages/AnglesTypesPage').then((m) => ({ default: m.AnglesTypesPage })));
  const AnglesNotationPage = lazy(() => import('../pages/AnglesNotationPage').then((m) => ({ default: m.AnglesNotationPage })));
  const AnglesComparePage = lazy(() => import('../pages/AnglesComparePage').then((m) => ({ default: m.AnglesComparePage })));
  const AnglesConstructPage = lazy(() => import('../pages/AnglesConstructPage').then((m) => ({ default: m.AnglesConstructPage })));
  const AnglesMeasurePage = lazy(() => import('../pages/AnglesMeasurePage').then((m) => ({ default: m.AnglesMeasurePage })));
  const AngleLessonPage = lazy(() => import('../pages/AngleUnitPages').then((m) => ({ default: m.AngleLessonPage })));
  const AngleSumPage = lazy(() => import('../pages/AngleUnitPages').then((m) => ({ default: m.AngleSumPage })));
  const AngleBisectorPage = lazy(() => import('../pages/AngleUnitPages').then((m) => ({ default: m.AngleBisectorPage })));
  const AngleLinearPage = lazy(() => import('../pages/AngleUnitPages').then((m) => ({ default: m.AngleLinearPage })));
  const AngleVerticalPage = lazy(() => import('../pages/AngleUnitPages').then((m) => ({ default: m.AngleVerticalPage })));
  const AngleReviewPage = lazy(() => import('../pages/AngleUnitPages').then((m) => ({ default: m.AngleReviewPage })));
  const TriangleLessonPage = lazy(() => import('../pages/TriangleUnitPages').then((m) => ({ default: m.TriangleLessonPage })));
  const TriEquilateralPage = lazy(() => import('../pages/TriangleUnitPages').then((m) => ({ default: m.TriEquilateralPage })));
  const TriIsoscelesPage = lazy(() => import('../pages/TriangleUnitPages').then((m) => ({ default: m.TriIsoscelesPage })));
  const TriAngleSumPage = lazy(() => import('../pages/TriangleUnitPages').then((m) => ({ default: m.TriAngleSumPage })));
  const QuadAngleSumPage = lazy(() => import('../pages/TriangleUnitPages').then((m) => ({ default: m.QuadAngleSumPage })));
  const TriReviewPage = lazy(() => import('../pages/TriangleUnitPages').then((m) => ({ default: m.TriReviewPage })));
  const TransformLessonPage = lazy(() => import('../pages/TransformUnitPages').then((m) => ({ default: m.TransformLessonPage })));
  const CongruentPage = lazy(() => import('../pages/TransformUnitPages').then((m) => ({ default: m.CongruentPage })));
  const TranslationPage = lazy(() => import('../pages/TransformUnitPages').then((m) => ({ default: m.TranslationPage })));
  const ReflectionPage = lazy(() => import('../pages/TransformUnitPages').then((m) => ({ default: m.ReflectionPage })));
  const RotationPage = lazy(() => import('../pages/TransformUnitPages').then((m) => ({ default: m.RotationPage })));
  const TransformReviewPage = lazy(() => import('../pages/TransformUnitPages').then((m) => ({ default: m.TransformReviewPage })));
  const AreaLessonPage = lazy(() => import('../pages/AreaUnitPages').then((m) => ({ default: m.AreaLessonPage })));
  const RectanglesAreaPage = lazy(() => import('../pages/AreaUnitPages').then((m) => ({ default: m.RectanglesAreaPage })));
  const RightTriangleAreaPage = lazy(() => import('../pages/AreaUnitPages').then((m) => ({ default: m.RightTriangleAreaPage })));
  const TriangleHeightAreaPage = lazy(() => import('../pages/AreaUnitPages').then((m) => ({ default: m.TriangleHeightAreaPage })));
  const PerpendicularDiagonalsPage = lazy(() => import('../pages/AreaUnitPages').then((m) => ({ default: m.PerpendicularDiagonalsPage })));
  const AreaReviewPage = lazy(() => import('../pages/AreaUnitPages').then((m) => ({ default: m.AreaReviewPage })));
  const CuboidLessonPage = lazy(() => import('../pages/CuboidUnitPages').then((m) => ({ default: m.CuboidLessonPage })));
  const CuboidAndCubePage = lazy(() => import('../pages/CuboidUnitPages').then((m) => ({ default: m.CuboidAndCubePage })));
  const CuboidNetsPage = lazy(() => import('../pages/CuboidUnitPages').then((m) => ({ default: m.CuboidNetsPage })));
  const CuboidSurfacePage = lazy(() => import('../pages/CuboidUnitPages').then((m) => ({ default: m.CuboidSurfacePage })));
  const CuboidVolumePage = lazy(() => import('../pages/CuboidUnitPages').then((m) => ({ default: m.CuboidVolumePage })));
  const CuboidReviewPage = lazy(() => import('../pages/CuboidUnitPages').then((m) => ({ default: m.CuboidReviewPage })));
  return [
    <Route key="/grade/7/coordinate-system" path="/grade/7/coordinate-system" element={<CoordinateSystemPage />} />,
    <Route key="/grade/7/coordinate-system/coordinate-vocabulary" path="/grade/7/coordinate-system/coordinate-vocabulary" element={<CoordinateVocabularyPage />} />,
    <Route key="/grade/7/coordinate-system/meet-the-axes" path="/grade/7/coordinate-system/meet-the-axes" element={<MeetTheAxesPage />} />,
    <Route key="/grade/7/coordinate-system/hit-the-target" path="/grade/7/coordinate-system/hit-the-target" element={<HitTheTargetPage />} />,
    <Route key="/grade/7/coordinate-system/launch-the-spaceship" path="/grade/7/coordinate-system/launch-the-spaceship" element={<LaunchSpaceshipPage />} />,
    <Route key="/grade/7/coordinate-system/quadrant-challenge" path="/grade/7/coordinate-system/quadrant-challenge" element={<QuadrantChallengePage />} />,
    <Route key="/grade/7/coordinate-system/coordinate-detective" path="/grade/7/coordinate-system/coordinate-detective" element={<CoordinateDetectivePage />} />,
    <Route key="/grade/7/coordinate-system/find-the-point" path="/grade/7/coordinate-system/find-the-point" element={<FindThePointPage />} />,
    <Route key="/grade/7/coordinate-system/distances-segments" path="/grade/7/coordinate-system/distances-segments" element={<DistancesSegmentsPage />} />,
    <Route key="/grade/7/coordinate-system/shapes-on-plane" path="/grade/7/coordinate-system/shapes-on-plane" element={<ShapesOnPlanePage />} />,
    <Route key="/grade/7/coordinate-system/coordinate-mission" path="/grade/7/coordinate-system/coordinate-mission" element={<CoordinateMissionPage />} />,
    <Route key="/grade/7/coordinate-system/draw-by-coordinates" path="/grade/7/coordinate-system/draw-by-coordinates" element={<DrawByCoordinatesPage />} />,
    <Route key="/grade/7/coordinate-system/coordinate-scale" path="/grade/7/coordinate-system/coordinate-scale" element={<CoordinateScalePage />} />,
    <Route key="/grade/7/coordinate-system/segment-lengths-lesson" path="/grade/7/coordinate-system/segment-lengths-lesson" element={<CoordinateLessonPage mode="segments" />} />,
    <Route key="/grade/7/coordinate-system/segment-lengths" path="/grade/7/coordinate-system/segment-lengths" element={<CoordinateSegmentsPage />} />,
    <Route key="/grade/7/coordinate-system/perimeter-area-lesson" path="/grade/7/coordinate-system/perimeter-area-lesson" element={<CoordinateLessonPage mode="perimArea" />} />,
    <Route key="/grade/7/coordinate-system/perimeter-area" path="/grade/7/coordinate-system/perimeter-area" element={<CoordinatePerimAreaPage />} />,
    <Route key="/grade/7/coordinate-system/four-quadrants-lesson" path="/grade/7/coordinate-system/four-quadrants-lesson" element={<CoordinateLessonPage mode="quadrants" />} />,
    <Route key="/grade/7/coordinate-system/four-quadrants" path="/grade/7/coordinate-system/four-quadrants" element={<CoordinateQuadrantsPage />} />,
    <Route key="/grade/7/coordinate-system/read-the-plane" path="/grade/7/coordinate-system/read-the-plane" element={<CoordinateReadingPage />} />,
    <Route key="/grade/7/signed-numbers" path="/grade/7/signed-numbers" element={<SignedNumbersPage />} />,
    <Route key="/grade/7/signed-numbers/number-line-lesson" path="/grade/7/signed-numbers/number-line-lesson" element={<SignedLessonPage mode="numberLine" />} />,
    <Route key="/grade/7/signed-numbers/absolute-value-lesson" path="/grade/7/signed-numbers/absolute-value-lesson" element={<SignedLessonPage mode="absolute" />} />,
    <Route key="/grade/7/signed-numbers/opposite-numbers-lesson" path="/grade/7/signed-numbers/opposite-numbers-lesson" element={<SignedLessonPage mode="opposite" />} />,
    <Route key="/grade/7/signed-numbers/number-line-skills" path="/grade/7/signed-numbers/number-line-skills" element={<NumberLineSkillsPage />} />,
    <Route key="/grade/7/signed-numbers/opposite-numbers" path="/grade/7/signed-numbers/opposite-numbers" element={<OppositeNumbersPage />} />,
    <Route key="/grade/7/signed-numbers/find-the-spot" path="/grade/7/signed-numbers/find-the-spot" element={<NumberLinePlacePage />} />,
    <Route key="/grade/7/signed-numbers/which-is-greater" path="/grade/7/signed-numbers/which-is-greater" element={<CompareSignedPage />} />,
    <Route key="/grade/7/signed-numbers/distance-from-zero" path="/grade/7/signed-numbers/distance-from-zero" element={<AbsoluteValuePage />} />,
    <Route key="/grade/7/signed-numbers/steps-on-the-line" path="/grade/7/signed-numbers/steps-on-the-line" element={<SignedAddSubPage />} />,
    <Route key="/grade/7/signed-numbers/addition-lesson" path="/grade/7/signed-numbers/addition-lesson" element={<SignedOpsLessonPage mode="addition" />} />,
    <Route key="/grade/7/signed-numbers/addition" path="/grade/7/signed-numbers/addition" element={<SignedAdditionPage />} />,
    <Route key="/grade/7/signed-numbers/subtraction-lesson" path="/grade/7/signed-numbers/subtraction-lesson" element={<SignedOpsLessonPage mode="subtraction" />} />,
    <Route key="/grade/7/signed-numbers/subtraction" path="/grade/7/signed-numbers/subtraction" element={<SignedSubtractionPage />} />,
    <Route key="/grade/7/signed-numbers/abbreviated-notation-lesson" path="/grade/7/signed-numbers/abbreviated-notation-lesson" element={<SignedOpsLessonPage mode="notation" />} />,
    <Route key="/grade/7/signed-numbers/abbreviated-notation" path="/grade/7/signed-numbers/abbreviated-notation" element={<SignedNotationPage />} />,
    <Route key="/grade/7/signed-numbers/add-sub-review" path="/grade/7/signed-numbers/add-sub-review" element={<SignedAddSubReviewPage />} />,
    <Route key="/grade/7/signed-numbers/multiplication-lesson" path="/grade/7/signed-numbers/multiplication-lesson" element={<SignedOpsLessonPage mode="multiplication" />} />,
    <Route key="/grade/7/signed-numbers/multiplication" path="/grade/7/signed-numbers/multiplication" element={<SignedMultiplicationPage />} />,
    <Route key="/grade/7/signed-numbers/division-lesson" path="/grade/7/signed-numbers/division-lesson" element={<SignedOpsLessonPage mode="division" />} />,
    <Route key="/grade/7/signed-numbers/division" path="/grade/7/signed-numbers/division" element={<SignedDivisionPage />} />,
    <Route key="/grade/7/signed-numbers/order-of-operations-lesson" path="/grade/7/signed-numbers/order-of-operations-lesson" element={<SignedOpsLessonPage mode="orderOps" />} />,
    <Route key="/grade/7/signed-numbers/four-operations" path="/grade/7/signed-numbers/four-operations" element={<SignedFourOpsPage />} />,
    <Route key="/grade/7/signed-numbers/order-of-operations" path="/grade/7/signed-numbers/order-of-operations" element={<SignedPrecedencePage />} />,
    <Route key="/grade/7/signed-numbers/mul-div-review" path="/grade/7/signed-numbers/mul-div-review" element={<SignedMulDivReviewPage />} />,
    <Route key="/grade/7/signed-numbers/powers-lesson" path="/grade/7/signed-numbers/powers-lesson" element={<SignedOpsLessonPage mode="powers" />} />,
    <Route key="/grade/7/signed-numbers/powers" path="/grade/7/signed-numbers/powers" element={<SignedPowersPage />} />,
    <Route key="/grade/7/algebra/variable-meaning-lesson" path="/grade/7/algebra/variable-meaning-lesson" element={<AlgebraLessonPage mode="variable" />} />,
    <Route key="/grade/7/algebra/variable-meaning" path="/grade/7/algebra/variable-meaning" element={<AlgebraVariablePage />} />,
    <Route key="/grade/7/algebra/words-to-expressions-lesson" path="/grade/7/algebra/words-to-expressions-lesson" element={<AlgebraLessonPage mode="words" />} />,
    <Route key="/grade/7/algebra/words-to-expressions" path="/grade/7/algebra/words-to-expressions" element={<AlgebraWordsPage />} />,
    <Route key="/grade/7/algebra/number-patterns-lesson" path="/grade/7/algebra/number-patterns-lesson" element={<AlgebraLessonPage mode="patterns" />} />,
    <Route key="/grade/7/algebra/number-patterns" path="/grade/7/algebra/number-patterns" element={<AlgebraPatternsRulesPage />} />,
    <Route key="/grade/7/algebra/substituting-lesson" path="/grade/7/algebra/substituting-lesson" element={<AlgebraLessonPage mode="substitution" />} />,
    <Route key="/grade/7/algebra/substituting" path="/grade/7/algebra/substituting" element={<AlgebraSubstitutePage />} />,
    <Route key="/grade/7/algebra/equal-expressions-lesson" path="/grade/7/algebra/equal-expressions-lesson" element={<AlgebraLessonPage mode="equality" />} />,
    <Route key="/grade/7/algebra/equal-expressions" path="/grade/7/algebra/equal-expressions" element={<AlgebraEqualityPage />} />,
    <Route key="/grade/7/signed-numbers/square-roots-lesson" path="/grade/7/signed-numbers/square-roots-lesson" element={<SignedOpsLessonPage mode="roots" />} />,
    <Route key="/grade/7/signed-numbers/square-roots" path="/grade/7/signed-numbers/square-roots" element={<SignedRootsPage />} />,
    <Route key="/grade/7/signed-numbers/the-sign-rule" path="/grade/7/signed-numbers/the-sign-rule" element={<SignRulesPage />} />,
    <Route key="/grade/7/algebra" path="/grade/7/algebra" element={<AlgebraPage />} />,
    <Route key="/grade/7/algebra/patterns-and-variables" path="/grade/7/algebra/patterns-and-variables" element={<AlgebraPatternsPage />} />,
    <Route key="/grade/7/algebra/build-an-expression" path="/grade/7/algebra/build-an-expression" element={<AlgebraExpressionsPage />} />,
    <Route key="/grade/7/algebra/substitution" path="/grade/7/algebra/substitution" element={<AlgebraSubstitutionPage />} />,
    <Route key="/grade/7/algebra/equivalent-expressions" path="/grade/7/algebra/equivalent-expressions" element={<AlgebraEquivalentPage />} />,
    <Route key="/grade/7/algebra/combining-like-terms" path="/grade/7/algebra/combining-like-terms" element={<AlgebraLikeTermsPage />} />,
    <Route key="/grade/7/algebra/understanding-equations" path="/grade/7/algebra/understanding-equations" element={<AlgebraEquationMeaningPage />} />,
    <Route key="/grade/7/algebra/solving-equations" path="/grade/7/algebra/solving-equations" element={<AlgebraSolvingPage />} />,
    <Route key="/grade/7/algebra/from-words-to-equations" path="/grade/7/algebra/from-words-to-equations" element={<AlgebraWordProblemsPage />} />,
    <Route key="/grade/7/geometry" path="/grade/7/geometry" element={<GeometryGrade7Page />} />,
    <Route key="/grade/7/geometry/rays-and-angles" path="/grade/7/geometry/rays-and-angles" element={<AnglesIdentifyPage />} />,
    <Route key="/grade/7/geometry/angle-types" path="/grade/7/geometry/angle-types" element={<AnglesTypesPage />} />,
    <Route key="/grade/7/geometry/angle-notation" path="/grade/7/geometry/angle-notation" element={<AnglesNotationPage />} />,
    <Route key="/grade/7/geometry/compare-angles" path="/grade/7/geometry/compare-angles" element={<AnglesComparePage />} />,
    <Route key="/grade/7/geometry/construct-an-angle" path="/grade/7/geometry/construct-an-angle" element={<AnglesConstructPage />} />,
    <Route key="/grade/7/geometry/measure-an-angle" path="/grade/7/geometry/measure-an-angle" element={<AnglesMeasurePage />} />,
    <Route key="/grade/7/geometry/angle-sum-lesson" path="/grade/7/geometry/angle-sum-lesson" element={<AngleLessonPage mode="sum" />} />,
    <Route key="/grade/7/geometry/angle-sum" path="/grade/7/geometry/angle-sum" element={<AngleSumPage />} />,
    <Route key="/grade/7/geometry/angle-bisector-lesson" path="/grade/7/geometry/angle-bisector-lesson" element={<AngleLessonPage mode="bis" />} />,
    <Route key="/grade/7/geometry/angle-bisector" path="/grade/7/geometry/angle-bisector" element={<AngleBisectorPage />} />,
    <Route key="/grade/7/geometry/linear-pair-lesson" path="/grade/7/geometry/linear-pair-lesson" element={<AngleLessonPage mode="lin" />} />,
    <Route key="/grade/7/geometry/linear-pair" path="/grade/7/geometry/linear-pair" element={<AngleLinearPage />} />,
    <Route key="/grade/7/geometry/vertical-angles-lesson" path="/grade/7/geometry/vertical-angles-lesson" element={<AngleLessonPage mode="vert" />} />,
    <Route key="/grade/7/geometry/vertical-angles" path="/grade/7/geometry/vertical-angles" element={<AngleVerticalPage />} />,
    <Route key="/grade/7/geometry/angle-properties-review" path="/grade/7/geometry/angle-properties-review" element={<AngleReviewPage />} />,
    <Route key="/grade/7/geometry/equilateral-triangle-lesson" path="/grade/7/geometry/equilateral-triangle-lesson" element={<TriangleLessonPage mode="eq" />} />,
    <Route key="/grade/7/geometry/equilateral-triangle" path="/grade/7/geometry/equilateral-triangle" element={<TriEquilateralPage />} />,
    <Route key="/grade/7/geometry/isosceles-triangle-lesson" path="/grade/7/geometry/isosceles-triangle-lesson" element={<TriangleLessonPage mode="iso" />} />,
    <Route key="/grade/7/geometry/isosceles-triangle" path="/grade/7/geometry/isosceles-triangle" element={<TriIsoscelesPage />} />,
    <Route key="/grade/7/geometry/triangle-angle-sum-lesson" path="/grade/7/geometry/triangle-angle-sum-lesson" element={<TriangleLessonPage mode="sum" />} />,
    <Route key="/grade/7/geometry/triangle-angle-sum" path="/grade/7/geometry/triangle-angle-sum" element={<TriAngleSumPage />} />,
    <Route key="/grade/7/geometry/quadrilateral-angle-sum-lesson" path="/grade/7/geometry/quadrilateral-angle-sum-lesson" element={<TriangleLessonPage mode="quad" />} />,
    <Route key="/grade/7/geometry/quadrilateral-angle-sum" path="/grade/7/geometry/quadrilateral-angle-sum" element={<QuadAngleSumPage />} />,
    <Route key="/grade/7/geometry/triangles-quadrilaterals-review" path="/grade/7/geometry/triangles-quadrilaterals-review" element={<TriReviewPage />} />,
    <Route key="/grade/7/geometry/congruent-shapes-lesson" path="/grade/7/geometry/congruent-shapes-lesson" element={<TransformLessonPage mode="cong" />} />,
    <Route key="/grade/7/geometry/congruent-shapes" path="/grade/7/geometry/congruent-shapes" element={<CongruentPage />} />,
    <Route key="/grade/7/geometry/translation-lesson" path="/grade/7/geometry/translation-lesson" element={<TransformLessonPage mode="tr" />} />,
    <Route key="/grade/7/geometry/translation" path="/grade/7/geometry/translation" element={<TranslationPage />} />,
    <Route key="/grade/7/geometry/reflection-lesson" path="/grade/7/geometry/reflection-lesson" element={<TransformLessonPage mode="rf" />} />,
    <Route key="/grade/7/geometry/reflection" path="/grade/7/geometry/reflection" element={<ReflectionPage />} />,
    <Route key="/grade/7/geometry/rotation-lesson" path="/grade/7/geometry/rotation-lesson" element={<TransformLessonPage mode="rot" />} />,
    <Route key="/grade/7/geometry/rotation" path="/grade/7/geometry/rotation" element={<RotationPage />} />,
    <Route key="/grade/7/geometry/congruence-transformations-review" path="/grade/7/geometry/congruence-transformations-review" element={<TransformReviewPage />} />,
    <Route key="/grade/7/geometry/rectangles-area-lesson" path="/grade/7/geometry/rectangles-area-lesson" element={<AreaLessonPage mode="rect" />} />,
    <Route key="/grade/7/geometry/rectangles-area" path="/grade/7/geometry/rectangles-area" element={<RectanglesAreaPage />} />,
    <Route key="/grade/7/geometry/right-triangle-area-lesson" path="/grade/7/geometry/right-triangle-area-lesson" element={<AreaLessonPage mode="rt" />} />,
    <Route key="/grade/7/geometry/right-triangle-area" path="/grade/7/geometry/right-triangle-area" element={<RightTriangleAreaPage />} />,
    <Route key="/grade/7/geometry/triangle-height-area-lesson" path="/grade/7/geometry/triangle-height-area-lesson" element={<AreaLessonPage mode="tri" />} />,
    <Route key="/grade/7/geometry/triangle-height-area" path="/grade/7/geometry/triangle-height-area" element={<TriangleHeightAreaPage />} />,
    <Route key="/grade/7/geometry/perpendicular-diagonals-lesson" path="/grade/7/geometry/perpendicular-diagonals-lesson" element={<AreaLessonPage mode="pd" />} />,
    <Route key="/grade/7/geometry/perpendicular-diagonals" path="/grade/7/geometry/perpendicular-diagonals" element={<PerpendicularDiagonalsPage />} />,
    <Route key="/grade/7/geometry/perimeter-area-review" path="/grade/7/geometry/perimeter-area-review" element={<AreaReviewPage />} />,
    <Route key="/grade/7/geometry/cuboid-and-cube-lesson" path="/grade/7/geometry/cuboid-and-cube-lesson" element={<CuboidLessonPage mode="solid" />} />,
    <Route key="/grade/7/geometry/cuboid-and-cube" path="/grade/7/geometry/cuboid-and-cube" element={<CuboidAndCubePage />} />,
    <Route key="/grade/7/geometry/cuboid-nets-lesson" path="/grade/7/geometry/cuboid-nets-lesson" element={<CuboidLessonPage mode="net" />} />,
    <Route key="/grade/7/geometry/cuboid-nets" path="/grade/7/geometry/cuboid-nets" element={<CuboidNetsPage />} />,
    <Route key="/grade/7/geometry/cuboid-surface-area-lesson" path="/grade/7/geometry/cuboid-surface-area-lesson" element={<CuboidLessonPage mode="surface" />} />,
    <Route key="/grade/7/geometry/cuboid-surface-area" path="/grade/7/geometry/cuboid-surface-area" element={<CuboidSurfacePage />} />,
    <Route key="/grade/7/geometry/cuboid-volume-lesson" path="/grade/7/geometry/cuboid-volume-lesson" element={<CuboidLessonPage mode="volume" />} />,
    <Route key="/grade/7/geometry/cuboid-volume" path="/grade/7/geometry/cuboid-volume" element={<CuboidVolumePage />} />,
    <Route key="/grade/7/geometry/cuboids-cubes-review" path="/grade/7/geometry/cuboids-cubes-review" element={<CuboidReviewPage />} />,
  ];
}
