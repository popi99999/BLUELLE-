// Bluèlle — il sito tutto intero, letto dai file: struttura, sicurezza, collegamenti, prezzi, versioni.
// node --test tests/
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const leggi = f => readFileSync(join(RADICE, f), 'utf8');
const PAGINE = readdirSync(RADICE).filter(f => f.endsWith('.html') && !f.startsWith('design-qa'));
const PEZZI = PAGINE.filter(f => /^pezzo-\d+\.html$/.test(f));
const HTML = Object.fromEntries(PAGINE.map(f => [f, leggi(f)]));
const senzaDati = h => h.replace(/<!--[\s\S]*?-->/g, '').replace(/<script type="application\/(?:ld\+)?json"[^>]*>[\s\S]*?<\/script>/g, '');
const attributi = (h, nome) => [...h.matchAll(new RegExp(`\\s${nome}="([^"]*)"`, 'g'))].map(m => m[1].replaceAll('&amp;', '&'));
const ogni = fn => { for (const f of PAGINE) fn(f, senzaDati(HTML[f])); };

test('ci sono tutte le pagine: 45 pezzi, la collezione, le pagine interne e la 404', () => {
  assert.equal(PEZZI.length, 45);
  for (const f of ['index', 'collezione', 'vendi', 'chi-siamo', 'contatti', 'faq', 'account', 'tracking', 'termini', '404']) assert.ok(HTML[f + '.html'], f);
});

test('ogni pagina ha un titolo suo, una descrizione, un solo h1 e un solo main', () => {
  const titoli = new Map();
  ogni((f, h) => {
    const t = /<title[^>]*>([^<]+)<\/title>/.exec(h)?.[1];
    assert.ok(t, `${f}: manca il titolo`);
    assert.ok(!titoli.has(t), `${f} e ${titoli.get(t)} hanno lo stesso titolo`); titoli.set(t, f);
    assert.ok(/<html lang="it">/.test(h), f + ': manca '+/<html lang="it">/);
    assert.ok(/<meta name="description" content="[^"]{20,}"/.test(h), `${f}: manca la descrizione` + ': manca '+/<meta name="description" content="[^"]{20,}"/);
    assert.equal((h.match(/<h1\b/g) || []).length, 1, `${f}: gli h1 devono essere uno`);
    assert.equal((h.match(/<main\b/g) || []).length, 1, `${f}: i main devono essere uno`);
  });
});

test('ogni pagina ha le regole di sicurezza, prima di qualunque script, e nessuna le aggira', () => {
  ogni((f, h) => {
    const csp = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(h);
    assert.ok(csp, `${f}: manca la CSP`);
    assert.ok(csp.index < h.indexOf('<script'), `${f}: la CSP deve venire prima degli script`);
    assert.match(csp[1], /default-src 'none'/, f);
    assert.match(csp[1], /script-src 'self'(?:;| 'sha256-[^']+')/, f);
    assert.doesNotMatch(csp[1], /unsafe-eval|script-src[^;]*unsafe-inline|https?:\/\/\*/, f);
    for (const s of h.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) assert.equal(s[2].trim(), '', `${f}: codice scritto nell'HTML`);
    assert.ok(!/<[a-z][^>]*\son[a-z]+=/i.test(h), `${f}: gestore scritto nell'HTML` + ': non ci deve essere ' + /<[a-z][^>]*\son[a-z]+=/i);
    assert.ok(!/javascript:/i.test(h), f + ': non ci deve essere ' + /javascript:/i);
    for (const u of [...attributi(h, 'src'), ...attributi(h, 'srcset'), ...attributi(h, 'poster')]) assert.doesNotMatch(u, /^(https?:)?\/\//, `${f}: file preso da un altro sito: ${u}`);
  });
});

test('gli script non scrivono HTML, non eseguono testo e non mandano dati di nascosto', () => {
  const usati = new Set(PAGINE.flatMap(f => attributi(HTML[f], 'src')).map(u => u.split('?')[0].replace(/^\/BLUELLE-\//, '')).filter(u => u.endsWith('.js') && !u.includes('/lib/')));
  assert.ok(usati.size > 6);
  for (const f of usati) {
    const js = leggi(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    assert.ok(!/\.(?:inner|outer)HTML\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function|sendBeacon|document\.cookie/.test(js), f + ': non ci deve essere ' + /\.(?:inner|outer)HTML\s*=|insertAdjacentHTML|document\.write|\beval\(|new Function|sendBeacon|document\.cookie/);
    assert.ok(!/ipwho\.is|geojs\.io|googletagmanager|google-analytics|facebook\.net/.test(js), f + ': non ci deve essere ' + /ipwho\.is|geojs\.io|googletagmanager|google-analytics|facebook\.net/);
  }
});

test('nessun indirizzo privato, nessun numero finto, nessun segnaposto di prova', () => {
  for (const f of [...PAGINE, ...readdirSync(join(RADICE, 'nero')).filter(x => /\.(js|css)$/.test(x)).map(x => 'nero/' + x)]) {
    const t = leggi(f);
    for (const re of [/[\w.+-]+@(?:gmail|hotmail|outlook|libero|icloud|yahoo)\./i, /[\w.-]+@bluelle\.it/i, /wa\.me\/39300000/, /lorem ipsum/i, /\b(?:TODO|FIXME)\b/]) assert.ok(!re.test(t), `${f}: c'è ${re.exec(t)?.[0]}`);
  }
});

test('gli id sono unici e ogni etichetta punta a un campo che c’è', () => {
  ogni((f, h) => {
    const id = attributi(h, 'id');
    assert.deepEqual(id.filter((x, i) => id.indexOf(x) !== i), [], `${f}: id ripetuti`);
    for (const a of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) for (const v of attributi(h, a)) for (const x of v.split(/\s+/)) assert.ok(id.includes(x), `${f}: ${a}="${x}" non porta a niente`);
  });
});

test('ogni immagine ha il testo alternativo e le sue misure', () => {
  ogni((f, h) => {
    for (const [img] of h.matchAll(/<img\b[^>]*>/g)) {
      assert.match(img, /\salt="/, `${f}: ${img.slice(0, 120)}`);
      assert.match(img, /\swidth="\d+"/, `${f}: senza larghezza ${img.slice(0, 120)}`);
      assert.match(img, /\sheight="\d+"/, `${f}: senza altezza ${img.slice(0, 120)}`);
    }
  });
});

test('ogni file e ogni collegamento interno esiste, ancore comprese', () => {
  ogni((f, h) => {
    const da = u => normalize(u.replace(/^\/BLUELLE-\//, '').split(/[?#]/)[0]);
    const file = [...attributi(h, 'src'), ...attributi(h, 'poster'), ...attributi(h, 'href'),
      ...[...attributi(h, 'srcset'), ...attributi(h, 'imagesrcset')].flatMap(s => s.split(',').map(x => x.trim().split(/\s+/)[0]))];
    for (const u of file) {
      if (/^(https?:|mailto:|tel:|data:)/.test(u) || !u) continue;
      const [senza, ancora] = u.split('#'), x = senza ? da(senza) : f;
      const vero = x === '.' || x === '' ? 'index.html' : x;
      assert.ok(existsSync(join(RADICE, vero)), `${f}: ${u} non esiste`);
      if (ancora && vero.endsWith('.html')) assert.ok(attributi(HTML[vero] || leggi(vero), 'id').includes(ancora), `${f}: l'ancora ${u} non esiste`);
    }
  });
});

test('i collegamenti che escono dal sito si aprono a parte e non lasciano la porta aperta', () => {
  ogni((f, h) => {
    for (const [a] of h.matchAll(/<a\b[^>]*\shref="https?:[^>]*>/g)) {
      if (/buy\.stripe\.com/.test(a)) continue;                          // il pagamento resta nella stessa scheda
      assert.match(a, /\starget="_blank"/, `${f}: ${a}`);
      assert.match(a, /\srel="[^"]*noopener/, `${f}: ${a}`);
    }
  });
});

test('le versioni dei file sono quelle vere: chi torna non resta con un file vecchio', () => {
  const sha = f => createHash('sha1').update(readFileSync(join(RADICE, f))).digest('hex').slice(0, 10);
  ogni((f, h) => {
    for (const m of h.matchAll(/(?:src|href)="(?:\/BLUELLE-\/)?(nero\/[\w./-]+\.(?:js|css))(\?v=(\w+))?"/g)) {
      assert.ok(m[3], `${f}: ${m[1]} senza versione`);
      assert.equal(m[3], sha(m[1]), `${f}: ${m[1]} ha una versione vecchia, rilanciare scripts/guscio.py`);
    }
  });
});

test('i pezzi: prezzo uguale dappertutto, un pagamento suo per ognuno, nessun pagamento per i venduti', () => {
  const pagamenti = new Map(), coll = HTML['collezione.html'];
  let venduti = 0;
  for (const f of PEZZI) {
    const h = HTML[f], n = /\d+/.exec(f)[0];
    const scheda = /<li[^>]*>\s*<a[^>]*href="pezzo-N\.html[\s\S]*?<\/li>/.source.replace('N', n);
    const li = new RegExp(scheda).exec(coll)?.[0];
    assert.ok(li, `${f} manca in collezione`);
    const prezzo = /data-eur="(\d+)"/.exec(li)?.[1], ld = /"price":\s*"?(\d+)/.exec(h)?.[1];
    if (prezzo && ld) assert.equal(prezzo, ld, `${f}: il prezzo in collezione non è quello della scheda`);
    const stripe = [...new Set(h.match(/https:\/\/buy\.stripe\.com\/\w+/g) || [])];
    if (/data-sold/.test(h)) { venduti++; assert.equal(stripe.length, 0, `${f}: venduto ma si può pagare`); assert.ok(/schema\.org\/SoldOut/.test(h), f + ': manca '+/schema\.org\/SoldOut/); }
    else if (n !== '102') {
      assert.equal(stripe.length, 1, `${f}: ci vuole un solo indirizzo di pagamento`);
      assert.ok(!pagamenti.has(stripe[0]), `${f} e ${pagamenti.get(stripe[0])} si pagano allo stesso indirizzo`); pagamenti.set(stripe[0], f);
    }
  }
  assert.equal(pagamenti.size, 38);
  assert.equal(venduti, 6);
});

test('la mappa del sito elenca le pagine che ci sono, e solo quelle', () => {
  const voci = [...leggi('sitemap.xml').matchAll(/<loc>https:\/\/popi99999\.github\.io\/BLUELLE-\/([^<]*)<\/loc>/g)].map(m => m[1] || 'index.html');
  for (const v of voci) assert.ok(HTML[v], `${v} non esiste`);
  for (const f of [...PEZZI, 'collezione.html', 'vendi.html', 'chi-siamo.html', 'contatti.html', 'faq.html']) assert.ok(voci.includes(f), `${f} manca nella mappa`);
  assert.ok(!voci.includes('404.html'));
});
