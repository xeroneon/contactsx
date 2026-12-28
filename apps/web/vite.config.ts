import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 3316,
    proxy: {
      // Same-origin in production (splitter sends /api -> api). In dev Vite
      // forwards /api to the local API keeping the Host header intact.
      '/api': { target: 'http://127.0.0.1:3311', changeOrigin: false },
    },
  },
  resolve: { tsconfigPaths: true },
  plugins: [tanstackStart(), viteReact()],
})
