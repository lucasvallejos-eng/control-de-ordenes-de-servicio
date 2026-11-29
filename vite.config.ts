import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDirectory = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(currentDirectory, './src') } },
  server: {
    host: '127.0.0.1',
    port: Number(process.env.PORT || 8443),
    strictPort: true,
    // Preserve the browser's localhost:8443 host so Django's CSRF origin check
    // sees the same origin as the page during local development.
    proxy: { '/database': { target: 'http://127.0.0.1:8000', changeOrigin: false } },
  },
  preview: {
    host: '127.0.0.1',
    port: Number(process.env.PREVIEW_PORT || 4173),
    strictPort: true,
    allowedHosts: process.env.PREVIEW_ALLOWED_HOST ? [process.env.PREVIEW_ALLOWED_HOST] : [],
    proxy: { '/database': { target: 'http://127.0.0.1:8000', changeOrigin: false } },
  },
})
