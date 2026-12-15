import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite'

const gatewayProxy = {
  '/api': {
    target: 'http://localhost:8001',
    changeOrigin: false,
  },
  '/sanctum/csrf-cookie': {
    target: 'http://localhost:8001',
    changeOrigin: false,
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), vueDevTools(), tailwindcss()],
  server: {
    proxy: gatewayProxy,
  },
  preview: {
    proxy: gatewayProxy,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
