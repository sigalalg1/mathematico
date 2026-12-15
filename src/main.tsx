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
import { registerServiceWorker } from './pwa/registerServiceWorker'

applyBandToDocument()

// The חשבוניקס theme (grades 1-6) is only part of a VITE_BAND=primary build; every rule in it is scoped to [data-band='primary'].
if (import.meta.env.VITE_BAND === 'primary') {
  void import('./styles/primary-theme.css')
  void import('./styles/primary-practice.css')
  void import('./styles/primary-auth.css')
  void import('./styles/primary-scoreboard.css')
}

void registerServiceWorker().catch((error: unknown) => {
  console.warn('[Mathletica] Service worker registration failed.', error)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <EntitlementProvider>
          <App />
        </EntitlementProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
