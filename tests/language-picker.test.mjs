import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..');
const preferencesSource = fs.readFileSync(path.join(root, 'assets', 'preferences.js'), 'utf8');
const appSource = preferencesSource + '\n' + fs.readFileSync(path.join(root, 'assets', 'app.js'), 'utf8');

function extractLiteral(name, nextMarker) {
  const startToken = `const ${name}=`;
  const start = appSource.indexOf(startToken);
  const end = appSource.indexOf(nextMarker, start + startToken.length);
  assert.ok(start >= 0 && end > start, `cannot extract ${name} from app.js or preferences.js`);
  const literal = appSource.slice(start + startToken.length, end).trim().replace(/;$/, '');
  return vm.runInNewContext(`(${literal})`);
}

function extractFunction(name, nextName) {
  const start = appSource.indexOf(`function ${name}(`);
  const end = appSource.indexOf(`function ${nextName}(`, start + 1);
  assert.ok(start >= 0 && end > start, `cannot extract ${name} from app.js or preferences.js`);
  return appSource.slice(start, end).trim();
}

test('language picker exposes exactly the supported languages in product order with native names and flags', () => {
  const languages = extractLiteral('LANGS', 'const LANG_BY_CODE=');
  const visibleEntries = Array.from(languages, ({ code, name, flag }) => ({ code, name, flag }));

  assert.deepEqual(visibleEntries, [
    { code: 'it', name: 'Italiano', flag: '🇮🇹' },
    { code: 'en', name: 'English', flag: '🇬🇧' },
    { code: 'fr', name: 'Français', flag: '🇫🇷' },
    { code: 'es', name: 'Español', flag: '🇪🇸' },
    { code: 'de', name: 'Deutsch', flag: '🇩🇪' },
    { code: 'pt', name: 'Português', flag: '🇵🇹' },
    { code: 'nl', name: 'Nederlands', flag: '🇳🇱' },
    { code: 'pl', name: 'Polski', flag: '🇵🇱' },
    { code: 'ro', name: 'Română', flag: '🇷🇴' },
    { code: 'sv', name: 'Svenska', flag: '🇸🇪' },
    { code: 'no', name: 'Norsk', flag: '🇳🇴' },
    { code: 'da', name: 'Dansk', flag: '🇩🇰' },
    { code: 'el', name: 'Ελληνικά', flag: '🇬🇷' },
    { code: 'tr', name: 'Türkçe', flag: '🇹🇷' },
    { code: 'ar', name: 'العربية', flag: '🇸🇦' },
    { code: 'zh', name: '中文', flag: '🇨🇳' },
    { code: 'ja', name: '日本語', flag: '🇯🇵' },
    { code: 'ko', name: '한국어', flag: '🇰🇷' },
    { code: 'ru', name: 'Русский', flag: '🇷🇺' },
  ]);

  const list = { innerHTML: '' };
  const sandbox = {
    LANGS: languages,
    pickerMode: 'lang',
    curLang: 'it',
    document: { getElementById: () => list },
    escHtml: (value) => String(value),
    siteText: (_key, fallback) => fallback,
  };
  vm.runInNewContext(`${extractFunction('buildPickerList', 'togglePicker')}; buildPickerList('');`, sandbox);
  const renderedEntries = Array.from(
    list.innerHTML.matchAll(/<span class="pick-code">([^<]+)<\/span><span class="pick-name">([^<]+)<\/span>/g),
    (match) => ({ flag: match[1], name: match[2] }),
  );
  assert.deepEqual(
    renderedEntries,
    visibleEntries.map(({ flag, name }) => ({ flag, name })),
    'the visible picker rows must show each flag beside its native language name',
  );
});

function loadPreferences(storage, legacy = false) {
  const changes = [];
  const controls = { currSel: { value: '' }, langBtnLabel: {}, currBtnLabel: {}, pickerList: {} };
  const sandbox = {
    window: {},
    localStorage: storage,
    document: {
      getElementById(id) { return controls[id] || null; },
      querySelectorAll(selector) { return selector === '#currSel,#geoCurr' ? [controls.currSel] : []; },
      addEventListener() {},
      dispatchEvent(event) { changes.push(event); },
    },
    CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } },
    renderPrices() {},
  };
  vm.runInNewContext(preferencesSource, sandbox);
  if (legacy) vm.runInNewContext(extractFunction('setCurr', 'toggleHomeVideoPause'), sandbox);
  return { sandbox, controls, changes, prefs: sandbox.window.BL_PREFS };
}

test('choosing a currency leaves the selected language unchanged', () => {
  const writes = [];
  const { sandbox, prefs, controls, changes } = loadPreferences({
    getItem() { return null; },
    setItem(key, value) { writes.push([key, value]); },
  }, true);
  sandbox.selectCurr('USD');

  assert.equal(prefs.currency(), 'USD');
  assert.equal(controls.currSel.value, 'USD');
  assert.equal(prefs.language(), 'it');
  assert.deepEqual(writes, [['bl_curr', 'USD']], 'currency selection must never write the language preference');
  assert.equal(changes[0].type, 'bl:preferencechange');
});

test('catalog picker shares saved preferences with other pages after reopening', () => {
  const storage = new Map([['bl_lang', 'en'], ['bl_curr', 'USD']]);
  const { sandbox, controls, changes, prefs } = loadPreferences({
    getItem: key => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
  });
  assert.equal(controls.langBtnLabel.textContent, '🇬🇧 EN');
  assert.equal(controls.currBtnLabel.textContent, '$ USD');
  sandbox.selectLang('de');
  sandbox.selectCurr('GBP');
  assert.equal(changes.length, 2);
  assert.equal(storage.get('bl_lang'), 'de');
  assert.equal(storage.get('bl_curr'), 'GBP');
  storage.set('bl_lang', 'it');
  storage.set('bl_curr', 'EUR');
  prefs.sync();
  assert.equal(controls.langBtnLabel.textContent, '🇮🇹 IT');
  assert.equal(controls.currBtnLabel.textContent, '€ EUR');
  sandbox.window.BL_MENU_TEXT = key => key === 'picker_empty' ? 'Nessuna corrispondenza' : null;
  sandbox.buildPickerList('xxx');
  assert.match(controls.pickerList.innerHTML, /Nessuna corrispondenza/);
});

test('catalog picker keeps in-memory preferences when storage is disabled', () => {
  function unavailable() { throw new Error('Storage disabled'); }
  const { prefs, sandbox } = loadPreferences({ getItem: unavailable, setItem: unavailable });
  sandbox.selectLang('de');
  sandbox.selectCurr('JPY');
  sandbox.selectLang('constructor');
  sandbox.selectCurr('bad');
  prefs.sync();
  assert.equal(prefs.language(), 'de');
  assert.equal(prefs.currency(), 'JPY');
});

test('every currency already configured in the app hydrates both currency dropdowns', () => {
  const currencies = extractLiteral('CURRENCIES', 'const CUR=');
  const codes = Array.from(currencies, (currency) => currency.code);
  assert.deepEqual(codes, [
    'EUR', 'USD', 'GBP', 'CHF', 'JPY', 'CNY', 'AUD', 'CAD', 'NZD', 'SEK', 'NOK', 'DKK',
    'ISK', 'PLN', 'CZK', 'HUF', 'RON', 'BGN', 'TRY', 'RUB', 'UAH', 'AED', 'SAR', 'QAR',
    'KWD', 'BHD', 'ILS', 'INR', 'IDR', 'MYR', 'SGD', 'HKD', 'TWD', 'KRW', 'THB', 'PHP',
    'VND', 'ZAR', 'EGP', 'MAD', 'BRL', 'MXN', 'ARS', 'CLP', 'COP', 'PEN',
  ]);
  assert.equal(new Set(codes).size, 46);
  assert.match(appSource, /document\.querySelectorAll\('#currSel,#geoCurr'\)/);
  assert.match(appSource, /CURRENCIES\.map\(function\(currency\)/);
  assert.match(appSource, /currencyDisplayName\(currency\)/);
});

test('the offline fallback covers every configured currency until the daily rates arrive', () => {
  const currencies = extractLiteral('CURRENCIES', 'const CUR=');
  const fallbackRates = extractLiteral('rates', 'function langBase(');
  const missing = Array.from(currencies, (currency) => currency.code)
    .filter((code) => !(code in fallbackRates) || !(fallbackRates[code] > 0));
  assert.deepEqual(missing, [], `missing positive fallback rates for: ${missing.join(', ')}`);
  assert.equal(fallbackRates.EUR, 1);
});

test('currency amounts use the full locale selected in the language picker', () => {
  const languages = extractLiteral('LANGS', 'const LANG_BY_CODE=');
  const byCode = Object.fromEntries(Array.from(languages, (language) => [language.code, language]));
  const locales = {
    it: 'it-IT', en: 'en-GB', fr: 'fr-FR', es: 'es-ES', de: 'de-DE',
    pt: 'pt-PT', nl: 'nl-NL', pl: 'pl-PL', ro: 'ro-RO', sv: 'sv-SE',
    no: 'no-NO', da: 'da-DK', el: 'el-GR', tr: 'tr-TR', ar: 'ar-SA',
    zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', ru: 'ru-RU',
  };

  for (const [code, locale] of Object.entries(locales)) {
    assert.equal(byCode[code]?.locale, locale, `${code} must use the full ${locale} locale`);
  }

  function format(language, currency, amount) {
    const sandbox = {
      curLang: language,
      curCurr: currency,
      rates: { [currency]: 1 },
      CUR: { [currency]: { code: currency, sym: currency } },
      LANG_BY_CODE: byCode,
      Intl,
    };
    return vm.runInNewContext(`(()=>{${extractFunction('fmt', 'fetchRates')}\nreturn fmt(${amount});})()`, sandbox);
  }

  for (const [language, currency] of [
    ['it', 'EUR'],
    ['en', 'GBP'],
    ['pl', 'PLN'],
    ['ar', 'AED'],
    ['ja', 'JPY'],
  ]) {
    const expected = new Intl.NumberFormat(locales[language], {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(1234);
    assert.equal(format(language, currency, 1234), expected, `${language}/${currency} must follow ${locales[language]}`);
  }
});

test('selecting Arabic enables RTL and every other language restores LTR', () => {
  const languages = extractLiteral('LANGS', 'const LANG_BY_CODE=');
  const byCode = Object.fromEntries(Array.from(languages, (language) => [language.code, language]));
  const documentElement = { lang: 'it', dir: 'ltr' };
  const sandbox = {
    LANG_BY_CODE: byCode,
    curLang: 'it',
    localStorage: { setItem() {} },
    document: {
      documentElement,
      querySelectorAll: () => [],
      getElementById: () => null,
    },
    T: { it: {}, en: {} },
    EXTRA_T: { it: {}, en: {} },
    TRUST_LBL: { it: [], en: [] },
    langBase(code) {
      return byCode[code]?.base || code || 'it';
    },
    syncLangSelects() {},
    render() {},
    window: { BL_I18N: { apply() {} } },
    location: { hash: '' },
    syncDefaultCountry() {},
    updatePickerLabels() {},
    ckCurrentProduct: null,
  };

  vm.runInNewContext(extractFunction('setLang', 'setCurr'), sandbox);
  sandbox.setLang('ar');
  assert.equal(documentElement.lang, 'ar');
  assert.equal(documentElement.dir, 'rtl');

  sandbox.setLang('ja');
  assert.equal(documentElement.lang, 'ja');
  assert.equal(documentElement.dir, 'ltr');
});
