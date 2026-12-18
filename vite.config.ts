import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: 'inline',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'En Ritmo',
        short_name: 'En Ritmo',
        description: 'Panel personal de productividad con gestión de tareas, hábitos y análisis de rendimiento.',
        start_url: '/',
        display: 'standalone',
        lang: 'es',
        background_color: '#0d0a08',
        theme_color: '#c9956a',
        icons: [
          { src: '/icon-192x192.png?v=2', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512x512.png?v=2', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 10, maxAgeSeconds: 86400 } },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
            return 'vendor-react';
          }
        },
      },
    },
    modulePreload: {
      resolveDependencies: (filename, deps) => {
        const exclude = filename.includes('TaskBoard') || filename.includes('vendor-dnd');
        if (exclude) return [];
        return deps.filter(dep => !dep.includes('vendor-dnd'));
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    // E2E specs run under Playwright, not Vitest.
    exclude: [...configDefaults.exclude, '**/e2e/**'],
  },
})
