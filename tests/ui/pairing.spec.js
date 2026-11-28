// First launch without a key, and phone -> TV transfer by QR code through a mocked ntfy.sh relay.
import { devices } from '@playwright/test';
import { test, expect, isTv, FAKE_KEY } from './fixtures.js';
import { installMocks } from './mocks.js';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

// Decodes a QR code element from a screenshot, like a phone camera would.
async function scanQr(locator) {
  const png = PNG.sync.read(await locator.screenshot());
  const code = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return code?.data || null;
}

test.describe('without a TMDB key', () => {
  test.use({ storage: { 'cine.lang': 'fr', 'cine.region': 'FR' } });

  test('welcome screen shows the key form and the QR code', async ({ page, shot }, testInfo) => {
    await page.goto('./');
    await expect(page.locator('#keyForm')).toBeVisible();
    await expect(page.locator('#pairQr svg')).toBeVisible();
    await expect(page.locator('#pairMsg')).not.toBeEmpty();
    // On a TV the QR code comes first (nothing to type with a remote); elsewhere the key form does.
    const qrFirst = await page.evaluate(() => !!(document.querySelector('#pairBox').compareDocumentPosition(document.querySelector('#keyForm')) & Node.DOCUMENT_POSITION_FOLLOWING));
    expect(qrFirst).toBe(isTv(testInfo));
    await shot('15-welcome-qr');
  });

  test('a rejected key shows an error, a valid one opens the app', async ({ page, context }) => {
    await page.goto('./');
    await page.locator('#keyInput').fill('wrong-key');
    await context.unroute('https://api.themoviedb.org/**');
    await context.route('https://api.themoviedb.org/**', (r) => r.fulfill({ status: 401, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
    await page.locator('#keyForm button').click();
    await expect(page.locator('#keyMsg')).toContainText(/refus|401/i);

    await context.unroute('https://api.themoviedb.org/**');
    await installMocks(context);
    await page.locator('#keyInput').fill(FAKE_KEY);
    await page.locator('#keyForm button').click();
    await expect(page.locator('#moodInput')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('cine.tmdbKey'))).toBe(FAKE_KEY);
  });

  test('phone scans the QR code and sends its settings to this screen', async ({ page, browser, relay, shot }) => {
    // This device (the receiver) shows the QR code; the "phone camera" reads it from a screenshot.
    await page.goto('./');
    const qr = page.locator('#pairQr svg');
    await expect(qr).toBeVisible();
    const link = await scanQr(qr);
    expect(link).toMatch(/#pair=cine-[\w-]+\.[\w-]+$/);
    expect(new URL(link).origin).toBe(new URL(page.url()).origin);

    // The phone, already set up, with one title in its list.
    const phoneCtx = await browser.newContext({ ...devices['Pixel 7'], locale: 'fr-FR', colorScheme: 'dark', serviceWorkers: 'block', baseURL: test.info().project.use.baseURL });
    await installMocks(phoneCtx, { relay });
    await phoneCtx.addInitScript((key) => {
      if (sessionStorage.getItem('__seeded')) return;
      sessionStorage.setItem('__seeded', '1');
      localStorage.setItem('cine.tmdbKey', key);
      localStorage.setItem('cine.lang', 'fr');
      localStorage.setItem('cine.region', 'FR');
      localStorage.setItem('cine.theme', 'light');
      localStorage.setItem('cine.list', JSON.stringify({ 'movie:103': { id: 103, media_type: 'movie', title: 'Les Étoiles de Juillet', poster_path: '/poster-103.jpg', genre_ids: [18], status: 'towatch', updatedAt: 5 } }));
    }, FAKE_KEY);
    const phone = await phoneCtx.newPage();
    await phone.goto(link);
    await expect(phone.locator('#sendGo')).toBeVisible();
    await expect(phone.locator('#sendLists')).toBeChecked();
    await phone.locator('#sendGo').click();
    await expect(phone.locator('#sendMsg')).not.toBeEmpty();
    await expect(phone.locator('#sendGo')).toHaveCount(0);
    await expect(phone).toHaveURL(/#mood$/); // the pairing link is removed from the history
    await shot('16-phone-sent', phone);

    // The receiver decrypts it and opens the app with the phone's key, theme and list.
    await expect(page.locator('#pairMsg')).toContainText('1');
    await expect(page.locator('#moodInput')).toBeVisible({ timeout: 8000 });
    expect(await page.evaluate(() => localStorage.getItem('cine.tmdbKey'))).toBe(FAKE_KEY);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.goto('./#lists');
    await expect(page.locator('#listOut .card')).toHaveCount(1);
    await shot('17-received-list');
    await phoneCtx.close();
  });
});
