/**
 * "Paste the teacher's message" on the exam page (/exam): read a Hebrew message from the teacher (the list of
 * topics for a test) and pick exam activities for it. It all runs on the device: the message never leaves it.
 *
 * How: the message is read line by line. A line that names a topic is matched against a hand-written list of
 * concepts (the words teachers use), and each concept names the activities that practise it, per grade. The
 * activity is taken from the grade the message names ("שכבת ה'"), else the nearest grade that has one. A bullet
 * line that matches nothing is reported, so nothing looks covered when it is not.
 */

/** One concept: every group must have a word that starts with one of its stems; no word may start with a `none` stem. */
interface Concept {
  id: string;
  all: string[][];
  none?: string[];
  /** Applies only when no specific concept matched the same line. */
  generic?: boolean;
  /** How many activities to take (default 1). */
  take?: number;
  activities: Partial<Record<number, string[]>>;
}

const ADD_SUB = ['חיבור', 'חיסור', 'מחבר', 'מחסר'];
const DIVIDE = ['חילוק', 'חלוק', 'מחלק'];
const COMPARE = ['השווא', 'השוו', 'משוו', 'מסדר', 'סידור'];
const SAME = ['זהימ', 'זהה', 'אותו'];

/** Order does not matter: every concept that fits a line is used. Stems are written with final letters turned regular (ם→מ). */
const CONCEPTS: Concept[] = [
  // Fractions
  { id: 'fracNumberLine', all: [['שבר'], ['ישר']], activities: { 4: ['fraction-number-line'] } },
  { id: 'fracIntro', all: [['שבר'], ['הכר', 'מושג', 'מונה', 'בניי', 'בונ']], activities: { 4: ['find-the-fraction', 'build-a-fraction'] } },
  { id: 'fracEquivalent', all: [['שבר'], ['שווימ', 'שווה']], none: COMPARE, activities: { 5: ['g5EqualPicture'], 4: ['same-fraction'] } },
  { id: 'fracExpandReduce', all: [['הרחב', 'צמצ']], activities: { 5: ['g5ExpandReduce', 'g5Reduce'] } },
  { id: 'fracCompare', all: [['שבר'], COMPARE], none: ['בעיה', 'בעיות'], activities: { 5: ['g5CompareFractions', 'g5OrderFractions'], 4: ['which-is-greater'] } },
  { id: 'commonDenominator', all: [['מכנ'], ['משותפ']], activities: { 5: ['g5CommonDenominator'] } },
  { id: 'mixedAddSub', all: [['מעורב'], ADD_SUB], activities: { 5: ['g5MixedAddSub'] } },
  { id: 'mixedNumbers', all: [['מעורב'], ['שבר', 'מספר']], none: [...ADD_SUB, 'כפל', ...DIVIDE], activities: { 5: ['g5MixedNumbers'], 6: ['g6FtdRemainder'] } },
  { id: 'fracSameDenominator', all: [['שבר'], ADD_SUB, SAME], activities: { 5: ['g5SameDenominator'] } },
  { id: 'fracAddSub', all: [['שבר'], ADD_SUB], none: [...SAME, 'מעורב', 'עשרוני'], activities: { 5: ['g5AddSubFractions'] } },
  { id: 'fracTimesWhole', all: [['שבר'], ['כפל', 'כופל'], ['שלמ']], none: ['מציא', 'מוצא'], activities: { 6: ['g6FwCompute'] } },
  { id: 'fracTimesFrac', all: [['שבר'], ['כפל', 'כופל']], none: ['שלמ', 'עשרוני'], activities: { 6: ['g6FfCompute'] } },
  { id: 'fracDivWhole', all: [['שבר'], DIVIDE, ['שלמ']], none: ['מנת'], activities: { 6: ['g6DwCompute'] } },
  { id: 'fracDivFrac', all: [['שבר'], DIVIDE], none: ['שלמ', 'מנת', 'עשרוני'], activities: { 6: ['g6FdCompute'] } },
  { id: 'fracQuotient', all: [['שבר'], ['מנת']], activities: { 5: ['g5FractionQuotient'], 6: ['g6QuotWrite'] } },
  { id: 'findWhole', all: [['מציא', 'למצוא', 'מוצא'], ['שלמ']], activities: { 6: ['g6WhFromPart'] } },
  { id: 'partOfWhole', all: [['חלק'], ['שלמ']], none: ['מציא', 'למצוא', 'מוצא', 'איזה'], activities: { 5: ['g5WordsParts'], 6: ['g6WfCount'] } },
  { id: 'fracOfQuantity', all: [['שבר', 'חלק'], ['כמות']], activities: { 5: ['g5FractionOfQuantity'], 6: ['g6QpCompute'], 4: ['fraction-of-collection'] } },
  { id: 'whatFraction', all: [['איזה'], ['חלק']], activities: { 6: ['g6WfCount'] } },
  { id: 'fracWords', all: [['שבר'], ['מילולי']], activities: { 5: ['g5WordsQuantity'], 6: ['g6QpStory'] } },
  // Decimals and percent
  { id: 'decNumberLine', all: [['עשרוני'], ['ישר']], activities: { 5: ['g5DecLine'], 6: ['g6DlRead'] } },
  { id: 'decAddSub', all: [['עשרוני'], ADD_SUB], activities: { 5: ['g5DecAddSub'] } },
  { id: 'decMultiply', all: [['עשרוני'], ['כפל', 'כופל']], activities: { 6: ['g6DmWhole'] } },
  { id: 'decDivide', all: [['עשרוני'], DIVIDE], activities: { 6: ['g6DdWhole'] } },
  { id: 'decFraction', all: [['עשרוני'], ['שבר']], none: [...ADD_SUB, 'כפל', ...DIVIDE], activities: { 5: ['g5DecConvert'], 6: ['g6FtdDivide'] } },
  { id: 'decCompare', all: [['עשרוני'], COMPARE], activities: { 5: ['g5DecCompare'] } },
  { id: 'decStructure', all: [['מבנה'], ['עשרוני']], activities: { 2: ['g2TensOnes'], 5: ['g5DecBuild'] } },
  { id: 'decimals', all: [['עשרוני', 'עשירית', 'מאית']], generic: true, activities: { 5: ['g5DecRead'] } },
  { id: 'roundDecimal', all: [['עיגול', 'לעגל'], ['עשרוני', 'עשירית']], activities: { 5: ['g5RoundTenth'] } },
  { id: 'round', all: [['עיגול', 'לעגל']], none: ['עשרוני', 'עשירית'], activities: { 3: ['g3Round1000'], 5: ['g5BigRound'] } },
  { id: 'percentOf', all: [['אחוז'], ['כמות']], activities: { 5: ['g5PercentOf'], 6: ['g6PcCompute'] } },
  { id: 'percentPrice', all: [['אחוז', 'הנחה'], ['הנח', 'התייקר', 'מחיר']], activities: { 6: ['g6PpDiscount'] } },
  { id: 'percent', all: [['אחוז']], generic: true, activities: { 5: ['g5PercentMeaning'], 6: ['g6WpPart'] } },
  { id: 'ratioSplit', all: [['יחס'], ['חלוק', 'מחלק']], activities: { 6: ['g6RsSplit'] } },
  { id: 'ratio', all: [['יחס']], generic: true, activities: { 6: ['g6RaWrite'] } },
  { id: 'scale', all: [['קנה'], ['מידה']], activities: { 6: ['g6ScConvert'] } },
  { id: 'motion', all: [['מהירות']], activities: { 6: ['g6MoSpeed'] } },
  // Whole numbers
  { id: 'addSub', all: [ADD_SUB], none: ['שבר', 'עשרוני', 'מעורב', 'אורכ'], generic: true, take: 2, activities: { 1: ['g1Facts'], 2: ['g2RegroupAdd', 'g2RegroupSub'], 3: ['g3Add1000', 'g3Sub1000'], 5: ['g5ColAdd', 'g5ColSub'] } },
  { id: 'mulVertical', all: [['כפל'], ['מאונכ']], activities: { 5: ['g5ColMul'] } },
  { id: 'mulTables', all: [['לוח'], ['כפל']], activities: { 2: ['g2TablesMultiply'], 3: ['g3TablesMultiply'], 4: ['multiplicationTables'] } },
  { id: 'times10', all: [['כפל', 'חילוק', 'כופל', 'מחלק'], ['10', '100', '1000', '1,000']], none: ['עשרוני'], activities: { 3: ['g3Mul10'], 5: ['g5Mul10'], 6: ['g6DsMul'] } },
  { id: 'distributive', all: [['פילוג', 'פלג']], activities: { 3: ['g3DistSteps'], 5: ['g5MulSplit'] } },
  { id: 'longDivision', all: [DIVIDE, ['ארוכ']], activities: { 3: ['g3DivLong'], 5: ['g5DivOne', 'g5DivTwo'] } },
  { id: 'remainder', all: [['שארית']], activities: { 3: ['g3RemDivide'] } },
  { id: 'orderOps', all: [['סדר'], ['פעולות']], activities: { 3: ['g3OrderValue'], 5: ['g5OrderEval'] } },
  { id: 'parentheses', all: [['סוגריימ']], activities: { 5: ['g5OrderParens'] } },
  { id: 'wordProblems', all: [['בעיות', 'בעיה', 'שאלות'], ['מילולי']], none: ['שבר', 'אחוז', 'עשרוני'], activities: { 1: ['grade1WordProblems'], 2: ['b8Story'], 3: ['g3DivStory'], 5: ['g5WordsTwoStep'], 6: ['g6MsTwoStep'] } },
  { id: 'compareProblems', all: [['בעיות', 'בעיה'], ['השווא']], none: ['שבר'], activities: { 5: ['g5CmpStory'] } },
  { id: 'placeValue', all: [['ערכ', 'מבנה']], none: ['עשרוני'], generic: true, activities: { 1: ['g1Group100'], 2: ['g2TensOnes'], 3: ['g3Place10000'], 5: ['g5BigPlace'] } },
  { id: 'bigNumbers', all: [['מיליונ']], activities: { 5: ['g5BigPlace'] } },
  { id: 'primes', all: [['ראשוני', 'פריק']], none: ['גורמ'], activities: { 5: ['g5PrimeKind'] } },
  { id: 'factorization', all: [['גורמ']], activities: { 5: ['g5Factorization'] } },
  { id: 'divisibility', all: [['התחלק']], activities: { 3: ['g3DivisYesNo'] } },
  { id: 'roman', all: [['רומי']], activities: { 5: ['g5RomanRead'] } },
  { id: 'average', all: [['ממוצע']], activities: { 5: ['g5Mean'] } },
  { id: 'median', all: [['חציונ']], activities: { 5: ['g5Median'] } },
  { id: 'estimate', all: [['אומדנ', 'הערכה']], activities: { 3: ['g3Estimate'], 5: ['g5Estimate'] } },
  { id: 'evenOdd', all: [['זוגי']], activities: { 2: ['g2EvenOdd'] } },
  { id: 'time', all: [['שעונ', 'שעה', 'שעות', 'זמנ']], none: ['מהירות', 'דרכ'], generic: true, activities: { 1: ['g1Clock'], 2: ['grade2ClockRead'], 3: ['g3ClockRead'], 5: ['g5TimeDuration'] } },
  { id: 'length', all: [['אורכ', 'מדיד', 'סרגל', 'סנטימטר']], generic: true, activities: { 1: ['g1bLenCm'], 2: ['grade2LengthRuler'] } },
  { id: 'data', all: [['נתונ', 'דיאגרמ']], activities: { 1: ['g1Data'] } },
  // Geometry
  { id: 'quadrilaterals', all: [['מרובע']], activities: { 4: ['geo4Quadrilaterals'] } },
  { id: 'triangles', all: [['משולש']], activities: { 4: ['geo4Triangles'] } },
  { id: 'polygons', all: [['מצולע']], activities: { 4: ['geo4Polygons'] } },
  { id: 'area', all: [['שטח']], none: ['פנימ'], activities: { 4: ['geo4Area'] } },
  { id: 'surfaceArea', all: [['שטח'], ['פנימ']], activities: { 4: ['geo4SurfaceArea'] } },
  { id: 'perimeter', all: [['היקפ']], activities: { 4: ['geo4Perimeter'] } },
  { id: 'lines', all: [['מקביל', 'מאונכ']], none: ['כפל', ...ADD_SUB, ...DIVIDE], activities: { 4: ['geo4Lines'] } },
  { id: 'diagonals', all: [['אלכסונ']], activities: { 4: ['geo4Diagonals'] } },
  { id: 'symmetry', all: [['סימטרי']], activities: { 4: ['geo4Reflection'] } },
  { id: 'cuboid', all: [['תיבה', 'תיבות', 'קוביה', 'קובייה']], none: ['נפח', 'פריס', 'פנימ'], activities: { 4: ['geo4Cuboids'] } },
  { id: 'volume', all: [['נפח']], activities: { 4: ['geo4Volume'] } },
  { id: 'nets', all: [['פריס']], activities: { 4: ['geo4Nets'] } },
  { id: 'angles', all: [['זווית', 'זוויות']], activities: { 4: ['geo4Concepts'] } },
];

/** Prefix letters a Hebrew word may carry (ו, ה, ב, ל, מ, ש): up to two are stripped. Not כ: it rarely is one in a topic list, and stripping it misreads words (כתיבה → תיבה). */
const PREFIXES = 'והבלמש';
const FINALS: Record<string, string> = { ם: 'מ', ן: 'נ', ץ: 'צ', ף: 'פ', ך: 'כ' };
const GRADE_LETTERS: Record<string, number> = { א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6 };

function normalize(text: string): string {
  return text
    .replace(/[\u0591-\u05C7]/g, '') // niqqud and cantillation
    .replace(/[םןץףך]/g, (letter) => FINALS[letter]);
}

function tokens(text: string): string[] {
  return normalize(text)
    .split(/[^\u05D0-\u05EA0-9,]+/)
    .map((token) => token.replace(/^,+|,+$/g, ''))
    .filter(Boolean);
}

function variants(token: string): string[] {
  const result = [token];
  if (token.length > 2 && PREFIXES.includes(token[0])) {
    result.push(token.slice(1));
    if (token.length > 3 && PREFIXES.includes(token[1])) result.push(token.slice(2));
  }
  return result;
}

function hasStem(words: string[][], stems: string[]): boolean {
  return words.some((forms) => forms.some((form) => stems.some((stem) => form.startsWith(stem))));
}

function conceptFits(concept: Concept, words: string[][]): boolean {
  if (concept.none && hasStem(words, concept.none)) return false;
  return concept.all.every((group) => hasStem(words, group));
}

/** The grade the message names ("שכבת ה'", "כיתה ד׳", "לכיתות ה"), or null. */
export function detectGrade(text: string): number | null {
  const match = /(?:^|[^\u05D0-\u05EA])(?:ל|ב)?(?:כיתה|כיתות|כתה|שכבה|שכבת)\s*([אבגדהו])(?:['׳"״]|(?=[^\u05D0-\u05EA])|$)/u.exec(text);
  return match ? GRADE_LETTERS[match[1]] : null;
}

/** Grades to look in, nearest first, lower before higher: 5 → 5, 4, 6, 3, 2, 1. */
function gradeOrder(target: number): number[] {
  const order = [target];
  for (let step = 1; step < 6; step++) {
    if (target - step >= 1) order.push(target - step);
    if (target + step <= 6) order.push(target + step);
  }
  return order;
}

const BULLET = /^\s*(?:[*•\-–·▪●○◦]\s+|\d+\s*[.)]\s*)/;

/** A section heading: "*שברים*", "גאומטריה:", "*גאומטריה:*". It gives its lines context but selects nothing itself. */
function headingText(line: string): string | null {
  const trimmed = line.trim();
  const starred = /^\*([^*]+)\*:?$/.exec(trimmed);
  if (starred) return starred[1].replace(/:$/, '').trim();
  if (!BULLET.test(trimmed) && /:$/.test(trimmed) && trimmed.split(/\s+/).length <= 5) return trimmed.slice(0, -1).trim();
  return null;
}

export interface TeacherPick {
  activityId: string;
  gradeId: number;
}

export interface TeacherLine {
  /** The line as the teacher wrote it (bullet removed). */
  text: string;
  picks: TeacherPick[];
}

export interface TeacherAnalysis {
  /** The grade the message names, or the fallback when it names none. */
  grade: number;
  gradeFromMessage: boolean;
  /** Lines that matched, in order, each with its picks (an activity already picked by an earlier line is not repeated). */
  matched: TeacherLine[];
  /** Topic lines (bullets) that matched nothing. */
  unmatched: string[];
  /** Topic lines whose activities exist but are all locked on this plan. */
  locked: string[];
  /** Every picked activity, in order, without repeats. */
  activityIds: string[];
}

interface AnalyzeOptions {
  /** Used when the message names no grade (the child's grade, else the first listed grade). */
  fallbackGrade: number;
  /** False for an activity the exam cannot use here (unknown, or locked on this plan). */
  isUsable: (activityId: string) => boolean;
  /** True for an activity that exists but is locked on this plan (reported separately). */
  isLocked?: (activityId: string) => boolean;
}

const TOPIC_INTRO = /נושא|חומר|מבחן|מבדק|בוחן|כולל|יכלול|נלמד|לחזור|לתרגל/;

type MessageItem = { heading: string } | { heading?: undefined; line: string; isBullet: boolean };

/**
 * The message as headings and topic items. A bullet line is one item. A prose line that lists topics after a
 * colon ("הנושאים למבדק: ישרים מקבילים, זיהוי מצולעים, אלכסון.") becomes one item per topic, and those are
 * reported like bullets when nothing matches them.
 */
function messageItems(text: string): MessageItem[] {
  const items: MessageItem[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const headingLine = headingText(rawLine);
    if (headingLine !== null) {
      items.push({ heading: headingLine });
      continue;
    }
    const isBullet = BULLET.test(rawLine);
    const line = rawLine.replace(BULLET, '').replace(/^\*+|\*+$/g, '').trim();
    if (!line) continue;
    const colon = isBullet ? -1 : line.indexOf(':');
    const listed = colon >= 0 ? line.slice(colon + 1) : '';
    // Only after words that introduce topics, so a signature ("צוות מתמטיקה: מירי, דנה") is not read as topics.
    const intro = colon >= 0 ? line.slice(0, colon) : '';
    if (colon >= 0 && /[,;،]/.test(listed) && TOPIC_INTRO.test(intro)) {
      for (const part of listed.split(/[,;،]/)) {
        const topic = part.replace(/^\s*ו(?=\S)/, '').replace(/[.\s]+$/, '').trim();
        if (topic) items.push({ line: topic, isBullet: true });
      }
      continue;
    }
    items.push({ line, isBullet });
  }
  return items;
}

/** Read the teacher's message and pick exam activities for the topics it lists. */
export function analyzeTeacherMessage(text: string, { fallbackGrade, isUsable, isLocked }: AnalyzeOptions): TeacherAnalysis {
  const named = detectGrade(text);
  const grade = named ?? fallbackGrade;
  const order = gradeOrder(grade);
  const seen = new Set<string>();
  const analysis: TeacherAnalysis = { grade, gradeFromMessage: named !== null, matched: [], unmatched: [], locked: [], activityIds: [] };
  let heading = '';

  for (const item of messageItems(text)) {
    if (item.heading !== undefined) {
      heading = item.heading;
      continue;
    }
    const { line, isBullet } = item;
    const words = [...tokens(line), ...tokens(heading)].map(variants);

    const fitting = CONCEPTS.filter((concept) => conceptFits(concept, words));
    const specific = fitting.filter((concept) => !concept.generic);
    const concepts = specific.length > 0 ? specific : fitting;

    const picks: TeacherPick[] = [];
    let sawLocked = false;
    for (const concept of concepts) {
      const take = concept.take ?? 1;
      let taken = 0;
      for (const gradeId of order) {
        const ids = concept.activities[gradeId];
        if (!ids) continue;
        for (const activityId of ids) {
          if (taken >= take) break;
          if (!isUsable(activityId)) {
            if (isLocked?.(activityId)) sawLocked = true;
            continue;
          }
          taken++;
          if (seen.has(activityId)) continue;
          seen.add(activityId);
          picks.push({ activityId, gradeId });
        }
        if (taken > 0) break;
      }
    }

    if (concepts.length > 0 && (picks.length > 0 || !sawLocked)) {
      if (picks.length > 0) analysis.matched.push({ text: line, picks });
      else analysis.matched.push({ text: line, picks: [] }); // Covered by an earlier line.
    } else if (sawLocked) {
      analysis.locked.push(line);
    } else if (isBullet) {
      analysis.unmatched.push(line);
    }
  }
  analysis.activityIds = [...seen];
  return analysis;
}

/** True for text that reads as a pasted message rather than a search: several lines, or long. */
export function looksLikeMessage(text: string): boolean {
  return /\n/.test(text.trim()) || text.trim().length > 60;
}

/** Every activity id the concept list names (tests check them against the live catalog). */
export function conceptActivityIds(): string[] {
  return [...new Set(CONCEPTS.flatMap((concept) => Object.values(concept.activities).flat() as string[]))];
}
