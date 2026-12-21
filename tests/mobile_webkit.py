"""Exercise Mi Dojo in mobile WebKit, including the root URL without a hash."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

class Pages(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/calistenia'))

with sync_playwright() as pw, ThreadingHTTPServer(('127.0.0.1',0),Pages) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/calistenia/'
    browser=pw.webkit.launch()
    try:
        page=browser.new_page(**pw.devices['iPhone SE'],locale='es-PA',timezone_id='America/Panama')
        page.set_default_timeout(8000)
        page.on('pageerror',lambda error:print('WebKit:',error,error.stack,flush=True))
        page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
        page.goto(url)
        page.wait_for_selector('#main [data-a=start]')
        for view in ('ejercicios','progreso','meditar','hoy'):
            page.click(f'nav a[href="#{view}"]')
            page.wait_for_selector(f'nav a[href="#{view}"][aria-current=page]')
            assert page.inner_text('#main').strip()
        page.click('[data-a=start]')
        page.wait_for_selector('#run .tatami')
    finally:
        browser.close()
        server.shutdown()
