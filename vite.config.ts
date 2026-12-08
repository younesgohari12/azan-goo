import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const previewMode = process.env.BASE44_PREVIEW_MODE === '1'
const sandboxDomain = process.env.BASE44_SANDBOX_HOST_DOMAIN

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // Only extend the host allowlist inside the sandbox preview.
    allowedHosts: previewMode && sandboxDomain ? [`.${sandboxDomain}`] : [],
    hmr: previewMode ? { clientPort: 443, protocol: 'wss' } : undefined,
    watch: { usePolling: true, interval: 300 },
  },
})
