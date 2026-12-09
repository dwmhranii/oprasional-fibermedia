import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      injectRegister: null,
      registerType: 'autoUpdate',
      scope: '/pwa/',
      base: '/pwa/',
      devOptions: {
        enabled: true
      },
      workbox: {
        importScripts: ['/sw-push.js'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cacheId: 'fm-pwa',
        navigateFallback: '/pwa',
        navigateFallbackAllowlist: [/^\/pwa/],
        globIgnores: ['**/index.html'],
      },
      includeAssets: ['logo-fibermedia.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'sw-push.js'],
      manifest: {
        name: 'Fibermedia Field - Operasional Lapangan',
        short_name: 'Fibermedia',
        description: 'Fibermedia Provisioning & Operations PWA',
        theme_color: '#0284c7',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/pwa/',
        scope: '/pwa/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './resources/js/admin'),
      '@admin': path.resolve(__dirname, './resources/js/admin'),
      '@field': path.resolve(__dirname, './resources/js/field'),
      '@shared': path.resolve(__dirname, './resources/js/shared'),
    },
  },
  build: {
    emptyOutDir: true,
    rollupOptions: {
      input: {
        admin: path.resolve(__dirname, 'index.html'),
        field: path.resolve(__dirname, 'field.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/react-router-dom/')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/@tanstack/react-query')) {
            return 'vendor-query';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'vendor-icons';
          }
          if (id.includes('node_modules/recharts')) {
            return 'vendor-charts';
          }
          if (id.includes('node_modules/leaflet') || id.includes('node_modules/react-leaflet')) {
            return 'vendor-maps';
          }
        },
      },
    },
    chunkSizeWarningLimit: 1000,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
