import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage, routeReady } from '../../test/testUtils';
import { setActiveBandOverride } from '../../bands/bands';
import { registerExamRun } from '../bridge';
import { TestModeHost } from '../TestModeHost';
import TestModePanel from '../TestModePanel';
import he from '../../i18n/locales/he/fragments/testMode.json';
import en from '../../i18n/locales/en/fragments/testMode.json';
import { readFox } from '../../wardrobe/foxStore';

function keys(value: unknown, prefix = ''): string[] {
  if (value !== null && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
  return [prefix];
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setActiveBandOverride('primary');
});
afterEach(async () => {
  setActiveBandOverride(undefined);
  await resetLanguage();
});

describe('test mode copy', () => {
  it('has the same keys in Hebrew and English and no empty strings', () => {
    expect(keys(he).sort()).toEqual(keys(en).sort());
    for (const tree of [he, en]) expect(JSON.stringify(tree)).not.toContain('":""');
  });
});

describe('TestModeHost', () => {
  it('renders nothing without ?test=1', async () => {
    renderWithProviders(<TestModeHost />, ['/home']);
    await routeReady();
    expect(screen.queryByTestId('testmode-panel')).toBeNull();
  });

  it('shows the panel after ?test=1 and hides it after ?test=0', async () => {
    renderWithProviders(<TestModeHost />, ['/home?test=1']);
    expect(await screen.findByTestId('testmode-panel')).toBeInTheDocument();
    cleanupAndRender('/home?test=0');
    await routeReady();
    expect(screen.queryByTestId('testmode-panel')).toBeNull();
  });

  function cleanupAndRender(path: string) {
    document.body.innerHTML = '';
    renderWithProviders(<TestModeHost />, [path]);
  }
});

describe('TestModePanel', () => {
  it('is a labelled, collapsible panel with a distinct badge and an aria-live status', () => {
    renderWithProviders(<TestModePanel />);
    const toggle = screen.getByTestId('testmode-toggle');
    expect(screen.getByRole('complementary', { name: 'מצב בדיקה' })).toBeInTheDocument();
    expect(screen.getByTestId('testmode-badge')).toHaveTextContent('בדיקה');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const status = screen.getByTestId('testmode-status');
    expect(status).toHaveAttribute('role', 'status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    // real buttons, grouped under headings
    expect(screen.getByTestId('testmode-fox-unlock-all').tagName).toBe('BUTTON');
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(2);
  });

  it('exam shortcuts are disabled with a hint until an exam is running, then call the exam and report in the status', () => {
    renderWithProviders(<TestModePanel />);
    fireEvent.click(screen.getByTestId('testmode-toggle'));
    expect(screen.getByTestId('testmode-exam-finish-correct')).toBeDisabled();
    expect(screen.getByText('זמין רק בזמן שמבדק רץ.')).toBeInTheDocument();
    const finish = vi.fn(() => ({ filled: 3, total: 5 }));
    let unregister = () => undefined as void;
    act(() => {
      unregister = registerExamRun({ remaining: () => 3, finish });
    });
    const button = screen.getByTestId('testmode-exam-finish-some-wrong');
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(finish).toHaveBeenCalledWith('someWrong');
    expect(screen.getByTestId('testmode-status')).toHaveTextContent('3 שאלות הושלמו מתוך 5');
    act(() => unregister());
    expect(screen.getByTestId('testmode-exam-finish-some-wrong')).toBeDisabled();
  });

  it('fox unlock/reset act on the local guest profile and the result is announced; English works too', async () => {
    renderWithProviders(<TestModePanel />);
    fireEvent.click(screen.getByTestId('testmode-toggle'));
    fireEvent.click(screen.getByTestId('testmode-fox-unlock-all'));
    expect(screen.getByTestId('testmode-status')).toHaveTextContent(/נפתחו \d+ פריטים/);
    expect(readFox('guest').owned.length).toBeGreaterThan(5);
    fireEvent.click(screen.getByTestId('testmode-fox-unlock-all'));
    expect(screen.getByTestId('testmode-status')).toHaveTextContent('כל הפריטים כבר פתוחים');
    fireEvent.click(screen.getByTestId('testmode-fox-undo'));
    expect(readFox('guest').owned).toEqual([]);
    fireEvent.click(screen.getByTestId('testmode-tokens-set-20000'));
    expect(screen.getByTestId('testmode-status')).toHaveTextContent('היתרה הוצבה על 20000');
    fireEvent.click(screen.getByTestId('testmode-info-build'));
    expect(screen.getByTestId('testmode-status')).toHaveTextContent('אפליקציה:');
    const { default: i18n } = await import('../../i18n');
    await act(async () => {
      await i18n.changeLanguage('en');
    });
    expect(screen.getByTestId('testmode-fox-unlock-all')).toHaveTextContent('Unlock all items');
  });
});
