/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'
import { mockApi } from './mock/api.ts'

// Modes:
//   npm run dev       → /api proxied to API_PROXY_TARGET (default http://localhost:8080, `go run ./cmd/api`)
//   npm run dev:mock  → /api served by the in-process stub in mock/api.ts (no backend needed)
export default defineConfig(({ mode }) => {
  // Non-VITE_ variables are only visible here, never in the browser bundle.
  const env = loadEnv(mode, process.cwd(), '')
  const useMock = mode === 'mock'

  return {
    plugins: [vue(), ...(useMock ? [mockApi()] : [])],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: useMock
        ? undefined
        : {
            '/api': {
              target: env.API_PROXY_TARGET || 'http://localhost:8080',
              changeOrigin: true,
            },
          },
    },
    build: {
      target: 'es2022',
      sourcemap: false,
    },
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.spec.ts'],
    },
  }
})
