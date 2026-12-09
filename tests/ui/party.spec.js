// Movie night together: this screen hosts, two phones (without a TMDB key) scan the QR code and vote.
import { devices } from '@playwright/test';
import { test, expect } from './fixtures.js';
import { installMocks } from './mocks.js';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

async function scanQr(locator) {
  const png = PNG.sync.read(await locator.screenshot());
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data || null;
}

async function phone(browser, relay, name) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'fr-FR', colorScheme: 'dark', serviceWorkers: 'block' });
  await installMocks(ctx, { relay });
  await ctx.addInitScript((n) => { localStorage.setItem('cine.lang', 'fr'); localStorage.setItem('cine.partyName', n); }, name);
  return ctx;
}

test('two guests vote, the titles both like come out as a match', async ({ page, browser, relay, shot }) => {
  await page.goto('./#mood');
  await page.locator('#moodInput').fill('une comédie');
  await page.locator('#moodInput').press('Enter');
  await expect(page.locator('#moodOut .card').first()).toBeVisible();
  await page.locator('#partyBtn').click();
  const qr = page.locator('.party-host .qr svg');
  await expect(qr).toBeVisible();
  const link = await scanQr(qr);
  expect(link).toMatch(/#party=cine-[\w-]+\.[\w-]+$/);
  await expect(page.locator('#partyBoard')).toContainText('En attente');

  // Each guest likes the 1st and 3rd titles and says no to the others (keyboard on one, buttons on the other).
  const guests = [];
  for (const [i, name] of ['Alex', 'Sam'].entries()) {
    const ctx = await phone(browser, relay, name);
    const g = await ctx.newPage();
    await g.goto(link);
    await g.locator('#partyJoin button').click();
    await expect(g.locator('#swipeCard')).toBeVisible();
    const total = Number((await g.locator('#partyStage .hint').first().textContent()).match(/sur (\d+)/)[1]);
    for (let n = 0; n < total; n++) {
      const yes = n === 0 || n === 2;
      if (i === 0) await g.keyboard.press(yes ? 'ArrowRight' : 'ArrowLeft');
      else await g.locator(yes ? '#voteYes' : '#voteNo').click();
    }
    await expect(g.locator('.party-done')).toBeVisible();
    guests.push([ctx, g]);
  }
  await expect(page.locator('#partyBoard .match')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#partyBoard .grid').first().locator('.card')).toHaveCount(2);
  await expect(page.locator('#partyBoard')).toContainText('Alex');
  await expect(page.locator('#partyBoard')).toContainText('Sam');
  await shot('26-party-host');
  // Guests see the match too.
  await expect(guests[1][1].locator('#partyBoard .match')).toBeVisible({ timeout: 15_000 });
  for (const [ctx] of guests) await ctx.close();
});

test('the vote card swipes', async ({ page, browser, relay, shot }) => {
  await page.goto('./#party');
  const link = await scanQr(page.locator('.party-host .qr svg'));
  const ctx = await phone(browser, relay, 'Lou');
  const g = await ctx.newPage();
  await g.goto(link);
  await g.locator('#partyJoin button').click();
  const card = g.locator('#swipeCard');
  await expect(card).toBeVisible();
  await expect(g.locator('#partyStage .hint').first()).toContainText('Titre 1');
  await g.screenshot({ path: `${test.info().outputDir}/vote.png` });
  const box = await card.boundingBox();
  await g.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await g.mouse.down();
  await g.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2, { steps: 6 });
  await g.mouse.up();
  await expect(g.locator('#partyStage .hint').first()).toContainText('Titre 2');
  await shot('27-party-vote', g);
  await ctx.close();
});
