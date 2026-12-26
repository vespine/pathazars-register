import { defineConfig } from '@playwright/test';

const url = 'http://localhost:4173/pathazars-register/';

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: url },
  // Serves dist/, so run `npm run build` first.
  webServer: {
    command: 'vite preview --port 4173 --strictPort',
    url,
    reuseExistingServer: !process.env.CI,
    // Lets Vite remove its lock file; a hard kill leaves one that can block the next run.
    gracefulShutdown: { signal: 'SIGTERM', timeout: 1000 },
  },
});
