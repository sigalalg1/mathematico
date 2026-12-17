import { Suspense, lazy } from 'react';
import { useTestMode } from './flag';

/*
 * Mounted once in the primary app shell (App.tsx). With test mode off this renders nothing, and the panel code
 * (a lazy chunk) is never downloaded. The panel chunk is not even part of a middle-band build.
 */
const TestModePanel = import.meta.env.VITE_BAND === 'middle' ? null : lazy(() => import('./TestModePanel'));

export function TestModeHost() {
  const on = useTestMode();
  if (!on || !TestModePanel) return null;
  return (
    <Suspense fallback={null}>
      <TestModePanel />
    </Suspense>
  );
}
