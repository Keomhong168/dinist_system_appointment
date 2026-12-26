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
      '/clinic/telegram': dockerApi ?? 'http://127.0.0.1:8000',
    },
  },
  build: {
    outDir: '../public/mini-app',
    emptyOutDir: true,
  },
}))
