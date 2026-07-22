#!/usr/bin/env python3
"""Serve the delivery folder and verify every required static path over HTTP."""
from __future__ import annotations

import contextlib
import threading
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REQUIRED_PATHS = [
    'index.html',
    'styles.css',
    'core.js',
    'game.js',
    'vendor/three.module.min.js',
    'vendor/THREE-LICENSE.txt',
]


class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *_args) -> None:
        pass


def main() -> None:
    index = (ROOT / 'index.html').read_text(encoding='utf-8')
    game = (ROOT / 'game.js').read_text(encoding='utf-8')
    assert '<link rel="stylesheet" href="./styles.css"' in index
    assert '<script type="module" src="./game.js"' in index
    assert "from './core.js'" in game
    assert "'./vendor/three.module.min.js'" in game

    for relative in REQUIRED_PATHS:
        path = ROOT / relative
        assert path.is_file() and path.stat().st_size > 0, f'Missing or empty delivery file: {relative}'

    server = ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f'http://127.0.0.1:{server.server_port}'
    try:
        for relative in REQUIRED_PATHS:
            with contextlib.closing(urllib.request.urlopen(f'{base}/{relative}', timeout=5)) as response:
                payload = response.read()
                assert response.status == 200, f'{relative} returned HTTP {response.status}'
                assert payload, f'{relative} returned an empty response'
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)

    print('Static delivery audit passed: entry point, module imports, bundled renderer, license, and all required HTTP paths returned non-empty 200 responses.')


if __name__ == '__main__':
    main()
