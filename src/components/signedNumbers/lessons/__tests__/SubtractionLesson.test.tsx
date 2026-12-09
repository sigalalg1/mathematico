import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { SubtractionLesson } from '../SubtractionLesson';
import { renderWithProviders, resetLanguage, useLanguage } from '../../../../test/testUtils';

const next = () => fireEvent.click(screen.getByTestId('lesson-next'));
const mount = () => renderWithProviders(<SubtractionLesson toPractice={<a data-testid="lesson-to-practice" href="/p">go</a>} />);

describe('Subtraction lesson', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  it('has five steps and offers the practice link only at the end', async () => {
    await useLanguage('en');
    mount();
    expect(screen.getAllByTestId(/^lesson-dot-/)).toHaveLength(5);
    expect(screen.queryByTestId('lesson-to-practice')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('lesson-dot-4'));
    expect(screen.getByTestId('lesson-to-practice')).toBeInTheDocument();
  });

  it('step 1: moving B changes the difference A - B and its direction, and distance is never negative', async () => {
    await useLanguage('en');
    mount();
    expect(screen.getByTestId('sl-direction')).toHaveTextContent('move left');
    expect(screen.getByTestId('sl-difference')).toHaveTextContent('A-B = 2-3 = -1');
    fireEvent.click(screen.getByTestId('sl-b-down')); // B = 2
    expect(screen.getByTestId('sl-direction')).toHaveTextContent('same place');
    fireEvent.click(screen.getByTestId('sl-b-down')); // B = 1
    fireEvent.click(screen.getByTestId('sl-b-down')); // B = 0
    expect(screen.getByTestId('sl-direction')).toHaveTextContent('move right');
    for (let i = 0; i < 6; i += 1) fireEvent.click(screen.getByTestId('sl-b-down'));
    expect(screen.getByTestId('sl-b-down')).toBeDisabled();
    expect(screen.getByTestId('sl-difference')).toHaveTextContent('A-B = 2-(-4) = 6');
    expect(screen.getByTestId('sl-difference')).toHaveTextContent(/distance between A and B is \W?6/);
  });

  it('step 2: changing only one of operation / number changes the value; changing both keeps it', async () => {
    await useLanguage('en');
    mount();
    next();
    expect(screen.getByTestId('sl-verdict')).toHaveTextContent('same as the original');
    expect(screen.getByTestId('sl-rewrite-expr')).toHaveTextContent('5−3= 2');
    fireEvent.click(screen.getByTestId('sl-flip-op'));
    expect(screen.getByTestId('sl-verdict')).toHaveTextContent('value changed');
    expect(screen.getByTestId('sl-rewrite-expr')).toHaveTextContent('5+3= 8');
    fireEvent.click(screen.getByTestId('sl-flip-num'));
    expect(screen.getByTestId('sl-verdict')).toHaveTextContent('same as the original');
    expect(screen.getByTestId('sl-rewrite-expr')).toHaveTextContent('5+(-3)= 2');
    // a negative number being subtracted: 5 - (-3) = 5 + 3
    fireEvent.click(screen.getByTestId('sl-example-1'));
    expect(screen.getByTestId('sl-rewrite-expr')).toHaveTextContent('5−(-3)= 8');
    fireEvent.click(screen.getByTestId('sl-flip-op'));
    fireEvent.click(screen.getByTestId('sl-flip-num'));
    expect(screen.getByTestId('sl-rewrite-expr')).toHaveTextContent('5+3= 8');
    expect(screen.getByTestId('sl-verdict')).toHaveTextContent('same as the original');
  });

  it('step 3: subtracting a negative moves right, subtracting a positive moves left', async () => {
    await useLanguage('en');
    mount();
    next();
    next();
    expect(screen.queryByTestId('sl-negative-both')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('sl-subtract-neg3'));
    expect(screen.getByTestId('sl-negative')).toHaveTextContent('1-(-3) = 1+3 = 4');
    expect(screen.getByTestId('sl-negative-direction')).toHaveTextContent('moves the point right');
    fireEvent.click(screen.getByTestId('sl-subtract-pos3'));
    expect(screen.getByTestId('sl-negative')).toHaveTextContent('1-3 = 1+(-3) = -2');
    expect(screen.getByTestId('sl-negative-direction')).toHaveTextContent('moves the point left');
    expect(screen.getByTestId('sl-negative-both')).toBeInTheDocument();
  });

  it('step 4: counters need zero pairs before negatives can be taken away', async () => {
    await useLanguage('en');
    mount();
    next();
    next();
    next();
    expect(screen.getByTestId('sl-take-negative')).toBeDisabled();
    for (let i = 0; i < 3; i += 1) {
      fireEvent.click(screen.getByTestId('sl-add-pair'));
      // a zero pair never changes the value
      expect(screen.getByTestId('sl-counters-status')).toHaveTextContent(/show \W?2\W?\./);
    }
    expect(screen.getByTestId('op-counters')).toHaveAttribute('aria-label', '5 blue (positive) counters and 3 red (negative) counters');
    for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getByTestId('sl-take-negative'));
    expect(screen.getByTestId('sl-counters-status')).toHaveTextContent(/show \W?5\W?\./);
    expect(screen.getByTestId('sl-counters-done')).toHaveTextContent('2 - (-3) = 5');
    expect(screen.getByTestId('sl-add-pair')).toBeDisabled();
    fireEvent.click(screen.getByTestId('sl-reset-counters'));
    expect(screen.queryByTestId('sl-counters-done')).not.toBeInTheDocument();
    expect(screen.getByTestId('op-counters')).toHaveAttribute('aria-label', '2 blue (positive) counters and 0 red (negative) counters');
  });

  it('step 5: swapping or regrouping changes the result', async () => {
    await useLanguage('en');
    mount();
    for (let i = 0; i < 4; i += 1) next();
    expect(screen.getByTestId('sl-order')).toHaveTextContent('5-3 = 2');
    expect(screen.getByTestId('sl-order')).toHaveTextContent('(8-5)-2 = 1');
    fireEvent.click(screen.getByTestId('sl-swap'));
    expect(screen.getByTestId('sl-order')).toHaveTextContent('3-5 = -2');
    expect(screen.getByTestId('sl-order-verdict')).toHaveTextContent('not commutative');
    fireEvent.click(screen.getByTestId('sl-regroup'));
    expect(screen.getByTestId('sl-order')).toHaveTextContent('8-(5-2) = 5');
    fireEvent.click(screen.getByTestId('sl-swap'));
    fireEvent.click(screen.getByTestId('sl-regroup'));
    expect(screen.getByTestId('sl-order-verdict')).toHaveTextContent('Back to the original');
  });

  it('works in Hebrew without raw keys and keeps the maths left-to-right', async () => {
    await useLanguage('he');
    mount();
    for (let step = 0; step < 5; step += 1) {
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      for (const node of document.querySelectorAll('.math-text')) expect(node).toHaveAttribute('dir', 'ltr');
      if (step < 4) next();
    }
  });
});
