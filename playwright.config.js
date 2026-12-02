import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

/**
 * Smoke tests for the built site (run `npm run build` first; `npm run test:all`
 * does validate + build + test). The 3D map runs on software WebGL here, so
 * timeouts are generous. Screenshots of key views are attached to the report
 * for a person to look at; they are not compared pixel by pixel.
 */
export default defineConfig({
  testDir: 'tests',
  timeout: 240_000,
  expect: { timeout: 60_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    trace: 'off',
    screenshot: 'only-on-failure',
    // WebGL 2 without a GPU (CI machines and this container).
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1000, height: 640 } } },
    // Phones run the tests tagged @phone.
    { name: 'phone', use: { ...devices['Pixel 7'] }, grep: /@phone/ },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
