// Security guards: the app refuses to run inside another site's frame, and the pairing page warns
// that a link received from someone else would hand them the key.
import { test, expect } from './fixtures.js';

test('refuses to run inside a frame (clickjacking)', async ({ page, baseURL }) => {
  // An "attacker" page that frames the app. It is served from the test origin, because Chromium's
  // local network checks would block a localhost frame inside a public page.
  await page.route('**/attacker.html', (r) => r.fulfill({ contentType: 'text/html', body: `<iframe src="${baseURL}#pair=cine-AAAAAAAAAAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBB" width="800" height="600"></iframe>` }));
  await page.goto('/attacker.html');
  const frame = page.frameLocator('iframe');
  await expect(frame.locator('main a[target="_blank"]')).toBeVisible();
  await expect(frame.locator('#sendGo')).toHaveCount(0);
  await expect(frame.locator('header nav')).toHaveCount(0);
});

test('the pairing page warns about links sent by someone else', async ({ page }) => {
  await page.goto('/#pair=cine-AAAAAAAAAAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBB');
  await expect(page.locator('#sendGo')).toBeVisible();
  await expect(page.locator('.warn')).toContainText('QR code');
});
