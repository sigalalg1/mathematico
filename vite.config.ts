import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { parseBandId } from './src/bands/bandConfig.ts'
import { bandPwa } from './build/bandPwa.ts'

// https://vite.dev/config/
// Test configuration lives in vitest.config.ts.
// VITE_BAND=primary|middle builds one of the two apps; unset builds the all-grades app.
export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }
  return {
    plugins: [react(), bandPwa(parseBandId(env.VITE_BAND))],
    build: {
      // Pages are lazy chunks, but several share class names whose rules live in a CSS file
      // imported by a different page (e.g. `.geo4-secondary` in Geo4QuestionView.css). One
      // stylesheet keeps every rule available everywhere, as in the pre-split single bundle.
      cssCodeSplit: false,
    },
  }
})
