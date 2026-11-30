import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Relative base ('./') makes the same build work on:
 *  - GitHub Pages project sites (https://<user>.github.io/<repo>/)
 *  - Vercel / Netlify / any static host at the domain root
 *  - `vite preview` and local file servers
 * Override with VITE_BASE (e.g. VITE_BASE=/LIPTAP/) if you ever need an absolute base.
 */
const base = process.env.VITE_BASE ?? './';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'favicon.ico', 'icons/apple-touch-icon.png'],
      manifest: {
        id: './',
        name: 'LIPTAP: Battle Rap Manager',
        short_name: 'LIPTAP',
        description:
          'Kairosoft-style pixel-art battle-rap label manager. Train MCs, build your studio, win the Isabuhay.',
        lang: 'en-PH',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['standalone', 'fullscreen', 'minimal-ui'],
        orientation: 'any',
        theme_color: '#fff9e9',
        background_color: '#f8e7b8',
        categories: ['games', 'entertainment', 'music'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache everything the game needs so it runs 100% offline once installed.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,gif,woff,woff2,ttf,json,mp3,ogg,wav,webmanifest}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
  },
});
