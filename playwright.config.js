import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
// WebGL 2 in Chrome without a GPU (CI machines and cloud containers).
const chromeWebGL = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };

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
  },
  projects: [
    // Chrome: every test.
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1000, height: 640 }, launchOptions: chromeWebGL } },
    // Phones and tablets run the tests tagged @mobile: an Android phone (Chrome),
    // and an iPad and an iPhone (WebKit, Safari's engine).
    { name: 'android', use: { ...devices['Pixel 7'], launchOptions: chromeWebGL }, grep: /@mobile/ },
    { name: 'ipad', use: { ...devices['iPad (gen 7)'] }, grep: /@mobile/ },
    { name: 'iphone', use: { ...devices['iPhone 13'] }, grep: /@mobile/ },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
