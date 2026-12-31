"""Exercise the GitHub Pages subdirectory with a real service worker."""
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from statistics import median
from threading import Thread
from program_browser import check_program
from cover_browser import check_cover


class Pages(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/calistenia'))

    def log_message(self, *args):
        pass


def check_mobile_controls(browser, url):
    page = browser.new_page(service_workers='block', viewport={'width': 375, 'height': 667},
                            is_mobile=True, has_touch=True)
    try:
        page.set_default_timeout(8000)
        page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
        page.add_init_script("""
            localStorage.setItem('mi-dojo-rest-times', JSON.stringify({
                prep:20, sideTrans:10, between:50, rounds:40
            }));
        """)
        page.goto(url)
        page.wait_for_selector('[data-a=start]')
        hidden = page.locator('#todayMissions *, #todayStats *').count()
        print('Elementos en paneles ocultos de Hoy', hidden)
        assert hidden == 0
        page.select_option('#minutes', '5')
        page.select_option('#feeling', 'low')
        page.tap('[data-a=start]')
        page.wait_for_selector('#run .tatami .head', state='attached')
        assert page.evaluate("""
            JSON.parse(localStorage.getItem('mi-dojo-draft-v1')).options.restTimes
        """) == {'prep':20, 'sideTrans':10, 'between':50, 'rounds':40}
        # Medir solo el trabajo síncrono del clic. Los tiempos se informan sin fijar
        # un umbral dependiente del hardware de GitHub Actions.
        page.evaluate("""() => {
            const run=document.getElementById('run');
            window.pauseSamples=[];
            let start,originals;
            document.addEventListener('click',e=>{
                if(!e.target.closest('[data-a=pause]'))return;
                originals=[...run.querySelectorAll('*')];
                start=performance.now();
            },true);
            window.addEventListener('click',()=>{
                if(!originals)return;
                const ms=performance.now()-start;
                pauseSamples.push({ms,removed:originals.filter(el=>!el.isConnected).length});
                originals=null;
            });
        }""")
        for label in ('Seguir', 'Pausa') * 3:
            page.tap('[data-a=pause]')
            assert page.inner_text('[data-a=pause]') == label
        samples = page.evaluate('pauseSamples')
        assert len(samples) == 6
        print('Pausa y reanudación en móvil', {
            'mediana_ms': round(median(s['ms'] for s in samples), 2),
            'elementos_retirados': sum(s['removed'] for s in samples)})
        assert all(s['removed'] == 0 for s in samples), samples
        assert page.evaluate("document.activeElement.matches('[data-a=pause]')")
        page.wait_for_function("""previous => document.querySelector('#run .chest')
            .getAttribute('transform') !== previous""", arg=page.get_attribute('#run .chest','transform'))
    finally:
        page.close()


def check_slow_cover(browser, url):
    # La rutina debe poder empezar incluso si la portada sigue en tránsito.
    page = browser.new_page(service_workers='block', viewport={'width': 375, 'height': 667})
    pending = []
    try:
        page.set_default_timeout(8000)
        page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
        page.route('**/assets/kai.avif', lambda route: pending.append(route))
        page.goto(url, wait_until='domcontentloaded')
        page.wait_for_selector('[data-a=start]')
        assert len(pending) == 1 and page.locator('.dawn').evaluate('img=>!img.complete')
        assert page.evaluate("""() => document.querySelector('[data-a=start]').getBoundingClientRect().bottom
            <= document.querySelector('nav').getBoundingClientRect().top""")
        page.click('[data-a=start]')
        page.wait_for_selector('#run.on .tatami')
        pending[0].continue_()
        page.locator('.dawn').evaluate('img=>img.decode()')
        assert page.is_visible('#run.on .tatami')
        print('Entreno iniciado en móvil con la portada pendiente')
    finally:
        page.close()


def check_cover_fallback(browser, url):
    # Simular una actualización parcial de Pages en un perfil sin caché.
    page = browser.new_page(service_workers='block', viewport={'width': 1280, 'height': 800})
    try:
        page.set_default_timeout(8000)
        page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
        page.route('**/assets/aki.avif', lambda route: route.fulfill(status=404,body=''))
        page.add_init_script("localStorage.setItem('mi-dojo-pupil','aki')")
        page.goto(url)
        page.wait_for_function("""() => {
            const img=document.querySelector('.dawn');
            return img?.currentSrc.endsWith('/assets/aki.webp') && img.naturalWidth===1248;
        }""")
        assert page.is_visible('[data-a=start]')
        assert page.is_visible('#todayStats .stats') and page.is_visible('#todayMissions .weekly')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    finally:
        page.close()


def check_pwa(browser):
    with ThreadingHTTPServer(('127.0.0.1', 0), Pages) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        url=f'http://127.0.0.1:{server.server_port}/calistenia/?#hoy'
        check_cover(browser, url)
        check_program(browser, url)
        check_mobile_controls(browser, url)
        check_slow_cover(browser, url)
        check_cover_fallback(browser,url)
        ctx = browser.new_context(viewport={'width': 375, 'height': 800})
        try:
            p = ctx.new_page()
            p.add_init_script("""{
              const early=new MutationObserver(()=>{
                if(!document.getElementById('boot'))return;
                const img=document.querySelector('#main .dawn');
                if(img){window.firstCover=img;early.disconnect()}
              });
              early.observe(document,{childList:true,subtree:true});
              // Registrar únicamente el elemento y la imagen en el servidor de prueba.
              window.lcpCandidates=[];
              new PerformanceObserver(list=>{
                for(const entry of list.getEntries()){
                  const el=entry.element;
                  if(el)window.lcpCandidates.push([el.localName,el.getAttribute('class'),entry.size]);
                }
              }).observe({type:'largest-contentful-paint',buffered:true});
              window.loops=new Set();
              const start=AudioBufferSourceNode.prototype.start;
              AudioBufferSourceNode.prototype.start=function(...args){
                if(this.loop){
                  window.loops.add(this);
                  this.addEventListener('ended',()=>window.loops.delete(this));
                }
                return start.apply(this,args);
              };
            }""")
            p.set_default_timeout(12000)
            p.route('https://fonts.googleapis.com/**', lambda route: route.abort())
            p.goto(url)
            p.wait_for_function('!!navigator.serviceWorker.controller')
            p.locator('.dawn').evaluate('img=>img.decode()')
            assert p.locator('.dawn').evaluate('img=>img===window.firstCover')
            p.wait_for_function('lcpCandidates.length>0')
            cover=p.evaluate("""() => {
                const img=document.querySelector('.dawn');
                const loads=performance.getEntriesByType('resource').filter(e=>
                    ['/calistenia/assets/kai.avif','/calistenia/assets/kai.webp',
                     '/calistenia/assets/aki.avif','/calistenia/assets/aki.webp'].includes(new URL(e.name).pathname));
                return {lcp:lcpCandidates.at(-1),src:img.currentSrc.split('/').pop(),
                        requests:loads.length,bytes:loads[0]?.encodedBodySize};
            }""")
            print('Portada móvil',cover)
            assert cover['requests']==1,cover
            assert cover['src']=='kai.avif' and 0<cover['bytes']<80000,cover
            click = lambda action: p.click(f'[data-a="{action}"]')
            p.click('#offline summary')
            click('download')
            p.wait_for_function("document.querySelector('#offline').textContent.includes('dos pistas')")
            ctx.set_offline(True)
            p.reload()
            p.locator('.dawn').evaluate('img=>img.decode()')
            assert p.locator('.dawn').evaluate("img=>img.currentSrc.endsWith('/assets/kai.avif')")
            # La instalación debe permitir cambiar de personaje sin red.
            p.click('nav a[href="#ejercicios"]')
            p.click('button[data-pupil=aki]')
            p.click('nav a[href="#hoy"]')
            p.wait_for_selector('img.dawn[src="assets/aki.webp"]')
            p.locator('.dawn').evaluate('img=>img.decode()')
            assert p.locator('.dawn').evaluate("img=>img.currentSrc.endsWith('/assets/aki.avif')")
            p.click('nav a[href="#ejercicios"]')
            p.click('button[data-pupil=kai]')
            p.click('nav a[href="#hoy"]')
            p.wait_for_selector('img.dawn[src="assets/kai.webp"]')
            assert p.evaluate("""async () => {
                const m=await (await fetch('./manifest.webmanifest')).json();
                for(const icon of m.icons){
                    const img=new Image();
                    img.src=icon.src;
                    await img.decode();
                    if(img.naturalWidth+'x'+img.naturalHeight!==icon.sizes)return false;
                }
                for(const name of ['marea-suave','meditacion-guiada']){
                    const r=await fetch('audio/'+name+'.mp3',{headers:{Range:'bytes=10-29'}});
                    if(r.status!==206||(await r.arrayBuffer()).byteLength!==20)return false;
                }
                return m.scope==='./' && m.display==='standalone';
            }""")
            # Las dos láminas de Kai se muestran sin conexión y sin fondo verde.
            click('arcade')
            p.wait_for_function("""Array.from(document.querySelectorAll('.arcade canvas')).filter(c=>c.width>1000).length===2""")
            for canvas in p.locator('.arcade canvas').all():
                assert canvas.evaluate("""el=>{
                    const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
                    let opaque=0;
                    for(let i=0;i<data.length;i+=4){
                        if(data[i+3]>220)opaque++;
                        if(data[i+3]>10 && data[i+1]>Math.max(data[i],data[i+2])+50)return false;
                    }
                    return !data[3] && opaque>el.width*el.height*.15;
                }""")
            p.click('[data-try]')
            p.wait_for_selector('[data-item=arcade][aria-pressed=true]')
            p.click('[data-equip]')
            p.reload()
            assert p.evaluate("document.body.style.getPropertyValue('--tank')==='inline'")
            assert not p.evaluate("localStorage.getItem('f15-recs')")
            # El horario y su exportación también funcionan sin red.
            click('schedule')
            for box in p.locator('.schedule [name=day]').all():
                box.uncheck()
            p.click('.schedule .prim')
            assert 'Elige' in p.inner_text('.schedule [role=status]')
            for box in p.locator('.schedule [name=day]').all():
                box.check()
            p.fill('.schedule [name=time]', '00:00')
            with p.expect_download() as exported:
                p.click('.schedule [value=calendar]')
            assert b'BEGIN:VALARM' in exported.value.path().read_bytes()
            p.reload()
            click('dismissReminder')
            p.reload()
            assert not p.is_visible('[data-a=dismissReminder]')
            click('schedule')
            p.click('.schedule [name=disable]')
            assert not p.evaluate("localStorage.getItem('mi-dojo-ren-v1')")
            # Selección y descarga previa de los cuatro paisajes, sin conexión.
            click('openMap')
            p.wait_for_selector('.season-list')
            assert p.locator('.season-list button').count()==4
            assert p.evaluate("document.querySelector('.season-list').scrollWidth<=document.querySelector('.season-list').clientWidth")
            for place in ('lluvia','nevada','ocaso','luna'):
                p.click(f'[data-place={place}]')
                p.locator('.atlas img').evaluate('img=>img.decode()')
                assert p.locator('.atlas img').get_attribute('src')==f'assets/{place}.webp'
            p.reload()
            assert p.is_visible('[data-place=luna][aria-pressed=true]')
            p.click('nav a[href="#hoy"]')
            p.check('#focusChoice')
            p.reload()
            assert p.is_checked('#focusChoice')
            p.click('[data-day=D]')
            click('start')
            assert p.locator('#run .tatami .fig:visible').count()==1
            assert not p.is_visible('#run .ambient')
            click('focusMode')
            assert p.is_visible('#run .ambient.fireflies')
            volume=p.locator('#run .sound-mix input')
            assert volume.input_value()=='0' and p.evaluate("loops.size===0")
            assert 'Grillos' in p.inner_text('#run .sound-mix')
            volume.press('End')
            p.wait_for_function("loops.size===1 && [...loops][0].context.state==='running'")
            click('snd')
            p.wait_for_function("loops.size===0")
            click('snd')
            p.wait_for_function("loops.size===1")
            click('ambient')
            assert not p.locator('#run .ambient').count()
            assert p.evaluate('loops.size===1')
            click('ambient')
            click('pause')
            assert p.locator('#run .ambient').evaluate('el=>el.getAnimations({subtree:true}).every(a=>a.playState==="paused")')
            p.wait_for_function("loops.size===0")
            clock = p.inner_text('#clk')
            click('immerse')
            p.wait_for_selector('#run.immersive')
            click('exit')
            p.click('dialog [value=later]')
            p.wait_for_selector('.pending-session')
            assert clock in p.inner_text('.pending-session')
            assert not p.is_visible('#run')
            assert p.evaluate("!document.querySelector('main').inert")
            assert p.evaluate("!JSON.parse(localStorage.getItem('f15-recs')||'[]').length")
            p.reload()
            click('restore')
            assert p.inner_text('#clk') == clock and p.inner_text('[data-a=pause]') == 'Seguir'
            assert volume.input_value()=='100' and p.evaluate("loops.size===0")
            click('pause')
            p.wait_for_function("loops.size===1")
            click('exit')
            p.wait_for_function("loops.size===0")
            p.click('dialog [value=exit]')
            p.wait_for_selector('#run.on', state='detached')
            assert not p.evaluate("localStorage.getItem('mi-dojo-draft-v1')")
            p.click('[data-day=A]')
            p.select_option('#minutes','10')
            assert '2 rondas' in p.inner_text('.hero .meta')
            p.select_option('#feeling','wrists')
            assert p.is_disabled('[data-day=A]')
            assert 'Día D' in p.text_content('.hero .k')
            assert p.get_attribute('[data-day=D]','aria-pressed')=='true'
            assert 'sin banda' in p.inner_text('.hero .meta')
            p.select_option('#feeling','low')
            assert 'Día A' in p.text_content('.hero .k')
            assert p.get_attribute('[data-day=A]','aria-pressed')=='true'
            assert '1 ronda' in p.inner_text('.hero .meta')
            p.click('[data-today=stats]')
            p.click('[data-today=routine]')
            assert p.input_value('#minutes')=='10' and p.input_value('#feeling')=='low'
            assert '1 serie' in p.locator('.grid3 .ex').first.inner_text()
            assert p.locator('.adapt').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            click('start')
            # Pantalla completa y continuidad de audio al cambiar de vista.
            click('immerse')
            p.wait_for_selector('#run.immersive')
            if p.evaluate('document.fullscreenEnabled'):
                p.wait_for_function('document.fullscreenElement===document.documentElement')
            p.wait_for_selector('#run.quiet')
            p.locator('#run .tatami').click()
            click('view')
            assert p.evaluate('loops.size===1')
            assert p.get_attribute('#run .tatami','data-view')=='front'
            click('pause')
            clock=p.inner_text('#run time')
            for width,height in [(320,568),(568,320),(844,390),(390,844)]:
                p.set_viewport_size({'width':width,'height':height})
                assert p.evaluate('''() => {
                    const buttons=document.querySelectorAll('#run .rtop button,#run .ract button,#run time');
                    return [...buttons].every(b=>{
                        const r=b.getBoundingClientRect();
                        return r.width>0 && r.left>=0 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
                    });
                }''')
            assert p.inner_text('#run time')==clock
            click('pause')
            for _ in range(5):
                click('skip')
            click('done')
            p.fill('#reps', '13')
            click('immerse')
            p.wait_for_function('!document.fullscreenElement')
            assert p.input_value('#reps')=='13'
            p.evaluate("Object.defineProperty(document,'fullscreenEnabled',{value:false,configurable:true})")
            click('immerse')
            assert p.is_visible('#run.immersive')
            p.keyboard.press('Escape')
            assert not p.is_visible('#run.immersive')
            assert p.input_value('#reps')=='13'
            click('exit')
            p.evaluate('''() => {
              window.realWrite=Storage.prototype.setItem;
              Storage.prototype.setItem=function(key,value){
                if(key==='mi-dojo-draft-v1')throw new Error('quota');
                return window.realWrite.call(this,key,value);
              };
            }''')
            p.click('dialog [value=later]')
            assert 'sigue abierta' in p.inner_text('.exit-run [role=alert]')
            assert p.input_value('#reps')=='13'
            p.evaluate('() => { Storage.prototype.setItem=window.realWrite; delete window.realWrite; }')
            p.click('dialog [value=later]')
            p.wait_for_selector('.pending-session')
            assert 'Anotar repeticiones' in p.inner_text('.pending-session')
            p.reload()
            click('restore')
            assert 'Ronda 1 de 1' in p.text_content('#run .ph')
            assert p.input_value('#reps') == '13'
            click('save')
            p.reload()
            click('restore')
            assert p.evaluate("Object.values(JSON.parse(localStorage.getItem('mi-dojo-draft-v1')).log)[0][0]===13")
            for _ in range(44):
                if p.locator('[data-pain=no]').count():
                    break
                for action in ('skip', 'done', 'save', 'hold', 'stopHold'):
                    if p.locator(f'#run [data-a="{action}"]').count():
                        click(action)
                        break
            p.click('[data-pain=no]')
            p.wait_for_function("loops.size===0")
            # Fail only history writes; the fictitious user's draft must stay recoverable.
            p.evaluate('''() => {
              const write=Storage.prototype.setItem;
              Storage.prototype.setItem=function(key,value){
                if(key==='f15-recs')throw new DOMException('Test quota','QuotaExceededError');
                return write.call(this,key,value);
              };
            }''')
            click('finish')
            assert 'Retomar sesión' in p.inner_text('#run')
            assert 'XP' not in p.inner_text('#run')
            p.reload()
            click('restore')
            click('finish')
            assert '¡Sesión guardada!' in p.inner_text('#run')
            p.reload()
            assert p.locator('[data-a=restore]').count() == 0
            assert p.evaluate("JSON.parse(localStorage.getItem('f15-recs'))[0].ex.every(e=>e.sets.length===1)")
            assert p.evaluate("JSON.parse(localStorage.getItem('f15-recs')).length===1")
            p.evaluate("localStorage.setItem('mi-dojo-draft-v1','{bad')")
            p.reload()
            assert p.is_visible('[data-a=start]') and not p.is_visible('[data-a=restore]')
            # Copia y combinación local, incluso sin conexión.
            p.click('nav a[href="#progreso"]')
            p.click('#tab-historial')
            with p.expect_download() as backup:
                click('downloadBackup')
            payload=json.loads(backup.value.path().read_text())
            assert payload['recs']==p.evaluate("JSON.parse(localStorage.getItem('f15-recs'))")
            p.click('#importPanel summary')
            payload['recs'].append(dict(id='m847',ts=847,date='2026-01-03',type='calm',kind='med',mins=5))
            p.set_input_files('#backupFile',dict(name='historial.json',mimeType='application/json',
                buffer=json.dumps(payload).encode()))
            p.wait_for_selector('[data-a=impData]')
            assert 'Duplicados · 1' in p.inner_text('#impMsg')
            assert p.evaluate("JSON.parse(localStorage.getItem('f15-recs')).length===1")
            p.fill('#imp','bad')
            assert not p.is_visible('[data-a=impData]')
            click('reviewBackup')
            assert 'válida' in p.inner_text('#impMsg')
            p.fill('#imp',json.dumps(payload))
            click('reviewBackup')
            click('impData')
            assert 'Se importó 1 registro' in p.inner_text('#backupStatus')
            p.reload()
            assert p.evaluate("JSON.parse(localStorage.getItem('f15-recs')).length===2")
        finally:
            ctx.close()
            server.shutdown()
