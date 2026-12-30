import { defineConfig } from 'vitest/config'
import preact from '@preact/preset-vite'
import { VitePWA } from 'vite-plugin-pwa'
import { licenses } from './tools/licenses.mjs'

export default defineConfig({
  server: { watch: { ignored: ['**/.work/**'] } },
  test: { css: true, include: ['test/**/*.test.ts'] },
  base: '/little-teahouse/',
  build: { target: 'es2020' },
  plugins: [
    preact(),
    licenses(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'Little Teahouse 小茶馆', short_name: 'Teahouse', description: 'Learn beginner Chinese (HSK 1) while running a small teahouse.',
        lang: 'en', display: 'standalone', orientation: 'portrait', background_color: '#e6efe9', theme_color: '#4c3127', categories: ['education', 'games'],
        icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
      },
      // Everything is kept on the phone after the first visit, voices included.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,bin,json,txt}'], maximumFileSizeToCacheInBytes: 6_000_000, navigateFallback: '/little-teahouse/index.html' },
    }),
  ],
})
