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
    proxy: { '/database': { target: 'http://127.0.0.1:8000', changeOrigin: true } },
  },
  preview: {
    host: '127.0.0.1',
    port: Number(process.env.PREVIEW_PORT || 4173),
    strictPort: true,
    allowedHosts: process.env.PREVIEW_ALLOWED_HOST ? [process.env.PREVIEW_ALLOWED_HOST] : [],
    proxy: { '/database': { target: 'http://127.0.0.1:8000', changeOrigin: true } },
  },
})
