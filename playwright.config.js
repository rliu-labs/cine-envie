// UI tests (Playwright): phone, desktop and TV layouts against a mocked TMDB.
//   npm install
//   npx playwright install chromium
//   npm run test:ui                 -> screenshots in ui-screens/<device>/, report in playwright-report/
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
// A Samsung Tizen TV browser: the app switches to TV mode by itself, as on a real TV.
const TV_UA = 'Mozilla/5.0 (SMART-TV; Linux; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/5.0 Chrome/94.0.4606.31 TV Safari/537.36';

export default defineConfig({
  testDir: 'tests/ui',
  testMatch: '*.spec.js',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}/`,
    locale: 'fr-FR',
    colorScheme: 'dark',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'tv', use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 }, userAgent: TV_UA } },
  ],
  webServer: {
    command: `node tests/ui/server.mjs ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
});
