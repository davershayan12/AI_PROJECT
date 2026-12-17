/**
 * Vite configuration.
 *
 * Without this file the app runs on Vite's defaults: no React fast refresh, and a file
 * watcher that crashes with `EBUSY` whenever an editor writes an atomic-save temp file
 * inside `src/`. That crash is what kept killing the dev server.
 *
 * Tailwind's Vite plugin is deliberately NOT enabled. `src/index.css` imports Tailwind,
 * so the workspace UI is currently unstyled by it; enabling the plugin changes the
 * global preflight under the landing page, which is tuned against the present state.
 * That is a separate decision, not a silent side effect of a bug fix.
 */

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/*.tmpdir/**', '**/dist/**', '**/screenshots/**'],
    },
  },
})
