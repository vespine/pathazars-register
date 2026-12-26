import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/pathazars-register/',
  plugins: [preact()],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    // Browser tests in e2e/ belong to Playwright.
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
