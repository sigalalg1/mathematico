import { afterEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage, useLanguage } from '../../../test/testUtils';
import { CheshbonixLogo } from '../CheshbonixLogo';
import { HeaderFoxEntry } from '../HeaderFoxEntry';
import he from '../../../i18n/locales/he/fragments/myFox.json';
import en from '../../../i18n/locales/en/fragments/myFox.json';

afterEach(async () => {
  await resetLanguage();
});

describe('header fox entry', () => {
  it('is a link to the fox tab named "שדרגו את השועל", with a decorative caption and wink', () => {
    renderWithProviders(<HeaderFoxEntry />);
    const link = screen.getByRole('link', { name: 'שדרגו את השועל' });
    expect(link).toHaveAttribute('href', '/activity?tab=fox');
    expect(screen.getByTestId('header-fox-caption')).toHaveTextContent('שדרגו את השועל');
    expect(screen.getByTestId('header-fox-caption')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByTestId('header-fox-wink')).toBeInTheDocument();
    link.focus();
    expect(link).toHaveFocus();
  });

  it('speaks English too', async () => {
    await useLanguage('en');
    renderWithProviders(<HeaderFoxEntry />);
    expect(screen.getByRole('link', { name: 'Upgrade your fox' })).toHaveAttribute('href', '/activity?tab=fox');
  });

  it('has both strings in both languages', () => {
    expect(he.myFox.upgradeFox).toBe('שדרגו את השועל');
    expect(en.myFox.upgradeFox).toBe('Upgrade your fox');
  });

  it('the lockup can drop its fox so the header shows it once', () => {
    const { container } = renderWithProviders(<CheshbonixLogo hideMark />);
    expect(container.querySelector('img.cx-logo-mark')).toBeNull();
    expect(container.querySelector('.cx-logo-word')).toHaveTextContent('חשבוניקס');
  });
});
