import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { setActiveBandOverride } from '../../bands/bands';
import { TEST_MODE_STORAGE_KEY, applyTestParam, isTestModeOn, useTestMode } from '../flag';

beforeEach(() => {
  sessionStorage.clear();
  setActiveBandOverride('primary');
});
afterEach(() => {
  setActiveBandOverride(undefined);
  vi.unstubAllEnvs();
});

function Probe({ go }: { go?: (fn: (to: string) => void) => void }) {
  const on = useTestMode();
  const navigate = useNavigate();
  go?.(navigate);
  return <p data-testid="probe">{on ? 'on' : 'off'}</p>;
}

describe('test mode flag', () => {
  it('is off by default and ignores unrelated query strings', () => {
    expect(isTestModeOn()).toBe(false);
    expect(applyTestParam('?foo=1')).toBe(false);
    expect(applyTestParam('?test=2')).toBe(false);
    expect(isTestModeOn()).toBe(false);
  });

  it('?test=1 turns it on for the tab and ?test=0 turns it off', () => {
    expect(applyTestParam('?x=1&test=1')).toBe(true);
    expect(isTestModeOn()).toBe(true);
    expect(applyTestParam('?test=1')).toBe(false); // idempotent
    expect(applyTestParam('?test=0')).toBe(true);
    expect(isTestModeOn()).toBe(false);
    expect(sessionStorage.getItem(TEST_MODE_STORAGE_KEY)).toBeNull();
  });

  it('is remembered in sessionStorage only (not localStorage)', () => {
    applyTestParam('?test=1');
    expect(sessionStorage.getItem(TEST_MODE_STORAGE_KEY)).toBe('1');
    expect(localStorage.getItem(TEST_MODE_STORAGE_KEY)).toBeNull();
  });

  it('never turns on in the middle band or the all-grades app, even with the variable', () => {
    for (const band of ['middle', null] as const) {
      setActiveBandOverride(band);
      expect(applyTestParam('?test=1')).toBe(false);
      expect(isTestModeOn()).toBe(false);
    }
    // a stale flag from the primary band does not show up elsewhere either
    sessionStorage.setItem(TEST_MODE_STORAGE_KEY, '1');
    setActiveBandOverride('middle');
    expect(isTestModeOn()).toBe(false);
  });

  it('the hook follows ?test= on the first page and after client-side navigation, and keeps it when the param is gone', () => {
    let navigate: (to: string) => void = () => undefined;
    render(
      <MemoryRouter initialEntries={['/home']}>
        <Probe go={(fn) => (navigate = fn)} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('off');
    act(() => navigate('/exam?test=1'));
    expect(screen.getByTestId('probe')).toHaveTextContent('on');
    act(() => navigate('/topics'));
    expect(screen.getByTestId('probe')).toHaveTextContent('on');
    act(() => navigate('/home?test=0'));
    expect(screen.getByTestId('probe')).toHaveTextContent('off');
  });

  it('the single switch: VITE_TEST_MODE=0 disables it completely', async () => {
    vi.stubEnv('VITE_TEST_MODE', '0');
    vi.resetModules();
    const flag = await import('../flag');
    expect(flag.TEST_MODE_ENABLED).toBe(false);
    expect(flag.applyTestParam('?test=1')).toBe(false);
    sessionStorage.setItem(TEST_MODE_STORAGE_KEY, '1');
    expect(flag.isTestModeOn()).toBe(false);
  });
});
