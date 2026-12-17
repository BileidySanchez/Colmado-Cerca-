import { defineConfig } from '@playwright/test';

import base from './playwright.config';

export default defineConfig({
  ...base,
  testMatch: 'motion.spec.ts',
  use: { ...base.use, baseURL: 'http://localhost:4301' },
  webServer: {
    command: 'npm start -- --port 4301',
    url: 'http://localhost:4301',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
