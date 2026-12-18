import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, '.', '')
  const mainSite = env.VITE_MAIN_SITE_URL || env.MAIN_SITE_URL
  const apiBase = env.VITE_API_BASE_URL || '/api/v1'
  if (command === 'build' && mode !== 'development') {
    const validatePublicUrl = (value: string, name: string) => {
      const url = new URL(value)
      if (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname) || url.username || url.password || url.search || url.hash) throw new Error(name + ' must be a public HTTPS URL without credentials, query or fragment')
    }
    if (!mainSite) throw new Error('VITE_MAIN_SITE_URL (or MAIN_SITE_URL) is required for production builds')
    validatePublicUrl(mainSite, 'MAIN_SITE_URL')
    if (!apiBase.startsWith('/')) validatePublicUrl(apiBase, 'VITE_API_BASE_URL')
    if (apiBase.startsWith('//')) throw new Error('Use an explicit HTTPS API URL or a same-origin path')
  }
  return {
  plugins: [react()],

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  server: {
    host: '0.0.0.0',
    port: 5174,
    strictPort: true,

    // Allow Cloudflare Tunnel hostnames
    allowedHosts: [
      '.trycloudflare.com',
    ],

    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
      },
    },
  },
  }
})
