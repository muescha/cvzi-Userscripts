#!/bin/sh
# Lokaler Installationsserver für das Paywall-Userscript.
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

if ! command -v python3 >/dev/null 2>&1; then
  echo 'Python 3 fehlt. Bitte python3 installieren.' >&2
  exit 1
fi

exec python3 - "$SCRIPT_DIR" "$@" <<'PY'
import argparse
import functools
import http.server
import sys
import threading
import urllib.parse
import webbrowser
from pathlib import Path

parser = argparse.ArgumentParser(description='Paywall-Userscript lokal bereitstellen und im Browser öffnen.')
parser.add_argument('directory', help=argparse.SUPPRESS)
parser.add_argument('port', nargs='?', type=int, default=8765, help='Port (Standard: 8765)')
parser.add_argument('--no-open', action='store_true', help='Browser nicht automatisch öffnen')
args = parser.parse_args()
if not 1 <= args.port <= 65535:
    parser.error('Der Port muss zwischen 1 und 65535 liegen.')

filename = 'Paywall redirect to Archive.today.user.js'
if not (Path(args.directory) / filename).is_file():
    parser.error(f'Userscript fehlt neben diesem Startscript: {filename}')


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


handler = functools.partial(Handler, directory=args.directory)
try:
    server = http.server.ThreadingHTTPServer(('127.0.0.1', args.port), handler)
except OSError as error:
    print(f'Server konnte nicht starten: {error}', file=sys.stderr)
    print('Eventuell läuft er bereits. Alternativ einen anderen Port angeben.', file=sys.stderr)
    sys.exit(1)

url = f'http://127.0.0.1:{args.port}/{urllib.parse.quote(filename)}'
print(f'Paywall-Userscript: {url}', flush=True)
print('Nur auf diesem Rechner erreichbar. Beenden mit Ctrl+C.', flush=True)


def open_browser():
    try:
        if not webbrowser.open(url):
            print('Browser konnte nicht geöffnet werden. Bitte die URL oben öffnen.', flush=True)
    except Exception as error:
        print(f'Browser konnte nicht geöffnet werden: {error}', file=sys.stderr, flush=True)


if not args.no_open:
    opener = threading.Timer(0.2, open_browser)
    opener.daemon = True
    opener.start()

try:
    server.serve_forever()
except KeyboardInterrupt:
    print('\nServer beendet.', flush=True)
finally:
    server.server_close()
PY
