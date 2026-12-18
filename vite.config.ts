import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `--mode single` makes one self-contained page (used for the Claude preview link).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 1500,
    outDir: mode === 'single' ? 'dist-preview' : 'dist',
    assetsInlineLimit: mode === 'single' ? (file: string) => /\.woff2?$/.test(file) : 0,
    rollupOptions: mode === 'single' ? { output: { inlineDynamicImports: true } } : {},
  },
}))
