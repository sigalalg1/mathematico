# כיתה ו׳, חלק א (issue #148): מה נבנה ומה דולג

ענף: `feature/grade6-wp-a`. תחום: חשבון בלבד, ללא מספרים מכוונים (ללא ייצוג שלילי), ללא גימטריה. רק רצועת היסודי (primary); רצועת ה-middle והאפליקציה ללא רצועה לא שונו. חבילות חדשות בלבד תחת `src/grade6/<חבילה>/`, בלי עריכת קובץ משותף.

## חלוקת חבילות העבודה (WP) בין חלק א לחלק ב

כבר נבנו ב-dev: WP0 (מעטפת), WP1 חלקית (`fractions`: `grade6FractionQuotient`, `grade6FractionTimesWhole`), WP3 (`fractionOfQuantity`), WP4 (`percent`).

רשימת מה שנשאר, בלי מספרים מכוונים (`grade6SignedIntro` מוחרג מ-WP9), לפי סדר:

| # | חבילה | מה נשאר | מי |
|---|---|---|---|
| 1 | WP1 (שארית) | `grade6FractionDivWhole` | חלק א |
| 2 | WP2 | `grade6FractionTimesFraction`, `grade6FractionDivFraction` | חלק ב |
| 3 | WP5 | `grade6DecimalShift`, `grade6DecimalMultiply` | חלק א |
| 4 | WP6 | `grade6DecimalDivide`, `grade6FractionToDecimal` | חלק ב |
| 5 | WP7 | `grade6DecimalLine`, `grade6Density` | חלק א |
| 6 | WP8 | `grade6Ratio`, `grade6RatioSplit`, `grade6Scale` | חלק ב |
| 7 | WP9 (בלי `SignedIntro`) | `grade6Motion`, `grade6MixedNumbers`, `grade6MultiStep` | חלק א |

חלק א לקח את המקומות האי-זוגיים (1, 3, 5, 7). הפרשנות: WP1 נחשב "נשאר" כי חסר בו `grade6FractionDivWhole`.

## מה נבנה

ארבע חבילות, שמונה נושאים, 31 פעילויות. כל פעילות: תרגול בלבד, שלוש רמות (basic, intermediate, hard), 5/10/20 שאלות, שאלות עם זרע בלבד, תשובה מדויקת (אלפיות שלמות, בלי נקודה צפה), הסבר אחרי תשובה שגויה, בדיוק תשובה נכונה אחת בבחירה, ותשובה מוקלדת נבדקת לפי ערך.

| חבילה (תיקייה) | WP | נושא | פעילויות |
|---|---|---|---|
| `fractionDivWhole` | WP1 | `grade6FractionDivWhole` (`/grade/6/fraction-div-whole`) | `g6DwShare` (קנקן, ציור), `g6DwCompute`, `g6DwHowMany` (שלם חלקי שבר), `g6DwInverse` (כפל שבודק חילוק, גורם חסר, מחלק חסר), `g6DwStory` |
| `decimalOps` | WP5 | `grade6DecimalShift` (`/grade/6/decimal-shift`) | `g6DsMul`, `g6DsDiv`, `g6DsUnits` (המרת יחידות), `g6DsMissing` (גורם חסר) |
| `decimalOps` | WP5 | `grade6DecimalMultiply` (`/grade/6/decimal-multiply`) | `g6DmWhole`, `g6DmDecimals`, `g6DmFamily` (מכפלה ידועה, מיקום הנקודה), `g6DmEstimate` |
| `lineDensity` | WP7 | `grade6DecimalLine` (`/grade/6/decimal-line`) | `g6DlRead`, `g6DlStep`, `g6DlPlace`, `g6DlMatch` (אותה נקודה כשבר או כאחוז) |
| `lineDensity` | WP7 | `grade6Density` (`/grade/6/density`) | `g6DnBetween`, `g6DnCount`, `g6DnMid` |
| `motionNumbers` | WP9 | `grade6Motion` (`/grade/6/motion`) | `g6MoDistance`, `g6MoTime`, `g6MoSpeed`, `g6MoCompare` |
| `motionNumbers` | WP9 | `grade6MixedNumbers` (`/grade/6/mixed-numbers`) | `g6MnOrder`, `g6MnEval`, `g6MnParens`, `g6MnMissing` |
| `motionNumbers` | WP9 | `grade6MultiStep` (`/grade/6/multi-step`) | `g6MsInner` (שאלת ביניים), `g6MsTwoStep`, `g6MsMulti` |

לכל נושא שיעור קצר אחד (שלושה צעדים). תצוגת השאלה משותפת מכיתה ה׳ (שברים לחבילת `fractionDivWhole`, עשרוניים ואחוזים לשלוש האחרות), בלי שינוי בקבצים משותפים ובלי הרחבת טיפוס. ציור הישר משתמש ב-`DecLine` הקיים, והקנקן ב-`Jug` הקיים.

קבצי תרגום חדשים בלבד: `grade6DivWhole.json`, `grade6DecimalOps.json`, `grade6LineDensity.json`, `grade6MotionNumbers.json` (he ו-en, מרחבי שמות `grade6DivWhole`, `grade6DecimalOps`, `grade6LineDensity`, `grade6MotionNumbers`).

## בדיקות

- בכל חבילה `__tests__/registry.test.ts`: מזהים, תרגול בלבד, 5/10/20 ושלוש רמות, זהות מפתחות he/en עם אותם placeholders, תרגום של כל מפתח שמופק משאלה מחוללת, denylist מקוריות (שמות וסצנות מהספרים), ובדיקה שאין עברית בקוד.
- בכל חבילה `__tests__/engines.test.ts`: נאותות על 8 זרעים ושלוש רמות (אפשרויות שונות, בדיוק תשובה נכונה אחת, הסבר, מפתחות במרחב השם), חישוב מחדש בלתי תלוי מתוך מחרוזת השאלה (בלי להשתמש במנתח של האפליקציה, באמצעות מספרים שלמים בלבד), ובדיקות שחזרתיות לפי זרע.
- `e2e/primaryGrade6PartA.spec.ts`: רשימת נושאים, שיעורים, ריצת תרגול עד סיכום, תשובה שגויה מקלידה עם הסבר, אין גלילת עמוד ב-1280x720 (רמה קשה עם הסבר, ורמה קלה) לכל 31 הפעילויות, ואין גלישה לרוחב ב-390px.

## מה דולג, ולמה

- `grade6SignedIntro` (WP9): מספרים מכוונים מחוץ להיקף לפי הוראת הבעלים.
- `grade6MotionRate` (הספק, "קצב ייצור", `g6MoRate` במפה): דולג. שלוש הנוסחאות (דרך, זמן, מהירות) והשוואה כבר מכסות את הרעיון, וקצב ייצור זהה מתמטית.
- `g6MnBelong` (לאיזו קבוצה שייך מספר): דולג, כי האפשרויות היו מילים וצריכות תרגום בצד השאלה, ולא ציור או מספר. הוחלף ב-`g6MnMissing`.
- `g6DnNext` (אפשר או אי אפשר "המספר הבא"): דולג מאותה סיבה, ונאסף ברעיון ב-`g6DnBetween` וב-`g6DnCount`.
- `g6MsPercent` (בעיית אחוזים בשלבים) ו-`g6MsFractions`: אחוזים כבר ב-`percent`, ושברי כמות נכללים ב-`screws` ו-`screws2` בתוך `g6MsTwoStep` ו-`g6MsMulti`.
- `g6DsStory`, `g6DmStory` (סיפורים): המרת יחידות ובעיות מילוליות מכוסות ב-`g6DsUnits` וב-`grade6MultiStep`.
- ישר המספרים של שברים (`fraction-number-line` מכיתה ד׳) לא נבנה מחדש: `g6DlMatch` מציג שבר ואחוז על אותו ישר.
- ציור "מלבן חלוקה" ותצוגות חדשות: לא היה צורך (WP2 הוא חלק ב).
- חילוק ארוך (`g6DdVertical`) שייך ל-WP6, חלק ב.

## מקוריות

כל המספרים, המחירים, הסצנות והנוסחאות מחוללים בקוד. הסצנות (סירופ, צבע, כבל, קרש, סרט, חבל, ברגים, חשמלית, סירה, רכבת, טנדר משלוחים) מקוריות ולא מופיעות בספרים. אין שמות פרטיים. בדיקת ה-denylist הקיימת רצה על כל מחרוזות החבילות.
