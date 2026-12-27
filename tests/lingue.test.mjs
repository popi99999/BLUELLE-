// Bluèlle — le 19 lingue: stesse voci, stesse etichette, stessi valori; l'italiano è quello scritto nelle pagine.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const leggi = f => readFileSync(join(RADICE, f), 'utf8');
const MOTORE = leggi('nero/sito.js');
const LINGUE = [...MOTORE.slice(MOTORE.indexOf('var LINGUE='), MOTORE.indexOf('];', MOTORE.indexOf('var LINGUE='))).matchAll(/\['(\w\w)','([^']+)','([\w-]+)'\]/g)].map(m => m[1]);
const D = Object.fromEntries(LINGUE.map(l => [l, JSON.parse(leggi(`nero/lingue/${l}.json`))]));
const senzaSpan = s => s.replace(/<\/?span>/g, '');                     // tiene unite parole come «T-Shirt»: dove la parola non c'è, non serve
const etichette = s => (senzaSpan(s).match(/<\/?[a-z]+/g) || []).join(' ');
const valori = s => (s.match(/\{\w+\}/g) || []).sort().join(' ');
const pulito = s => s.replaceAll('&amp;', '&').replaceAll('&nbsp;', '\u00a0').replaceAll('&middot;', '·').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'");

test('le lingue sono 19, nell’ordine del menu, e ognuna ha il suo file', () => {
  assert.deepEqual(LINGUE, ['it', 'en', 'fr', 'es', 'de', 'pt', 'nl', 'pl', 'ro', 'sv', 'no', 'da', 'el', 'tr', 'ar', 'zh', 'ja', 'ko', 'ru']);
  assert.deepEqual(readdirSync(join(RADICE, 'nero/lingue')).sort(), LINGUE.map(l => l + '.json').sort());
});

test('ogni lingua ha le stesse voci dell’italiano, nessuna vuota', () => {
  const chiavi = Object.keys(D.it);
  assert.ok(chiavi.length > 500);
  for (const l of LINGUE) {
    assert.deepEqual(Object.keys(D[l]).filter(k => !(k in D.it)), [], `${l}: voci in più`);
    assert.deepEqual(chiavi.filter(k => !(k in D[l])), [], `${l}: voci che mancano`);
    assert.deepEqual(chiavi.filter(k => typeof D[l][k] !== 'string' || (!D[l][k].trim() && D.it[k].trim())), [], `${l}: voci vuote`);
  }
});

test('etichette e valori tra graffe sono quelli dell’italiano; niente codice, niente entità', () => {
  for (const l of LINGUE) for (const [k, v] of Object.entries(D[l])) {
    assert.equal(etichette(v), etichette(D.it[k]), `${l}.${k}: ${v}`);
    assert.equal(valori(v), valori(D.it[k]), `${l}.${k}: ${v}`);
    assert.doesNotMatch(v, /<(?!\/?(?:br|em|span|a|b|strong|sup)>)/, `${l}.${k}: ${v}`);
    assert.doesNotMatch(v, /&[a-z]+;|&#\d+;/i, `${l}.${k}: ${v}`);
  }
});

test('arabo, greco, cirillico, cinese, giapponese e coreano sono scritti con i loro caratteri', () => {
  const S = {ar: /[\u0600-\u06ff]/, el: /[\u0370-\u03ff]/, ru: /[\u0400-\u04ff]/, zh: /[\u4e00-\u9fff]/, ja: /[\u3040-\u30ff\u4e00-\u9fff]/, ko: /[\uac00-\ud7af]/};
  for (const [l, re] of Object.entries(S)) {
    const lunghe = Object.entries(D[l]).filter(([k]) => !/^p\d+_nome$/.test(k) && D.it[k].replace(/<[^>]*>/g, '').length > 24);   // i nomi dei pezzi possono restare in inglese
    const no = lunghe.filter(([, v]) => !re.test(v)).map(([k]) => k);
    assert.deepEqual(no, [], `${l}: rimaste in un'altra scrittura`);
  }
});

test('ogni voce usata nelle pagine c’è, e l’italiano della pagina è quello del dizionario', () => {
  const usate = new Set();
  for (const f of readdirSync(RADICE).filter(x => x.endsWith('.html') && !x.startsWith('design-qa'))) {
    const h = leggi(f).replace(/<!--[\s\S]*?-->/g, '');
    for (const m of h.matchAll(/\sdata-i(?:-(?:aria|alt|placeholder|title|content|wa))?="([^"]+)"|\sdata-manca-i="([^"]+)"/g)) {
      const k = m[1] || m[2]; usate.add(k);
      assert.ok(k in D.it, `${f}: la voce ${k} non è nel dizionario`);
    }
    for (const m of h.matchAll(/<(\w+)\b[^>]*\sdata-i="([^"]+)"[^>]*>([^<]*)<\/\1>/g)) {
      assert.equal(pulito(m[3]).replace(/\s+/g, ' ').trim(), senzaSpan(D.it[m[2]]).replace(/\s+/g, ' ').trim(), `${f}: ${m[2]}`);
    }
  }
  assert.ok(usate.size > 400);
});

/* Il titolo entra diviso in lettere, in una copia. Se la traduzione finisce nella copia, a fine entrata torna l'italiano:
   quindi parte solo a testi pronti, e prima di riscrivere i testi i titoli tornano ai loro nodi veri. */
test('un titolo che sta entrando non torna in italiano', () => {
  const moto = leggi('nero/moto.js');
  assert.match(MOTORE, /function ricorda\(\)\{\s*if\(w\.Moto&&w\.Moto\.interi\)w\.Moto\.interi\(\);/);
  assert.match(moto, /if\(pronte&&tradotti\)titoli\.observe\(el\)/);
  assert.match(moto, /function parti\(\)\{tradotti=true;/);
  assert.match(moto, /[{,]interi:interi,/);
});

test('solo l’arabo si legge da destra', () => {
  assert.match(MOTORE, /if\(lingua==='ar'\)root\.dir='rtl';else root\.removeAttribute\('dir'\)/);
  assert.match(leggi('nero/prima.js'), /if\(l==='ar'\)r\.dir='rtl'/);
});
