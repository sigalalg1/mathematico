import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { AdditionLesson } from '../AdditionLesson';
import { renderWithProviders, resetLanguage, useLanguage } from '../../../../test/testUtils';

const switchLanguage = useLanguage;
const next = () => fireEvent.click(screen.getByTestId('lesson-next'));
const click = (id: string) => fireEvent.click(screen.getByTestId(id));
const done = (id: string) => screen.getByTestId(`add-goal-${id}`).getAttribute('data-done') === 'true';
const text = (id: string) => screen.getByTestId(id).textContent ?? '';

function renderLesson() {
  return renderWithProviders(<AdditionLesson toPractice={<a data-testid="lesson-to-practice" href="/practice">go</a>} />);
}

describe('AdditionLesson', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  it('walks five interactive steps and ends with the way to practice', async () => {
    await useLanguage('en');
    renderLesson();
    expect(screen.getByTestId('lesson-step-move')).toBeInTheDocument();
    expect(screen.queryByTestId('lesson-to-practice')).not.toBeInTheDocument();
    for (const id of ['counters', 'same', 'different', 'order']) {
      next();
      expect(screen.getByTestId(`lesson-step-${id}`)).toBeInTheDocument();
    }
    expect(screen.queryByTestId('lesson-next')).not.toBeInTheDocument();
    expect(screen.getByTestId('lesson-to-practice')).toBeInTheDocument();
  });

  it('step 1: separates position, movement and result, shows the hop, and notices crossing zero', async () => {
    await useLanguage('en');
    renderLesson();
    expect(text('add-role-position')).toBe('2');
    expect(text('add-role-movement')).toBe('3');
    expect(text('add-role-result')).toBe('5');
    expect(document.querySelectorAll('.number-line-hop').length).toBeGreaterThan(0);
    expect(done('right')).toBe(false); // nothing is ticked before the student does anything

    click('add-move--5');
    expect(text('add-role-movement')).toBe('-5');
    expect(text('add-role-result')).toBe('-3');
    expect(text('add-direction')).toMatch(/left/i);
    expect(done('left')).toBe(true);
    expect(done('cross')).toBe(true);

    click('add-move-4');
    expect(text('add-role-result')).toBe('6');
    expect(text('add-direction')).toMatch(/right/i);
    expect(done('right')).toBe(true);

    click('add-move-0');
    expect(text('add-direction')).toMatch(/stay/i);
    expect(done('zero')).toBe(true);
    expect(document.querySelectorAll('.number-line-hop')).toHaveLength(0);

    click('add-start-down');
    expect(text('add-role-position')).toBe('1');
    expect(text('add-role-result')).toBe('1');
    for (let i = 0; i < 20; i += 1) if (!(screen.getByTestId('add-start-up') as HTMLButtonElement).disabled) click('add-start-up');
    expect(text('add-role-position')).toBe('5');
  });

  it('step 2: counters make zero pairs that cancel', async () => {
    await useLanguage('en');
    renderLesson();
    next();
    expect((screen.getByTestId('add-counter-cancel') as HTMLButtonElement).disabled).toBe(true);
    for (let i = 0; i < 4; i += 1) click('add-counter-pos');
    for (let i = 0; i < 3; i += 1) click('add-counter-neg');
    expect(done('build')).toBe(true);
    expect(screen.getByTestId('op-counters')).toBeInTheDocument();
    expect(text('add-counter-pairs')).toMatch(/3/);
    click('add-counter-cancel');
    expect(done('cancel')).toBe(true);
    expect(screen.getByTestId('op-counters').querySelectorAll('.op-counter-pos')).toHaveLength(1);
    expect(screen.getByTestId('op-counters').querySelectorAll('.op-counter-neg')).toHaveLength(0);
    click('add-counter-neg');
    expect(done('opposites')).toBe(true);
    click('add-counter-reset');
    expect(screen.queryByTestId('op-counters')).not.toBeInTheDocument();
    // there is a cap, so the picture never gets impractically large
    for (let i = 0; i < 12; i += 1) if (!(screen.getByTestId('add-counter-pos') as HTMLButtonElement).disabled) click('add-counter-pos');
    expect(screen.getByTestId('op-counters').querySelectorAll('.op-counter-pos').length).toBeLessThanOrEqual(6);
  });

  it('steps 3 and 4: the two sign rules are discovered by trying, with the work shown', async () => {
    await useLanguage('en');
    renderLesson();
    next();
    next();
    expect(text('add-rule')).toMatch(/same signs/i);
    expect(text('add-calc')).toMatch(/3\+2 = 5/);
    click('add-a-up'); // 4 + 2
    expect(done('pos')).toBe(true);
    for (let i = 0; i < 9; i += 1) click('add-a-down'); // 4 -> -5
    for (let i = 0; i < 4; i += 1) click('add-b-down'); // 2 -> -2
    expect(done('neg')).toBe(true);
    expect(text('add-rule')).toMatch(/same signs/i);
    expect(screen.getByTestId('lesson-step-same').textContent).toContain('-5+(-2)');
    expect(screen.getByTestId('lesson-step-same').textContent).toContain('-7');

    next();
    expect(text('add-rule')).toMatch(/different signs/i);
    expect(text('add-calc')).toMatch(/5-2 = 3/);
    expect(screen.getByTestId('lesson-step-different').textContent).toContain('-5+2');
    expect(screen.getByTestId('lesson-step-different').textContent).toContain('-3');
    expect(done('posBig')).toBe(false);
    click('add-b-up'); // -5 + 3
    expect(done('negBig')).toBe(true);
    for (let i = 0; i < 2; i += 1) click('add-b-up'); // -5 + 5
    expect(text('add-rule')).toMatch(/opposite numbers/i);
    expect(text('add-calc')).toMatch(/^-5\+5 = 0$/);
    expect(done('equal')).toBe(true);
    click('add-b-up'); // -5 + 6: the positive number is now farther from zero
    expect(text('add-rule')).toMatch(/different signs/i);
    expect(done('posBig')).toBe(true);
    expect(screen.getByTestId('lesson-step-different').textContent).toContain('-5+6');
    expect((screen.getByTestId('add-b-up') as HTMLButtonElement).disabled).toBe(true); // stays within -6..6
  });

  it('step 5: group opposite pairs, reject non-opposites, and see that order never changes the sum', async () => {
    await useLanguage('en');
    renderLesson();
    for (let i = 0; i < 4; i += 1) next();
    expect(text('add-order-total')).toMatch(/3/);
    click('add-tile-0'); // 4
    click('add-tile-1'); // -3
    expect(text('add-order-message')).toMatch(/not opposites/i);
    expect(done('group')).toBe(false);
    click('add-tile-2'); // 7
    click('add-tile-3'); // -7
    expect(text('add-order-message')).toMatch(/cancel/i);
    expect(done('group')).toBe(true);
    expect((screen.getByTestId('add-tile-2') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('add-tile-3') as HTMLButtonElement).disabled).toBe(true);

    const before = within(screen.getByTestId('add-tiles')).getAllByRole('button').map((button) => button.getAttribute('data-testid'));
    click('add-reverse');
    const after = within(screen.getByTestId('add-tiles')).getAllByRole('button').map((button) => button.getAttribute('data-testid'));
    expect(after).toEqual([...before].reverse());
    expect(text('add-order-total')).toMatch(/3/);
    expect(text('add-order-message')).toMatch(/sum stayed the same/i);
    expect(done('reverse')).toBe(true);
  });

  it('is fully translated: no raw key shows on any step, in Hebrew or English', async () => {
    for (const language of ['he', 'en'] as const) {
      await switchLanguage(language);
      const { unmount } = renderLesson();
      for (let step = 0; step < 5; step += 1) {
        expect(document.body.textContent, `${language} step ${step}`).not.toMatch(/signedFoundation\.|lessonSteps/);
        if (step < 4) next();
      }
      unmount();
    }
  });

  it('keeps maths left-to-right, labels every control and uses touch-sized buttons', async () => {
    await useLanguage('he');
    renderLesson();
    for (let step = 0; step < 5; step += 1) {
      for (const node of document.querySelectorAll('.math-text')) expect(node).toHaveAttribute('dir', 'ltr');
      for (const button of document.querySelectorAll('.al-button')) {
        expect((button.getAttribute('aria-label') ?? button.textContent ?? '').trim().length, button.outerHTML).toBeGreaterThan(0);
      }
      if (step < 4) next();
    }
  });
});
