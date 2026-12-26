import { defineConfig } from '@playwright/test';

const ADDRESS = 'http://localhost:4173';
/** Draws on the processor instead of the graphics card, so that every machine sees the same thing. Slowly, hence the patience below. */
const IN_SOFTWARE = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-compositing'];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Every visit draws on all the processors there are, and a rented machine has few.
  workers: process.env.CI ? 1 : 2,
  timeout: 480_000,
  expect: { timeout: 150_000 },
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: ADDRESS,
    channel: 'chrome',
    viewport: { width: 640, height: 400 },
    launchOptions: { args: [...IN_SOFTWARE, '--autoplay-policy=no-user-gesture-required'] },
    trace: 'on-first-retry',
  },
  webServer: { command: 'npm run build && npm run preview', url: ADDRESS, reuseExistingServer: !process.env.CI },
});
