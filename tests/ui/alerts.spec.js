// "To watch" alerts: a title from the list arrives on one of my services and gets a new season.
import { test, expect, FAKE_KEY } from './fixtures.js';

// "Les Héritiers" (tv:206) is in "to watch". The last check saw it on no service and with 1 season;
// the mocked TMDB now has it on Netflix (one of the default services) with 2 seasons.
test.use({
  storage: {
    'cine.tmdbKey': FAKE_KEY,
    'cine.lang': 'fr',
    'cine.region': 'FR',
    'cine.list': { 'tv:206': { id: 206, media_type: 'tv', title: 'Les Héritiers', poster_path: '/poster-206.jpg', genre_ids: [18], status: 'towatch', updatedAt: 1 } },
    'cine.watchSnaps': { 'tv:206': { region: 'FR', prov: [], names: {}, seasons: 1, at: 0 } },
  },
  tmdbState: { details: { 'tv:206': { 'watch/providers': { results: { FR: { flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/logo-8.jpg' }] } } } } } },
});

test('alert banner on the Mood page, open and dismiss', async ({ page, shot }) => {
  await page.goto('./#mood');
  const box = page.locator('#alerts');
  await expect(box).toBeVisible({ timeout: 8000 });
  await expect(box.locator('li')).toHaveCount(2);
  await expect(box).toContainText('Les Héritiers');
  await expect(box).toContainText('Netflix');
  await expect(box).toContainText('saison 2');
  await shot('14-alerts');

  // Not shown on other pages.
  await page.goto('./#trending');
  await expect(box).toBeHidden();
  await page.goto('./#lists');
  await expect(box).toBeVisible();

  // Opening an alert shows the title page and removes the alerts for that title.
  await box.locator('.alert-open').first().click();
  await expect(page.locator('#detail h2')).toContainText('Les Héritiers');
  await page.locator('#detail .close').click();
  await expect(box).toBeHidden();

  // The next check (a day later) finds nothing new.
  const snaps = await page.evaluate(() => JSON.parse(localStorage.getItem('cine.watchSnaps')));
  expect(snaps['tv:206']).toMatchObject({ prov: [8], seasons: 2 });
});

test('"Hide all" clears the banner', async ({ page }) => {
  await page.goto('./#lists');
  const box = page.locator('#alerts');
  await expect(box).toBeVisible({ timeout: 8000 });
  await box.locator('[data-clear]').click();
  await expect(box).toBeHidden();
  await page.reload();
  await page.waitForTimeout(2000);
  await expect(box).toBeHidden();
});
