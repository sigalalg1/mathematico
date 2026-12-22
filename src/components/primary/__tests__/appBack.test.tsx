import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { renderWithProviders, resetLanguage } from '../../../test/testUtils';
import { AppBackButton } from '../AppBackButton';

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function setStandalone(on: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: on && query === '(display-mode: standalone)',
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

afterEach(async () => {
  vi.unstubAllGlobals();
  await resetLanguage();
});

describe('in-app Back button', () => {
  it('is not shown in a browser tab (the browser has its own Back)', () => {
    setStandalone(false);
    renderWithProviders(<AppBackButton />, ['/topics']);
    expect(screen.queryByTestId('app-back')).toBeNull();
  });

  it('is shown in the installed app, and with no earlier in-app page goes home', () => {
    setStandalone(true);
    renderWithProviders(
      <Routes>
        <Route path="*" element={<><AppBackButton /><Where /></>} />
      </Routes>,
      ['/activity'],
    );
    const back = screen.getByTestId('app-back');
    expect(back.textContent).toContain('חזרה');
    fireEvent.click(back);
    expect(screen.getByTestId('where').textContent).toBe('/home');
  });
});
