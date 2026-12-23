import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const appPages = [
  'index.html', 'chi-siamo.html', 'collezione.html', 'faq.html',
  'tracking.html', 'contatti.html', 'account.html',
];
const locales = [
  'it', 'en', 'fr', 'es', 'de', 'pt', 'nl', 'pl', 'ro', 'sv',
  'no', 'da', 'el', 'tr', 'ar', 'zh', 'ja', 'ko', 'ru',
];

test('every app page loads generated locales and daily rates before app.js', () => {
  for (const page of appPages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    const generatedAt = html.indexOf('assets/i18n-generated.js');
    const ratesAt = html.indexOf('assets/rates.js');
    const appAt = html.indexOf('assets/app.js');
    assert.ok(generatedAt >= 0, `${page} must load generated locale data`);
    assert.ok(ratesAt > generatedAt, `${page} must load daily rates after locale data`);
    assert.ok(appAt > ratesAt, `${page} must load app.js after daily rates`);
  }
});

test('terms uses the shared picker, which offers the full locale set', () => {
  const html = fs.readFileSync(path.join(root, 'termini.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'assets', 'app.js'), 'utf8');
  const generatedAt = html.indexOf('assets/i18n-generated.js');
  assert.ok(generatedAt > html.indexOf('assets/i18n.js'));
  assert.ok(html.indexOf('assets/app.js') > generatedAt, 'the shared picker must load after the locales');
  assert.match(html, /id="langBtn"/, 'the language button must be in the menu');
  const list = app.slice(app.indexOf('const LANGS='), app.indexOf('const LANG_BY_CODE='));
  const codes = Array.from(list.matchAll(/code:\s*'([a-z]{2})'/g), (match) => match[1]);
  assert.deepEqual(codes, locales);
});

test('app delegates live exchange-rate loading to the daily cache module', () => {
  const source = fs.readFileSync(path.join(root, 'assets', 'app.js'), 'utf8');
  assert.match(source, /window\.BL_RATES\.getRates\(\)/);
  assert.doesNotMatch(source, /fetch\('https:\/\/open\.er-api\.com\/v6\/latest\/EUR'/);
});

test('every page using the open rates displays the required discreet attribution', () => {
  for (const page of appPages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(
      html,
      /<a class="fx-attribution" href="https:\/\/www\.exchangerate-api\.com"[^>]*>Rates By Exchange Rate API<\/a>/,
      `${page} must attribute the daily exchange-rate provider`,
    );
  }
});

test('the i18n core sets right-to-left direction only for Arabic', () => {
  const source = fs.readFileSync(path.join(root, 'assets', 'i18n.js'), 'utf8');
  assert.match(source, /document\.documentElement\.dir=lang==='ar'\?'rtl':'ltr'/);
});

test('Arabic and CJK locales receive readable native-script typography', () => {
  const css = fs.readFileSync(path.join(root, 'nero', 'base.css'), 'utf8');
  assert.match(css, /html\[lang="ar"\]\{--f:/);
  assert.match(css, /html\[lang="zh"\],html\[lang="ja"\],html\[lang="ko"\]\{--f:/);
  assert.match(css, /html\[lang="ar"\] \[data-i\][^{]*\{[^}]*letter-spacing:0!important;[^}]*text-transform:none!important/);
  assert.match(css, /html\[lang="ar"\][^{]*\{[^}]*direction:ltr;[^}]*unicode-bidi:isolate/);
  for (const page of [...appPages, 'termini.html']) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.match(html, /nero\/base\.css/, `${page} must load the shared typography`);
  }
});
