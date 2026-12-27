#!/usr/bin/env python3
"""Bluèlle: il sito acceso su questo computer, come sarà online.

    python3 scripts/guarda.py                 apre http://localhost:8000 nel browser; si spegne con Ctrl+C
    python3 scripts/guarda.py 8080            su un'altra porta
    python3 scripts/guarda.py --non-aprire    lo accende e basta

Basta Python 3, senza installare altro. Fa quello che fa GitHub Pages e che «python3 -m http.server» non fa: manda i
video a pezzi (senza, Safari non li apre), mostra la pagina 404 del sito, risponde anche sotto /BLUELLE-/.
Lo vede solo questo computer.
"""
import http.server
import os
import re
import socket
import socketserver
import sys
import threading
import urllib.parse
import webbrowser

RADICE = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
TIPI = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.glb': 'model/gltf-binary',
    '.xml': 'application/xml',
}


class Pagine(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def do_GET(self):
        self.rispondi(True)

    def do_HEAD(self):
        self.rispondi(False)

    def trova(self):
        p = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if p == '/BLUELLE-' or p.startswith('/BLUELLE-/'):
            p = p[9:]
        f = os.path.realpath(RADICE + '/' + p.lstrip('/'))
        if (f != RADICE and not f.startswith(RADICE + os.sep)) or os.sep + '.git' in f[len(RADICE):]:
            return None
        if os.path.isdir(f):
            f = os.path.join(f, 'index.html')
        elif not os.path.exists(f) and os.path.isfile(f + '.html'):
            f += '.html'
        return f if os.path.isfile(f) else None

    def vuota(self, codice, *voci):
        self.send_response(codice)
        for voce in voci:
            self.send_header(*voce)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def rispondi(self, corpo):
        try:
            f, codice = self.trova(), 200
            if not f:
                f, codice = os.path.join(RADICE, '404.html'), 404
            n = os.path.getsize(f)
            a, b = 0, n - 1
            r = re.match(r'bytes=(\d*)-(\d*)$', self.headers.get('Range', ''))
            if r and codice == 200 and (r.group(1) or r.group(2)):
                if r.group(1):
                    a, b = int(r.group(1)), min(int(r.group(2) or n - 1), n - 1)
                else:
                    a = max(0, n - int(r.group(2)))
                if a > b:
                    return self.vuota(416, ('Content-Range', 'bytes */%d' % n))
                codice = 206
            self.send_response(codice)
            self.send_header('Content-Type', TIPI.get(os.path.splitext(f)[1].lower(), 'application/octet-stream'))
            self.send_header('Content-Length', str(b - a + 1))
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('Cache-Control', 'no-cache')
            if codice == 206:
                self.send_header('Content-Range', 'bytes %d-%d/%d' % (a, b, n))
            self.end_headers()
            if corpo:
                with open(f, 'rb') as h:
                    h.seek(a)
                    resta = b - a + 1
                    while resta > 0:
                        pezzo = h.read(min(262144, resta))
                        if not pezzo:
                            break
                        self.wfile.write(pezzo)
                        resta -= len(pezzo)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            self.close_connection = True                       # il browser ha chiuso prima: succede con i video


class Quattro(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128

    def server_bind(self):                                     # senza chiedere il nome del computer alla rete: su certi Mac ci mette mezzo minuto
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = 'localhost', self.server_address[1]


class Sei(Quattro):
    address_family = socket.AF_INET6


def occupata(porta):
    """Se lì risponde già qualcosa (un altro sito acceso, magari quello vecchio) si passa alla porta dopo."""
    for famiglia, dove in ((socket.AF_INET, '127.0.0.1'), (socket.AF_INET6, '::1')):
        try:
            with socket.socket(famiglia, socket.SOCK_STREAM) as s:
                s.settimeout(.4)
                if s.connect_ex((dove, porta)) == 0:
                    return True
        except OSError:
            pass
    return False


def accendi(porta):
    """«localhost» può voler dire 127.0.0.1 o ::1: si risponde su tutti e due."""
    primo = Quattro(('127.0.0.1', porta), Pagine)
    try:
        return [primo, Sei(('::1', porta), Pagine)]
    except OSError:
        return [primo]


def main():
    numeri = [int(x) for x in sys.argv[1:] if x.isdigit()] or [int(x) for x in [os.environ.get('PORT', '')] if x.isdigit()]
    accesi = None
    for porta in numeri[:1] or range(8000, 8050):
        if occupata(porta):
            continue
        try:
            accesi = accendi(porta)
            break
        except OSError:
            continue
    if not accesi:
        sys.exit('La porta %s è già occupata: prova con un altro numero.' % (numeri[0] if numeri else '8000'))
    for s in accesi:
        threading.Thread(target=s.serve_forever, daemon=True).start()
    indirizzo = 'http://localhost:%d' % porta
    print('\n  Bluèlle è acceso su questo computer: %s\n  Tieni aperta questa finestra. Per spegnerlo: Ctrl+C.\n' % indirizzo, flush=True)
    if '--non-aprire' not in sys.argv:
        webbrowser.open(indirizzo)
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        print('\n  Spento.')


if __name__ == '__main__':
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(errors='replace')
    main()
