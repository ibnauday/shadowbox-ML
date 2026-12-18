import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development, /api calls go to the API server (in Docker: http://api:8787).
export default defineConfig(() => ({
  base: '/',
  plugins: [react()],
  server: {
    proxy: { '/api': { target: process.env.API_TARGET ?? 'http://localhost:8787', changeOrigin: true } },
  },
  preview: {
    proxy: { '/api': { target: process.env.API_TARGET ?? 'http://localhost:8787', changeOrigin: true } },
  },
  build: { chunkSizeWarningLimit: 1500 },
}))
