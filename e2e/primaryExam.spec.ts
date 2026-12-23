import { expect, test } from './fixtures';

// Same derivation as playwright.config.ts: each build has its own preview port.
const PORT = Number(process.env.PW_PORT ?? 4173);
const LICENSING_URL = `http://127.0.0.1:${Number(process.env.PW_LICENSING_PORT ?? PORT + 10)}`;
const PRIMARY_URL = `http://127.0.0.1:${Number(process.env.PW_PRIMARY_PORT ?? PORT + 20)}`;

test.describe('primary test prep (/exam)', () => {
  test.use({ baseURL: PRIMARY_URL });

  test('topic groups fold and unfold; a folded group keeps its selection and a search shows its matches', async ({ page }) => {
    await page.goto('/exam');
    await page.getByTestId('exam-pick-g1Match').check();
    const group = page.locator('[data-testid^="exam-group-1-"]').first();
    const toggle = group.locator('.cxe-fold');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('exam-pick-g1Match')).toHaveCount(0);
    await expect(page.getByTestId('exam-selected-g1Match')).toBeVisible();
    // One group is folded, so "unfold all" is offered; then "fold all".
    await page.getByTestId('exam-fold-all').click();
    await expect(page.getByTestId('exam-pick-g1Match')).toBeVisible();
    await page.getByTestId('exam-fold-all').click();
    await expect(page.getByTestId('exam-pick-g1Match')).toHaveCount(0);
  });

  test("a teacher's message pasted into the search box picks the matching activities", async ({ page }) => {
    await page.goto('/exam');
    const message = 'בוקר טוב,\n\nבתאריך 22/12 יתקיים מבדק. הנושאים למבדק: סדר פעולות חשבון, חילוק ארוך, ממוצע, כתיבה בכתב סתרים.\n\nאביבית.';
    // A whole message pasted into the search box opens the teacher panel instead of searching.
    await page.locator('#exam-search').evaluate((input, text) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    }, message);
    await expect(page.getByTestId('exam-teacher')).toBeVisible();
    await expect(page.locator('#exam-search')).toHaveValue('');
    await expect(page.getByTestId('exam-teacher-grade')).toContainText('הכיתה שבחרתם');
    await expect(page.getByTestId('exam-teacher-unmatched')).toContainText('כתיבה בכתב סתרים');
    // The grade chosen in the filter (here the first one) decides where a topic is looked for; nothing else is reported as found.
    await page.getByTestId('exam-teacher-close').click();
    await expect(page.getByTestId('exam-teacher')).toHaveCount(0);

    // A fresh page, grade 5 chosen in the filter: the same message is read for grade 5.
    await page.reload();
    await page.getByRole('button', { name: "כיתה ה'", exact: true }).click();
    await page.getByRole('button', { name: "כיתה א'", exact: true }).click();
    await page.getByTestId('exam-teacher-open').click();
    await page.getByTestId('exam-teacher-input').fill(message);
    await page.getByTestId('exam-teacher-run').click();
    await expect(page.getByTestId('exam-teacher-grade')).toContainText("כיתה ה'");
    for (const id of ['g5OrderEval', 'g5DivOne', 'g5Mean']) {
      await expect(page.getByTestId(`exam-selected-${id}`)).toBeVisible();
    }
    await expect(page.getByTestId('exam-selected-count')).toContainText('3 פעילויות');
  });

  test('compose from two grades, remove, run with feedback at the end, per-topic summary, scoreboard, saved list', async ({ page }) => {
    await page.goto('/exam');
    await expect(page.getByRole('heading', { level: 1, name: 'המבדק שלך, בדרך שלך' })).toBeVisible();
    await expect(page.getByTestId('exam-start')).toBeDisabled();

    await page.getByTestId('exam-pick-g1Match').check();
    await page.getByTestId('exam-pick-g1Sequence').check();
    await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
    await page.getByTestId('exam-pick-multiplicationTables').check();
    await page.getByTestId('exam-pick-basketballMonkey').check();
    // Turning a grade off keeps what was chosen in it.
    await page.getByRole('button', { name: "כיתה א'", exact: true }).click();
    await expect(page.getByTestId('exam-selected-g1Match')).toBeVisible();
    await expect(page.getByTestId('exam-selected-count')).toContainText('4 פעילויות');
    await page.getByTestId('exam-remove-g1Sequence').click();
    await expect(page.getByTestId('exam-selected-count')).toContainText('3 פעילויות');

    await page.getByTestId('exam-options-toggle').click();

    await page.getByRole('group', { name: 'מספר שאלות' }).getByRole('button', { name: '5', exact: true }).click();
    await expect(page.getByTestId('exam-split')).toContainText('שאלה אחת מכל פעילות');
    await page.getByTestId('exam-save').click();
    await expect(page.getByTestId('exam-message')).toContainText('נשמרה');
    await page.getByTestId('exam-start').click();

    await expect(page.getByTestId('exam-mode')).toContainText('משוב בסיום המבדק');
    for (let i = 0; i < 5; i += 1) {
      await expect(page.getByTestId('exam-progress')).toHaveText(`${i + 1}/5`);
      if (i === 2) {
        await page.getByTestId('exam-skip').click();
        continue;
      }
      await page.locator('[data-testid="exam-question"] button:not(.cxe-skip)').first().click();
      // Deferred: no verdict, no marks, no "next" step.
      await expect(page.getByTestId('exam-next')).toHaveCount(0);
      await expect(page.locator('.tr-option-correct, .tr-option-wrong, .g1-option-correct, .g1-option-wrong')).toHaveCount(0);
    }
    await expect(page.getByTestId('exam-summary')).toBeVisible();
    await expect(page.getByTestId('exam-total')).toContainText('ענית על 4 שאלות');
    await expect(page.getByTestId('exam-skipped-total')).toContainText('דילגת על 1');
    await expect(page.getByTestId('exam-recorded')).toContainText('נשמרו בהתקדמות');

    await page.goto('/activity');
    await expect(page.locator('body')).toContainText('4');
    const sessions = await page.evaluate(() => JSON.parse(localStorage.getItem('mathematico-guest-activity') ?? '[]') as { questionsCount: number }[]);
    expect(sessions.reduce((sum, s) => sum + s.questionsCount, 0)).toBe(4);

    // The saved list comes back on the next visit.
    await page.goto('/exam');
    await expect(page.getByTestId('exam-selected-count')).toContainText('3 פעילויות');
    await expect(page.getByTestId('exam-selected-g1Match')).toBeVisible();
  });

  test('grade 3 is selectable: pick an activity, start an exam and answer it', async ({ page }) => {
    await page.goto('/exam');
    const pill = page.getByRole('button', { name: "כיתה ג'", exact: true });
    await expect(pill).toBeEnabled();
    await pill.click();
    await page.getByRole('button', { name: "כיתה א'", exact: true }).click();
    const group = page.locator('[data-testid^="exam-group-3-"]').first();
    await expect(group).toBeVisible();
    await group.locator('input[type="checkbox"]:not([disabled])').first().check();
    await page.getByTestId('exam-options-toggle').click();
    await page.getByRole('group', { name: 'מספר שאלות' }).getByRole('button', { name: '5', exact: true }).click();
    await page.getByTestId('exam-start').click();
    for (let i = 0; i < 5; i += 1) {
      await expect(page.getByTestId('exam-progress')).toHaveText(`${i + 1}/5`);
      const entry = page.locator('#g3-entry-input');
      if (await entry.count()) {
        await entry.fill('1');
        await page.getByTestId('g3-entry-submit').click();
      } else {
        await page.locator('[data-testid="exam-question"] button:not(.cxe-skip)').first().click();
      }
    }
    await expect(page.getByTestId('exam-summary')).toBeVisible();
    await expect(page.getByTestId('exam-total')).toContainText('ענית על 5 שאלות');
  });

  test('leaving mid-exam asks first and explains the progress is lost', async ({ page }) => {
    await page.goto('/exam');
    await page.getByTestId('exam-pick-g1Match').check();
    await page.getByTestId('exam-start').click();
    await page.getByTestId('exam-leave').click();
    await expect(page.getByRole('dialog')).toContainText('לא יישמרו');
    await page.getByTestId('exam-leave-stay').click();
    await expect(page.getByTestId('exam-run')).toBeVisible();
    await page.getByTestId('exam-leave').click();
    await page.getByTestId('exam-leave-confirm').click();
    await expect(page.getByTestId('exam-composer')).toBeVisible();
  });

  test.describe('phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('composer and exam fit the screen without sideways scrolling', async ({ page }) => {
      await page.goto('/exam');
      await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
      await page.getByRole('button', { name: "כיתה א'", exact: true }).click();
      await page.getByTestId('exam-pick-multiplicationTables').check();
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(await overflow()).toBe(false);
      await page.getByTestId('exam-start').click();
      await expect(page.getByTestId('exam-run')).toBeVisible();
      expect(await overflow()).toBe(false);
    });
  });
});

test.describe('exam under licensing (flag on, guest)', () => {
  test.use({ baseURL: LICENSING_URL });

  test('a locked activity shows the lock badge, cannot be picked, and the page explains why', async ({ page }) => {
    await page.goto('/exam');
    await page.getByRole('button', { name: "כיתה ד'", exact: true }).click();
    const group = page.getByTestId('exam-group-4-geometry4');
    const locked = group.locator('label.is-locked').first();
    await expect(locked.getByTestId('lock-badge')).toBeVisible();
    await expect(locked.getByRole('checkbox')).toBeDisabled();
    await expect(page.getByTestId('exam-lock-note')).toContainText('הגרסה המלאה');
    // A free activity of the same topic can still be picked.
    const free = group.locator('label:not(.is-locked)').first();
    await free.getByRole('checkbox').check();
    await expect(page.getByTestId('exam-selected-count')).toContainText('פעילות אחת');
    await expect(page.getByTestId('exam-start')).toBeEnabled();
  });
});
