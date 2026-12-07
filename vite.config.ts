import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { dvigloRuntimePlugin } from './server/plugin.mjs'

export default defineConfig({
  root: 'src/dviglo.ui',
  plugins: [react(), dvigloRuntimePlugin()],
  server: { host: '0.0.0.0', port: 5173, allowedHosts: true },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  build: { outDir: '../../dist', emptyOutDir: true },
})
