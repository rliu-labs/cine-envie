// Import from Letterboxd / IMDb / Trakt, "My year", and the "In cinemas" / "Coming soon" pages.
import { test, expect, isTv } from './fixtures.js';

const YEAR = new Date().getFullYear();
const D = `${YEAR}-01-15`;
const LB = 'Date,Name,Year,Letterboxd URI';
const files = [
  { name: 'watched.csv', mimeType: 'text/csv', buffer: Buffer.from(`${LB}\n${D},Le Grand Saut,2021,x\n${D},Les Cartographes,2018,x\n${D},Film Inconnu,1990,x`) },
  { name: 'ratings.csv', mimeType: 'text/csv', buffer: Buffer.from(`${LB},Rating\n${YEAR}-03-02,Les Cartographes,2018,x,4.5`) },
  { name: 'watchlist.csv', mimeType: 'text/csv', buffer: Buffer.from(`${LB}\n${D},Signal,2019,x`) },
  { name: 'imdb-ratings.csv', mimeType: 'text/csv', buffer: Buffer.from(`Const,Your Rating,Date Rated,Title,URL,Title Type,Year\ntt0000105,8,${YEAR}-06-10,The Little Blue Fox,u,Movie,2023`) },
  { name: 'watchlist.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify([{ type: 'show', show: { title: 'Station Céleste', year: 2023, ids: { tmdb: 203 } } }])) },
];

test('import from Letterboxd, IMDb and Trakt, then "My year"', async ({ page, shot }, testInfo) => {
  await page.goto('./#settings');
  await page.locator('#extImp').setInputFiles(files);
  await expect(page.locator('#extMsg')).toContainText('5 titres importés', { timeout: 10_000 });
  await expect(page.locator('#extMsg')).toContainText('Film Inconnu');

  await page.goto('./#lists');
  await expect(page.locator('.seg button[data-v="towatch"]')).toContainText('(2)');
  await expect(page.locator('.seg button[data-v="seen"]')).toContainText('(3)');

  await page.locator('.seg button[data-v="year"]').click();
  await expect(page.locator('.review h3').first()).toContainText(String(YEAR));
  await expect(page.locator('.tile').first()).toContainText('3');
  // 3 movies of 104 min each (runtimes fetched for the imported titles).
  await expect(page.locator('.tiles')).toContainText('5 h');
  await expect(page.locator('.tiles')).toContainText('4.5 ★');
  await expect(page.locator('.bars .bar')).toHaveCount(12);
  await expect(page.locator('#listOut .card')).toHaveCount(2); // the two rated titles
  if (!isTv(testInfo)) await page.locator('.review').scrollIntoViewIfNeeded();
  await shot('24-my-year');
});

test('in cinemas and coming soon', async ({ page, shot }) => {
  await page.goto('./#trending');
  await page.locator('.seg button[data-v="cinema"]').click();
  await expect(page.locator('#trendOut .card')).toHaveCount(12);
  await expect(page.locator('#trendOut .hint').first()).toContainText('France');
  await page.locator('.seg button[data-v="soon"]').click();
  // The title released 3 days ago is left out; the others are sorted by date.
  await expect(page.locator('#trendOut .card')).toHaveCount(9);
  await expect(page.locator('#trendOut .card .why').first()).toContainText('Sortie le');
  await shot('25-coming-soon');
});
