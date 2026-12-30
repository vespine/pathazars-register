import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const base = '/pathazars-register/';

export default defineConfig({
  base,
  plugins: [
    preact(),
    VitePWA({
      // A new version waits until he accepts it. src/ui/updates.ts registers the worker.
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: base,
        start_url: base,
        scope: base,
        name: "Pathazar's Register of Adventurers",
        short_name: 'Pathazar',
        description: 'A character sheet that fills itself in as you go, and works offline.',
        lang: 'en-GB',
        display: 'standalone',
        // --page and --accent in app.css.
        background_color: '#f5efe3',
        theme_color: '#2c5f41',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      includeManifestIcons: false, // the pattern below has them
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp}'],
        // Takes charge of the page that first installs it. Otherwise nothing would hold back a new
        // version from replacing it, unasked, while that page is still open.
        clientsClaim: true,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    // Browser tests in e2e/ belong to Playwright.
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
