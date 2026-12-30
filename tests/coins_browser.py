"""Integration checks using public UI, temporary Chrome contexts and fictional data.
Run with existing Playwright: python tests/coins_browser.py.
No installs, external music playback, persisted profiles or remote services.
"""
import json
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


def check_restore(browser, url):
    for mode in ['volatile', 'idle', 'model', 'persistence']:
        volatile = mode != 'idle'
        context = browser.new_context(service_workers='block', viewport={'width': 375, 'height': 800})
        context.route('https://fonts.googleapis.com/**', lambda route: route.abort())
        a = context.new_page()
        if mode in ['model', 'persistence']:
            module = 'economy' if mode == 'model' else 'persistence'
            a.route('**/src/coins-' + module + '.js', lambda route: route.abort())
        a.add_init_script("""const realNow=Date.now;window.testTime=realNow();Date.now=()=>window.testTime;
          const write=Storage.prototype.setItem;
          Storage.prototype.setItem=function(k,v){if(window.failCoins&&k==='f15-coins-v1')throw Error('fictional quota');return write.call(this,k,v)};""")
        try:
            a.goto(url + '#meditar')
            a.wait_for_selector('[data-a="medGo"]')
            b = context.new_page()
            b.goto(url + '#progreso')
            b.wait_for_function("async()=> (await navigator.locks.query()).held.filter(l=>l.name==='mi-dojo-coins-clients-v1').length===2")
            b.wait_for_function("localStorage.getItem('f15-coins-v1')!==null")
            backup = b.evaluate("""()=>{const ts=Date.now()-86400000,date=new Date(ts).toISOString().slice(0,10),r={id:'s'+ts,kind:'train',ts,date,day:'A',mins:5,pain:'no',ex:[]};
              const state=CoinsEconomy.confirmActivity(CoinsEconomy.createState(date).state,{id:r.id,activity:'movement',date,timestamp:ts,confirmed:true}).state;
              return JSON.stringify({app:'fuerza15',v:1,recs:[r],coins:{v:1,activatedAt:ts,state,pending:[]}})}""")
            def importing():
                b.click('[data-progress="historial"]')
                b.locator('#importPanel > summary').click()
                b.fill('#imp', backup)
                b.click('[data-a="reviewBackup"]')
                b.click('[data-a="impData"]')
            if volatile:
                a.evaluate('window.failCoins=true')
                a.click('[data-mt="calm"]');a.click('[data-a="medGo"]')
                a.wait_for_selector('#orb');a.evaluate('window.testTime+=180000')
                a.click('[data-a="medStop"]');a.wait_for_selector('#coinNotice', state='visible')
                assert a.evaluate("JSON.parse(localStorage.getItem('f15-recs')).length") == 1
            before = b.evaluate("localStorage.getItem('f15-coins-v1')")
            importing()
            b.wait_for_function('(txt)=>document.querySelector("#coinRecovery").value===txt', arg=backup)
            assert b.evaluate("localStorage.getItem('f15-coins-v1')") == before
            if mode == 'volatile':
                a.evaluate('window.failCoins=false');a.click('[data-a="retryCoins"]')
                a.wait_for_function("CoinsEconomy.getBalance(JSON.parse(localStorage.getItem('f15-coins-v1')).state).balance===8")
                assert a.evaluate("JSON.parse(localStorage.getItem('f15-coins-v1')).state.ledger.length") == 1
            elif mode == 'idle':
                a.close()
                importing()
                b.wait_for_function("document.querySelector('#coinRecovery').value==='' && CoinsEconomy.getBalance(JSON.parse(localStorage.getItem('f15-coins-v1')).state).balance===15")
                assert b.evaluate("JSON.parse(localStorage.getItem('f15-coins-v1')).state.ledger.length") == 1
            else:
                a.click('nav a[href="#progreso"]');a.click('[data-progress="historial"]')
                with a.expect_download() as download:
                    a.click('[data-a="downloadBackup"]')
                recovered = json.loads(Path(download.value.path()).read_text())
                assert recovered['coinsUnjournaled'][0]['seconds'] == 180
                assert len(recovered['recs']) == 1
        finally:
            context.close()
    print('PASS: two-tab conflict with loaded or either missing module; manual export, local retry and single-tab restore')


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
                    check_restore(browser, f'http://127.0.0.1:{server.server_port}/')
                finally:
                    browser.close()
        finally:
            server.shutdown()
