import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const executablePath = process.env.CHROME_BIN;
const chromeInstalled = process.platform === 'win32' && [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
].some(existsSync);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: join(tmpdir(), 'aquachile-synthetic-e2e', String(process.pid)),
  use: {
    baseURL: 'http://localhost:4317',
    serviceWorkers: 'block',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    launchOptions: executablePath ? { executablePath } : {},
    channel: executablePath ? undefined : chromeInstalled ? 'chrome' : undefined,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'], defaultBrowserType: 'chromium' } },
  ],
  webServer: [
    { command: 'node e2e/server.mjs', url: 'http://127.0.0.1:4318/health', reuseExistingServer: false },
    {
      command: 'node node_modules/vite/bin/vite.js --host localhost --port 4317 --strictPort',
      url: 'http://localhost:4317',
      reuseExistingServer: false,
      env: {
        VITE_DATA_MODE: 'api',
        VITE_API_URL: 'http://127.0.0.1:4318',
        VITE_SUPABASE_URL: 'http://127.0.0.1:4318',
        VITE_SUPABASE_ANON_KEY: 'synthetic-public-key-not-a-secret',
      },
    },
  ],
});
