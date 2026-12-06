import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { SignedOpsLessonPage } from '../../../../pages/SignedOpsLessonPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../../../test/testUtils';

const next = () => fireEvent.click(screen.getByTestId('lesson-next'));
const term = (index: number) => screen.getByTestId(`nl-term-${index}`);
const pick = (sign: 'plus' | 'minus') => fireEvent.click(screen.getByTestId(`nl-pick-${sign}`));

describe('Abbreviated-notation lesson', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  it('is a six-step lesson that states the two-signs idea', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="notation" />);
    expect(screen.getByText(/sign in front of the brackets, which is the operation/i)).toBeInTheDocument();
    expect(screen.getAllByTestId(/^lesson-dot-/)).toHaveLength(6);
  });

  it('marks the operation sign and the number sign separately when a term is tapped', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="notation" />);
    expect(document.querySelectorAll('.is-marked')).toHaveLength(0);
    fireEvent.click(term(1)); // -(-3)
    const opSign = term(1).querySelector('[data-testid="nl-op-sign"]')!;
    const numSign = term(1).querySelector('[data-testid="nl-num-sign"]')!;
    expect(opSign).toHaveClass('is-marked');
    expect(numSign).toHaveClass('is-marked');
    expect(opSign.className).not.toBe(numSign.className);
    expect(screen.getByTestId('nl-explain')).toHaveTextContent(/In front: subtracting\. Inside the brackets: a negative number\./);
    // the first term has no operation sign at all
    fireEvent.click(term(0));
    expect(term(0).querySelector('[data-testid="nl-op-sign"]')).toBeNull();
    expect(screen.getByTestId('nl-explain')).toHaveTextContent(/no operation sign/);
  });

  it('shows subtraction as adding the opposite before the brackets go away', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="notation" />);
    next();
    const forms = () => screen.getByTestId('nl-opp-forms');
    expect(forms().textContent).toContain('-(-3)');
    fireEvent.click(screen.getByTestId('nl-opp-next'));
    expect(forms().textContent).toContain('+(+3)');
    expect(forms().textContent).toMatch(/subtraction becomes adding the opposite/);
    fireEvent.click(screen.getByTestId('nl-opp-next'));
    expect(forms().textContent).toContain('+3');
    // an addition needs no change of operation
    fireEvent.click(screen.getByTestId('nl-opp-ex-2'));
    fireEvent.click(screen.getByTestId('nl-opp-next'));
    expect(forms().textContent).toMatch(/already an addition/);
    expect(screen.getByText(/no "two minuses" rule/i)).toBeInTheDocument();
  });

  it('walks the guided rewrites with fading hints, replacing each term only when its sign is right', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="notation" />);
    next();
    next();
    // Guided, full hint: (-7)-(-3)+(+5)-(+2)
    expect(screen.getByTestId('lesson-step-guidedFull')).toBeInTheDocument();
    expect(screen.getByTestId('nl-written').textContent).toBe('(-7)-(-3)+(+5)-(+2)');
    fireEvent.click(term(1));
    expect(screen.getByTestId('nl-hint')).toHaveTextContent(/adding the opposite number, 3/);
    pick('minus'); // wrong: subtracting a negative is adding its opposite
    expect(screen.getByTestId('nl-feedback')).toHaveClass('is-wrong');
    expect(screen.getByTestId('nl-written').textContent).toBe('(-7)-(-3)+(+5)-(+2)');
    pick('plus');
    expect(screen.getByTestId('nl-feedback')).toHaveClass('is-right');
    // only that term was replaced
    expect(screen.getByTestId('nl-written').textContent).toBe('(-7)+3+(+5)-(+2)');
    fireEvent.click(term(0));
    expect(screen.getByTestId('nl-hint')).toHaveTextContent(/first term/i);
    pick('minus');
    fireEvent.click(term(2));
    pick('plus');
    fireEvent.click(term(3));
    pick('minus');
    expect(screen.getByTestId('nl-written').textContent).toBe('-7+3+5-2');
    expect(screen.getByTestId('nl-done')).toHaveTextContent(/not calculated anything yet/i);

    // Partial hint: only the marked signs, no worked help
    next();
    expect(screen.getByTestId('lesson-step-guidedPartial')).toBeInTheDocument();
    fireEvent.click(term(1));
    expect(screen.getByTestId('nl-hint')).toHaveTextContent(/signs are marked/i);
    expect(term(1).querySelector('[data-testid="nl-op-sign"]')).toHaveClass('is-marked');
    pick('minus'); // (+4)+(-6)... term 1 is +(-6): right answer is minus
    expect(screen.getByTestId('nl-feedback')).toHaveClass('is-right');

    // No hint at all
    next();
    expect(screen.getByTestId('lesson-step-alone')).toBeInTheDocument();
    fireEvent.click(term(1)); // -(-8)
    expect(screen.queryByTestId('nl-hint')).toBeNull();
    pick('minus');
    expect(screen.getByTestId('nl-feedback')).toHaveClass('is-wrong');
    pick('plus');
    expect(screen.getByTestId('nl-feedback')).toHaveClass('is-right');
  });

  it('names the mistake: only the sign in front, only the sign inside, or the first term', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="notation" />);
    next();
    next();
    fireEvent.click(term(2)); // +(+5): correct plus, wrong minus uses neither sign
    pick('minus');
    expect(screen.getByTestId('nl-feedback')).toHaveTextContent(/Not quite|You used/);
    fireEvent.click(term(0)); // (-7)
    pick('plus');
    expect(screen.getByTestId('nl-feedback')).toHaveTextContent(/first term has no operation sign/i);
    next();
    next();
    fireEvent.click(term(3)); // +(+... in the independent example the last term is -(+4): picking plus uses the operand sign only
    pick('plus');
    expect(screen.getByTestId('nl-feedback')).toHaveTextContent(/only the sign inside/i);
  });

  it('keeps rewriting and evaluating apart, then leads to practice', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="notation" />);
    for (let step = 0; step < 5; step += 1) next();
    expect(screen.getByTestId('lesson-step-evaluate')).toBeInTheDocument();
    expect(screen.getByTestId('nl-abbr').textContent).toBe('(-7)-(-3)+(+5)-(+2) → -7+3+5-2');
    expect(screen.getByText(/does not prove the rewriting is right/i)).toBeInTheDocument();
    const entry = screen.getByTestId('nl-eval-input');
    fireEvent.change(entry, { target: { value: '1' } });
    fireEvent.click(screen.getByTestId('nl-eval-check'));
    expect(screen.getByTestId('nl-eval-feedback')).toHaveClass('is-wrong');
    fireEvent.change(entry, { target: { value: '-1' } });
    fireEvent.click(screen.getByTestId('nl-eval-check'));
    expect(screen.getByTestId('nl-eval-feedback')).toHaveClass('is-right');
    expect(screen.getByTestId('lesson-to-practice')).toBeInTheDocument();
  });

  it('shows no raw key in Hebrew and keeps the maths left-to-right', async () => {
    await useLanguage('he');
    renderWithProviders(<SignedOpsLessonPage mode="notation" />);
    for (let step = 0; step < 6; step += 1) {
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      for (const row of document.querySelectorAll('.nl-row')) expect(row).toHaveAttribute('dir', 'ltr');
      if (step < 5) next();
    }
  });
});
