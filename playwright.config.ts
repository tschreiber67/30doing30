import { defineConfig } from '@playwright/test';

// End-to-end tests drive the real game in Chrome with software WebGL, the
// slowest renderer the game supports; timeouts are generous on purpose.

// Tests tagged @perf run only via `npm run test:perf` (or PERF=1).
const perf = !!process.env.PERF || process.env.npm_lifecycle_event === 'test:perf';

export default defineConfig({
  testDir: 'tests/e2e',
  grep: perf ? /@perf/ : undefined,
  grepInvert: perf ? undefined : /@perf/,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    viewport: { width: 1280, height: 800 },
    // Use an installed Chrome when Playwright's bundled browser is absent: PW_CHANNEL=chrome
    channel: process.env.PW_CHANNEL || undefined,
    // Software WebGL by default. PW_GPU=1 uses the real GPU.
    launchOptions: {
      args: process.env.PW_GPU ? [] : ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    },
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
