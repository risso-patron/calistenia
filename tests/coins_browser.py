"""Integration checks using public UI, temporary Chrome contexts and fictional data.
Run with existing Playwright: python tests/coins_browser.py.
No installs, external music playback, persisted profiles or remote services.
"""
import json
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


def check_storage(browser, url):
    """Native IndexedDB, fictional state, public storage API; no app startup."""
    cases = ['empty', 'copy', 'equal', 'advanced', 'mutation', 'conflict', 'invalid',
             'abort', 'verify', 'changed', 'cleanup', 'client', 'denied',
             'blocked', 'quota', 'mismatch', 'invalid_idb', 'provenance_format',
             'provenance_advanced', 'containers', 'async_validator', 'strict', 'relaxed',
             'strict_existing', 'relaxed_existing']
    failures = []
    for case in cases:
        context = browser.new_context(service_workers='block')
        try:
            page = context.new_page()
            page.goto(url + 'tests/')
            page.add_script_tag(url=url + 'src/coins-economy.js')
            if (Path(__file__).resolve().parent.parent / 'src/coins-storage.js').exists():
                page.add_script_tag(url=url + 'src/coins-storage.js')
            else:
                # Behavioral RED, rather than a missing-script loader failure.
                page.add_script_tag(content="""window.CoinsStorage={create:()=>({
                  read:async()=>undefined,
                  write:async()=>{throw Error('NOT_IMPLEMENTED')},
                  migrate:async()=>{throw Error('NOT_IMPLEMENTED')}
                })};""")
            page.evaluate("""async mode=>{
              const check=(ok,message)=>{if(!ok)throw Error(mode+': '+message)};
              const expect=async(fn,code)=>{
                let error;try{await fn()}catch(e){error=e.message}
                check(error===code,'expected '+code+', got '+error);
              };
              const key='f15-coins-v1',history='[{"id":"fictional-history"}]';
              localStorage.setItem('f15-recs',history);
              localStorage.setItem('unrelated','preserve me');
              const activation=1800000000000,date='2026-12-29';
              let state=CoinsEconomy.createState(date).state;
              state=CoinsEconomy.confirmActivity(state,{id:'s-storage',activity:'movement',
                date,timestamp:activation+10,confirmed:true}).state;
              const envelope={v:1,activatedAt:activation,state,pending:[{
                record:{id:'m-storage',kind:'med',ts:activation+20,date,type:'calm',mins:3},
                seconds:181,startedAt:activation+1
              }]};
              const raw=' \\n'+JSON.stringify(envelope,null,2)+'\\t ';
              const validate=v=>v&&v.v===1&&Number.isSafeInteger(v.activatedAt)&&
                Array.isArray(v.pending)&&CoinsEconomy.getBalance(v.state).ok;
              const options={storage:localStorage,validate};
              const vault=CoinsStorage.create({indexedDB,locks:navigator.locks});
              if(mode!=='empty')localStorage.setItem(key,raw);
              if(['equal','advanced','conflict','invalid_idb','provenance_format',
                  'provenance_advanced','containers'].includes(mode)){
                const saved=JSON.parse(JSON.stringify(envelope));
                if(mode==='advanced'||mode==='provenance_advanced'){
                  saved.state=CoinsEconomy.confirmActivity(saved.state,{id:'s-next',activity:'movement',
                    date,timestamp:activation+30,confirmed:true}).state;
                  saved.pending=[];
                }
                if(mode==='conflict')saved.activatedAt--;
                if(mode==='containers')saved.extra={};
                await vault.write({v:1,raw:mode==='invalid_idb'?'{broken':JSON.stringify(saved),
                  legacyRaw:['advanced','provenance_format','provenance_advanced'].includes(mode)?raw:null});
                if(mode.startsWith('provenance_'))localStorage.setItem(key,JSON.stringify(saved));
                if(mode==='containers')localStorage.setItem(key,JSON.stringify({...envelope,extra:[]}));
              }
              if(mode.endsWith('_existing'))await vault.write({v:1,raw,legacyRaw:raw});
              const before=await vault.read(),legacyBefore=localStorage.getItem(key);
              if(mode==='mutation'){
                let release,ready;
                const acquired=new Promise(resolve=>{ready=resolve});
                const blocker=navigator.locks.request('mi-dojo-coins-v1',
                  ()=>new Promise(done=>{release=done;ready()}));
                await acquired;
                let completed=false;
                const migration=vault.migrate(options).then(value=>{completed=true;return value});
                try{
                  const status=await navigator.locks.query();
                  check(status.pending.some(lock=>lock.name==='mi-dojo-coins-v1')&&!completed,
                    'migration bypassed mutation lock');
                  check(localStorage.getItem(key)===raw,'queued source changed');
                  check(await vault.read()===undefined,'queued migration wrote');
                }finally{release();await blocker}
                const saved=await migration;
                check(saved.raw===raw&&saved.legacyRaw===raw,'exact bytes lost');
                check(JSON.stringify(await vault.read())===JSON.stringify(saved),'migration not durable');
                check(localStorage.getItem(key)===null,'cleanup incomplete');
              }else if(mode==='empty'){
                check(await vault.migrate(options)===undefined,'cold migration must not activate');
                check(await vault.read()===undefined,'cold migration wrote an economy');
              }else if(['copy','equal','advanced'].includes(mode)){
                const result=await vault.migrate(options),stored=await vault.read();
                check(JSON.stringify(stored)===JSON.stringify(result),'returned state not durable');
                check(stored.legacyRaw===raw,'lost exact migration provenance');
                check(localStorage.getItem(key)===null,'verified legacy not removed');
                if(mode==='copy')check(stored.raw===raw,'copy changed envelope bytes');
                if(mode==='equal')check(stored.raw===before.raw,'equal state replaced');
                if(mode==='advanced')check(stored.raw===before.raw,'replayed old economy');
                const parsed=JSON.parse(stored.raw);
                check(parsed.activatedAt===activation,'activation changed');
                check(CoinsEconomy.getBalance(parsed.state).balance===15,'earned balance changed');
                if(mode!=='advanced')check(parsed.pending[0].seconds===181,'pending seconds lost');
                const again=await vault.migrate(options);
                check(JSON.stringify(again)===JSON.stringify(stored),'migration not idempotent');
              }else if(['conflict','invalid_idb','provenance_format','provenance_advanced','containers'].includes(mode)){
                await expect(()=>vault.migrate(options),mode==='invalid_idb'?'INVALID_STATE':'MIGRATION_CONFLICT');
                check(JSON.stringify(await vault.read())===JSON.stringify(before),'existing IDB changed');
                check(localStorage.getItem(key)===legacyBefore,'conflicting legacy changed');
              }else if(mode==='invalid'){
                localStorage.setItem(key,'{broken');
                await expect(()=>vault.migrate(options),'INVALID_STATE');
                check(await vault.read()===undefined,'invalid legacy copied');
                check(localStorage.getItem(key)==='{broken','invalid source changed');
              }else if(mode==='async_validator'){
                const invalid='{"v":1}';localStorage.setItem(key,invalid);
                await expect(()=>vault.migrate({storage:localStorage,validate:async()=>false}),'INVALID_STATE');
                check(await vault.read()===undefined,'rejected envelope copied');
                check(localStorage.getItem(key)===invalid,'rejected envelope removed');
              }else if(['strict','relaxed','strict_existing','relaxed_existing'].includes(mode)){
                const strict=mode.startsWith('strict'),transaction=IDBDatabase.prototype.transaction;
                let requested=false,observed=false;
                IDBDatabase.prototype.transaction=function(names,txMode,config){
                  const tx=transaction.call(this,names,txMode,
                    !strict&&txMode==='readwrite'?{durability:'relaxed'}:config);
                  if(txMode==='readwrite'){requested=config?.durability==='strict';observed=tx.durability==='strict'}
                  return tx;
                };
                try{
                  if(strict){
                    await vault.migrate(options);
                    check(requested&&observed,'cleanup did not require strict durability');
                  }else await expect(()=>vault.migrate(options),'WRITE_FAILED');
                }finally{IDBDatabase.prototype.transaction=transaction}
                if(strict){
                  check((await vault.read()).raw===raw,'strict copy lost bytes');
                  check(localStorage.getItem(key)===null,'strict cleanup incomplete');
                }else{
                  check(JSON.stringify(await vault.read())===JSON.stringify(before),'relaxed destination changed');
                  check(localStorage.getItem(key)===raw,'relaxed copy deleted source');
                }
              }else if(mode==='client'){
                let release;
                const held=new Promise(resolve=>navigator.locks.request('mi-dojo-coins-clients-v1',
                  {mode:'shared'},()=>{resolve();return new Promise(done=>{release=done})}));
                await held;
                try{await expect(()=>vault.migrate(options),'MIGRATION_BUSY')}
                finally{release()}
                check(await vault.read()===undefined,'migration ignored live client');
                check(localStorage.getItem(key)===raw,'busy migration deleted source');
              }else if(mode==='denied'||mode==='blocked'){
                const factory={open:()=>{
                  if(mode==='denied')throw new DOMException('fictional denial','SecurityError');
                  const request={};queueMicrotask(()=>request.onblocked());return request;
                }};
                const unavailable=CoinsStorage.create({indexedDB:factory,locks:navigator.locks});
                await expect(()=>unavailable.migrate(options),mode==='denied'?'OPEN_FAILED':'OPEN_BLOCKED');
                check(localStorage.getItem(key)===raw,'unavailable IDB deleted source');
                check(await vault.read()===undefined,'unavailable IDB wrote state');
              }else if(mode==='cleanup'){
                const storage={getItem:k=>localStorage.getItem(k),removeItem:()=>{
                  throw new DOMException('fictional cleanup denial','SecurityError');
                }};
                await expect(()=>vault.migrate({storage,validate}),'CLEANUP_FAILED');
                check((await vault.read()).raw===raw,'cleanup failure lost committed copy');
                check(localStorage.getItem(key)===raw,'cleanup failure lost source');
              }else{
                // Inject at native API boundaries; successful request != committed transaction.
                const put=IDBObjectStore.prototype.put,get=IDBObjectStore.prototype.get;
                let committed=false;
                IDBObjectStore.prototype.put=function(value,k){
                  if(mode==='quota')throw new DOMException('fictional quota','QuotaExceededError');
                  const tx=this.transaction;
                  tx.addEventListener('complete',()=>{
                    committed=true;
                    if(mode==='changed')localStorage.setItem(key,'{changed');
                  });
                  const request=put.call(this,mode==='mismatch'?{...value,raw:value.raw+' '}:value,k);
                  if(mode==='abort')request.addEventListener('success',()=>tx.abort());
                  return request;
                };
                IDBObjectStore.prototype.get=function(k){
                  if(mode==='verify'&&committed)throw Error('fictional verification read denial');
                  return get.call(this,k);
                };
                try{
                  await expect(()=>vault.migrate(options),{
                    abort:'WRITE_FAILED',verify:'VERIFY_FAILED',changed:'MIGRATION_CONFLICT',
                    quota:'WRITE_FAILED',mismatch:'VERIFY_FAILED'
                  }[mode]);
                }finally{IDBObjectStore.prototype.put=put;IDBObjectStore.prototype.get=get}
                const stored=await vault.read();
                if(mode==='abort'||mode==='quota')check(stored===undefined,'failed transaction persisted');
                else check(stored.legacyRaw===raw,'committed provenance lost');
                check(localStorage.getItem(key)===(mode==='changed'?'{changed':raw),'failure deleted source');
              }
              check(localStorage.getItem('f15-recs')===history,'history bytes changed');
              check(localStorage.getItem('unrelated')==='preserve me','unrelated state changed');
              check(localStorage.length===(mode==='empty'||['copy','equal','advanced','mutation','strict','strict_existing'].includes(mode)?2:3),
                'unexpected localStorage keys');
            }""", case)
            print('PASS: native coin storage ' + case)
        except Exception as error:
            failures.append(case + ': ' + str(error))
            print('FAIL: native coin storage ' + case)
        finally:
            context.close()
    assert not failures, '\n'.join(failures)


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


def check_shop(browser, url):
    """Shop render, purchase flow, cosmetics storage. Test RED (render not wired yet)."""
    context = browser.new_context(viewport={'width': 390, 'height': 844})
    try:
        page = context.new_page()
        page.goto(url)
        page.wait_for_selector('[data-progress=hoy]', timeout=5000)
        page.click('[data-progress=hoy]')
        page.wait_for_selector('[data-today=routine]', timeout=5000)
        
        # Seed coins: create state with enough for purchase (Cinta = 35 coins)
        page.evaluate("""()=>{
          const activation = 1800000000000;
          const date = '2026-12-29';
          let state = CoinsEconomy.createState(date).state;
          // Award coins: confirmActivity gives 15 per activity, need 3+ activities for Cinta (35)
          for(let i = 0; i < 3; i++) {
            state = CoinsEconomy.confirmActivity(state, {
              id: 'fictional-shop-seed-' + i,
              activity: 'movement',
              date: date,
              timestamp: activation + 10 + (i * 1000),
              confirmed: true
            }).state;
          }
          const balance = CoinsEconomy.getBalance(state).balance;
          if(balance < 35) throw Error('insufficient coins: ' + balance);
          window.testCoinsState = state;
          window.testBalance = balance;
          console.log('Seeded coins:', balance);
        }""")
        
        balance = page.evaluate('window.testBalance')
        assert balance >= 35, f'insufficient coins: {balance}'
        print(f'PASS shop: seeded coins balance={balance}', flush=True)
        
        # Verify shop tab exists
        try:
            shop_tab = page.locator('[data-today=shop]')
            shop_tab.click(timeout=3000)
            page.wait_for_selector('[data-today-panel=shop]', timeout=3000)
            print('PASS shop: tab exists and loads panel', flush=True)
        except Exception as e:
            print(f'RED shop: tab missing or panel not loading: {e}', flush=True)
            raise
        
        # Verify CATALOG renders: 4 items
        try:
            items = page.locator('[data-shop-item]').all()
            assert len(items) == 4, f'expected 4 items, got {len(items)}'
            print(f'PASS shop: render CATALOG 4 items', flush=True)
        except Exception as e:
            print(f'RED shop: CATALOG render failed: {e}', flush=True)
            raise
        
        # Verify prices render
        try:
            prices_text = page.evaluate("""()=>{
              const items = Array.from(document.querySelectorAll('[data-shop-item]'));
              return items.map(el => el.textContent || '');
            }""")
            assert all(prices_text), f'missing price text: {prices_text}'
            print(f'PASS shop: prices render', flush=True)
        except Exception as e:
            print(f'RED shop: prices missing: {e}', flush=True)
            raise
        
        # Purchase flow: Cinta Asanoha (first item, 35 coins)
        try:
            buy_buttons = page.locator('[data-a=buy]').all()
            assert len(buy_buttons) > 0, 'buy buttons missing'
            buy_buttons[0].click(timeout=3000)
            
            # Verify confirm dialog
            page.wait_for_selector('dialog', timeout=3000)
            confirm_btn = page.locator('button:text("Confirmar")')
            confirm_btn.click(timeout=3000)
            
            # Wait for dialog to close
            page.wait_for_function('()=>!document.querySelector("dialog") || !document.querySelector("dialog").open', timeout=3000)
            
            # Verify cosmetic owned
            owned = page.evaluate("""()=>{
              return window.outfits?.['kai']?.cosmetics?.['cinta-asanoha'] === true;
            }""")
            assert owned, 'cosmetic not marked owned'
            print('PASS shop: purchase flow complete, cosmetic owned', flush=True)
        except Exception as e:
            print(f'RED shop: purchase flow failed: {e}', flush=True)
            raise
        
    finally:
        context.close()


    failures = []
    for mode in ['model', 'persistence', 'reader', 'denied', 'loaded']:
        context = browser.new_context(viewport={'width': 390, 'height': 844},
                                      service_workers='allow' if mode == 'loaded' else 'block')
        try:
            page = context.new_page()
            page.goto(url + 'tests/')
            page.add_script_tag(url=url + 'src/coins-economy.js')
            expected = page.evaluate("""async()=>{
              const now=Date.now(),d=new Date(now),date=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
              let state=CoinsEconomy.createState(date).state;
              state=CoinsEconomy.confirmActivity(state,{id:'s-backup',activity:'movement',date,timestamp:now-500,confirmed:true}).state;
              const coinsRaw=' \\n'+JSON.stringify({v:1,activatedAt:now-1000,state,pending:[]})+'\\t ';
              const record={id:'m1',kind:'med',ts:1,date:'2026-12-19',mins:3,type:'calm'};
              const history=JSON.stringify([record,null]);
              const raw={v:1,raw:' \\n{"opaque":"fictional IndexedDB"}\\t',legacyRaw:' original source '};
              localStorage.setItem('f15-recs',history);localStorage.setItem('f15-coins-v1',coinsRaw);
              // Direct fixture setup, not the pending migration/backend write path.
              await new Promise((resolve,reject)=>{
                const req=indexedDB.open('mi-dojo-coins',1);
                req.onupgradeneeded=()=>req.result.createObjectStore('economy');
                req.onerror=()=>reject(req.error);
                req.onsuccess=()=>{const db=req.result,tx=db.transaction('economy','readwrite');
                  tx.objectStore('economy').put(raw,'current');
                  tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>reject(tx.error)};
              });
              return {record,history,coinsRaw,raw};
            }""")
            module = {'model': 'coins-economy', 'persistence': 'coins-persistence', 'reader': 'coins-storage'}.get(mode)
            if module:
                context.route('**/src/' + module + '.js', lambda route: route.abort())
            page.goto(url + '#progreso')
            page.locator('[data-progress=historial]').click()
            page.evaluate("""denied=>{
              window.backupWrites=0;
              const transaction=IDBDatabase.prototype.transaction;
              IDBDatabase.prototype.transaction=function(stores,mode,...rest){
                if(mode&&mode!=='readonly')window.backupWrites++;
                return transaction.call(this,stores,mode,...rest);
              };
              if(denied)window.CoinsStorage={create:()=>({read:async()=>{throw Error('fictional read denial')}})};
              Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{
                window.backupClipboard=text;throw Error('fictional clipboard denial');
              }}});
            }""", mode == 'denied')
            incomplete = mode in ['reader', 'denied']

            def inspect(text):
                value = json.loads(text)
                assert value['recs'] == [expected['record']], 'readable history changed'
                assert bool(value.get('coinsBackupIncomplete')) == incomplete, 'incomplete reads not disclosed'
                if incomplete:
                    assert 'coinsRecoveryIDB' not in value
                    assert 'Copia incompleta' in page.locator('#backupStatus').inner_text()
                else:
                    assert value['coinsRecoveryIDB'] == expected['raw'], 'raw IDB bytes changed or omitted'
                if mode in ['model', 'persistence']:
                    assert value['coinsRecoveryRaw'] == expected['coinsRaw'], 'legacy recovery bytes changed'
                else:
                    assert value['coins'] == json.loads(expected['coinsRaw']), 'validated legacy coins changed'

            for action in ['download', 'clipboard', 'memory']:
                try:
                    if action == 'download':
                        with page.expect_download() as event:
                            page.locator('[data-a=downloadBackup]').click()
                        text = Path(event.value.path()).read_text()
                    elif action == 'clipboard':
                        page.locator('[data-a=copyData]').click()
                        page.wait_for_function("document.querySelector('#imp').value!==''")
                        text = page.locator('#imp').input_value()
                        assert text == page.evaluate('window.backupClipboard'), 'fallback did not retain the same resolved text'
                    else:
                        page.locator('[data-a=showOriginal]').click()
                        assert page.locator('#storageCopy').input_value() == expected['history']
                        page.locator('[data-a=showMemory]').click()
                        page.wait_for_function("original=>document.querySelector('#storageCopy').value!==original", arg=expected['history'])
                        text = page.locator('#storageCopy').input_value()
                    inspect(text)
                    print('PASS backup:', mode, action, flush=True)
                except Exception as error:
                    failures.append(f'{mode}/{action}: {error}')
            assert page.evaluate("localStorage.getItem('f15-recs')") == expected['history']
            assert page.evaluate("localStorage.getItem('f15-coins-v1')") == expected['coinsRaw']
            assert page.evaluate('window.backupWrites') == 0, 'export wrote IndexedDB'
            if mode == 'loaded':
                for selection in ['original', 'memory']:
                    try:
                        page.evaluate("""()=>{
                          window.backupOriginalStorage=CoinsStorage;window.backupResolvers=[];
                          window.CoinsStorage={create:()=>({
                            read:()=>new Promise(function(resolve){
                              window.backupResolvers.push(resolve);
                            })
                          })};
                        }""")
                        page.locator('[data-a=showMemory]').click()
                        assert page.evaluate("window.backupResolvers.length===1&&typeof window.backupResolvers[0]==='function'"), 'reader must queue one callable resolver'
                        if selection == 'original':
                            page.locator('[data-a=showOriginal]').click()
                            selected = expected['history']
                            assert page.locator('#storageCopy').input_value() == selected
                        else:
                            page.locator('[data-a=showMemory]').click()
                            assert page.evaluate("window.backupResolvers.length===2&&typeof window.backupResolvers[1]==='function'"), 'second read must queue a callable resolver'
                            newest = dict(expected['raw'], legacyRaw=' newest selection ')
                            page.evaluate("""async raw=>{
                              window.backupResolvers.pop()(raw);await new Promise(requestAnimationFrame);
                            }""", newest)
                            selected = page.locator('#storageCopy').input_value()
                            assert json.loads(selected)['coinsRecoveryIDB'] == newest
                        page.evaluate("""async raw=>{
                          window.backupResolvers.shift()(raw);await new Promise(requestAnimationFrame);
                        }""", expected['raw'])
                        assert page.locator('#storageCopy').input_value() == selected, 'older memory export overwrote newer ' + selection + ' selection'
                        assert page.evaluate("""()=>{
                          const t=document.querySelector('#storageCopy');
                          return document.activeElement===t&&t.selectionStart===0&&t.selectionEnd===t.value.length;
                        }"""), 'latest recovery text must remain selected for copying'
                        print('PASS backup: pending memory preserves newer', selection, 'selection', flush=True)
                    except Exception as error:
                        failures.append(f'pending recovery/{selection}: {error}')
                    finally:
                        page.evaluate('window.CoinsStorage=window.backupOriginalStorage')
                for selection in ['original', 'import', 'rejected-original']:
                    try:
                        page.evaluate("""late=>{
                          window.backupOriginalStorage=CoinsStorage;window.backupResolvers=[];
                          window.backupClipboardDescriptor=Object.getOwnPropertyDescriptor(navigator,'clipboard');
                          window.backupRejectClipboard=null;
                          window.CoinsStorage={create:()=>({
                            read:()=>new Promise(function(resolve){window.backupResolvers.push(resolve)})
                          })};
                          Object.defineProperty(navigator,'clipboard',{configurable:true,value:late?{
                            writeText:()=>new Promise(function(resolve,reject){window.backupRejectClipboard=reject})
                          }:undefined});
                        }""", selection == 'rejected-original')
                        if page.locator('#imp').is_visible() != (selection == 'import'):
                            page.locator('#importPanel > summary').click()
                        stored = page.evaluate('JSON.stringify(Object.entries(localStorage).sort())')
                        page.locator('[data-a=copyData]').click()
                        assert page.evaluate("window.backupResolvers.length===1&&typeof window.backupResolvers[0]==='function'"), 'copy must queue one callable reader resolver'
                        if selection == 'rejected-original':
                            page.evaluate("""async raw=>{
                              window.backupResolvers.shift()(raw);await new Promise(requestAnimationFrame);
                            }""", expected['raw'])
                            assert page.evaluate("typeof window.backupRejectClipboard==='function'"), 'clipboard write must remain pending'
                        if selection == 'import':
                            selected = ' \n{"app":"fuerza15","v":1,"recs":[]}\t '
                            page.locator('#imp').fill(selected)
                            target = '#imp'
                        else:
                            page.locator('[data-a=showOriginal]').click()
                            selected = expected['history']
                            target = '#storageCopy'
                        retained = page.locator(target).evaluate('(t)=>[t.value,document.activeElement===t,t.selectionStart,t.selectionEnd]')
                        assert retained[0] == selected and retained[1], 'newer text must own focus before completion'
                        if selection != 'import':
                            assert retained[2:] == [0, len(selected)], 'original bytes must be fully selected'
                        if selection == 'rejected-original':
                            page.evaluate("""async()=>{
                              window.backupRejectClipboard(Error('fictional delayed denial'));await new Promise(requestAnimationFrame);
                            }""")
                        else:
                            page.evaluate("""async raw=>{
                              window.backupResolvers.shift()(raw);await new Promise(requestAnimationFrame);
                            }""", expected['raw'])
                        assert page.locator(target).evaluate('(t)=>[t.value,document.activeElement===t,t.selectionStart,t.selectionEnd]') == retained, 'stale copy changed newer text, focus or selection'
                        assert page.locator('#importPanel').evaluate('(t)=>t.open') == (selection == 'import'), 'stale copy changed import disclosure'
                        assert page.evaluate('JSON.stringify(Object.entries(localStorage).sort())') == stored, 'copy race changed stored sources'
                        print('PASS backup: pending manual copy preserves newer', selection, flush=True)
                    except Exception as error:
                        failures.append(f'pending manual copy/{selection}: {error}')
                    finally:
                        page.evaluate("""()=>{
                          window.CoinsStorage=window.backupOriginalStorage;
                          if(window.backupClipboardDescriptor)Object.defineProperty(navigator,'clipboard',window.backupClipboardDescriptor);
                          else delete navigator.clipboard;
                        }""")
                try:
                    page.evaluate("""()=>{
                      window.backupClipboard=null;
                      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.backupClipboard=text}}});
                    }""")
                    page.locator('[data-a=copyData]').click()
                    page.wait_for_function('window.backupClipboard!==null')
                    inspect(page.evaluate('window.backupClipboard'))
                    print('PASS backup: clipboard success receives resolved JSON', flush=True)
                except Exception as error:
                    failures.append(f'clipboard success: {error}')
                try:
                    page.evaluate('navigator.serviceWorker.ready')
                    assert page.evaluate("async()=>!!(await caches.match(new URL('src/coins-storage.js',location.href)))"), 'raw reader absent from offline cache'
                    # Close this suite's existing fixture server: cached export must not rely on a live network.
                    server.shutdown()
                    server.server_close()
                    context.set_offline(True)
                    page.reload()
                    assert page.evaluate('navigator.onLine') is False
                    assert page.evaluate("typeof CoinsStorage?.create==='function'"), 'offline raw-reader module missing'
                    page.locator('[data-progress=historial]').click()
                    with page.expect_download() as event:
                        page.locator('[data-a=downloadBackup]').click()
                    inspect(Path(event.value.path()).read_text())
                    print('PASS backup: cached reader and offline download', flush=True)
                except Exception as error:
                    failures.append(f'offline: {error}')
        finally:
            context.close()
    assert not failures, '\n'.join(failures)


def check_rest_flow(browser, url):
    """REST TIMER: countdown render, auto-advance, audio/haptic, custom times."""
    failures = []
    context = browser.new_context(service_workers='block')
    try:
        page = context.new_page()
        page.goto(url)
        # Mock vibrate API
        page.evaluate('''()=>{
          window.vibrateLog=[];
          navigator.vibrate=function(pattern){window.vibrateLog.push(pattern);return true};
        }''')
        # Set custom rest times before training
        page.evaluate('''()=>{
          localStorage.setItem('mi-dojo-rest-times',JSON.stringify({
            prep: 20,
            sideTrans: 10,
            between: 50,
            rounds: 40
          }));
        }''')
        # Start training
        page.locator('button[data-a="start"]').click()
        page.wait_for_function('window.run && window.step')
        # Advance to rest step
        page.evaluate('()=>{while(window.step().k!="rest") window.next()}')
        rest_step = page.evaluate('()=>window.step()')
        try:
            assert rest_step['k'] == 'rest', f"Expected rest step, got {rest_step['k']}"
            # Check countdown SVG render
            svg = page.locator('svg.countdown-circle')
            assert svg.is_visible(), 'Countdown circle SVG not visible'
            # Verify secs loaded from custom times
            assert rest_step['secs'] in [20, 10, 50, 40], f"Custom rest time not loaded: {rest_step['secs']}"
            print(f'PASS rest: countdown SVG visible, custom times loaded ({rest_step["secs"]}s)', flush=True)
        except Exception as error:
            failures.append(f'countdown render: {error}')
        try:
            # Check auto-advance: set rem to 0 and tick
            page.evaluate('()=>{window.R().rem=0}')
            current_step_before = page.evaluate('()=>window.run.i')
            page.evaluate('()=>window.tick()')
            current_step_after = page.evaluate('()=>window.run.i')
            assert current_step_after > current_step_before, 'Auto-advance failed when rem<=0'
            print('PASS rest: auto-advance triggers when rem<=0', flush=True)
        except Exception as error:
            failures.append(f'auto-advance: {error}')
        try:
            # Check audio/haptic: advance to rest and trigger playRestEndSound
            page.evaluate('()=>{while(window.step().k!="rest") window.next()}')
            page.evaluate('()=>{window.R().rem=0;window.playRestEndSound()}')
            vibrate_log = page.evaluate('()=>window.vibrateLog')
            assert len(vibrate_log) > 0, 'Vibration not triggered'
            assert vibrate_log[-1] == [50, 30, 50], f'Wrong vibration pattern: {vibrate_log[-1]}'
            print('PASS rest: audio/haptic triggers with correct pattern [50,30,50]', flush=True)
        except Exception as error:
            failures.append(f'audio/haptic: {error}')
    finally:
        context.close()
    assert not failures, '\n'.join(failures)



