import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { EntitlementProvider } from './licensing/EntitlementProvider'
import './i18n'
import './index.css'
import './styles/buttons.css'
import './styles/primitives.css'
import './styles/bands.css'
import App from './App.tsx'
import { applyBandToDocument } from './bands/applyBand'
import { AnswerFeedbackPrefsSync } from './audio/AnswerFeedbackPrefsSync'
import { registerServiceWorker } from './pwa/registerServiceWorker'
import { applyTestParam } from './testmode/flag'
import { reloadOnStaleChunk } from './pwa/reloadOnStaleChunk'

applyBandToDocument()
// Test mode (?test=1) is remembered for the tab before the first render, so a redirect cannot lose it.
if (import.meta.env.VITE_BAND === 'primary') applyTestParam(window.location.search)
reloadOnStaleChunk()

// The חשבוניקס theme (grades 1-6) is only part of a VITE_BAND=primary build; every rule in it is scoped to [data-band='primary'].
if (import.meta.env.VITE_BAND === 'primary') {
  // Sequential so the stylesheets are injected in cascade order (polish last).
  void (async () => {
    // Self-hosted rounded Hebrew font (no third-party request); the theme's --cx-display stack names 'Rubik' first.
    await import('@fontsource/rubik/hebrew-400.css')
    await import('@fontsource/rubik/latin-400.css')
    await import('@fontsource/rubik/hebrew-500.css')
    await import('@fontsource/rubik/latin-500.css')
    await import('@fontsource/rubik/hebrew-700.css')
    await import('@fontsource/rubik/latin-700.css')
    await import('@fontsource/rubik/hebrew-800.css')
    await import('@fontsource/rubik/latin-800.css')
    await import('@fontsource/rubik/hebrew-900.css')
    await import('@fontsource/rubik/latin-900.css')
    await import('./styles/primary-theme.css')
    await import('./styles/primary-practice.css')
    await import('./styles/primary-auth.css')
    await import('./styles/primary-scoreboard.css')
    await import('./styles/primary-polish.css')
    await import('./styles/primary-prototype.css')
    await import('./styles/primary-topics-picker.css')
    await import('./styles/primary-exam.css')
    await import('./styles/primary-colorful.css')
    await import('./styles/primary-notebook.css')
    await import('./styles/primary-calm.css')
    await import('./styles/primary-home-simple.css')
    await import('./styles/primary-bottom-bar.css')
    await import('./styles/primary-setup.css')
  })()
}

void registerServiceWorker().catch((error: unknown) => {
  console.warn('[Mathletica] Service worker registration failed.', error)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        {import.meta.env.VITE_BAND === 'primary' && <AnswerFeedbackPrefsSync />}
        <EntitlementProvider>
          <App />
        </EntitlementProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
