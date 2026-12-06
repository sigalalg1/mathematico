import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { SignedLessonPage } from '../SignedLessonPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';

const handle = () => screen.getByTestId('number-line-handle');
const readout = () => screen.getByTestId('lesson-readout');
const press = (key: string) => fireEvent.keyDown(handle(), { key });

describe('Signed Numbers lessons', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  describe('absolute value', () => {
    it('states the core idea and starts with a movable point', async () => {
      await useLanguage('en');
      renderWithProviders(<SignedLessonPage mode="absolute" />);
      expect(screen.getByText('The absolute value of a number is its distance from zero on the number line.')).toBeInTheDocument();
      expect(handle()).toHaveAttribute('aria-valuenow', '7');
      expect(handle()).toHaveAttribute('aria-valuetext', '2');
    });

    it('shows |x| = distance, updates live, and never shows a negative result', async () => {
      await useLanguage('en');
      renderWithProviders(<SignedLessonPage mode="absolute" />);
      // Walk the point from -5 to +5; the absolute value is never below zero.
      press('Home');
      for (let step = 0; step <= 10; step += 1) {
        const { textContent } = readout();
        const results = [...(textContent ?? '').matchAll(/=\s*(-?\d+(?:\.\d+)?)/g)].map((match) => Number(match[1]));
        expect(results.length).toBeGreaterThan(0);
        for (const result of results) expect(result).toBeGreaterThanOrEqual(0);
        press('ArrowRight');
      }
    });

    it('shows that opposite numbers have equal absolute values, and the special case of zero', async () => {
      await useLanguage('en');
      renderWithProviders(<SignedLessonPage mode="absolute" />);
      press('Home'); // -5
      expect(readout()).toHaveTextContent('|-5| = 5');
      expect(readout()).toHaveTextContent('|5| = 5');
      press('End'); // +5
      expect(readout()).toHaveTextContent('|5| = 5');
      expect(readout()).toHaveTextContent('|-5| = 5');
      for (let index = 0; index < 5; index += 1) press('ArrowLeft');
      expect(readout()).toHaveTextContent('|0| = 0');
      expect(readout()).toHaveTextContent('distance from zero is 0');
    });

    it('ticks off a goal when the student reaches it', async () => {
      await useLanguage('en');
      renderWithProviders(<SignedLessonPage mode="absolute" />);
      const goals = screen.getAllByRole('listitem').filter((node) => node.classList.contains('lesson-goal'));
      expect(goals.every((goal) => goal.getAttribute('data-done') === 'false')).toBe(true);
      press('Home');
      for (let index = 0; index < 1; index += 1) press('ArrowRight'); // -4
      expect(goals[0]).toHaveAttribute('data-done', 'true');
      expect(goals[1]).toHaveAttribute('data-done', 'false');
    });
  });

  describe('opposite numbers', () => {
    it('draws the opposite symmetrically on the other side and shows equal absolute values', async () => {
      await useLanguage('en');
      renderWithProviders(<SignedLessonPage mode="opposite" />);
      press('Home'); // -5
      expect(readout()).toHaveTextContent('-5 ↔ 5');
      expect(readout()).toHaveTextContent('|-5| = |5| = 5');
      expect(document.querySelector('.number-line-symmetry')).not.toBeNull();
      expect(document.querySelector('.number-line-marker-result')).not.toBeNull();
    });

    it('says zero is its own opposite and draws no second point', async () => {
      await useLanguage('en');
      renderWithProviders(<SignedLessonPage mode="opposite" />);
      press('Home');
      for (let index = 0; index < 5; index += 1) press('ArrowRight');
      expect(readout()).toHaveTextContent('0 ↔ 0');
      expect(readout()).toHaveTextContent('Zero is its own opposite');
      expect(document.querySelector('.number-line-marker-result')).toBeNull();
    });
  });

  describe('number line', () => {
    it('keeps the line left-to-right and shows greater values to the right', async () => {
      await useLanguage('en');
      renderWithProviders(<SignedLessonPage mode="numberLine" />);
      expect(document.querySelector('.number-line')).toHaveAttribute('dir', 'ltr');
      press('End');
      expect(readout()).toHaveTextContent('5 > -3');
      press('Home');
      expect(readout()).toHaveTextContent('-5 < -3');
    });

    it('lets the student change the scale: the same picture, a different value per step', async () => {
      await useLanguage('en');
      renderWithProviders(<SignedLessonPage mode="numberLine" />);
      press('End');
      expect(handle()).toHaveAttribute('aria-valuetext', '5');
      fireEvent.click(screen.getByTestId('lesson-scale-0.5'));
      expect(handle()).toHaveAttribute('aria-valuetext', '2.5');
      fireEvent.click(screen.getByTestId('lesson-scale-5'));
      expect(handle()).toHaveAttribute('aria-valuetext', '25');
      // 5 steps from zero is not "5" on this line.
      expect(readout()).toHaveTextContent('25');
    });
  });

  it('lets a student skip straight to practice from every lesson', async () => {
    await useLanguage('en');
    for (const [mode, href] of [
      ['numberLine', '/grade/7/signed-numbers/number-line-skills'],
      ['absolute', '/grade/7/signed-numbers/distance-from-zero'],
      ['opposite', '/grade/7/signed-numbers/opposite-numbers'],
    ] as const) {
      const { unmount } = renderWithProviders(<SignedLessonPage mode={mode} />);
      expect(screen.getByTestId('lesson-to-practice')).toHaveAttribute('href', href);
      unmount();
    }
  });

  it.each(['absolute', 'opposite', 'numberLine'] as const)('renders %s in Hebrew with LTR maths and no raw keys', async (mode) => {
    await useLanguage('he');
    const { container } = renderWithProviders(<SignedLessonPage mode={mode} />);
    expect(container.textContent).not.toMatch(/signedFoundation\./);
    for (const node of container.querySelectorAll('.math-text')) expect(node).toHaveAttribute('dir', 'ltr');
    expect(document.querySelector('.number-line')).toHaveAttribute('dir', 'ltr');
    expect(within(container).getByTestId('signed-lesson')).toBeInTheDocument();
  });

  it('wraps interpolated numbers in a left-to-right isolate inside Hebrew sentences', async () => {
    await useLanguage('he');
    renderWithProviders(<SignedLessonPage mode="absolute" />);
    press('Home');
    expect(readout().textContent).toContain('⁦5⁩');
  });
});
