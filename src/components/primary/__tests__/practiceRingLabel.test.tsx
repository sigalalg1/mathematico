import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import i18n from '../../../i18n';
import { PercentRing } from '../PercentRing';
import { resetLanguage } from '../../../test/testUtils';

afterEach(async () => {
  await resetLanguage();
});

describe('practice summary ring label', () => {
  it('reads as the percentage of correct answers in Hebrew and English', async () => {
    await i18n.changeLanguage('he');
    expect(i18n.t('primary.practice.percentLabel', { percent: 80 })).toBe('80% תשובות נכונות');
    await i18n.changeLanguage('en');
    const label = i18n.t('primary.practice.percentLabel', { percent: 80 });
    expect(label).toBe('80% correct answers');
    render(<PercentRing percent={80} label={label} />);
    expect(screen.getByRole('img', { name: '80% correct answers' })).toBeTruthy();
  });
});
