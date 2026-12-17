import { describe, expect, it } from 'vitest';

/**
 * The Hebrew Grade 7 copy follows the textbook's words (see docs/grade7-terminology-alignment.md). This fails when a
 * term the book does not use comes back into a Hebrew fragment. A genuine exception goes into ALLOWED with the reason.
 */
const fragments = import.meta.glob('../locales/he/fragments/*.json', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;

interface Rule {
  /** What the book says instead. */
  use: string;
  pattern: RegExp;
  /** Only these fragment files are checked (default: all). */
  only?: RegExp;
}

const RULES: Rule[] = [
  { pattern: /קואורדינט/, use: 'שיעורי הנקודה / שיעור ה-x / זוג סדור' },
  { pattern: /אסימון/, use: 'מטבעות (blue +1, red -1)', only: /^(?!.*myFox)/ }, // the fox shop's currency is called אסימונים
  { pattern: /שקולים|שקולה|ביטוי שקול|כללים שקולים/, use: 'ביטויים שווים / שווי ערך' },
  { pattern: /לא מוגדר|לא מוגדרת|לא מוגדרים|לא מוגדרות|שאינו מוגדר/, use: 'ביטוי חסר משמעות (division by zero)' },
  { pattern: /כתיבה מקוצרת|הכתיבה המקוצרת|הביטוי המקוצר/, use: 'כותבים אחרת / השמטת סוגריים' },
  { pattern: /שבר שאינו תקין/, use: 'שבר מדומה' },
  { pattern: /מנוגדת|פאות מנוגדות/, use: 'פאות נגדיות', only: /cuboidUnit/ },
  { pattern: /קדקוד/, use: 'קודקוד' },
  { pattern: /מידות/, use: 'ממדים (cuboid)', only: /cuboidUnit/ },
  { pattern: /תבנית|תבניות/, use: 'פריסה (net)', only: /cuboidUnit/ },
  { pattern: /שנתה/, use: 'שנת' },
  { pattern: /∠/, use: '∡' },
  { pattern: /מד זווית|מד הזווית/, use: 'מד-זווית' },
  { pattern: /חוצה זווית|חוצי זווית/, use: 'חוצה-זווית' },
  { pattern: /שווה צלעות|שווי צלעות|שווה שוקיים|שווי שוקיים|ישר זווית|קהה זווית/, use: 'hyphenated: שווה-צלעות, ישר-זווית ...', only: /(triUnit|transUnit|areaUnit|angleUnit|cuboidUnit)/ },
];

/** `file:rule-index` pairs that are deliberate. None today. */
const ALLOWED = new Set<string>([]);

describe('Hebrew fragments use the textbook terminology', () => {
  const files = Object.entries(fragments);

  it('finds the fragment files', () => {
    expect(files.length).toBeGreaterThan(20);
  });

  RULES.forEach((rule, index) => {
    it(`does not use ${rule.pattern} (the book says ${rule.use})`, () => {
      const hits: string[] = [];
      for (const [path, raw] of files) {
        if (rule.only && !rule.only.test(path)) continue;
        if (ALLOWED.has(`${path.split('/').pop()}:${index}`)) continue;
        raw.split('\n').forEach((line, at) => {
          if (rule.pattern.test(line)) hits.push(`${path.split('/').pop()}:${at + 1}`);
        });
      }
      expect(hits).toEqual([]);
    });
  });
});
