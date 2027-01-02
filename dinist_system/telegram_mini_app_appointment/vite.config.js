import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const dockerApi = process.env.DINIST_REACT_API_TARGET

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/mini-app/' : '/',
  server: {
    port: 5218,
    strictPort: true,
    ...(dockerApi ? {
      host: '0.0.0.0',

      watch: { usePolling: true },
    } : {}),
    proxy: {
      // Serve the same public flags and slide images during React development.
      '^/(flags_language/|welcome-[0-9]+[.]jpg$)': dockerApi ?? 'http://127.0.0.1:8017',
      '^/clinic/(demo/|mini-app/settings|telegram/)': {
        target: dockerApi ?? 'http://127.0.0.1:8017',
        changeOrigin: false, // Preserve the loopback host for Laravel’s local preview guard.
      },
    },
  },
  build: {
    outDir: '../public/mini-app',
    emptyOutDir: true,
  },
}))
