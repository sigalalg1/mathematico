import type { Game } from '../types';
import { ARITHMETIC_SKILL_PRESENTATION } from './games/arithmeticFluencyData';
import { grade1A01A03Games } from '../grade1/activities';

export const ARITHMETIC_FLUENCY_PATH = '/grade/2/arithmetic-fluency';

/**
 * Grade 2 — arithmetic fluency. Four foundational addition/subtraction skills,
 * each a separate activity so a child can deliberately choose the one they want
 * to get faster at, and each keeping its own personal bests. Built from the
 * skill list itself, so the listing, the routes and the generators cannot drift
 * apart.
 */
export const arithmeticFluencyGames: Game[] = ARITHMETIC_SKILL_PRESENTATION.map(({ skillId, slug, icon }) => ({
  id: skillId,
  enabled: true,
  path: `${ARITHMETIC_FLUENCY_PATH}/${slug}`,
  nameKey: `arithmeticFluency.skills.${skillId}.gameName`,
  descriptionKey: `arithmeticFluency.skills.${skillId}.gameDescription`,
  icon,
}));

const GEOMETRY_PATH = '/grade/3/geometry-angles-triangles';

export const geometryAnglesTrianglesGames: Game[] = [
  ['meet-the-angle', '∠'],
  ['angle-types', '°'],
  ['angle-hunter', '◎'],
  ['build-an-angle', '∟'],
  ['find-the-angles', '◔'],
  ['meet-the-triangle', '△'],
  ['triangles-by-sides', '▲'],
  ['triangles-by-angles', '▽'],
  ['triangle-lab', '▼'],
  ['who-am-i', '?'],
  ['rotation', '↻'],
  ['geometry-challenge', '◆'],
].map(([id, icon]) => ({
  id,
  enabled: true,
  path: `${GEOMETRY_PATH}/${id}`,
  nameKey: `geometry.activities.${id}.name`,
  descriptionKey: `geometry.activities.${id}.description`,
  icon,
}));

export const coordinateSystemGames: Game[] = [
  {
    id: 'coordinateVocabulary',
    enabled: true,
    path: '/grade/7/coordinate-system/coordinate-vocabulary',
    nameKey: 'vocabulary.gameName',
    descriptionKey: 'vocabulary.gameDescription',
    icon: 'xy',
  },
  {
    id: 'meetTheAxes',
    enabled: true,
    path: '/grade/7/coordinate-system/meet-the-axes',
    nameKey: 'exercises.meetTheAxes.name',
    descriptionKey: 'exercises.meetTheAxes.description',
    icon: '⊥',
  },
  {
    id: 'hitTheTarget',
    enabled: true,
    path: '/grade/7/coordinate-system/hit-the-target',
    nameKey: 'games.hitTheTarget.name',
    descriptionKey: 'games.hitTheTarget.description',
    icon: '◎',
  },
  {
    id: 'launchTheSpaceship',
    enabled: true,
    path: '/grade/7/coordinate-system/launch-the-spaceship',
    nameKey: 'games.launchTheSpaceship.name',
    descriptionKey: 'games.launchTheSpaceship.description',
    icon: '↗',
  },
  {
    id: 'quadrantChallenge',
    enabled: true,
    path: '/grade/7/coordinate-system/quadrant-challenge',
    nameKey: 'quadrantChallenge.gameName',
    descriptionKey: 'quadrantChallenge.gameDescription',
    icon: '⊞',
  },
  {
    id: 'coordinateDetective',
    enabled: true,
    path: '/grade/7/coordinate-system/coordinate-detective',
    nameKey: 'coordinateDetective.gameName',
    descriptionKey: 'coordinateDetective.gameDescription',
    icon: '≠',
  },
  {
    id: 'findThePoint',
    enabled: true,
    path: '/grade/7/coordinate-system/find-the-point',
    nameKey: 'games.findThePoint.name',
    descriptionKey: 'games.findThePoint.description',
    icon: '•',
  },
  {
    id: 'distancesSegments',
    enabled: true,
    path: '/grade/7/coordinate-system/distances-segments',
    nameKey: 'distancesSegments.gameName',
    descriptionKey: 'distancesSegments.gameDescription',
    icon: '↔',
  },
  {
    id: 'shapesOnPlane',
    enabled: true,
    path: '/grade/7/coordinate-system/shapes-on-plane',
    nameKey: 'shapesOnPlane.gameName',
    descriptionKey: 'shapesOnPlane.gameDescription',
    icon: '△',
  },
  {
    id: 'coordinateMission',
    enabled: true,
    path: '/grade/7/coordinate-system/coordinate-mission',
    nameKey: 'coordinateMission.gameName',
    descriptionKey: 'coordinateMission.gameDescription',
    icon: '◇',
  },
  {
    id: 'drawByCoordinates',
    enabled: true,
    path: '/grade/7/coordinate-system/draw-by-coordinates',
    nameKey: 'games.drawByCoordinates.name',
    descriptionKey: 'games.drawByCoordinates.description',
    icon: '□',
  },
  {
    id: 'coordinateScale',
    enabled: true,
    path: '/grade/7/coordinate-system/coordinate-scale',
    nameKey: 'coordinateScale.gameName',
    descriptionKey: 'coordinateScale.gameDescription',
    icon: '↕',
  },
  ...(
    [
      ['coordSegmentsLesson', 'segment-lengths-lesson', 'coordUnit.lesson.segments', '↔'],
      ['coordSegments', 'segment-lengths', 'coordUnit.seg', '|—|'],
      ['coordPerimAreaLesson', 'perimeter-area-lesson', 'coordUnit.lesson.perimArea', '▭'],
      ['coordPerimArea', 'perimeter-area', 'coordUnit.pa', 'P·A'],
      ['coordQuadrantsLesson', 'four-quadrants-lesson', 'coordUnit.lesson.quadrants', '⊞'],
      ['coordQuadrants', 'four-quadrants', 'coordUnit.quad', '±'],
      ['coordReading', 'read-the-plane', 'coordUnit.read', '(?,?)'],
    ] as const
  ).map(
    ([id, slug, prefix, icon]): Game => ({
      id,
      enabled: true,
      path: `/grade/7/coordinate-system/${slug}`,
      nameKey: `${prefix}.gameName`,
      descriptionKey: `${prefix}.gameDescription`,
      icon,
    }),
  ),
];

export const divisionWithRemainderGames: Game[] = [];

const GEOMETRY_GRADE7_PATH = '/grade/7/geometry';

/**
 * Grade 7 — Angles. Sourced from the attached textbook excerpt (chapters
 * 20–22): rays/vertex/angle identification, the four angle types, angle
 * notation (three-letter names, the "select all valid names" format, and
 * Greek-letter shorthand), and comparing angle sizes. The construct-an-angle
 * drag lab and the measure-an-angle digital protractor are this build's own
 * additions (the excerpt only gestures at construction, and has no
 * interactive-protractor mechanic at all) — see the final report.
 * `anglesConstruct` and `anglesMeasure` are deliberately last: they ask a
 * child to *build* or *measure* an angle only after they can already
 * identify, classify, name and compare one.
 */
export const geometryGrade7Games: Game[] = [
  {
    id: 'anglesIdentify',
    enabled: true,
    path: `${GEOMETRY_GRADE7_PATH}/rays-and-angles`,
    nameKey: 'anglesGrade7.identify.gameName',
    descriptionKey: 'anglesGrade7.identify.gameDescription',
    icon: '∠',
  },
  {
    id: 'anglesTypes',
    enabled: true,
    path: `${GEOMETRY_GRADE7_PATH}/angle-types`,
    nameKey: 'anglesGrade7.types.gameName',
    descriptionKey: 'anglesGrade7.types.gameDescription',
    icon: '⌐',
  },
  {
    id: 'anglesNotation',
    enabled: true,
    path: `${GEOMETRY_GRADE7_PATH}/angle-notation`,
    nameKey: 'anglesGrade7.notation.gameName',
    descriptionKey: 'anglesGrade7.notation.gameDescription',
    icon: 'α',
  },
  {
    id: 'anglesCompare',
    enabled: true,
    path: `${GEOMETRY_GRADE7_PATH}/compare-angles`,
    nameKey: 'anglesGrade7.compare.gameName',
    descriptionKey: 'anglesGrade7.compare.gameDescription',
    icon: '≷',
  },
  {
    id: 'anglesConstruct',
    enabled: true,
    path: `${GEOMETRY_GRADE7_PATH}/construct-an-angle`,
    nameKey: 'anglesGrade7.construct.gameName',
    descriptionKey: 'anglesGrade7.construct.gameDescription',
    icon: '✎',
  },
  {
    id: 'anglesMeasure',
    enabled: true,
    path: `${GEOMETRY_GRADE7_PATH}/measure-an-angle`,
    nameKey: 'anglesGrade7.measure.gameName',
    descriptionKey: 'anglesGrade7.measure.gameDescription',
    icon: '∡',
  },
  ...(
    [
      ['angleSumLesson', 'angle-sum-lesson', 'angleUnit.lesson.sum', '💡'],
      ['angleSum', 'angle-sum', 'angleUnit.sum', '∠+∠'],
      ['angleBisectorLesson', 'angle-bisector-lesson', 'angleUnit.lesson.bis', '💡'],
      ['angleBisector', 'angle-bisector', 'angleUnit.bis', '∠½'],
      ['angleLinearLesson', 'linear-pair-lesson', 'angleUnit.lesson.lin', '💡'],
      ['angleLinear', 'linear-pair', 'angleUnit.lin', '180°'],
      ['angleVerticalLesson', 'vertical-angles-lesson', 'angleUnit.lesson.vert', '💡'],
      ['angleVertical', 'vertical-angles', 'angleUnit.vert', '✕'],
      ['angleReview', 'angle-properties-review', 'angleUnit.review', '∠∠'],
      ['triEquilateralLesson', 'equilateral-triangle-lesson', 'triUnit.lesson.eq', '💡'],
      ['triEquilateral', 'equilateral-triangle', 'triUnit.eq', '△'],
      ['triIsoscelesLesson', 'isosceles-triangle-lesson', 'triUnit.lesson.iso', '💡'],
      ['triIsosceles', 'isosceles-triangle', 'triUnit.iso', '⏶'],
      ['triAngleSumLesson', 'triangle-angle-sum-lesson', 'triUnit.lesson.sum', '💡'],
      ['triAngleSum', 'triangle-angle-sum', 'triUnit.sum', '180°'],
      ['quadAngleSumLesson', 'quadrilateral-angle-sum-lesson', 'triUnit.lesson.quad', '💡'],
      ['quadAngleSum', 'quadrilateral-angle-sum', 'triUnit.quad', '360°'],
      ['triReview', 'triangles-quadrilaterals-review', 'triUnit.review', '△▱'],
      ['congLesson', 'congruent-shapes-lesson', 'transUnit.lesson.cong', '💡'],
      ['transCongruent', 'congruent-shapes', 'transUnit.cong', '≅'],
      ['translationLesson', 'translation-lesson', 'transUnit.lesson.tr', '💡'],
      ['transTranslation', 'translation', 'transUnit.tr', '→'],
      ['reflectionLesson', 'reflection-lesson', 'transUnit.lesson.rf', '💡'],
      ['transReflection', 'reflection', 'transUnit.rf', '⇋'],
      ['rotationLesson', 'rotation-lesson', 'transUnit.lesson.rot', '💡'],
      ['transRotation', 'rotation', 'transUnit.rot', '↻'],
      ['transformReview', 'congruence-transformations-review', 'transUnit.review', '≅↻'],
      ['areaRectLesson', 'rectangles-area-lesson', 'areaUnit.lesson.rect', '💡'],
      ['paRect', 'rectangles-area', 'areaUnit.rect', '▭'],
      ['areaRightTriLesson', 'right-triangle-area-lesson', 'areaUnit.lesson.rt', '💡'],
      ['paRightTri', 'right-triangle-area', 'areaUnit.rt', '◿'],
      ['areaTriLesson', 'triangle-height-area-lesson', 'areaUnit.lesson.tri', '💡'],
      ['paTri', 'triangle-height-area', 'areaUnit.tri', '△'],
      ['areaDiagLesson', 'perpendicular-diagonals-lesson', 'areaUnit.lesson.pd', '💡'],
      ['paDiag', 'perpendicular-diagonals', 'areaUnit.pd', '◇'],
      ['paReview', 'perimeter-area-review', 'areaUnit.review', 'S'],
      ['cuboidSolidLesson', 'cuboid-and-cube-lesson', 'cuboidUnit.lesson.solid', '💡'],
      ['cbSolid', 'cuboid-and-cube', 'cuboidUnit.solid', '🧊'],
      ['cuboidNetLesson', 'cuboid-nets-lesson', 'cuboidUnit.lesson.net', '💡'],
      ['cbNet', 'cuboid-nets', 'cuboidUnit.net', '✂'],
      ['cuboidSurfaceLesson', 'cuboid-surface-area-lesson', 'cuboidUnit.lesson.surface', '💡'],
      ['cbSurface', 'cuboid-surface-area', 'cuboidUnit.surface', 'S'],
      ['cuboidVolumeLesson', 'cuboid-volume-lesson', 'cuboidUnit.lesson.volume', '💡'],
      ['cbVolume', 'cuboid-volume', 'cuboidUnit.volume', 'V'],
      ['cbReview', 'cuboids-cubes-review', 'cuboidUnit.review', '🧊S'],
    ] as const
  ).map(
    ([id, slug, prefix, icon]): Game => ({
      id,
      enabled: true,
      path: `${GEOMETRY_GRADE7_PATH}/${slug}`,
      nameKey: `${prefix}.gameName`,
      descriptionKey: `${prefix}.gameDescription`,
      icon,
    }),
  ),
];

const SIGNED_NUMBERS_PATH = '/grade/7/signed-numbers';

/**
 * Grade 7 — Signed Numbers, in teaching order: the number line, absolute value
 * and opposite numbers (each a short interactive lesson followed by practice),
 * then the operations. Lessons sit in the same list so each one gets a route
 * and a card; they never record a session, so they never show a "done" badge.
 */
export const signedNumbersGames: Game[] = [
  {
    id: 'numberLineLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/number-line-lesson`,
    nameKey: 'signedFoundation.lesson.numberLine.gameName',
    descriptionKey: 'signedFoundation.lesson.numberLine.gameDescription',
    icon: '💡',
  },
  {
    id: 'numberLinePlace',
    enabled: true,
    path: '/grade/7/signed-numbers/find-the-spot',
    nameKey: 'numberLinePlace.gameName',
    descriptionKey: 'numberLinePlace.gameDescription',
    icon: '±',
  },
  {
    id: 'compareSigned',
    enabled: true,
    path: '/grade/7/signed-numbers/which-is-greater',
    nameKey: 'compareSigned.gameName',
    descriptionKey: 'compareSigned.gameDescription',
    icon: '<',
  },
  {
    id: 'numberLineSkills',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/number-line-skills`,
    nameKey: 'signedFoundation.numberLine.gameName',
    descriptionKey: 'signedFoundation.numberLine.gameDescription',
    icon: '⟷',
  },
  {
    id: 'absoluteValueLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/absolute-value-lesson`,
    nameKey: 'signedFoundation.lesson.absolute.gameName',
    descriptionKey: 'signedFoundation.lesson.absolute.gameDescription',
    icon: '💡',
  },
  {
    id: 'absoluteValue',
    enabled: true,
    path: '/grade/7/signed-numbers/distance-from-zero',
    nameKey: 'signedFoundation.absolute.gameName',
    descriptionKey: 'signedFoundation.absolute.gameDescription',
    icon: '|x|',
  },
  {
    id: 'oppositeNumbersLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/opposite-numbers-lesson`,
    nameKey: 'signedFoundation.lesson.opposite.gameName',
    descriptionKey: 'signedFoundation.lesson.opposite.gameDescription',
    icon: '💡',
  },
  {
    id: 'oppositeNumbers',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/opposite-numbers`,
    nameKey: 'signedFoundation.opposite.gameName',
    descriptionKey: 'signedFoundation.opposite.gameDescription',
    icon: '↔',
  },
  {
    id: 'additionLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/addition-lesson`,
    nameKey: 'signedFoundation.lesson.addition.gameName',
    descriptionKey: 'signedFoundation.lesson.addition.gameDescription',
    icon: '➕',
  },
  {
    id: 'signedAddition',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/addition`,
    nameKey: 'signedFoundation.addition.gameName',
    descriptionKey: 'signedFoundation.addition.gameDescription',
    icon: '+',
  },
  {
    id: 'subtractionLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/subtraction-lesson`,
    nameKey: 'signedFoundation.lesson.subtraction.gameName',
    descriptionKey: 'signedFoundation.lesson.subtraction.gameDescription',
    icon: '➖',
  },
  {
    id: 'signedSubtraction',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/subtraction`,
    nameKey: 'signedFoundation.subtraction.gameName',
    descriptionKey: 'signedFoundation.subtraction.gameDescription',
    icon: '−',
  },
  {
    id: 'notationLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/abbreviated-notation-lesson`,
    nameKey: 'signedFoundation.lesson.notation.gameName',
    descriptionKey: 'signedFoundation.lesson.notation.gameDescription',
    icon: '✎',
  },
  {
    id: 'signedNotation',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/abbreviated-notation`,
    nameKey: 'signedFoundation.notation.gameName',
    descriptionKey: 'signedFoundation.notation.gameDescription',
    icon: '(+)',
  },
  {
    id: 'signedAddSubReview',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/add-sub-review`,
    nameKey: 'signedFoundation.review.gameName',
    descriptionKey: 'signedFoundation.review.gameDescription',
    icon: '★',
  },
  {
    id: 'signedAddSub',
    enabled: true,
    path: '/grade/7/signed-numbers/steps-on-the-line',
    nameKey: 'signedAddSub.gameName',
    descriptionKey: 'signedAddSub.gameDescription',
    icon: '+−',
  },
  {
    id: 'multiplicationLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/multiplication-lesson`,
    nameKey: 'signedFoundation.lesson.multiplication.gameName',
    descriptionKey: 'signedFoundation.lesson.multiplication.gameDescription',
    icon: '✕',
  },
  {
    id: 'signedMultiplication',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/multiplication`,
    nameKey: 'signedFoundation.multiplication.gameName',
    descriptionKey: 'signedFoundation.multiplication.gameDescription',
    icon: '×',
  },
  {
    id: 'divisionLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/division-lesson`,
    nameKey: 'signedFoundation.lesson.division.gameName',
    descriptionKey: 'signedFoundation.lesson.division.gameDescription',
    icon: '⁒',
  },
  {
    id: 'signedDivision',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/division`,
    nameKey: 'signedFoundation.division.gameName',
    descriptionKey: 'signedFoundation.division.gameDescription',
    icon: '÷',
  },
  {
    id: 'orderOpsLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/order-of-operations-lesson`,
    nameKey: 'signedFoundation.lesson.orderOps.gameName',
    descriptionKey: 'signedFoundation.lesson.orderOps.gameDescription',
    icon: '( )',
  },
  {
    id: 'signedFourOps',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/four-operations`,
    nameKey: 'signedFoundation.fourOps.gameName',
    descriptionKey: 'signedFoundation.fourOps.gameDescription',
    icon: '±×÷',
  },
  {
    id: 'signedPrecedence',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/order-of-operations`,
    nameKey: 'signedFoundation.precedence.gameName',
    descriptionKey: 'signedFoundation.precedence.gameDescription',
    icon: '1·2·3',
  },
  {
    id: 'signedMulDivReview',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/mul-div-review`,
    nameKey: 'signedFoundation.mulDivReview.gameName',
    descriptionKey: 'signedFoundation.mulDivReview.gameDescription',
    icon: '★',
  },
  {
    id: 'powersLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/powers-lesson`,
    nameKey: 'signedFoundation.lesson.powers.gameName',
    descriptionKey: 'signedFoundation.lesson.powers.gameDescription',
    icon: 'x²',
  },
  {
    id: 'signedPowers',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/powers`,
    nameKey: 'signedFoundation.powers.gameName',
    descriptionKey: 'signedFoundation.powers.gameDescription',
    icon: 'aⁿ',
  },
  {
    id: 'rootsLesson',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/square-roots-lesson`,
    nameKey: 'signedFoundation.lesson.roots.gameName',
    descriptionKey: 'signedFoundation.lesson.roots.gameDescription',
    icon: '√',
  },
  {
    id: 'signedRoots',
    enabled: true,
    path: `${SIGNED_NUMBERS_PATH}/square-roots`,
    nameKey: 'signedFoundation.roots.gameName',
    descriptionKey: 'signedFoundation.roots.gameDescription',
    icon: '√x',
  },
  {
    id: 'signRules',
    enabled: true,
    path: '/grade/7/signed-numbers/the-sign-rule',
    nameKey: 'signRules.gameName',
    descriptionKey: 'signRules.gameDescription',
    icon: '×',
  },
];

/** A titled group of Signed Numbers cards on the topic page. */
export interface SignedNumbersSection {
  id: string;
  /** `signedFoundation.nav.sections.<id>.title` / `.subtitle` */
  gameIds: string[];
}

/** The topic page's structure: three learning units, then the operations that build on them. */
export const signedNumbersSections: SignedNumbersSection[] = [
  { id: 'numberLine', gameIds: ['numberLineLesson', 'numberLinePlace', 'compareSigned', 'numberLineSkills'] },
  { id: 'absolute', gameIds: ['absoluteValueLesson', 'absoluteValue'] },
  { id: 'opposite', gameIds: ['oppositeNumbersLesson', 'oppositeNumbers'] },
  { id: 'addition', gameIds: ['additionLesson', 'signedAddSub', 'signedAddition'] },
  { id: 'subtraction', gameIds: ['subtractionLesson', 'signedSubtraction'] },
  { id: 'notation', gameIds: ['notationLesson', 'signedNotation'] },
  { id: 'addSubReview', gameIds: ['signedAddSubReview'] },
  { id: 'multiplication', gameIds: ['multiplicationLesson', 'signRules', 'signedMultiplication'] },
  { id: 'division', gameIds: ['divisionLesson', 'signedDivision'] },
  { id: 'orderOps', gameIds: ['orderOpsLesson', 'signedFourOps', 'signedPrecedence'] },
  { id: 'mulDivReview', gameIds: ['signedMulDivReview'] },
  { id: 'powers', gameIds: ['powersLesson', 'signedPowers'] },
  { id: 'roots', gameIds: ['rootsLesson', 'signedRoots'] },
];

const ALGEBRA_PATH = '/grade/7/algebra';

/**
 * Grade 7 — Algebra, in the progression the unit's design calls for: patterns
 * and variables first, through expressions, substitution and equivalence, to
 * combining like terms, then the meaning of an equation, solving one, and
 * finally turning a word problem into one.
 */
export const algebraGames: Game[] = [
  {
    id: 'algVariableLesson',
    enabled: true,
    path: `${ALGEBRA_PATH}/variable-meaning-lesson`,
    nameKey: 'algebraUnit.lesson.variable.gameName',
    descriptionKey: 'algebraUnit.lesson.variable.gameDescription',
    icon: 'n',
  },
  {
    id: 'algVariable',
    enabled: true,
    path: `${ALGEBRA_PATH}/variable-meaning`,
    nameKey: 'algebraUnit.variable.gameName',
    descriptionKey: 'algebraUnit.variable.gameDescription',
    icon: 'x?',
  },
  {
    id: 'algWordsLesson',
    enabled: true,
    path: `${ALGEBRA_PATH}/words-to-expressions-lesson`,
    nameKey: 'algebraUnit.lesson.words.gameName',
    descriptionKey: 'algebraUnit.lesson.words.gameDescription',
    icon: '“”',
  },
  {
    id: 'algWords',
    enabled: true,
    path: `${ALGEBRA_PATH}/words-to-expressions`,
    nameKey: 'algebraUnit.words.gameName',
    descriptionKey: 'algebraUnit.words.gameDescription',
    icon: '2x',
  },
  {
    id: 'algPatternsLesson',
    enabled: true,
    path: `${ALGEBRA_PATH}/number-patterns-lesson`,
    nameKey: 'algebraUnit.lesson.patterns.gameName',
    descriptionKey: 'algebraUnit.lesson.patterns.gameDescription',
    icon: '◦◦',
  },
  {
    id: 'algPatternsRules',
    enabled: true,
    path: `${ALGEBRA_PATH}/number-patterns`,
    nameKey: 'algebraUnit.patterns.gameName',
    descriptionKey: 'algebraUnit.patterns.gameDescription',
    icon: 'nth',
  },
  {
    id: 'algSubstituteLesson',
    enabled: true,
    path: `${ALGEBRA_PATH}/substituting-lesson`,
    nameKey: 'algebraUnit.lesson.substitution.gameName',
    descriptionKey: 'algebraUnit.lesson.substitution.gameDescription',
    icon: 'x→',
  },
  {
    id: 'algSubstitute',
    enabled: true,
    path: `${ALGEBRA_PATH}/substituting`,
    nameKey: 'algebraUnit.substitution.gameName',
    descriptionKey: 'algebraUnit.substitution.gameDescription',
    icon: 'f(2)',
  },
  {
    id: 'algEqualityLesson',
    enabled: true,
    path: `${ALGEBRA_PATH}/equal-expressions-lesson`,
    nameKey: 'algebraUnit.lesson.equality.gameName',
    descriptionKey: 'algebraUnit.lesson.equality.gameDescription',
    icon: '≡',
  },
  {
    id: 'algEquality',
    enabled: true,
    path: `${ALGEBRA_PATH}/equal-expressions`,
    nameKey: 'algebraUnit.equality.gameName',
    descriptionKey: 'algebraUnit.equality.gameDescription',
    icon: '=?',
  },
  {
    id: 'algebraPatterns',
    enabled: true,
    path: `${ALGEBRA_PATH}/patterns-and-variables`,
    nameKey: 'algebraPatterns.gameName',
    descriptionKey: 'algebraPatterns.gameDescription',
    icon: 'ƒ',
  },
  {
    id: 'algebraExpressions',
    enabled: true,
    path: `${ALGEBRA_PATH}/build-an-expression`,
    nameKey: 'algebraExpressions.gameName',
    descriptionKey: 'algebraExpressions.gameDescription',
    icon: 'x+',
  },
  {
    id: 'algebraSubstitution',
    enabled: true,
    path: `${ALGEBRA_PATH}/substitution`,
    nameKey: 'algebraSubstitution.gameName',
    descriptionKey: 'algebraSubstitution.gameDescription',
    icon: 'x=',
  },
  {
    id: 'algebraEquivalent',
    enabled: true,
    path: `${ALGEBRA_PATH}/equivalent-expressions`,
    nameKey: 'algebraEquivalent.gameName',
    descriptionKey: 'algebraEquivalent.gameDescription',
    icon: '⚖',
  },
  {
    id: 'algebraLikeTerms',
    enabled: true,
    path: `${ALGEBRA_PATH}/combining-like-terms`,
    nameKey: 'algebraLikeTerms.gameName',
    descriptionKey: 'algebraLikeTerms.gameDescription',
    icon: '3x',
  },
  {
    id: 'algebraEquationMeaning',
    enabled: true,
    path: `${ALGEBRA_PATH}/understanding-equations`,
    nameKey: 'algebraEquationMeaning.gameName',
    descriptionKey: 'algebraEquationMeaning.gameDescription',
    icon: '🟰',
  },
  {
    id: 'algebraSolving',
    enabled: true,
    path: `${ALGEBRA_PATH}/solving-equations`,
    nameKey: 'algebraSolving.gameName',
    descriptionKey: 'algebraSolving.gameDescription',
    icon: '🧮',
  },
  {
    id: 'algebraWordProblems',
    enabled: true,
    path: `${ALGEBRA_PATH}/from-words-to-equations`,
    nameKey: 'algebraWordProblems.gameName',
    descriptionKey: 'algebraWordProblems.gameDescription',
    icon: '📖',
  },
];

const DECIMAL_PLACE_VALUE_PATH = '/grade/4/decimal-place-value';

/**
 * Grade 4 — Decimal Place Value exam-prep unit. Eight skills building one
 * cohesive base-10 number-sense journey (not eight disconnected mini-games):
 * place value and conversions, construction and decomposition, ordering and
 * sequences, rounding and estimation, addition/subtraction with regrouping,
 * reasoning without full calculation, missing numbers and constraints, and
 * word problems tying several of the above together.
 */
export const decimalPlaceValueGames: Game[] = [
  {
    id: 'decimalPlaceValue',
    enabled: true,
    path: `${DECIMAL_PLACE_VALUE_PATH}/place-value-and-conversions`,
    nameKey: 'decimalPlaceValue.gameName',
    descriptionKey: 'decimalPlaceValue.gameDescription',
    icon: '#',
  },
  {
    id: 'decimalDecomposition',
    enabled: true,
    path: `${DECIMAL_PLACE_VALUE_PATH}/build-and-break-numbers`,
    nameKey: 'decimalDecomposition.gameName',
    descriptionKey: 'decimalDecomposition.gameDescription',
    icon: '🧩',
  },
  {
    id: 'decimalOrdering',
    enabled: true,
    path: `${DECIMAL_PLACE_VALUE_PATH}/comparing-and-sequences`,
    nameKey: 'decimalOrdering.gameName',
    descriptionKey: 'decimalOrdering.gameDescription',
    icon: '<>',
  },
  {
    id: 'decimalRounding',
    enabled: true,
    path: `${DECIMAL_PLACE_VALUE_PATH}/rounding-and-estimation`,
    nameKey: 'decimalRounding.gameName',
    descriptionKey: 'decimalRounding.gameDescription',
    icon: '≈',
  },
  {
    id: 'decimalArithmetic',
    enabled: true,
    path: `${DECIMAL_PLACE_VALUE_PATH}/addition-and-subtraction`,
    nameKey: 'decimalArithmetic.gameName',
    descriptionKey: 'decimalArithmetic.gameDescription',
    icon: '+−',
  },
  {
    id: 'decimalParity',
    enabled: true,
    path: `${DECIMAL_PLACE_VALUE_PATH}/reasoning-without-calculating`,
    nameKey: 'decimalParity.gameName',
    descriptionKey: 'decimalParity.gameDescription',
    icon: '🧠',
  },
  {
    id: 'decimalConstraints',
    enabled: true,
    path: `${DECIMAL_PLACE_VALUE_PATH}/missing-numbers-and-puzzles`,
    nameKey: 'decimalConstraints.gameName',
    descriptionKey: 'decimalConstraints.gameDescription',
    icon: '?',
  },
  {
    id: 'decimalWordProblems',
    enabled: true,
    path: `${DECIMAL_PLACE_VALUE_PATH}/word-problems`,
    nameKey: 'decimalWordProblems.gameName',
    descriptionKey: 'decimalWordProblems.gameDescription',
    icon: '📖',
  },
];

export const simpleFractionsGames: Game[] = [];

const FRACTIONS_PART1_PATH = '/grade/4/fractions-part-1';

/**
 * "Build the Whole" stays in the registry so stored practice history can still
 * resolve its name and route, but it is disabled: its interaction amounts to
 * selecting every remaining piece, with no decision for the child to make, so
 * it is no longer listed as an activity.
 */
const DISABLED_FRACTION_ACTIVITIES = new Set(['build-the-whole']);

export const fractionsPart1Games: Game[] = [
  ['build-a-fraction', '½'],
  ['numerator-denominator', '¼'],
  ['find-the-fraction', '⅓'],
  ['build-the-whole', '1'],
  ['same-fraction', '='],
  ['fraction-number-line', '↔'],
  ['which-is-greater', '<'],
  ['fraction-of-collection', '⅕'],
  ['fraction-pizzeria', '⅛'],
  ['fractions-challenge', '⅚'],
].map(([id, icon]) => ({
  id,
  enabled: !DISABLED_FRACTION_ACTIVITIES.has(id),
  path: `${FRACTIONS_PART1_PATH}/${id}`,
  nameKey: `fractionsPart1.activities.${id}.name`,
  descriptionKey: `fractionsPart1.activities.${id}.description`,
  icon,
}));

export const multiplicationGames: Game[] = [
  {
    id: 'multiplicationTables',
    enabled: true,
    path: '/grade/4/multiplication/multiplication-tables',
    nameKey: 'multiplicationTables.gameName',
    descriptionKey: 'multiplicationTables.gameDescription',
    icon: '×',
  },
  {
    id: 'monkeyBalloonShooter',
    enabled: true,
    path: '/grade/4/multiplication/monkey-balloon-shooter',
    nameKey: 'monkeyBalloonShooter.gameName',
    descriptionKey: 'monkeyBalloonShooter.gameDescription',
    icon: '×',
  },
  {
    id: 'basketballMonkey',
    enabled: true,
    path: '/grade/4/multiplication/basketball-monkey',
    nameKey: 'basketballMonkey.gameName',
    descriptionKey: 'basketballMonkey.gameDescription',
    icon: '●',
  },
];

/**
 * Every activity in one list, so shared UI (activity history, "continue
 * training") can resolve a stored gameId back to its name and route without
 * each screen re-assembling the same set.
 */
export const allGames: Game[] = [
  ...grade1A01A03Games,
  ...arithmeticFluencyGames,
  ...geometryAnglesTrianglesGames,
  ...coordinateSystemGames,
  ...signedNumbersGames,
  ...divisionWithRemainderGames,
  ...simpleFractionsGames,
  ...fractionsPart1Games,
  ...multiplicationGames,
];

export function findGame(gameId: string): Game | undefined {
  return allGames.find((game) => game.id === gameId) ?? geometry4Games.find((game) => game.id === gameId);
}

/** The name of a game when it is listed by itself (not under its own hub heading). */
export function gameNameKey(game: Pick<Game, 'nameKey' | 'displayNameKey'>): string {
  return game.displayNameKey ?? game.nameKey;
}

const GEOMETRY4_PATH = '/grade/4/geometry';

/** Grade 4 geometry: eleven units, each a short "learn and understand" lesson plus a practice activity. */
export const GEOMETRY4_UNITS = [
  { id: 'concepts', slug: 'concepts', icon: '△' },
  { id: 'lines', slug: 'parallel-perpendicular', icon: '∥' },
  { id: 'polygons', slug: 'polygons', icon: '⬠' },
  { id: 'triangles', slug: 'triangles', icon: '▲' },
  { id: 'diagonals', slug: 'diagonals', icon: '◇' },
  { id: 'quadrilaterals', slug: 'quadrilaterals', icon: '▭' },
  { id: 'area', slug: 'area', icon: '▦' },
  { id: 'perimeter', slug: 'perimeter', icon: '⬚' },
  { id: 'reflection', slug: 'reflection', icon: '⇋' },
  { id: 'rotation', slug: 'rotation', icon: '↻' },
  { id: 'familiarShapes', slug: 'symmetry-shapes', icon: '❖' },
  { id: 'cuboids', slug: 'cuboids', icon: '🧊' },
  { id: 'cuboidDiagonals', slug: 'cuboid-diagonals', icon: '⤢' },
  { id: 'surfaceArea', slug: 'surface-area', icon: '▤' },
  { id: 'nets', slug: 'nets', icon: '✂' },
  { id: 'volume', slug: 'volume', icon: '🧱' },
  { id: 'capacity', slug: 'capacity', icon: '🥛' },
  { id: 'density', slug: 'density', icon: '⚖' },
] as const;

export type Geometry4UnitId = (typeof GEOMETRY4_UNITS)[number]['id'];

const unitCase = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

export const geometry4Games: Game[] = GEOMETRY4_UNITS.flatMap((unit) => [
  {
    id: `geo4${unitCase(unit.id)}Lesson`,
    enabled: true,
    path: `${GEOMETRY4_PATH}/${unit.slug}/learn`,
    nameKey: `geometry4.${unit.id}.lessonName`,
    descriptionKey: `geometry4.${unit.id}.lessonDescription`,
    icon: '💡',
  },
  {
    id: `geo4${unitCase(unit.id)}`,
    enabled: true,
    path: `${GEOMETRY4_PATH}/${unit.slug}`,
    nameKey: `geometry4.${unit.id}.practiceName`,
    displayNameKey: `geometry4.${unit.id}.gameName`,
    descriptionKey: `geometry4.${unit.id}.practiceDescription`,
    icon: unit.icon,
  },
]);
