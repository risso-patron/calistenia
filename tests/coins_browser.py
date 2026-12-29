"""Integration checks using public UI, temporary Chrome contexts and fictional data.
Run with existing Playwright: python tests/coins_browser.py.
No installs, external music playback, persisted profiles or remote services.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


def check(browser, url):
    context = browser.new_context(viewport={"width": 375, "height": 800})
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://fonts.googleapis.com/**", lambda route: route.abort())
    page.add_init_script("""{
      const realNow=Date.now;window.testTime=realNow();Date.now=()=>window.testTime;
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(window.failCoins&&key==='f15-coins-v1')throw new DOMException('fictional quota','QuotaExceededError');
        return write.call(this,key,value);
      };
    }""")
    try:
        page.goto(url + '#meditar')
        page.wait_for_function("JSON.parse(localStorage.getItem('f15-coins-v1')||'null')?.state.ledger.length===0")
        page.click('[data-mt="calm"]')
        page.click('[data-a="medGo"]')
        page.wait_for_selector('#orb')
        page.evaluate('window.testTime+=150000')
        page.click('[data-a="medStop"]')
        page.wait_for_function("JSON.parse(localStorage.getItem('f15-coins-v1')).state.ledger.length===1")
        assert page.evaluate("JSON.parse(localStorage.getItem('f15-recs'))[0].mins") == 3
        assert page.evaluate("CoinsEconomy.getBalance(JSON.parse(localStorage.getItem('f15-coins-v1')).state).balance") == 0
        page.click('[data-a="medGo"]')
        page.wait_for_selector('#orb')
        page.evaluate('window.testTime+=60000')
        page.click('[data-a="medStop"]')
        page.wait_for_function("JSON.parse(localStorage.getItem('f15-coins-v1')).state.ledger.length===2")
        assert page.evaluate("CoinsEconomy.getBalance(JSON.parse(localStorage.getItem('f15-coins-v1')).state).balance") == 8
        page.evaluate('window.failCoins=true')
        page.click('[data-a="medGo"]')
        page.wait_for_selector('#orb')
        page.evaluate('window.testTime+=60000')
        page.click('[data-a="medStop"]')
        page.wait_for_selector('#coinNotice', state='visible')
        assert page.evaluate("JSON.parse(localStorage.getItem('f15-recs')).length") == 3
        assert 'monedas' in page.inner_text('#coinMessage').lower()
        page.evaluate('window.failCoins=false')
        page.click('[data-a="retryCoins"]')
        page.wait_for_function("JSON.parse(localStorage.getItem('f15-coins-v1')).state.ledger.length===3")
        page.wait_for_selector('#coinNotice', state='hidden')
        page.reload()
        page.wait_for_selector('[data-a="medGo"]')
        assert page.evaluate("CoinsEconomy.getBalance(JSON.parse(localStorage.getItem('f15-coins-v1')).state).balance") == 8
        page.wait_for_function('navigator.serviceWorker.controller !== null')
        context.set_offline(True)
        page.reload()
        page.wait_for_selector('[data-a="medGo"]')
        assert page.evaluate("typeof CoinsPersistence.create==='function' && typeof CoinsEconomy.confirmActivity==='function'")
        assert not errors, errors
        print('PASS: actual meditation seconds, history-first failure/retry, reload idempotency, cached economy modules offline')
    finally:
        context.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parent.parent
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel='chrome', headless=True, args=['--mute-audio'])
                try:
                    check(browser, f'http://127.0.0.1:{server.server_port}/')
                finally:
                    browser.close()
        finally:
            server.shutdown()
