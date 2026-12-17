import { Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { GradePage } from './pages/GradePage';
import { PrivacyPage, TermsPage } from './pages/LegalPages';
import { useDocumentDirection } from './i18n/useDocumentDirection';
import { DevEnvironmentBanner } from './components/DevEnvironmentBanner';
import { LicensedRoutes } from './licensing/Gate';
import { getActiveBand } from './bands/bands';
import { BandNotFound } from './bands/OtherAppPage';
import { RouteFallback } from './routes/RouteFallback';
import { primaryRoutes } from './routes/primaryRoutes';
import { middleRoutes } from './routes/middleRoutes';
import { sharedRoutes } from './routes/sharedRoutes';
import { TestModeHost } from './testmode/TestModeHost';

/*
 * `import.meta.env.VITE_BAND` is replaced at build time, so in a band build the
 * other band's route table is a dead branch: its lazy imports are never
 * referenced and its page chunks are not emitted. The runtime check in render
 * (`getActiveBand`) additionally lets tests switch bands without rebuilding.
 * Route tables are built once at module level so lazy components keep a stable identity.
 */
const BUILD_BAND = import.meta.env.VITE_BAND;
const primaryElements = BUILD_BAND === 'middle' ? [] : primaryRoutes();
const middleElements = BUILD_BAND === 'primary' ? [] : middleRoutes();
const sharedElements = sharedRoutes();

function App() {
  useDocumentDirection();
  const band = getActiveBand();

  return (
    <>
      <DevEnvironmentBanner />
      {/* Owner-only test panel (?test=1), primary band only; renders nothing otherwise. */}
      {band === 'primary' && <TestModeHost />}
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Licensing: gates registered activity paths; a no-op while VITE_LICENSING is off. */}
          <Route element={<LicensedRoutes />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/grade/:gradeId" element={<GradePage />} />
            {band !== 'middle' && primaryElements}
            {band !== 'primary' && middleElements}
            {sharedElements}
          </Route>
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          {/* With a band active, grades of the other app get a notice and unknown paths go home. */}
          {band !== null && <Route path="*" element={<BandNotFound />} />}
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
