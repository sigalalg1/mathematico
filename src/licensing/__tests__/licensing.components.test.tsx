import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import i18n from '../../i18n';
import { AuthProvider } from '../../auth/AuthContext';
import { AuthContext, type AuthContextValue } from '../../auth/authContextValue';
import { Card } from '../../components/Card';
import { signedNumbersGames } from '../../data/games';
import { TrainingSetupScreen } from '../../training/components/TrainingSetupScreen';
import type { TrainingActivityDefinition } from '../../types/training';
import { setEntitlementSource } from '../entitlementSource';
import { EntitlementProvider } from '../EntitlementProvider';
import { Gate, LicensedRoutes } from '../Gate';
import { LockBadge } from '../LockBadge';
import { FREE_PLAN, FULL_PLAN, type Plan } from '../policy';
import { EntitlementContext, useEntitlement } from '../useEntitlement';

const COPY = {
  he: { title: 'זה בגרסה המלאה', badge: 'בגרסה המלאה', upgrade: 'שדרוג לגרסה המלאה', dir: 'rtl' },
  en: { title: 'This is in the full version', badge: 'Full version', upgrade: 'Upgrade to the full version', dir: 'ltr' },
} as const;

const freeGame = signedNumbersGames.filter((g) => g.enabled && g.path)[0];
const lockedGame = signedNumbersGames.filter((g) => g.enabled && g.path)[3];

function setup(plan: Plan, ui: React.ReactNode, route = '/') {
  return render(
    <I18nextProvider i18n={i18n}>
      <EntitlementContext.Provider value={plan}>
        <MemoryRouter initialEntries={[route]}>
          <AuthProvider>{ui}</AuthProvider>
        </MemoryRouter>
      </EntitlementContext.Provider>
    </I18nextProvider>,
  );
}

function expectNoRawKeys() {
  expect(document.body.textContent).not.toMatch(/licensing\./);
}

afterEach(async () => {
  vi.unstubAllEnvs();
  setEntitlementSource();
  await i18n.changeLanguage('he');
});

describe.each(['he', 'en'] as const)('licensing UI in %s', (lang) => {
  const copy = COPY[lang];

  it('LockBadge shows the translated label', async () => {
    await i18n.changeLanguage(lang);
    setup(FREE_PLAN, <LockBadge />);
    expect(screen.getByTestId('lock-badge')).toHaveTextContent(copy.badge);
    expectNoRawKeys();
  });

  it('Gate shows the lock screen with a disabled upgrade placeholder', async () => {
    await i18n.changeLanguage(lang);
    setup(FREE_PLAN, <Gate allowed={false}>secret</Gate>);
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(copy.title);
    expect(screen.getByRole('button', { name: copy.upgrade })).toBeDisabled();
    expect(i18n.dir(lang)).toBe(copy.dir);
    expectNoRawKeys();
  });

  it('Gate renders children when allowed', async () => {
    await i18n.changeLanguage(lang);
    setup(FREE_PLAN, <Gate allowed>open content</Gate>);
    expect(screen.getByText('open content')).toBeInTheDocument();
  });

  it('LicensedRoutes locks the 4th activity of a topic but not the first', async () => {
    await i18n.changeLanguage(lang);
    const routes = (
      <Routes>
        <Route element={<LicensedRoutes />}>
          <Route path={freeGame.path} element={<p>free page</p>} />
          <Route path={lockedGame.path} element={<p>locked page</p>} />
        </Route>
      </Routes>
    );
    const first = setup(FREE_PLAN, routes, freeGame.path);
    expect(screen.getByText('free page')).toBeInTheDocument();
    first.unmount();
    setup(FREE_PLAN, routes, lockedGame.path);
    expect(screen.queryByText('locked page')).not.toBeInTheDocument();
    expect(screen.getByTestId('lock-screen')).toBeInTheDocument();
  });

  it('LicensedRoutes opens everything for the full plan', async () => {
    await i18n.changeLanguage(lang);
    setup(
      FULL_PLAN,
      <Routes>
        <Route element={<LicensedRoutes />}>
          <Route path={lockedGame.path} element={<p>locked page</p>} />
        </Route>
      </Routes>,
      lockedGame.path,
    );
    expect(screen.getByText('locked page')).toBeInTheDocument();
  });

  it('Card marks a locked activity with a badge but keeps it a link', async () => {
    await i18n.changeLanguage(lang);
    setup(
      FREE_PLAN,
      <>
        <Card layout="row" title="open one" to={freeGame.path} />
        <Card layout="row" title="locked one" to={lockedGame.path} />
      </>,
    );
    expect(screen.getAllByTestId('lock-badge')).toHaveLength(1);
    const link = screen.getByRole('link', { name: /locked one/ });
    expect(link).toHaveAttribute('href', lockedGame.path);
    expect(link).toHaveTextContent(copy.badge);
    expect(screen.getByRole('link', { name: 'open one' })).not.toHaveTextContent(copy.badge);
  });
});

describe('TrainingSetupScreen', () => {
  const activity = {
    id: 'x',
    i18nPrefix: 'x',
    capabilities: {
      questionCounts: [10],
      defaultQuestionCount: 10,
      difficulties: [
        { id: 'basic', labelKey: 'common.comingSoon', descriptionKey: 'common.comingSoon' },
        { id: 'intermediate', labelKey: 'common.comingSoon', descriptionKey: 'common.comingSoon' },
        { id: 'advanced', labelKey: 'common.comingSoon', descriptionKey: 'common.comingSoon' },
      ],
      defaultDifficultyId: 'basic',
      supportsChallenge: false,
      challengeQuestionCounts: [],
      paceRecordMinAccuracy: 1,
      rulesVersion: 1,
    },
  } as unknown as TrainingActivityDefinition<never>;

  function renderSetup(plan: Plan, onDifficultyChange = vi.fn()) {
    setup(
      plan,
      <TrainingSetupScreen
        activity={activity}
        mode="practice"
        difficultyId="basic"
        questionCount={10}
        onModeChange={vi.fn()}
        onDifficultyChange={onDifficultyChange}
        onQuestionCountChange={vi.fn()}
        onStart={vi.fn()}
      />,
    );
    return onDifficultyChange;
  }

  it('locks intermediate and advanced for the free plan, keeps basic open', () => {
    const change = renderSetup(FREE_PLAN);
    expect(screen.getByTestId('tr-difficulty-basic')).not.toHaveAttribute('data-locked');
    expect(screen.getByTestId('tr-difficulty-intermediate')).toHaveAttribute('data-locked', 'true');
    expect(screen.getByTestId('tr-difficulty-advanced')).toHaveAttribute('data-locked', 'true');
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByTestId('tr-lock-note')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tr-difficulty-basic'));
    expect(change).toHaveBeenCalledWith('basic');
  });

  it('leaves every level open for the full plan', () => {
    const change = renderSetup(FULL_PLAN);
    expect(screen.queryByTestId('lock-badge')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    expect(change).toHaveBeenCalledWith('advanced');
  });
});

describe('entitlement resolution', () => {
  function PlanProbe() {
    return <p data-testid="tier">{useEntitlement().tier}</p>;
  }

  function authValue(user: User | null): AuthContextValue {
    return { status: user ? 'authenticated' : 'guest', user } as AuthContextValue;
  }

  function renderProvider(user: User | null) {
    return render(
      <AuthContext.Provider value={authValue(user)}>
        <EntitlementProvider>
          <PlanProbe />
        </EntitlementProvider>
      </AuthContext.Provider>,
    );
  }

  it('is full for everyone while the flag is off', () => {
    renderProvider(null);
    expect(screen.getByTestId('tier')).toHaveTextContent('full');
  });

  it('is free for a guest and for a signed-in user with no entitlement when on', async () => {
    vi.stubEnv('VITE_LICENSING', 'on');
    const view = renderProvider(null);
    expect(screen.getByTestId('tier')).toHaveTextContent('free');
    view.unmount();
    renderProvider({ id: 'u1' } as User);
    await Promise.resolve();
    expect(screen.getByTestId('tier')).toHaveTextContent('free');
  });

  it('uses the injected source for a signed-in user when on', async () => {
    vi.stubEnv('VITE_LICENSING', 'on');
    const source = vi.fn().mockResolvedValue(FULL_PLAN);
    setEntitlementSource(source);
    renderProvider({ id: 'u1' } as User);
    await waitFor(() => expect(screen.getByTestId('tier')).toHaveTextContent('full'));
    expect(source).toHaveBeenCalledWith('u1');
  });

  it('stays free when the source fails', async () => {
    vi.stubEnv('VITE_LICENSING', 'on');
    const source = vi.fn().mockRejectedValue(new Error('offline'));
    setEntitlementSource(source);
    renderProvider({ id: 'u1' } as User);
    await waitFor(() => expect(source).toHaveBeenCalled());
    expect(screen.getByTestId('tier')).toHaveTextContent('free');
  });
});
