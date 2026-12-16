import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { grade1A04A07Routes } from './grade1A04A07Routes';
import { grade1LateRoutes } from '../grade1Late/routes';
import { grade1BooksRoutes } from '../grade1/books/routes';
import { grade2MeasuresRoutes } from '../grade2/measures/routes';
import { grade2bRoutes } from '../grade2/b/routes';
import { grade2Book8Routes } from '../grade2/book8/routes';
import { grade2Books57Routes } from '../grade2/books57/routes';
import { grade2ARoutes } from '../grade2/a/routes';
import { grade3bRoutes } from '../grade3/b/routes';
import { grade3cRoutes } from '../grade3/c/routes';
import { grade3ARoutes } from '../grade3/a/routes';
import { grade5FractionsRoutes } from '../grade5/fractions/routes';
import { grade5NumbersRoutes } from '../grade5/numbers/routes';
import { grade5DecRoutes } from '../grade5/decimals/routes';

/** Grade 1-6 routes. Every page is lazy so the middle build never downloads (or, with VITE_BAND=middle, bundles) them. */
export function primaryRoutes() {
  const PrimaryStartPage = lazy(() => import('../pages/primary/PrimaryStartPage').then((m) => ({ default: m.PrimaryStartPage })));
  const PrimaryHomePage = lazy(() => import('../pages/primary/PrimaryHomePage').then((m) => ({ default: m.PrimaryHomePage })));
  const PrimaryTopicsPage = lazy(() => import('../pages/primary/PrimaryTopicsPage').then((m) => ({ default: m.PrimaryTopicsPage })));
  const PrimaryExamPage = lazy(() => import('../pages/primary/PrimaryExamPage').then((m) => ({ default: m.PrimaryExamPage })));
  const PrimaryProfilePage = lazy(() => import('../pages/primary/PrimaryProfilePage').then((m) => ({ default: m.PrimaryProfilePage })));
  const ArithmeticFluencyPage = lazy(() => import('../pages/ArithmeticFluencyPage').then((m) => ({ default: m.ArithmeticFluencyPage })));
  const ArithmeticFluencyActivityPage = lazy(() => import('../pages/ArithmeticFluencyActivityPage').then((m) => ({ default: m.ArithmeticFluencyActivityPage })));
  const DivisionWithRemainderPage = lazy(() => import('../pages/DivisionWithRemainderPage').then((m) => ({ default: m.DivisionWithRemainderPage })));
  const GeometryAnglesTrianglesPage = lazy(() => import('../pages/GeometryAnglesTrianglesPage').then((m) => ({ default: m.GeometryAnglesTrianglesPage })));
  const GeometryActivityPage = lazy(() => import('../pages/GeometryActivityPage').then((m) => ({ default: m.GeometryActivityPage })));
  const PenaltyShootoutPage = lazy(() => import('../pages/PenaltyShootoutPage').then((m) => ({ default: m.PenaltyShootoutPage })));
  const SimpleFractionsPage = lazy(() => import('../pages/SimpleFractionsPage').then((m) => ({ default: m.SimpleFractionsPage })));
  const Geometry4Page = lazy(() => import('../pages/geometry4/Geometry4Page').then((m) => ({ default: m.Geometry4Page })));
  const Geo4ConceptsPage = lazy(() => import('../pages/geometry4/ConceptsPage').then((m) => ({ default: m.ConceptsPage })));
  const Geo4ConceptsLessonPage = lazy(() => import('../pages/geometry4/ConceptsLessonPage').then((m) => ({ default: m.ConceptsLessonPage })));
  const Geo4LinesPage = lazy(() => import('../pages/geometry4/LinesPage').then((m) => ({ default: m.LinesPage })));
  const Geo4LinesLessonPage = lazy(() => import('../pages/geometry4/LinesLessonPage').then((m) => ({ default: m.LinesLessonPage })));
  const Geo4PolygonsPage = lazy(() => import('../pages/geometry4/PolygonsPage').then((m) => ({ default: m.PolygonsPage })));
  const Geo4PolygonsLessonPage = lazy(() => import('../pages/geometry4/PolygonsLessonPage').then((m) => ({ default: m.PolygonsLessonPage })));
  const Geo4TrianglesPage = lazy(() => import('../pages/geometry4/TrianglesPage').then((m) => ({ default: m.TrianglesPage })));
  const Geo4TrianglesLessonPage = lazy(() => import('../pages/geometry4/TrianglesLessonPage').then((m) => ({ default: m.TrianglesLessonPage })));
  const Geo4DiagonalsPage = lazy(() => import('../pages/geometry4/DiagonalsPage').then((m) => ({ default: m.DiagonalsPage })));
  const Geo4DiagonalsLessonPage = lazy(() => import('../pages/geometry4/DiagonalsLessonPage').then((m) => ({ default: m.DiagonalsLessonPage })));
  const Geo4QuadrilateralsPage = lazy(() => import('../pages/geometry4/QuadrilateralsPage').then((m) => ({ default: m.QuadrilateralsPage })));
  const Geo4QuadrilateralsLessonPage = lazy(() => import('../pages/geometry4/QuadrilateralsLessonPage').then((m) => ({ default: m.QuadrilateralsLessonPage })));
  const Geo4AreaPage = lazy(() => import('../pages/geometry4/AreaPage').then((m) => ({ default: m.AreaPage })));
  const Geo4AreaLessonPage = lazy(() => import('../pages/geometry4/AreaLessonPage').then((m) => ({ default: m.AreaLessonPage })));
  const Geo4PerimeterPage = lazy(() => import('../pages/geometry4/PerimeterPage').then((m) => ({ default: m.PerimeterPage })));
  const Geo4PerimeterLessonPage = lazy(() => import('../pages/geometry4/PerimeterLessonPage').then((m) => ({ default: m.PerimeterLessonPage })));
  const Geo4ReflectionPage = lazy(() => import('../pages/geometry4/ReflectionPage').then((m) => ({ default: m.ReflectionPage })));
  const Geo4ReflectionLessonPage = lazy(() => import('../pages/geometry4/ReflectionLessonPage').then((m) => ({ default: m.ReflectionLessonPage })));
  const Geo4RotationPage = lazy(() => import('../pages/geometry4/RotationPage').then((m) => ({ default: m.RotationPage })));
  const Geo4RotationLessonPage = lazy(() => import('../pages/geometry4/RotationLessonPage').then((m) => ({ default: m.RotationLessonPage })));
  const Geo4FamiliarShapesPage = lazy(() => import('../pages/geometry4/FamiliarShapesPage').then((m) => ({ default: m.FamiliarShapesPage })));
  const Geo4FamiliarShapesLessonPage = lazy(() => import('../pages/geometry4/FamiliarShapesLessonPage').then((m) => ({ default: m.FamiliarShapesLessonPage })));
  const Geo4CuboidsPage = lazy(() => import('../pages/geometry4/CuboidsPage').then((m) => ({ default: m.CuboidsPage })));
  const Geo4CuboidsLessonPage = lazy(() => import('../pages/geometry4/CuboidsLessonPage').then((m) => ({ default: m.CuboidsLessonPage })));
  const Geo4CuboidDiagonalsPage = lazy(() => import('../pages/geometry4/CuboidsPage').then((m) => ({ default: m.CuboidDiagonalsPage })));
  const Geo4CuboidDiagonalsLessonPage = lazy(() => import('../pages/geometry4/CuboidsLessonPage').then((m) => ({ default: m.CuboidDiagonalsLessonPage })));
  const Geo4SurfaceAreaPage = lazy(() => import('../pages/geometry4/SurfaceNetsPage').then((m) => ({ default: m.SurfaceAreaPage })));
  const Geo4SurfaceAreaLessonPage = lazy(() => import('../pages/geometry4/SurfaceNetsLessonPage').then((m) => ({ default: m.SurfaceAreaLessonPage })));
  const Geo4NetsPage = lazy(() => import('../pages/geometry4/SurfaceNetsPage').then((m) => ({ default: m.NetsPage })));
  const Geo4NetsLessonPage = lazy(() => import('../pages/geometry4/SurfaceNetsLessonPage').then((m) => ({ default: m.NetsLessonPage })));
  const Geo4VolumePage = lazy(() => import('../pages/geometry4/VolumePage').then((m) => ({ default: m.VolumePage })));
  const Geo4VolumeLessonPage = lazy(() => import('../pages/geometry4/VolumeLessonPage').then((m) => ({ default: m.VolumeLessonPage })));
  const Geo4CapacityPage = lazy(() => import('../pages/geometry4/VolumePage').then((m) => ({ default: m.CapacityPage })));
  const Geo4CapacityLessonPage = lazy(() => import('../pages/geometry4/VolumeLessonPage').then((m) => ({ default: m.CapacityLessonPage })));
  const Geo4DensityPage = lazy(() => import('../pages/geometry4/VolumePage').then((m) => ({ default: m.DensityPage })));
  const Geo4DensityLessonPage = lazy(() => import('../pages/geometry4/VolumeLessonPage').then((m) => ({ default: m.DensityLessonPage })));
  const FractionsPart1Page = lazy(() => import('../pages/FractionsPart1Page').then((m) => ({ default: m.FractionsPart1Page })));
  const FractionsPart1ActivityPage = lazy(() => import('../pages/FractionsPart1ActivityPage').then((m) => ({ default: m.FractionsPart1ActivityPage })));
  const MultiplicationPage = lazy(() => import('../pages/MultiplicationPage').then((m) => ({ default: m.MultiplicationPage })));
  const MultiplicationTablesPage = lazy(() => import('../pages/MultiplicationTablesPage').then((m) => ({ default: m.MultiplicationTablesPage })));
  const BasketballMonkeyPage = lazy(() => import('../pages/BasketballMonkeyPage').then((m) => ({ default: m.BasketballMonkeyPage })));
  const MonkeyBalloonShooterPage = lazy(() => import('../pages/MonkeyBalloonShooterPage').then((m) => ({ default: m.MonkeyBalloonShooterPage })));
  const DecimalExamPrepPage = lazy(() => import('../pages/DecimalExamPrepPage').then((m) => ({ default: m.DecimalExamPrepPage })));
  const DecimalPlaceValuePage = lazy(() => import('../pages/DecimalPlaceValuePage').then((m) => ({ default: m.DecimalPlaceValuePage })));
  const DecimalDecompositionPage = lazy(() => import('../pages/DecimalDecompositionPage').then((m) => ({ default: m.DecimalDecompositionPage })));
  const DecimalOrderingPage = lazy(() => import('../pages/DecimalOrderingPage').then((m) => ({ default: m.DecimalOrderingPage })));
  const DecimalRoundingPage = lazy(() => import('../pages/DecimalRoundingPage').then((m) => ({ default: m.DecimalRoundingPage })));
  const DecimalArithmeticPage = lazy(() => import('../pages/DecimalArithmeticPage').then((m) => ({ default: m.DecimalArithmeticPage })));
  const DecimalParityPage = lazy(() => import('../pages/DecimalParityPage').then((m) => ({ default: m.DecimalParityPage })));
  const DecimalConstraintsPage = lazy(() => import('../pages/DecimalConstraintsPage').then((m) => ({ default: m.DecimalConstraintsPage })));
  const DecimalWordProblemsPage = lazy(() => import('../pages/DecimalWordProblemsPage').then((m) => ({ default: m.DecimalWordProblemsPage })));
  const DecimalDiagnosticPage = lazy(() => import('../pages/DecimalDiagnosticPage').then((m) => ({ default: m.DecimalDiagnosticPage })));
  const DecimalMockExamPage = lazy(() => import('../pages/DecimalMockExamPage').then((m) => ({ default: m.DecimalMockExamPage })));
  // Grade 1 arithmetic A01-A03 (src/grade1): one lazy chunk for all three topics.
  const G1TopicPage = lazy(() => import('../grade1/Grade1Pages').then((m) => ({ default: m.G1TopicPage })));
  const G1ActivityPage = lazy(() => import('../grade1/Grade1Pages').then((m) => ({ default: m.G1ActivityPage })));
  const G1LessonPage = lazy(() => import('../grade1/Grade1Pages').then((m) => ({ default: m.G1LessonPage })));
  return [
    <Route key="/home" path="/home" element={<PrimaryHomePage />} />,
    <Route key="/profile" path="/profile" element={<PrimaryProfilePage />} />,
    <Route key="/topics" path="/topics" element={<PrimaryTopicsPage />} />,
    <Route key="/exam" path="/exam" element={<PrimaryExamPage />} />,
    <Route key="/start" path="/start" element={<PrimaryStartPage />} />,
    <Route key="/grade/2/arithmetic-fluency" path="/grade/2/arithmetic-fluency" element={<ArithmeticFluencyPage />} />,
    <Route key="/grade/2/arithmetic-fluency/:activityId" path="/grade/2/arithmetic-fluency/:activityId" element={<ArithmeticFluencyActivityPage />} />,
    <Route key="/grade/4/division-with-remainder" path="/grade/4/division-with-remainder" element={<DivisionWithRemainderPage />} />,
    <Route key="/grade/3/geometry-angles-triangles" path="/grade/3/geometry-angles-triangles" element={<GeometryAnglesTrianglesPage />} />,
    <Route key="/grade/3/geometry-angles-triangles/:activityId" path="/grade/3/geometry-angles-triangles/:activityId" element={<GeometryActivityPage />} />,
    <Route key="/grade/4/penalty-shootout" path="/grade/4/penalty-shootout" element={<PenaltyShootoutPage />} />,
    <Route key="/grade/4/simple-fractions" path="/grade/4/simple-fractions" element={<SimpleFractionsPage />} />,
    <Route key="/grade/4/geometry" path="/grade/4/geometry" element={<Geometry4Page />} />,
    <Route key="/grade/4/geometry/concepts" path="/grade/4/geometry/concepts" element={<Geo4ConceptsPage />} />,
    <Route key="/grade/4/geometry/concepts/learn" path="/grade/4/geometry/concepts/learn" element={<Geo4ConceptsLessonPage />} />,
    <Route key="/grade/4/geometry/parallel-perpendicular" path="/grade/4/geometry/parallel-perpendicular" element={<Geo4LinesPage />} />,
    <Route key="/grade/4/geometry/parallel-perpendicular/learn" path="/grade/4/geometry/parallel-perpendicular/learn" element={<Geo4LinesLessonPage />} />,
    <Route key="/grade/4/geometry/polygons" path="/grade/4/geometry/polygons" element={<Geo4PolygonsPage />} />,
    <Route key="/grade/4/geometry/polygons/learn" path="/grade/4/geometry/polygons/learn" element={<Geo4PolygonsLessonPage />} />,
    <Route key="/grade/4/geometry/triangles" path="/grade/4/geometry/triangles" element={<Geo4TrianglesPage />} />,
    <Route key="/grade/4/geometry/triangles/learn" path="/grade/4/geometry/triangles/learn" element={<Geo4TrianglesLessonPage />} />,
    <Route key="/grade/4/geometry/diagonals" path="/grade/4/geometry/diagonals" element={<Geo4DiagonalsPage />} />,
    <Route key="/grade/4/geometry/diagonals/learn" path="/grade/4/geometry/diagonals/learn" element={<Geo4DiagonalsLessonPage />} />,
    <Route key="/grade/4/geometry/quadrilaterals" path="/grade/4/geometry/quadrilaterals" element={<Geo4QuadrilateralsPage />} />,
    <Route key="/grade/4/geometry/quadrilaterals/learn" path="/grade/4/geometry/quadrilaterals/learn" element={<Geo4QuadrilateralsLessonPage />} />,
    <Route key="/grade/4/geometry/area" path="/grade/4/geometry/area" element={<Geo4AreaPage />} />,
    <Route key="/grade/4/geometry/area/learn" path="/grade/4/geometry/area/learn" element={<Geo4AreaLessonPage />} />,
    <Route key="/grade/4/geometry/perimeter" path="/grade/4/geometry/perimeter" element={<Geo4PerimeterPage />} />,
    <Route key="/grade/4/geometry/perimeter/learn" path="/grade/4/geometry/perimeter/learn" element={<Geo4PerimeterLessonPage />} />,
    <Route key="/grade/4/geometry/reflection" path="/grade/4/geometry/reflection" element={<Geo4ReflectionPage />} />,
    <Route key="/grade/4/geometry/reflection/learn" path="/grade/4/geometry/reflection/learn" element={<Geo4ReflectionLessonPage />} />,
    <Route key="/grade/4/geometry/rotation" path="/grade/4/geometry/rotation" element={<Geo4RotationPage />} />,
    <Route key="/grade/4/geometry/rotation/learn" path="/grade/4/geometry/rotation/learn" element={<Geo4RotationLessonPage />} />,
    <Route key="/grade/4/geometry/symmetry-shapes" path="/grade/4/geometry/symmetry-shapes" element={<Geo4FamiliarShapesPage />} />,
    <Route key="/grade/4/geometry/symmetry-shapes/learn" path="/grade/4/geometry/symmetry-shapes/learn" element={<Geo4FamiliarShapesLessonPage />} />,
    <Route key="/grade/4/geometry/cuboids" path="/grade/4/geometry/cuboids" element={<Geo4CuboidsPage />} />,
    <Route key="/grade/4/geometry/cuboids/learn" path="/grade/4/geometry/cuboids/learn" element={<Geo4CuboidsLessonPage />} />,
    <Route key="/grade/4/geometry/cuboid-diagonals" path="/grade/4/geometry/cuboid-diagonals" element={<Geo4CuboidDiagonalsPage />} />,
    <Route key="/grade/4/geometry/cuboid-diagonals/learn" path="/grade/4/geometry/cuboid-diagonals/learn" element={<Geo4CuboidDiagonalsLessonPage />} />,
    <Route key="/grade/4/geometry/surface-area" path="/grade/4/geometry/surface-area" element={<Geo4SurfaceAreaPage />} />,
    <Route key="/grade/4/geometry/surface-area/learn" path="/grade/4/geometry/surface-area/learn" element={<Geo4SurfaceAreaLessonPage />} />,
    <Route key="/grade/4/geometry/nets" path="/grade/4/geometry/nets" element={<Geo4NetsPage />} />,
    <Route key="/grade/4/geometry/nets/learn" path="/grade/4/geometry/nets/learn" element={<Geo4NetsLessonPage />} />,
    <Route key="/grade/4/geometry/volume" path="/grade/4/geometry/volume" element={<Geo4VolumePage />} />,
    <Route key="/grade/4/geometry/volume/learn" path="/grade/4/geometry/volume/learn" element={<Geo4VolumeLessonPage />} />,
    <Route key="/grade/4/geometry/capacity" path="/grade/4/geometry/capacity" element={<Geo4CapacityPage />} />,
    <Route key="/grade/4/geometry/capacity/learn" path="/grade/4/geometry/capacity/learn" element={<Geo4CapacityLessonPage />} />,
    <Route key="/grade/4/geometry/density" path="/grade/4/geometry/density" element={<Geo4DensityPage />} />,
    <Route key="/grade/4/geometry/density/learn" path="/grade/4/geometry/density/learn" element={<Geo4DensityLessonPage />} />,
    <Route key="/grade/4/fractions-part-1" path="/grade/4/fractions-part-1" element={<FractionsPart1Page />} />,
    <Route key="/grade/4/fractions-part-1/:activityId" path="/grade/4/fractions-part-1/:activityId" element={<FractionsPart1ActivityPage />} />,
    <Route key="/grade/4/multiplication" path="/grade/4/multiplication" element={<MultiplicationPage />} />,
    <Route key="/grade/4/multiplication/multiplication-tables" path="/grade/4/multiplication/multiplication-tables" element={<MultiplicationTablesPage />} />,
    <Route key="/grade/4/multiplication/basketball-monkey" path="/grade/4/multiplication/basketball-monkey" element={<BasketballMonkeyPage />} />,
    <Route key="/grade/4/multiplication/monkey-balloon-shooter" path="/grade/4/multiplication/monkey-balloon-shooter" element={<MonkeyBalloonShooterPage />} />,
    <Route key="/grade/4/decimal-place-value" path="/grade/4/decimal-place-value" element={<DecimalExamPrepPage />} />,
    <Route key="/grade/4/decimal-place-value/place-value-and-conversions" path="/grade/4/decimal-place-value/place-value-and-conversions" element={<DecimalPlaceValuePage />} />,
    <Route key="/grade/4/decimal-place-value/build-and-break-numbers" path="/grade/4/decimal-place-value/build-and-break-numbers" element={<DecimalDecompositionPage />} />,
    <Route key="/grade/4/decimal-place-value/comparing-and-sequences" path="/grade/4/decimal-place-value/comparing-and-sequences" element={<DecimalOrderingPage />} />,
    <Route key="/grade/4/decimal-place-value/rounding-and-estimation" path="/grade/4/decimal-place-value/rounding-and-estimation" element={<DecimalRoundingPage />} />,
    <Route key="/grade/4/decimal-place-value/addition-and-subtraction" path="/grade/4/decimal-place-value/addition-and-subtraction" element={<DecimalArithmeticPage />} />,
    <Route key="/grade/4/decimal-place-value/reasoning-without-calculating" path="/grade/4/decimal-place-value/reasoning-without-calculating" element={<DecimalParityPage />} />,
    <Route key="/grade/4/decimal-place-value/missing-numbers-and-puzzles" path="/grade/4/decimal-place-value/missing-numbers-and-puzzles" element={<DecimalConstraintsPage />} />,
    <Route key="/grade/4/decimal-place-value/word-problems" path="/grade/4/decimal-place-value/word-problems" element={<DecimalWordProblemsPage />} />,
    <Route key="/grade/4/decimal-place-value/diagnostic" path="/grade/4/decimal-place-value/diagnostic" element={<DecimalDiagnosticPage />} />,
    <Route key="/grade/4/decimal-place-value/mock-exam" path="/grade/4/decimal-place-value/mock-exam" element={<DecimalMockExamPage />} />,
    <Route key="/grade/1/numbers-to-10" path="/grade/1/numbers-to-10" element={<G1TopicPage topicId="g1NumbersTo10" />} />,
    <Route key="/grade/1/numbers-to-10/:activityId" path="/grade/1/numbers-to-10/:activityId" element={<G1ActivityPage topicId="g1NumbersTo10" />} />,
    <Route key="/grade/1/add-subtract-10" path="/grade/1/add-subtract-10" element={<G1TopicPage topicId="g1AddSubTo10" />} />,
    <Route key="/grade/1/add-subtract-10/lesson" path="/grade/1/add-subtract-10/lesson" element={<G1LessonPage topicId="g1AddSubTo10" />} />,
    <Route key="/grade/1/add-subtract-10/:activityId" path="/grade/1/add-subtract-10/:activityId" element={<G1ActivityPage topicId="g1AddSubTo10" />} />,
    <Route key="/grade/1/basic-facts" path="/grade/1/basic-facts" element={<G1TopicPage topicId="g1BasicFacts" />} />,
    <Route key="/grade/1/basic-facts/:activityId" path="/grade/1/basic-facts/:activityId" element={<G1ActivityPage topicId="g1BasicFacts" />} />,
    ...grade1A04A07Routes(),
    ...grade1LateRoutes(),
    ...grade1BooksRoutes(),
    ...grade2MeasuresRoutes(),
    ...grade2bRoutes(),
    ...grade2Book8Routes(),
    ...grade2Books57Routes(),
    ...grade2ARoutes(),
    ...grade3bRoutes(),
    ...grade3cRoutes(),
    ...grade3ARoutes(),
    ...grade5FractionsRoutes(),
    ...grade5NumbersRoutes(),
    ...grade5DecRoutes(),
  ];
}
