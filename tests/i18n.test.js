import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES, guessCountry, DEFAULT_LANG, countryOptions, countryName, setLang, getLang, intlLang, LANGS, t, moodLabel } from '../js/i18n.js';
import { genreMaps } from '../js/mood.js';

test('default country inferred from the browser language', () => {
  assert.equal(guessCountry(['fr-BE', 'fr']), 'BE');
  assert.equal(guessCountry(['de-CH']), 'CH');
  assert.equal(guessCountry(['en-US', 'en']), 'US');
  assert.equal(guessCountry(['ar-MA']), 'MA');
  assert.equal(guessCountry(['fr-CA']), 'CA');
  assert.equal(guessCountry(['en']), 'FR'); // no country in the language tag
  assert.equal(guessCountry([]), 'FR');
});

test('default language', () => {
  assert.equal(DEFAULT_LANG, 'en');
  setLang('xx');
  assert.equal(getLang(), 'en');
});

test('country list is complete, without duplicates and sorted', () => {
  const opts = countryOptions('fr');
  assert.equal(opts.length, COUNTRIES.length);
  assert.ok(['FR', 'GB', 'CH', 'US', 'CA', 'MA', 'BR', 'JP', 'AU', 'SN'].every((c) => COUNTRIES.includes(c)));
  assert.equal(new Set(COUNTRIES).size, COUNTRIES.length);
  assert.ok(COUNTRIES.every((c) => /^[A-Z]{2}$/.test(c)));
  const names = opts.map((o) => o[1]);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'fr')));
});

test('every string exists in all 7 languages', async () => {
  const src = await import('node:fs').then((fs) => fs.readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8'));
  const keys = (block) => [...block.matchAll(/(?:^\s{4}|, )(\w+): /gm)].map((m) => m[1]).sort();
  const block = (l) => src.split(new RegExp(`^\\s{2}${l}: \\{$`, 'm'))[1].split(/^\s{2}(?:\w+: \{|\};)$/m)[0].split(/^\s{4}moods:/m)[0];
  const fr = keys(block('fr'));
  assert.ok(fr.length > 90, `${fr.length} keys`);
  assert.deepEqual(keys(block('en')), fr);
  for (const l of ['es', 'de', 'it', 'pt']) assert.deepEqual(keys(block(l)), fr, l);
  assert.deepEqual(keys(block('ary')), fr);
});

test('Darija: 3rd language, country names in French, translated moods', () => {
  assert.deepEqual(LANGS.map((l) => l[0]), ['en', 'ary', 'de', 'es', 'fr', 'it', 'pt']);
  const rest = LANGS.slice(1).map((l) => l[1]);
  assert.deepEqual(rest, [...rest].sort((a, b) => a.localeCompare(b)));
  setLang('ary');
  assert.equal(getLang(), 'ary');
  assert.equal(t('find'), '9elleb');
  assert.equal(moodLabel('funny'), 'd7k');
  assert.equal(intlLang(), 'fr');
  assert.equal(countryName('BE'), 'Belgique');
  setLang('xx');
  assert.equal(getLang(), 'en');
});

test('interface and mood translations', () => {
  setLang('en');
  assert.equal(t('find'), 'Find');
  assert.equal(moodLabel('funny'), 'funny');
  setLang('fr');
  assert.equal(t('find'), 'Trouver');
  assert.equal(moodLabel('funny'), 'drôle');
});

test('genre names in both languages', () => {
  assert.equal(genreMaps('fr').movie[35], 'Comédie');
  assert.equal(genreMaps('en').movie[35], 'Comedy');
  assert.deepEqual(Object.keys(genreMaps('fr').tv), Object.keys(genreMaps('en').tv));
});

test('Spanish: interface, countries and genres', () => {
  setLang('es');
  assert.equal(t('find'), 'Buscar');
  assert.equal(moodLabel('funny'), 'divertida');
  assert.equal(intlLang(), 'es');
  assert.equal(countryName('DE'), 'Alemania');
  assert.equal(genreMaps('es').movie[27], 'Terror');
  assert.deepEqual(Object.keys(genreMaps('es').movie), Object.keys(genreMaps('fr').movie));
  assert.deepEqual(Object.keys(genreMaps('es').tv), Object.keys(genreMaps('fr').tv));
  setLang('fr');
});

test('German, Italian, Portuguese: interface, countries, genres and TMDB language', () => {
  const cases = { de: ['Finden', 'lustig', 'Frankreich', 'Komödie'], it: ['Trova', 'divertente', 'Francia', 'Commedia'], pt: ['Procurar', 'divertido', 'França', 'Comédia'] };
  for (const [l, [find, funny, france, comedy]] of Object.entries(cases)) {
    setLang(l);
    assert.equal(t('find'), find);
    assert.equal(moodLabel('funny'), funny);
    assert.equal(intlLang(), l);
    assert.equal(countryName('FR'), france);
    assert.equal(genreMaps(l).movie[35], comedy);
    assert.deepEqual(Object.keys(genreMaps(l).movie), Object.keys(genreMaps('fr').movie));
    assert.deepEqual(Object.keys(genreMaps(l).tv), Object.keys(genreMaps('fr').tv));
  }
  setLang('fr');
});

test('title counts use the singular for one title', () => {
  const singular = { fr: '1 titre)', en: '1 title)', es: '1 título)', de: '1 Titel)', it: '1 titolo)', pt: '1 título)', ary: '1 titre)' };
  for (const [code] of LANGS) {
    setLang(code);
    assert.ok(t('sendLists')(1).endsWith(singular[code]), `${code}: ${t('sendLists')(1)}`);
    assert.ok(!t('sendLists')(2).endsWith(singular[code]), `${code}: ${t('sendLists')(2)}`);
    assert.ok(t('pairGot')(1).includes(singular[code]), `${code}: ${t('pairGot')(1)}`);
    assert.ok(!/\b1 (titres|titles|títulos|titoli)\b/.test(t('imported')(1)), `${code}: ${t('imported')(1)}`);
  }
});
