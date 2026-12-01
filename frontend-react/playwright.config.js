import { defineConfig, devices } from '@playwright/test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { E2E_PORT } = require('./e2e/constants.cjs');

// E2E chạy trên bản build dist/ (phục vụ qua Backend/app.js). Chạy: npm --prefix frontend-react run test:e2e
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:' + E2E_PORT,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node e2e/server.cjs',
    url: 'http://127.0.0.1:' + E2E_PORT + '/',
    reuseExistingServer: false,
    timeout: 30000,
  },
});
