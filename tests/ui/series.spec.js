// Series follow-up episode by episode, new episode alerts and phone notifications through ntfy.
import { test, expect, FAKE_KEY } from './fixtures.js';

// The mocked series have 8 + 6 episodes; S02E04 is the last one aired, S02E05 comes in 10 days.
test('follow a series, mark episodes, see the next ones', async ({ page, shot }) => {
  await page.goto('./#trending');
  await page.locator('.seg button[data-v="tv"]').click();
  await page.locator('#trendOut .card').first().click();
  const dlg = page.locator('#detail');
  await dlg.locator('[data-follow]').click();
  await expect(dlg.locator('.track-state')).toContainText('Prochain : S01E01 · 12 épisodes à rattraper');
  await dlg.locator('#epS').selectOption('1');
  await expect(dlg.locator('#epE')).toHaveValue('8');
  await expect(dlg.locator('.track-state')).toContainText('S02E01 · 4 épisodes');
  await dlg.locator('[data-ep-next]').click();
  await expect(dlg.locator('.track-state')).toContainText('S02E02 · 3 épisodes');
  await dlg.locator('.track').scrollIntoViewIfNeeded();
  await shot('28-series-track', page);
  await dlg.locator('.close').click();

  await page.goto('./#lists');
  await page.locator('.seg button[data-v="shows"]').click();
  await expect(page.locator('.shows li')).toHaveCount(1);
  await page.locator('.shows .ep-next').click();
  await expect(page.locator('.shows li')).toContainText('S02E03 · 2 épisodes');
  await expect(page.locator('.calendar li')).toContainText('S02E05');
  await shot('29-followed-series');
  // Caught up: no "seen" button any more until S02E05 airs.
  await page.locator('.shows .ep-next').click();
  await expect(page.locator('.shows li')).toContainText('S02E04 · 1 épisode à');
  await page.locator('.shows .ep-next').click();
  await expect(page.locator('.shows li')).toContainText('À jour');
  await expect(page.locator('.shows .ep-next')).toHaveCount(0);
});

test.describe('alerts', () => {
  const TOPIC = 'cine-alert-0123456789abcdefghij';
  test.use({
    storage: {
      'cine.tmdbKey': FAKE_KEY, 'cine.lang': 'fr', 'cine.region': 'FR',
      'cine.list': { 'tv:202': { id: 202, media_type: 'tv', title: 'Colocs', status: 'seen', follow: true, progress: { s: 2, e: 3 }, updatedAt: 1 } },
      'cine.watchSnaps': { 'tv:202': { region: 'FR', prov: [337], names: {}, seasons: 2, ep: { s: 2, e: 3 }, at: 0 } },
      'cine.push': TOPIC,
    },
  });

  test('a new episode of a followed series raises an alert, also sent to the phone', async ({ page, relay }) => {
    await page.goto('./#mood');
    await expect(page.locator('#alerts')).toContainText('l\'épisode S02E04 est sorti', { timeout: 8000 });
    await expect.poll(() => (relay.topics.get('') || []).length).toBeGreaterThan(0);
    const sent = JSON.parse(relay.topics.get('')[0]);
    expect(sent.topic).toBe(TOPIC);
    expect(sent.message).toContain('Colocs');
  });

  test('settings: notifications on, test, off', async ({ page, relay, shot }) => {
    await page.goto('./#settings');
    await expect(page.locator('#pushBox code')).toHaveText(TOPIC);
    await expect(page.locator('#pushBox .qr svg')).toBeVisible();
    const before = (relay.topics.get('') || []).length;
    await page.locator('#pushTest').click();
    await expect(page.locator('#pushMsg')).toContainText('Test envoyé');
    expect((relay.topics.get('') || []).length).toBe(before + 1);
    await page.locator('#pushBox').scrollIntoViewIfNeeded();
    await shot('30-notifications');
    await page.locator('#pushOff').click();
    await expect(page.locator('#pushOn')).toBeVisible();
    await page.locator('#pushOn').click();
    await expect(page.locator('#pushBox code')).not.toHaveText(TOPIC);
  });
});
