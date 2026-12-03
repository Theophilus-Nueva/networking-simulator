import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// The running scene holds live objects that hot module replacement would orphan,
// leaving the toolbar talking to a dead engine. Reload the page instead (dev only).
const reloadOnSourceChange: Plugin = {
  name: 'reload-on-source-change',
  apply: 'serve',
  handleHotUpdate({ file, server }) {
    if (!/\/src\/.*\.tsx?$/.test(file)) return
    server.ws.send({ type: 'full-reload' })
    return []
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), reloadOnSourceChange],
  build: {
    // Oldest browsers Tailwind 4 and WebGL 2 both run on.
    target: ['chrome111', 'edge111', 'firefox128', 'safari16.4'],
    chunkSizeWarningLimit: 800,
  },
  test: { include: ['src/**/*.test.ts'] },
})
