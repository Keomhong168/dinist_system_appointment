import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const dockerApi = process.env.DINIST_REACT_API_TARGET

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/mini-app/' : '/',
  server: {
    ...(dockerApi ? {
      host: '0.0.0.0',
      port: 5174,
      strictPort: true,
      watch: { usePolling: true },
    } : {}),
    proxy: {
      // Serve the same public flags and slide images during React development.
      '^/(flags_language/|welcome-[0-9]+[.]jpg$)': dockerApi ?? 'http://127.0.0.1:8000',
      '^/clinic/(demo/|mini-app/settings|telegram/)': {
        target: dockerApi ?? 'http://127.0.0.1:8000',
        changeOrigin: false, // Preserve the loopback host for Laravel’s local preview guard.
      },
    },
  },
  build: {
    outDir: '../public/mini-app',
    emptyOutDir: true,
  },
}))
