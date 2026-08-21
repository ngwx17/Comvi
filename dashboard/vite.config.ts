import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Points at compiled engine output, not src/ — avoids bundler
      // resolution issues with the ".js"-specifier-on-".ts"-source pattern
      // used throughout engine/src. Run `npm run build` in engine/ after any
      // engine source change to pick it up here.
      '@engine': fileURLToPath(new URL('../engine/dist', import.meta.url)),
    },
  },
})
