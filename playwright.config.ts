import { defineConfig } from '@playwright/test';
const baseURL = 'http://127.0.0.1:5101';
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 120000,
  expect: { timeout: 12000 },
  use: {
    baseURL,
    channel: 'chromium',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node server/src/server.ts',
    url: baseURL + '/api/v1/health',
    env: {
      PORT: '5101',
      CLIENT_ORIGIN: baseURL,
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/impactlens_e2e',
    },
  },
});
