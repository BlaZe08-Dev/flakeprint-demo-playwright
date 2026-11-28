import { defineConfig, devices } from '@playwright/test';

// A random port per run, so parallel runs (e.g. `flakeprint stress`) never share a server.
// Set once in the main process; Playwright's worker processes inherit it.
process.env.PORT ??= String(3000 + Math.floor(Math.random() * 1000));
const baseURL = `http://localhost:${process.env.PORT}`;

export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.ts',
  fullyParallel: true,
  workers: 2,
  // No in-framework retries: a test that passes on retry inside one attempt is only "suspected flaky" to Flakeprint.
  // CI re-runs the failed job instead ("Re-run failed jobs"), so the flip is "confirmed flaky" on the same commit.
  retries: 0,
  reporter: [
    ['list'],
    ['junit', { outputFile: 'reports/junit.xml' }],
    ['./scripts/junit-file-reporter.ts', { outputFile: 'reports/junit.xml', testDir: 'tests' }],
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node server.js',
    url: baseURL,
  },
});
