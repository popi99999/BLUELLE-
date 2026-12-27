#!/usr/bin/env python3
"""Bluèlle, il guscio: tutto quello che sta fuori da <main>, uguale su ogni pagina, scritto da un modello solo.

Di ogni pagina si tengono così come sono: <main>…</main>, gli attributi di <body> e la coda (quello che sta tra
<!-- coda --> e <!-- /coda -->: barra, foto grandi e dati delle schede, filtri della collezione). Tutto il resto
(testa, testata, piede, menu, fila degli script) si riscrive da qui, con ?v= e le prime 10 cifre dello SHA1 di ogni
foglio di stile e di ogni script. Prezzo, venduto, testo e foto dei pezzi si leggono dalla pagina: se ne cambia uno,
si rilancia.

  python3 guscio.py                  riscrive tutte le pagine e la mappa del sito
  python3 guscio.py --controlla      dice cosa cambierebbe e non scrive niente (esce con 1 se c'è qualcosa da fare)
  python3 guscio.py pezzo-7 faq      solo queste pagine
  python3 guscio.py --cartella DIR   lavora su un'altra cartella (una copia del sito)
Due lanci di fila non cambiano niente."""
import argparse, difflib, hashlib, html, json, os, re, signal, stat, sys
from html.parser import HTMLParser

SITO = 'https://popi99999.github.io/BLUELLE-/'      # l'indirizzo vero: per i motori di ricerca e per le anteprime dei collegamenti
PREFISSO = '/BLUELLE-/'                             # la cartella del sito sul server: serve alla 404, che si apre a qualunque profondità
INSTAGRAM = 'https://instagram.com/bluelle._'
FUORI = 'target="_blank" rel="noopener noreferrer"'

# ── le pagine: chiave del titolo, titolo, descrizione, fogli di stile, script (quelli che ancora non esistono si saltano) ──
PAGINE = {
    'index': dict(k='page_home_title', t='Bluèlle · Capi luxury selezionati · Second hand',
        d='Bluèlle seleziona e autentica capi luxury second hand. Pochi pezzi, venduti una sola volta, spedizione tracciata in tutta Europa.',
        css=['home'], js=['home']),
    'collezione': dict(k='page_collection', t='Collezione · Bluèlle', nome='Collezione',
        d='La collezione Bluèlle: pezzi unici di luxury second hand, controllati a mano. Gucci, Balenciaga, Enfants Riches Déprimés, Celine.',
        css=['collezione'], js=['collezione']),
    'vendi': dict(k='page_sell_title', t='Vendi con noi · Bluèlle', nome='Vendi con noi',
        d='Vendi a Bluèlle un capo, una borsa o un accessorio di lusso che non usi più, oppure affidacelo in conto vendita. Per cominciare bastano le foto.',
        css=['modulo', 'vendi'], js=['modulo', 'vendi']),
    'chi-siamo': dict(k='page_about', t='Chi siamo · Bluèlle', nome='Chi siamo',
        d='Chi c’è dietro Bluèlle, come scegliamo ogni capo e come ne controlliamo l’autenticità, a mano e con la verifica IRIS.',
        css=['pagine'], js=[]),
    'contatti': dict(k='page_contact_title', t='Contatti · Bluèlle', nome='Contatti',
        d='Domande su un capo, sulla taglia o sull’autenticità? Scrivi a Bluèlle: rispondiamo personalmente, di solito in giornata.',
        css=['pagine', 'modulo'], js=['modulo']),
    'faq': dict(k='page_faq_title', t='FAQ · Bluèlle', nome='FAQ',
        d='Le risposte alle domande più comuni su acquisto, pagamento, spedizione, resi e autenticità dei capi Bluèlle.',
        css=['pagine'], js=[]),
    'tracking': dict(k='page_tracking_title', t='Segui l’ordine · Bluèlle', nome='Segui l’ordine',
        d='Segui il pacco del tuo ordine Bluèlle con il codice di spedizione che hai ricevuto per email.',
        css=['modulo'], js=['tracking']),
    'account': dict(k='page_account', t='Account · Bluèlle', nome='Account',
        d='Entra nel tuo account Bluèlle o creane uno: resta salvato solo sul tuo dispositivo.',
        css=['modulo', 'conto'], js=['account']),
    'termini': dict(k='page_terms', t='Termini e privacy · Bluèlle', nome='Termini e privacy',
        d='Termini di servizio e privacy di Bluèlle: chi vende, prezzi, pagamento, spedizione, resi e dati personali.',
        css=['pagine'], js=[]),
    '404': dict(k='nf_page', t='Pagina non trovata · Bluèlle', d='Questa pagina non c’è, o il pezzo non è più nel sito. Da qui si torna alla collezione Bluèlle.', css=['pagine'], js=[]),
}
PEZZO = dict(css=['pezzo'], js=['film', 'pezzo'])
IN_3D = {7, 14, 17, 28, 33, 102}                    # three.js lo chiede giro.js da solo, quando serve

# i 45 pezzi: numero | marca | nome | colore | taglia. Il prezzo NON sta qui: si legge dalla pagina
PEZZI = '''
1|Gucci|Maglioncino GG V-Neck|Blu|S
2|Balenciaga|Unity Logo Tee|Panna|M
3|Balenciaga|Upside-Down T-Shirt|Nero|M
4|Balenciaga|Crypto Bb|Nero|S
5|Balenciaga|Ebay|Nero|M
6|Gucci|Maglione Lungo GG V Neck|Rosso|M
7|Gucci|Cardigan Purple|Viola|S
8|Gucci|Felpa Senza Cappuccio|Arancione|XL
9|Gucci|Cardigan|Blu|S
10|Gucci|T-Shirt|Bianco|L
11|Balenciaga|Felpa Upside Down|Bianco|M
12|Gucci|California T-Shirt|Bianco|S
13|Balenciaga|Cropped Felpa Sample Mai Rilasciata|Nero|M
14|Gucci|T-Shirt|Giallo|S
15|Balenciaga|Cropped Unity Logo|Nero|XL
16|Gucci|Cardigan Cotone|Panna|L
17|Balenciaga|Tape T-Shirt|Bianco|XXL
18|Gucci|Maglione Lana|Nero|XL
19|Enfants Riches Déprimés|Godless T-Shirt|Bianco|L
20|Enfants Riches Déprimés|Devil In Disguise|Bianco|L
21|Balenciaga|Metal Logo T-Shirt|Nero|XXS
22|Gucci|Floral T-Shirt|Nero|L
23|Gucci|Polo Monogram|Blu|M
24|Gucci|Football T-Shirt Oversize|Bianco|XS
25|Balenciaga|Sporty B Logo|Blu|XS
26|Gucci|Maglione Con Monogram|Nero|M
27|Balenciaga|See Now Buy Now T-Shirt|Blu|M
28|Gucci|Marilyn Monroe|Azzurro|XS
29|Gucci|Maglione Lana|Blu|M
30|Gucci|Football T-Shirt Oversize|Verde|M
31|Balenciaga|Diy College T-Shirt|Bianco|S
32|Balenciaga|Destroyed Hoodie|Viola|S
33|Gucci|Football T-Shirt Oversize|Bianco|M
34|Gucci|T-Shirt Paiette|Nero|S
35|Balenciaga|Sporty B Logo Windbreaker|Panna|S
36|Gucci|Monogram Gucci|Blu|S
38|Balenciaga|Diy College Hoodie|Bianco|M
39|Balenciaga|Worldwide Retail Therapy|Beige|S
40|Balenciaga|Logo T-Shirt|Marrone|S
41|Balenciaga|x Adidas Felpa|Blu|M
42|Gucci|Polo Blu Monogram|Blu|S
43|Balenciaga|Jeans Balenciaga Con Scritta|Blu|S
44|Balenciaga|Pantaloni Tuta Xl Xl Xl….|Nero|L
47|Balenciaga|Pantaloni Tuta Mai Rilasciati 1 Di 1||L
102|Celine|Berretto in lana a coste|Blu scuro|unica
'''
CAPI = {}
for riga in PEZZI.strip().split('\n'):
    n, marca, nome, colore, taglia = riga.split('|')
    CAPI[int(n)] = dict(n=int(n), marca=marca, nome=nome, colore=colore, taglia=taglia)
def doppio(c): return sum(x['marca'] == c['marca'] and x['nome'] == c['nome'] for x in CAPI.values()) > 1

# i loghi dei pagamenti: classe | file | nome | larghezza | altezza (le proporzioni vere: il posto è pronto prima del disegno)
LOGHI = [('l-visa', 'visa', 'Visa', 119, 40), ('l-mc', 'mastercard', 'Mastercard', 64, 40), ('l-amex', 'amex', 'American Express', 750, 471),
         ('l-apple', 'applepay', 'Apple Pay', 62, 40), ('l-g', 'googlepay', 'Google Pay', 98, 40), ('l-pp', 'paypal', 'PayPal', 67, 23),
         ('l-kl', 'klarna', 'Klarna', 172, 40), ('l-sc', 'scalapay', 'Scalapay', 204, 40), ('l-bp', 'bitpay', 'BitPay', 205, 72)]

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('--controlla', action='store_true')
ap.add_argument('--cartella')
ap.add_argument('pagine', nargs='*')
A = ap.parse_args()
qui = os.path.dirname(os.path.abspath(__file__))
if A.cartella: R = os.path.abspath(A.cartella)
elif os.path.isdir(os.path.join(os.path.dirname(qui), 'nero')): R = os.path.dirname(qui)      # se sta in scripts/ dentro il sito
else: R = os.getcwd()

AVVISI = {}
def avvisa(cosa, pagina): AVVISI.setdefault(cosa, []).append(pagina)
def e(s): return html.escape(s, quote=True)
def c_e(rel): return os.path.isfile(os.path.join(R, rel))

_sha = {}
def v(rel):
    """il file con la sua versione: cambia il file, cambia l'indirizzo, e nessuno resta con quello vecchio"""
    if rel not in _sha:
        with open(os.path.join(R, rel), 'rb') as f: _sha[rel] = hashlib.sha1(f.read()).hexdigest()[:10]
    return f'{rel}?v={_sha[rel]}'
def versione_lingue():
    h, d = hashlib.sha1(), os.path.join(R, 'nero/lingue')
    for f in sorted(os.listdir(d)) if os.path.isdir(d) else []:
        if f.endswith('.json') and f != 'it.json':
            with open(os.path.join(d, f), 'rb') as g: h.update(f.encode() + g.read())
    return h.hexdigest()[:10]

# ── leggere la pagina ──
VUOTI = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
class Nodo:
    __slots__ = ('tag', 'a', 'figli', 'su')
    def __init__(s, tag, a, su): s.tag, s.a, s.figli, s.su = tag, a, [], su
    def tutti(s, f):
        for x in s.figli:
            if isinstance(x, Nodo):
                if f(x): yield x
                yield from x.tutti(f)
    def primo(s, f): return next(s.tutti(f), None)
    def testo(s):
        if s.tag in ('script', 'style', 'noscript'): return ''
        return re.sub(r'\s+', ' ', ''.join(x if isinstance(x, str) else (' ' if x.tag in ('br', 'p', 'div', 'li') else '') + x.testo() for x in s.figli)).strip()
    def classe(s, *c): return bool(set(s.a.get('class', '').split()) & set(c))
class Albero(HTMLParser):
    def __init__(s, t):
        super().__init__(convert_charrefs=True); s.r = s.q = Nodo('', {}, None); s.feed(t); s.close()
    def handle_starttag(s, t, a, chiuso=False):
        n = Nodo(t, {k: x or '' for k, x in a}, s.q); s.q.figli.append(n)
        if not chiuso and t not in VUOTI: s.q = n
    def handle_startendtag(s, t, a): s.handle_starttag(t, a, True)
    def handle_endtag(s, t):
        q = s.q
        while q.su and q.tag != t: q = q.su
        if q.su: s.q = q.su
    def handle_data(s, x): s.q.figli.append(x)

def smonta(nome, t):
    """quello che resta della pagina di oggi: main, attributi di body, coda"""
    m = re.search(r'<main\b.*</main>', t, re.S)
    b = re.search(r'<body\b([^>]*)>', t)
    if not m or not b: return None
    c = re.search(r'<!-- coda -->(.*?)<!-- /coda -->', t, re.S)
    if c: coda = c.group(1)
    elif nome == 'collezione' or nome.startswith('pezzo-'):              # la prima volta: finestre e dati stavano sciolti dopo il piede
        i = t.rfind('</footer>') + 9; j = t.find('<div class="mn" id="menu"', i)
        coda = t[i:j] + '\n' + '\n'.join(re.findall(r'<script type="application/json"[^>]*>.*?</script>', t[j:], re.S)) if i > 8 and j > 0 else ''
    else: coda = ''
    return m.group(0), b.group(1).strip(), coda.strip()

# ── i dati di un pezzo, letti dalla sua pagina ──
def euro(s):
    m = re.search(r'(\d[\d.\u00a0 ]*)(?:,(\d\d))?\s*€', s or '')
    return None if not m else int(re.sub(r'\D', '', m.group(1)))
def frasi(s): return [x for x in re.split(r'(?<=[.!?…])\s+', s.strip()) if x]
def capo(n, corpo, attr, coda):
    c, nome = dict(CAPI[n]), f'pezzo-{n}'
    r = Albero(corpo).r; tutto = r.testo()
    for k in ('marca', 'nome', 'colore'):
        if c[k] and c[k].lower() not in tutto.lower(): avvisa(f'{k} non è scritto nella pagina come nella tabella', nome)
    c['venduto'] = bool(re.search(r'\bdata-sold\b', attr))
    chiede = bool(re.search(r'\bdata-ask\b', attr))
    # il prezzo: quello dichiarato in <body>, confrontato con quello scritto accanto al pulsante
    p = re.search(r'\bdata-pprice="([^"]*)"', attr)
    p = euro(html.unescape(p.group(1))) if p else None
    def compra(x): return x.tag in ('a', 'button') and (x.classe('barra', 'sk-bar') or 'data-buy' in x.a) and 'buy.stripe.com' in x.a.get('href', 'buy.stripe.com')
    visti = []
    for b in r.tutti(compra):
        q = b.primo(lambda x: 'data-eur' in x.a)
        z = int(float(q.a['data-eur'])) if q else euro(b.testo())
        if z: visti.append(z)
    visto = visti[0] if visti else None
    if not c['venduto'] and not chiede:
        if p and visto and p != visto: avvisa(f'il prezzo in <body> ({p}) non è quello del pulsante ({visto})', nome)
        c['prezzo'] = visto or p
        if not c['prezzo']: avvisa('prezzo non trovato', nome)
    else: c['prezzo'] = None
    if c['venduto'] and visto: avvisa('è segnato venduto ma ha ancora un pulsante con il prezzo', nome)
    # il testo e la composizione
    q = r.primo(lambda x: x.a.get('data-i') == f'p{n}_testo') or next((y for x in r.tutti(lambda x: x.classe('sk-txt')) for y in x.tutti(lambda z: z.tag == 'p')), None)
    c['testo'] = q.testo() if q else ''
    if not c['testo']: avvisa('testo del pezzo non trovato: la descrizione resta corta', nome)
    c['materiale'] = next((f.rstrip('.') for f in frasi(' '.join(x.testo() for x in r.tutti(lambda x: x.tag in ('p', 'dd', 'li')))) if re.match(r'\d{1,3}% ', f)), '')
    c['foto'] = [f'media/p/{n}/{x}' for x in dict.fromkeys(re.findall(rf'media/p/{n}/(lb-\d+\.webp)', corpo + coda))] or [f'media/p/{n}/a.webp']
    return c

# ── i pezzi del modello ──
def csp(nome, corpo):
    img, con, med = "'self' data:", "'self' https://open.er-api.com", "'self'"
    if nome in ('contatti', 'vendi'): img += ' blob:'; con += ' https://formsubmit.co'
    if 'https://videos.pexels.com/' in corpo: med += ' https://videos.pexels.com'          # finché i video non sono in casa
    return (f"default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src {img}; font-src 'self'; "
            f"media-src {med}; connect-src {con}; worker-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; "
            "require-trusted-types-for 'script'; trusted-types 'none'")      # nessuno script può scrivere HTML o caricarne un altro da un testo (provato su tutte le pagine)

def dati(grafo): return '<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': grafo}, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c') + '</script>'
def briciole(*passi):
    L = [('Home', SITO)] + list(passi)
    return {'@type': 'BreadcrumbList', 'itemListElement': [dict({'@type': 'ListItem', 'position': i + 1, 'name': x}, **({'item': u} if i < len(L) - 1 else {})) for i, (x, u) in enumerate(L)]}

def misura_foto(rel):
    """larghezza e altezza di una foto jpg, png o webp, senza librerie"""
    with open(os.path.join(R, rel), 'rb') as f: b = f.read(400000)
    if b[:4] == b'RIFF' and b[8:12] == b'WEBP':
        if b[12:16] == b'VP8X': return 1 + int.from_bytes(b[24:27], 'little'), 1 + int.from_bytes(b[27:30], 'little')
        if b[12:16] == b'VP8L': x = int.from_bytes(b[21:25], 'little'); return (x & 0x3fff) + 1, (x >> 14 & 0x3fff) + 1
        return int.from_bytes(b[26:28], 'little') & 0x3fff, int.from_bytes(b[28:30], 'little') & 0x3fff
    if b[:8] == b'\x89PNG\r\n\x1a\n': return int.from_bytes(b[16:20], 'big'), int.from_bytes(b[20:24], 'big')
    i = 2
    while i < len(b) - 9 and b[i] == 0xff:
        if 0xc0 <= b[i + 1] <= 0xcf and b[i + 1] not in (0xc4, 0xc8, 0xcc): return int.from_bytes(b[i + 7:i + 9], 'big'), int.from_bytes(b[i + 5:i + 7], 'big')
        i += 2 + int.from_bytes(b[i + 2:i + 4], 'big')
    return None

def testa(nome, corpo, attr, coda):
    p = PAGINE.get(nome); r = Albero(corpo).r
    url = SITO if nome == 'index' else f'{SITO}{nome}.html'
    indice = nome != '404' and not (nome == 'termini' and re.search(r'class="ph"|\[NOME COMPLETO', corpo))      # finché mancano i dati di chi vende, i termini restano fuori da Google
    if p:
        titolo, chiave, descr, breve = p['t'], p['k'], p['d'], p['t']
        foto, alt, tipo = 'media/s/casa.jpg', 'Bluèlle', 'website'
        if nome == 'index':
            grafo = [{'@type': 'Organization', '@id': SITO + '#bluelle', 'name': 'Bluèlle', 'url': SITO, 'logo': SITO + 'favicon.svg', 'description': descr, 'sameAs': [INSTAGRAM]},
                     {'@type': 'WebSite', '@id': SITO + '#sito', 'name': 'Bluèlle', 'url': SITO, 'inLanguage': 'it', 'publisher': {'@id': SITO + '#bluelle'}}]
        else: grafo = [briciole((p['nome'], url))] if indice else []
    else:
        c = capo(int(nome[6:]), corpo, attr, coda)
        intero = f"{c['marca']} {c['nome']}"
        titolo, chiave = intero + (', ' + ' '.join(x for x in (c['colore'], c['taglia']) if x) if doppio(c) else '') + ' · Bluèlle', ''
        breve = f"{intero}, taglia {c['taglia']}"
        descr = f"{intero}{', ' + c['colore'].lower() if c['colore'] else ''}, taglia {c['taglia']}."
        for f in frasi(c['testo']):
            if len(descr) + len(f) > 158: break
            descr += ' ' + f
        descr += ' Second hand verificato a mano.'
        foto = next((f for f in (f"media/s/{c['n']}.jpg",) if c_e(f)), 'media/s/casa.jpg')      # 1200×630: il capo da solo sul nero
        alt, tipo = f"{c['marca']}, {c['nome']}", 'product'
        offerta = {'@type': 'Offer', 'url': url, **({'priceCurrency': 'EUR', 'price': str(c['prezzo'])} if c['prezzo'] else {}),
                   'availability': 'https://schema.org/' + ('SoldOut' if c['venduto'] else 'InStock'), 'itemCondition': 'https://schema.org/UsedCondition'}
        prodotto = {'@type': 'Product', '@id': url + '#pezzo', 'name': intero, 'url': url, 'image': [SITO + x for x in c['foto']], 'description': c['testo'] or descr,
                    'brand': {'@type': 'Brand', 'name': c['marca']}, 'sku': str(c['n']), 'color': c['colore'], 'size': c['taglia'], 'material': c['materiale'],
                    'itemCondition': 'https://schema.org/UsedCondition', 'offers': offerta}
        grafo = [{k: x for k, x in prodotto.items() if x}, briciole((PAGINE['collezione']['nome'], SITO + 'collezione.html'), (intero, url))]
        p = PEZZO
    o = ['<!DOCTYPE html>', '<html lang="it">', '<head>', '<meta charset="utf-8">',
         f'<meta http-equiv="Content-Security-Policy" content="{csp(nome, corpo + coda)}">',
         '<meta name="referrer" content="strict-origin-when-cross-origin">',
         '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
         '<meta name="theme-color" content="#000000">',
         f'<script src="{v("nero/prima.js")}" data-lingue="{versione_lingue()}"></script>',
         f'<title{f" data-i={chr(34)}{chiave}{chr(34)}" if chiave else ""}>{e(titolo)}</title>']
    if descr: o.append(f'<meta name="description" content="{e(descr)}">')
    o.append(f'<meta name="robots" content="{"index, follow, max-image-preview:large" if indice else "noindex, follow"}">')
    if nome != '404':
        mis = misura_foto(foto)
        o += [f'<link rel="canonical" href="{url}">', '<meta property="og:site_name" content="Bluèlle">', '<meta property="og:locale" content="it_IT">',
              f'<meta property="og:type" content="{tipo}">', f'<meta property="og:url" content="{url}">', f'<meta property="og:title" content="{e(breve)}">',
              f'<meta property="og:description" content="{e(descr)}">', f'<meta property="og:image" content="{SITO}{foto}">']
        if mis: o += [f'<meta property="og:image:width" content="{mis[0]}">', f'<meta property="og:image:height" content="{mis[1]}">']
        o += [f'<meta property="og:image:alt" content="{e(alt)}">', '<meta name="twitter:card" content="summary_large_image">',
              f'<meta name="twitter:title" content="{e(breve)}">', f'<meta name="twitter:description" content="{e(descr)}">', f'<meta name="twitter:image" content="{SITO}{foto}">']
    o.append('<link rel="icon" href="favicon.svg" type="image/svg+xml">')
    if c_e('nero/icona-32.png'): o.append('<link rel="icon" href="nero/icona-32.png" sizes="32x32" type="image/png">')      # per chi non legge gli SVG
    if c_e('nero/icona-180.png'): o.append('<link rel="apple-touch-icon" href="nero/icona-180.png">')
    # i caratteri della prima schermata: solo quelli che la pagina usa davvero
    f = ['open-sans-latin']
    if r.primo(lambda x: x.tag == 'em' and x.su and (x.su.classe('t1', 't2', 't3') or x.su.tag == 'h2' and x.su.su and x.su.su.classe('fascia'))): f.append('serif-titoli-latin')
    if r.primo(lambda x: x.classe('testo', 'righe', 'pc-nome')): f.append('serif-testo-latin')
    o += [f'<link rel="preload" as="font" type="font/woff2" href="nero/font/{x}.woff2" crossorigin>' for x in f]
    # la prima foto, quella che la pagina dichiara importante
    g = r.primo(lambda x: x.tag == 'img' and x.a.get('fetchpriority') == 'high' and x.a.get('loading') != 'lazy')
    if g and not (g.su.tag == 'picture' and g.su.primo(lambda x: x.tag == 'source')):
        serie = (f' imagesrcset="{e(g.a["srcset"])}"' if g.a.get('srcset') else '') + (f' imagesizes="{e(g.a["sizes"])}"' if g.a.get('sizes') else '')
        o.append(f'<link rel="preload" as="image" href="{e(g.a["src"])}"{serie} fetchpriority="high">')
    if r.primo(lambda x: x.a.get('id') == 'capo'): o.append('<link rel="expect" href="#capo" blocking="render">')      # il capo toccato deve trovare subito il suo posto
    tre = nome.startswith('pezzo-') and int(nome[6:]) in IN_3D
    fogli = ['base'] + p['css'] + ['menu'] + (['giro'] if tre else [])
    o += [f'<link rel="stylesheet" href="{v(f"nero/{x}.css")}">' for x in fogli if c_e(f'nero/{x}.css')]
    o.append(f'<script src="{v("nero/filo.js")}"></script>')      # dopo i fogli di stile: se li precede, il passaggio tra le pagine non parte
    o.append(f'<noscript><link rel="stylesheet" href="{v("nero/senza-js.css")}"></noscript>')
    # la fila degli script: partono a pagina letta, in quest'ordine
    o.append(f'<script defer src="{v("nero/lib/lenis.min.js")}"></script>')
    o.append(f'<script defer src="{v("nero/sito.js")}" data-lingue="{versione_lingue()}"></script>')
    o += [f'<script defer src="{v(f"nero/{x}.js")}"></script>' for x in ['moto'] + p['js'] + (['giro'] if tre else []) + ['menu'] if c_e(f'nero/{x}.js')]
    if grafo: o.append(dati(grafo))
    return '\n'.join(o + ['</head>'])

ENTRATA = '''<div id="intro">
  <div class="itext">
    <div class="iring" aria-hidden="true"></div>
    <div class="iname brand-word" aria-label="Bluèlle" data-i-aria="brand_name">BLUÈLLE</div>
    <div class="iline"></div>
    <div class="isub" data-i="home_intro_tagline">Luxury Second Hand</div>
    <div class="iskip" data-i="home_intro_skip">tocca per entrare</div>
  </div>
</div>
'''
def qui_sei(nome, voce):
    """la voce del menu della pagina in cui sei; dalla scheda di un pezzo sei dentro la collezione"""
    if nome == voce: return ' aria-current="page"'
    return ' aria-current="true"' if voce == 'collezione' and nome.startswith('pezzo-') else ''
def testata(nome):
    casa, coll = qui_sei(nome, 'index'), ' aria-current="page"' if nome == 'collezione' else ''
    return f'''<i class="filo" aria-hidden="true"></i>
<header class="tt" id="nav">
  <button class="tt-m" type="button" data-menu-open aria-haspopup="dialog"><span data-i="nav_menu">Menu</span></button>
  <a class="tt-logo" href="index.html" aria-label="Bluèlle, home"{casa}>BLUÈLLE</a>
  <a class="tt-c" href="collezione.html"{coll}><span data-i="nav_coll">Collezione</span></a>
</header>'''
def piede():
    loghi = '\n'.join(f'    <img class="{c}" src="nero/loghi/{f}.svg" alt="{a}" width="{w}" height="{h}" loading="lazy" decoding="async">' for c, f, a, w, h in LOGHI)
    return f'''<footer class="pie">
  <div class="pie-in">
    <div>
      <a class="pie-logo" href="index.html" aria-label="Bluèlle, home">BLUÈLLE</a>
      <p data-i="footer_tag">Luxury second hand, selezionato,<br>autenticato e curato a mano.</p>
    </div>
    <div>
      <h2 data-i="footer_shop">Shop</h2>
      <a href="collezione.html" data-i="nav_coll">Collezione</a>
      <a href="vendi.html" data-i="nav_sell">Vendi con noi</a>
      <a href="chi-siamo.html" data-i="nav_about">Chi siamo</a>
      <a href="account.html" data-i="nav_account">Account</a>
    </div>
    <div>
      <h2 data-i="footer_help">Assistenza</h2>
      <a href="faq.html" data-i="nav_faq">FAQ</a>
      <a href="tracking.html" data-i="footer_track">Segui l’ordine</a>
      <a href="contatti.html" data-i="nav_contact">Contatti</a>
      <a href="termini.html" data-i="footer_terms">Termini e privacy</a>
    </div>
    <div>
      <h2 data-i="footer_follow">Seguici</h2>
      <a href="{INSTAGRAM}" {FUORI}>Instagram</a>
      <a data-wa hidden {FUORI}>WhatsApp</a>
    </div>
  </div>
  <div class="pie-pag"><span data-i="footer_secure">Pagamenti sicuri</span>
{loghi}
    <span>Satispay</span>
  </div>
  <p class="pie-fin"><span data-i="footer_bottom">© 2026 Bluèlle · Curated Luxury Resale</span><span data-cambio hidden> · <a href="https://www.exchangerate-api.com" {FUORI}>Rates By Exchange Rate API</a></span></p>
</footer>'''
VOCI = [('index', 'nav_home', 'Home'), ('collezione', 'nav_coll', 'Collezione'), ('vendi', 'nav_sell', 'Vendi con noi'), ('chi-siamo', 'nav_about', 'Chi siamo')]
ALTRE = [('tracking', 'footer_track', 'Segui l’ordine'), ('faq', 'nav_faq', 'FAQ'), ('contatti', 'nav_contact', 'Contatti'), ('account', 'nav_account', 'Account')]
def menu(nome):
    riga = lambda f, k, t: f'      <a href="{f}.html"{qui_sei(nome, f)}><span data-i="{k}">{t}</span></a>'
    voci, altre = '\n'.join(riga(*x) for x in VOCI), '\n'.join('  ' + riga(*x) for x in ALTRE)
    freccia = '<svg class="pick-chev" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
    return f'''<div class="mn" id="menu" role="dialog" aria-modal="true" aria-label="Menu" data-i-aria="nav_menu" tabindex="-1" hidden>
  <div class="mn-velo" data-menu-close></div>
  <div class="mn-foglio" data-lenis-prevent>
    <button class="mn-x" type="button" data-menu-close><span data-i="common_close">Chiudi</span></button>
    <nav class="mn-list" aria-label="Navigazione principale" data-i-aria="nav_main">
{voci}
      <div class="mn-altre">
{altre}
      </div>
    </nav>
    <div class="mn-foot">
      <div class="mn-social"><a href="{INSTAGRAM}" {FUORI}>Instagram</a><a data-wa hidden {FUORI}>WhatsApp</a></div>
      <div class="mn-scelte">
        <button class="picker-btn" id="currBtn" type="button" aria-haspopup="dialog" aria-label="Scegli valuta: Euro, € EUR"><span id="currBtnLabel">€ EUR</span>{freccia}</button>
        <button class="picker-btn" id="langBtn" type="button" aria-haspopup="dialog" aria-label="Scegli lingua: Italiano, IT"><span id="langBtnLabel">IT</span>{freccia}</button>
      </div>
      <div class="picker-panel" id="pickerPanel" hidden>
        <input class="pick-search" id="pickerSearch" type="text" autocomplete="off" aria-label="Cerca" data-i-aria="picker_search">
        <div class="pick-list" id="pickerList"></div>
      </div>
    </div>
  </div>
</div>'''

# ── la 404 si apre a qualunque profondità (/BLUELLE-/a/b/c): ogni indirizzo parte dalla cartella del sito ──
def intero(u): return u if not u or re.match(r'[#/]|[a-z][a-z0-9+.-]*:', u, re.I) else PREFISSO + u
def dalla_radice(t):
    t = re.sub(r'(\s(?:href|src|poster|data-src)=")([^"]*)(")', lambda m: m[1] + intero(m[2]) + m[3], t)
    return re.sub(r'(\s(?:srcset|imagesrcset|data-srcset)=")([^"]*)(")', lambda m: m[1] + ', '.join(' '.join([intero(x.split()[0])] + x.split()[1:]) for x in m[2].split(',') if x.strip()) + m[3], t)

def pagina(nome, t):
    s = smonta(nome, t)
    if not s: return None
    corpo, attr, coda = s
    m = re.match(r'<main\b[^>]*\bid="([^"]+)"', corpo)
    meta = m.group(1) if m else 'contenuto'
    o = [testa(nome, corpo, attr, coda), f'<body{" " + attr if attr else ""}>', f'<a class="salta" href="#{meta}" data-i="common_skip">Vai al contenuto</a>']
    if nome == 'index' and c_e('nero/entrata.js'): o.append(ENTRATA + f'<script src="{v("nero/entrata.js")}"></script>')      # subito dopo il velo, senza defer: parte al primo disegno
    o += [testata(nome), '', *([] if m else [f'<span id="{meta}"></span>']), corpo, '', piede(), '']
    if coda or nome == 'collezione' or nome.startswith('pezzo-'): o += ['<!-- coda -->', *([coda] if coda else []), '<!-- /coda -->', '']
    o += [menu(nome), '</body>', '</html>', '']
    t = '\n'.join(o)
    controlla(nome, t, corpo, coda)
    return dalla_radice(t) if nome == '404' else t

# ── quello che non deve esserci: si dice, non si tocca (dentro <main> ogni pagina ha il suo proprietario) ──
def controlla(nome, t, corpo, coda):
    r = Albero(corpo + coda).r; T = Albero(t).r; dove = nome
    for x in r.tutti(lambda x: True):
        if [k for k in x.a if re.match(r'on[a-z]+$', k)]: avvisa('gestore scritto nell’HTML (la CSP lo blocca)', dove)
        if x.tag == 'style': avvisa('<style> nella pagina (la CSP lo blocca)', dove)
        if x.tag == 'script' and x.a.get('type') not in ('application/json', 'application/ld+json'): avvisa('<script> dentro main o coda (la CSP lo blocca, se non è un file di casa)', dove)
        if x.tag in ('img', 'video', 'source', 'iframe', 'audio') and re.match(r'(https?:)?//', x.a.get('src', '') or x.a.get('poster', '')): avvisa('immagine o video fuori casa: ' + re.sub(r'^(https?://[^/]+).*', r'\1', x.a.get('src', '')), dove)
        if x.tag == 'a' and x.a.get('target') == '_blank' and 'noreferrer' not in x.a.get('rel', ''): avvisa('collegamento esterno senza noreferrer', dove)
        if 'wa.me/' in x.a.get('href', ''): avvisa('numero WhatsApp finto (wa.me) in un collegamento', dove)
        if x.tag == 'img' and 'alt' not in x.a: avvisa('immagine senza alt', dove)
    ids = {}
    for x in T.tutti(lambda x: 'id' in x.a): ids[x.a['id']] = ids.get(x.a['id'], 0) + 1
    for k, q in ids.items():
        if q > 1: avvisa(f'id doppio: {k}', dove)
    for x in T.tutti(lambda x: True):
        for k in ('src', 'href', 'poster', 'data-src'):
            u = x.a.get(k, '').split('?')[0].split('#')[0]
            if u.startswith(PREFISSO): u = u[len(PREFISSO):]
            if u and not re.match(r'(/|[a-z][a-z0-9+.-]*:)', u, re.I) and not c_e(u) and u != nome + '.html': avvisa(f'manca il file {u}', dove)
    if len(list(r.tutti(lambda x: x.tag == 'h1'))) != 1: avvisa('gli h1 non sono uno solo', dove)

def scrivi(rel, nuovo, vecchio):
    """tutto in una volta: chi legge trova la pagina di prima o quella nuova, mai una a metà"""
    f = os.path.join(R, rel); tmp = os.path.join(R, f'.{rel}.{os.getpid()}.tmp')
    with open(tmp, 'w', encoding='utf-8', newline='') as g: g.write(nuovo); g.flush(); os.fsync(g.fileno())
    os.chmod(tmp, stat.S_IMODE(os.stat(f).st_mode) if os.path.exists(f) else 0o644)
    if (leggi(rel) if os.path.exists(f) else None) != vecchio: os.unlink(tmp); return False      # qualcuno l'ha cambiata nel frattempo: si rifà
    os.replace(tmp, f); return True
def leggi(rel):
    with open(os.path.join(R, rel), encoding='utf-8', newline='') as g: return g.read()

SEGNAPOSTO = {'404': '<main>\n<section class="griglia">\n  <h1 class="t1" data-i="nf_title">Questa pagina non c’è.</h1>\n  <div><a class="vai" href="collezione.html" data-i="nav_coll">Collezione</a></div>\n</section>\n</main>',
              'vendi': '<main>\n<section class="griglia">\n  <h1 class="t1" data-i="nav_sell">Vendi con noi</h1>\n  <div><a class="vai" href="contatti.html" data-i="nav_contact">Contatti</a></div>\n</section>\n</main>'}

def lavora():
    tutte = list(PAGINE) + [f'pezzo-{n}' for n in sorted(CAPI)]
    scelte = [re.sub(r'\.html$', '', x) for x in A.pagine] or tutte
    cambiate = []
    for nome in scelte:
        rel = nome + '.html'
        if nome not in tutte: avvisa('pagina sconosciuta al guscio', nome); continue
        for giro in range(6):
            vecchio = leggi(rel) if c_e(rel) else None
            t = vecchio if vecchio is not None else f'<body>{SEGNAPOSTO.get(nome, "")}</body>'
            prima = {k: list(x) for k, x in AVVISI.items()}
            nuovo = pagina(nome, t)
            if nuovo is None: avvisa('<main> o <body> non trovati: pagina lasciata com’è', nome); break
            if nuovo == vecchio: break
            if A.controlla or scrivi(rel, nuovo, vecchio):
                a, b = (vecchio or '').split('\n'), nuovo.split('\n'); d = [x[0] for x in difflib.unified_diff(a, b, n=0, lineterm='') if x[:3] not in ('---', '+++', '@@ ')]
                cambiate.append(f'{rel} +{d.count("+")} -{d.count("-")}'); break
            AVVISI.clear(); AVVISI.update(prima)
        else: avvisa('pagina che cambia di continuo: non scritta, rilanciare', nome)
    if not A.pagine:
        # la mappa del sito: le pagine vere, quelle che si possono trovare dai motori di ricerca
        vere = [n for n in tutte if c_e(n + '.html') and 'content="noindex' not in leggi(n + '.html')[:4000]] if not A.controlla else [n for n in tutte if n != '404' and c_e(n + '.html') and not (n == 'termini' and re.search(r'class="ph"|\[NOME COMPLETO', leggi('termini.html')))]
        x = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITO}{"" if n == "index" else n + ".html"}</loc></url>\n' for n in vere) + '</urlset>\n'
        z = leggi('sitemap.xml') if c_e('sitemap.xml') else None
        if x != z:
            if not A.controlla: scrivi('sitemap.xml', x, z)
            cambiate.append('sitemap.xml')
        for f in sorted(os.listdir(R)):
            if re.match(r'pezzo-\d+\.html$', f) and f[:-5] not in tutte: avvisa('pezzo che non è nella tabella in cima a guscio.py: va aggiunto', f[:-5])
    print(f'{len(scelte)} pagine, {len(cambiate)} {"da cambiare" if A.controlla else "cambiate"}' + (': ' + ', '.join(cambiate[:60]) if cambiate else ''))
    for k, x in sorted(AVVISI.items(), key=lambda y: -len(set(y[1]))):
        q = list(dict.fromkeys(x)); print(f'  avviso: {k} [{len(q)}] {", ".join(q[:7])}{"…" if len(q) > 7 else ""}')
    return bool(cambiate)

if __name__ == '__main__':
    if hasattr(signal, 'SIGPIPE'): signal.signal(signal.SIGPIPE, signal.SIG_DFL)      # con «| head» si ferma senza lamentarsi (le pagine sono già scritte)
    fatto = lavora()
    sys.exit(1 if A.controlla and fatto else 0)
