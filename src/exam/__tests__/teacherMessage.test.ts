import { describe, expect, it } from 'vitest';
import { analyzeTeacherMessage, conceptActivityIds, detectGrade, looksLikeMessage } from '../teacherMessage';
import { getExamActivity } from '../examCatalog';

const GRADE5_TEST = `הורים ותלמידים יקרים,  ביום חמישי ה- 7.1 יתקיים מבחן מסכם. במתמטיקה לתלמידי שכבת ה'. 
החומר למבחן:
*פעולות במספרים טבעיים*
 (חוברת 13)
* חיבור וחיסור עם המרה
* כפל מאונך
* סדר פעולות חשבון
* כפל וחילוק בפילוג
* בעיות מילוליות
* פעולות במס טבעיים
* מקום וערך המספר
* חילוק ארוך
*שברים*
(חוברת 13 פרק שברים) 
* הכרת השבר
* כתיבת השבר במילים ובמספרים
* שברים על ישר המספרים. 
* השוואת שברים (כולל השלמה לחצי והשלמה לשלם) 
* שברים מעורבים
* חיבור חיבור שברים עם מענים זהים
* כפל שלם בשבר
* שבר חלק משלם
* מציאת השלם לפי שבר 
*גאומטריה:*
• משפחת המרובעים
• שטח והיקף מלבן וריבוע
• שטח והיקף צורות מורכבות

בהצלחה,

 צוות מתמטיקה שכבת ה': מירי,דנה ואורטל🪻`;

const GEOMETRY_QUIZ = `בוקר טוב,

בתאריך 22/12 יתקיים מבדק בגאומטריה. הנושאים למבדק: ישרים מקבילים ומאונכים, זיהוי מצולעים, סוגי משולשים, אלכסון.

המשך יום טוב,
אביבית.`;

const usable = (id: string) => getExamActivity(id) !== undefined;

describe('teacher message', () => {
  it('names only activities the exam really offers', () => {
    expect(conceptActivityIds().filter((id) => !getExamActivity(id))).toEqual([]);
  });

  it('reads the grade the message names', () => {
    expect(detectGrade("לתלמידי שכבת ה'.")).toBe(5);
    expect(detectGrade('מבחן לכיתה ד׳')).toBe(4);
    expect(detectGrade('מבחן בכיתות ג')).toBe(3);
    expect(detectGrade('הכיתה תצא לטיול')).toBeNull();
    expect(detectGrade('בוקר טוב, מבדק בגאומטריה')).toBeNull();
  });

  it('picks activities for the grade 5 summary test', () => {
    const result = analyzeTeacherMessage(GRADE5_TEST, { fallbackGrade: 2, isUsable: usable });
    expect(result.grade).toBe(5);
    expect(result.gradeFromMessage).toBe(true);
    expect(result.activityIds).toEqual(
      expect.arrayContaining([
        'g5ColAdd', 'g5ColSub', 'g5ColMul', 'g5OrderEval', 'g5MulSplit', 'g5WordsTwoStep', 'g5BigPlace', 'g5DivOne',
        'find-the-fraction', 'fraction-number-line', 'g5CompareFractions', 'g5MixedNumbers', 'g5SameDenominator',
        'g6FwCompute', 'g5WordsParts', 'g6WhFromPart', 'geo4Quadrilaterals', 'geo4Area', 'geo4Perimeter',
      ]),
    );
    expect(result.activityIds.length).toBeLessThanOrEqual(20);
    expect(result.unmatched).toEqual(['פעולות במס טבעיים', 'כתיבת השבר במילים ובמספרים']);
    // Greetings and signatures are neither matched nor reported.
    expect(result.matched.map((line) => line.text).join(' ')).not.toContain('בהצלחה');
  });

  it('splits a prose list of topics and uses the chosen grade when the message names none', () => {
    const result = analyzeTeacherMessage(GEOMETRY_QUIZ, { fallbackGrade: 4, isUsable: usable });
    expect(result.gradeFromMessage).toBe(false);
    expect(result.grade).toBe(4);
    expect(result.activityIds).toEqual(['geo4Lines', 'geo4Polygons', 'geo4Triangles', 'geo4Diagonals']);
    expect(result.unmatched).toEqual([]);
  });

  it('skips locked activities and reports a topic that only has locked ones', () => {
    const result = analyzeTeacherMessage('* אלכסונים\n* מרובעים', {
      fallbackGrade: 4,
      isUsable: (id) => id !== 'geo4Diagonals',
      isLocked: (id) => id === 'geo4Diagonals',
    });
    expect(result.activityIds).toEqual(['geo4Quadrilaterals']);
    expect(result.locked).toEqual(['אלכסונים']);
  });

  it('does not misread a word whose first letter looks like a prefix', () => {
    const result = analyzeTeacherMessage('הנושאים למבדק: ממוצע, כתיבה בכתב סתרים.', { fallbackGrade: 5, isUsable: usable });
    expect(result.activityIds).toEqual(['g5Mean']);
    expect(result.unmatched).toEqual(['כתיבה בכתב סתרים']);
  });

  it('tells a pasted message from a search', () => {
    expect(looksLikeMessage('שברים')).toBe(false);
    expect(looksLikeMessage('שברים\nגאומטריה')).toBe(true);
  });
});
