"""Exercise Mi Dojo in mobile WebKit, including the root URL without a hash."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from program_browser import check_program
from cover_browser import check_cover
from playwright.sync_api import sync_playwright

class Pages(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/calistenia'))

with sync_playwright() as pw, ThreadingHTTPServer(('127.0.0.1',0),Pages) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/calistenia/'
    browser=pw.webkit.launch()
    try:
        check_cover(browser, url)
        check_program(browser, url)
        device=pw.devices['iPhone SE']
        for restricted in (False,True):
            page=browser.new_page(**device,locale='es-PA',timezone_id='America/Panama')
            page.set_default_timeout(8000)
            errors=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
            if restricted:
                page.add_init_script("""{
                    const query=document.querySelector.bind(document);
                    document.querySelector=function(selector){
                        if(selector==='#storageNotice')throw new ReferenceError('storage selector');
                        return query(selector);
                    };
                    window.IntersectionObserver=undefined;
                    window.ResizeObserver=undefined;
                    MediaQueryList.prototype.addEventListener=undefined;
                    Array.prototype.findLast=undefined;
                    Object.defineProperty(window,'localStorage',{get(){throw new Error('storage blocked')}});
                }""")
            page.goto(url)
            assert not errors, errors
            page.wait_for_selector('#main [data-a=start]')
            assert page.locator('link[rel=preload][as=image][type="image/avif"]').get_attribute('href')=='assets/kai.avif'
            page.wait_for_function("document.querySelector('.dawn').naturalWidth===1248")
            assert page.locator('.dawn').evaluate("img=>img.naturalHeight===832 && img.getBoundingClientRect().height>0")
            assert page.locator('.dawn').evaluate("img=>img.currentSrc").endswith(('kai.avif','kai.webp'))
            if restricted:
                assert page.is_visible('#storageNotice')
            else:
                def above_nav(selector):
                    box=page.locator(selector).bounding_box()
                    assert box['y']>=0 and box['y']+box['height']<=page.locator('nav').bounding_box()['y'], box

                def jump(selector):
                    page.select_option('#sectionJump',value=selector)
                    page.wait_for_function('(s)=>document.activeElement===document.querySelector(s)',arg=selector)
                    assert page.locator('#sectionJump').input_value()==''
                    top=page.locator(selector).bounding_box()['y']
                    assert page.locator('header.top').bounding_box()['height']<=top<page.locator('nav').bounding_box()['y'], (selector,top)

                above_nav('[data-a=start]')
                above_nav('[data-today=stats]')
                assert page.locator('#todayMissions *, #todayStats *').count()==0
                jump('.weekly')
                assert page.locator('#todayStats *').count()==0
                page.click('.weekly summary')
                jump('.stats')
                page.click('[data-today=missions]')
                assert page.is_visible('.weekly details[open]')
                assert page.is_visible('.missions') and not page.is_visible('#todayPlan')
                jump('.stats')
                assert page.is_visible('#todayStats') and not page.is_visible('.weekly')
                jump('#todayPlan')
                assert page.is_visible('#todaySettings') and not page.is_visible('#todayStats')
                jump('#main')
                above_nav('[data-a=start]')
            for view in ('ejercicios','progreso','meditar','hoy'):
                page.click(f'nav a[href="#{view}"]')
                page.wait_for_selector(f'nav a[href="#{view}"][aria-current=page]')
                assert page.inner_text('#main').strip()
                if restricted:
                    if view=='ejercicios':
                        assert page.locator('.library .head').count()==page.locator('.library svg.fig').count()>0
                    continue
                if view=='ejercicios':
                    page.wait_for_selector('#group-push .cur .head',state='attached')
                    ready=page.locator('.library .head').count()
                    total=page.locator('.library svg.fig').count()
                    print(f'Figuras iniciales en WebKit móvil: {ready} de {total}')
                    assert 0<ready<total
                    assert page.locator('#group-mob .head').count()==0
                    page.click('[data-a=wardrobe]')
                    assert not page.is_visible('[data-expression]')
                    assert page.is_visible('[data-idle]')
                    page.wait_for_function("""() => {
                        const hand=document.querySelector('.mirror .hand')
                        return hand && hand.transform.baseVal.getItem(0).matrix.f<23
                    }""")
                    assert page.locator('.mirror').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                    page.click('[data-portrait]')
                    assert not page.is_visible('[data-idle]')
                    assert page.locator('.mirror .fingers').count()==0
                    assert page.is_visible('[data-expression]')
                    base=page.inner_html('.mirror .head')
                    portraits=set()
                    for gesture in ('focus','effort','tired','proud'):
                        page.select_option('[data-expression]',gesture)
                        portraits.add(page.inner_html('.mirror .head'))
                        assert page.locator('.mirror .training-face').count()==1
                        assert page.locator('.mirror .sweat').count()==int(gesture=='tired')
                        assert page.locator('.mirror').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                    assert len(portraits)==4
                    assert page.get_attribute('.mirror .proud-mouth','opacity')=='1'
                    page.click('button[data-facing=side]')
                    assert page.input_value('[data-expression]')=='proud'
                    assert page.locator('.mirror .eye-open').count()==1
                    assert page.get_attribute('.mirror .proud-mouth','opacity')=='1'
                    page.click('button[data-facing=front]')
                    page.select_option('[data-expression]','')
                    assert page.inner_html('.mirror .head')==base
                    page.select_option('[data-expression]','tired')
                    page.click('[data-portrait]')
                    assert not page.is_visible('[data-expression]')
                    page.click('[data-idle]')
                    assert page.inner_text('[data-idle]')=='Ver gestos'
                    assert page.inner_html('.mirror .head')==base
                    page.click('[data-idle]')
                    page.click('button[data-facing=side]')
                    assert not page.is_visible('[data-idle]')
                    assert page.locator('.mirror .fingers').count()==0
                    page.click('button[data-facing=front]')
                    assert page.is_visible('[data-idle]')
                    page.click('.look summary')
                    assert page.locator('.wardrobe').evaluate('el=>el.scrollWidth<=el.clientWidth+1'), page.locator('.wardrobe').evaluate('''el=>[el.clientWidth,el.scrollWidth,...Array.from(el.querySelectorAll('*')).filter(x=>x.getBoundingClientRect().right>el.getBoundingClientRect().right).map(x=>[x.tagName,x.className,x.clientWidth]).slice(0,12)]''')
                    page.select_option('[data-look=style]','swept')
                    page.select_option('[data-look=mood]','smile')
                    assert page.get_attribute('[data-portrait]','aria-pressed')=='true'
                    assert page.is_visible('.mirror [data-style=swept][data-mood=smile]')
                    page.select_option('[data-look=age]','senior')
                    page.select_option('[data-look=build]','broad')
                    page.select_option('[data-look=tone]','defined')
                    assert page.get_attribute('[data-portrait]','aria-pressed')=='false'
                    page.click('[data-portrait]')
                    page.click('button[data-facing=back]')
                    assert not page.is_visible('[data-expression]')
                    assert page.locator('.mirror .nape[data-style=swept]').count()==1
                    assert page.locator('.mirror .iris,.mirror .lips,.mirror [data-beard]').count()==0
                    assert page.locator('.mirror .dojo-crest').count()==1
                    assert '#757c91' in page.inner_html('.mirror .head')
                    assert page.locator('.mirror-views [aria-pressed=true]').inner_text()=='Espalda'
                    page.click('button[data-facing=side]')
                    assert page.get_attribute('.mirror svg.fig','viewBox')=='62 -1 36 35'
                    assert page.is_visible('.mirror [data-d=stand]')
                    assert '#757c91' in page.inner_html('.mirror .head')
                    page.select_option('[data-look=beard]','goatee')
                    assert page.is_visible('.mirror [data-beard=goatee]')
                    page.click('[data-page=colors]')
                    assert not page.is_visible('#traits')
                    assert page.locator('.wardrobe').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                    page.check('[data-color=skin][value=bronze]')
                    assert page.inner_text('[data-choice=skin]')=='Bronce'
                    assert page.locator('.mirror .arm path').first.evaluate('el=>getComputedStyle(el).fill')=='rgb(200, 129, 86)'
                    page.check('[data-color=hair][value=copper]')
                    assert '#993e26' in page.inner_html('.mirror .head')
                    page.check('[data-color=hair][value=auto]')
                    assert '#757c91' in page.inner_html('.mirror .head')
                    page.check('[data-color=eyes][value=blue]')
                    assert page.get_attribute('.mirror .iris','fill')=='#1958ab'
                    page.click('button[data-facing=chibi]')
                    assert not page.is_visible('[data-expression]')
                    mini=page.locator('.mirror .chibi')
                    assert mini.is_visible() and not page.is_visible('.mirror .fig')
                    assert not page.is_visible('[data-portrait]')
                    assert mini.get_attribute('data-who')=='kai'
                    assert page.inner_text('.chibi-line')=='¡Vamos con todo!'
                    assert mini.locator('.pump').count()==1
                    assert mini.evaluate("el=>getComputedStyle(el).getPropertyValue('--skin').trim()")=='#c88156'
                    assert mini.locator('.iris').first.get_attribute('fill')=='#1958ab'
                    assert mini.locator('[data-beard=goatee]').count()==1
                    assert '#757c91' in mini.inner_html()
                    assert page.locator('.mirror-views button').evaluate_all('els=>els.every(e=>e.scrollWidth<=e.clientWidth+1)')
                    assert page.locator('.wardrobe').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                    phrases=['¡Ojo con el té!','¡Lo logramos!','¡Subimos de rango!','¡Vamos con todo!']
                    gestures=[('tea','Descanso'),('medal','Logro'),('victory','Ascenso'),('ready','Ánimo')]
                    for (gesture,label),phrase in zip(gestures,phrases):
                        page.click('[data-reaction]')
                        assert mini.get_attribute('data-chibi')==gesture
                        assert page.inner_text('[data-reaction] small')==label
                        assert page.inner_text('.chibi-line')==phrase
                        assert page.locator('.mirror').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                        assert mini.locator('.prize').count()==int(gesture=='medal')
                    page.click('button[data-facing=front]')
                    assert not page.is_visible('.chibi-line')
                    assert mini.count()==0 and page.is_visible('.mirror .fig')
                    assert page.get_attribute('.mirror svg.fig','viewBox')=='62 -1 36 35'
                    page.select_option('[data-expression]','effort')
                    page.click('[data-equip]')
                    page.reload()
                    page.wait_for_selector('#group-push .cur')
                    assert '#757c91' in page.locator('.library .cur .head').first.inner_html()
                    assert page.locator('.library .cur [data-beard=goatee]').count()>0
                    assert page.locator('.library .cur .iris').first.get_attribute('fill')=='#1958ab'
                    assert page.locator('.library .cur .arm path').first.evaluate('el=>getComputedStyle(el).fill')=='rgb(200, 129, 86)'
                    torso=page.locator('#group-push .cur .gi path').first
                    kai_profile=torso.get_attribute('d')
                    page.click('[data-pupil=aki]')
                    assert torso.get_attribute('d')!=kai_profile
                    assert page.locator('.library .cur [data-beard]').count()==0
                    assert page.locator('.library .cur .arm path').first.evaluate('el=>getComputedStyle(el).fill')=='rgb(255, 210, 167)'
                    assert '#757c91' not in page.locator('.library .cur .head').first.inner_html()
                    page.click('[data-pupil=kai]')
                    assert torso.get_attribute('d')==kai_profile
                    page.click('[data-a=wardrobe]')
                    page.click('.look summary')
                    assert page.input_value('[data-look=style]')=='swept'
                    assert page.input_value('[data-look=mood]')=='smile'
                    assert page.input_value('[data-expression]')==''
                    assert page.input_value('[data-look=build]')=='broad'
                    assert page.input_value('[data-look=tone]')=='defined'
                    assert page.input_value('[data-look=beard]')=='goatee'
                    page.click('[data-page=colors]')
                    assert page.is_checked('[data-color=skin][value=bronze]')
                    assert page.is_checked('[data-color=eyes][value=blue]')
                    page.click('[data-reset-look]')
                    assert page.locator('[data-color][value=auto]:checked').count()==3
                    assert page.locator('.mirror .arm path').first.evaluate('el=>getComputedStyle(el).fill')=='rgb(255, 194, 139)'
                    assert page.input_value('[data-look=age]')=='young'
                    page.click('.wardrobe header button')
                    assert '#757c91' in page.locator('.library .cur .head').first.inner_html()
                    # Recorrer una repetición a mano también con movimiento reducido.
                    page.emulate_media(reduced_motion='reduce')
                    page.click('#group-pull .cur .inspect')
                    slider=page.locator('.technique input')
                    arm=page.locator('.technique .arm:not(.far)')
                    outline=arm.locator('path').first
                    start=outline.get_attribute('d')
                    face=page.locator('.technique .head')
                    static_face=face.inner_html()
                    slider.fill('100')
                    assert float(arm.locator('.curl').get_attribute('opacity'))>.6
                    assert outline.get_attribute('d')!=start
                    assert face.inner_html()==static_face
                    assert page.locator('.technique .chest').get_attribute('transform') is None
                    assert page.locator('.technique .belt-end').get_attribute('transform') is None
                    slider.fill('0')
                    assert outline.get_attribute('d')==start
                    page.click('.technique form button')
                    page.emulate_media(reduced_motion='no-preference')
                    jump('#group-core')
                    page.wait_for_selector('#group-core .cur .head',state='attached')
                    toggle=page.locator('#group-core .compare-levels')
                    visible=page.locator('#group-core .lvl:visible')
                    assert visible.count()==1 and visible.locator('em').inner_text()=='Actual'
                    assert page.is_visible('#group-core .small')
                    toggle.click()
                    assert visible.count()>1 and toggle.get_attribute('aria-expanded')=='true'
                    toggle.click()
                    assert visible.count()==1 and not page.evaluate("localStorage.getItem('f15-recs')")
                    toggle.click()
                    button=page.locator('#group-core [data-lv]').first
                    chosen=button.locator('..').locator('b').first.inner_text()
                    button.click()
                    assert visible.count()==1 and chosen in visible.inner_text()
                    assert page.evaluate("document.activeElement.id==='group-core'")
                    assert page.evaluate("JSON.parse(localStorage.getItem('f15-recs')).length===1")
                    page.reload()
                    page.wait_for_selector('#group-core .cur')
                    assert visible.count()==1 and chosen in visible.inner_text()
                    jump('#group-mob')
                    page.wait_for_selector('#group-mob .head',state='attached')
                    assert '#757c91' in page.locator('#group-mob .head').first.inner_html()
                if view=='progreso':
                    records=page.evaluate("localStorage.getItem('f15-recs')")
                    assert page.is_visible('.journey')
                    for key in ('aventura','logros','historial','resumen'):
                        page.click('#tab-'+key)
                        assert page.is_visible('#pane-'+key)
                        assert page.locator('.progress-pane:visible').count()==1
                        assert page.locator('#tab-'+key).get_attribute('aria-selected')=='true'
                        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                    jump('#historyList')
                    assert page.is_visible('#pane-historial')
                    jump('.backup')
                    jump('.achievements')
                    jump('.adventure')
                    assert page.locator('.adventure').bounding_box()['y']>=page.locator('.progress-tabs').evaluate('el=>el.getBoundingClientRect().bottom')
                    page.reload()
                    page.wait_for_selector('#pane-aventura')
                    assert page.evaluate("localStorage.getItem('f15-recs')")==records
                if view=='meditar':
                    assert not page.is_visible('#sectionJump')
                    above_nav('[data-a=medGo]')
            page.click('[data-a=start]')
            page.wait_for_selector('#run .tatami')
            scene=page.query_selector('#run .tatami')
            page.tap('[data-a=pause]')
            assert scene.evaluate("el=>el.isConnected && el.hasAttribute('data-paused')")
            assert page.inner_text('[data-a=pause]')=='Seguir'
            page.tap('[data-a=pause]')
            assert scene.evaluate("el=>el.isConnected && !el.hasAttribute('data-paused')")
            assert page.inner_text('[data-a=pause]')=='Pausa'
            assert not errors, errors
            page.close()

        # El aviso no debe impedir abrir Hoy ni sobrescribir una copia ilegible.
        page=browser.new_page(**device)
        page.add_init_script("localStorage.setItem('f15-recs','{bad')")
        page.goto(url)
        page.wait_for_selector('#main [data-a=start]')
        assert page.is_visible('#storageNotice')
        assert page.evaluate("localStorage.getItem('f15-recs')")== '{bad'
        page.close()

        # Una excepción temprana debe dejar una vía de rescate independiente.
        page=browser.new_page(**device)
        # La excepción debe originarse en el propio documento. WebKit puede
        # ocultar el tipo de error de un script inyectado por Playwright.
        def break_startup(route):
            response=route.fetch()
            html=response.text().replace('const RM=matchMedia(',
                "localStorage.setItem('f15-recs','[]'); missingStartupFunction(); const RM=matchMedia(",1)
            route.fulfill(response=response,body=html)
        page.route(url,break_startup)
        page.goto(url)
        page.wait_for_selector('#rescue')
        code=page.inner_text('#boot-code')
        assert 'ReferenceError' in code, code
        with page.expect_download() as copy:
            page.click('#rescue')
        assert copy.value.path().read_text()=='[]'
        page.close()

        # Si el navegador no ejecuta JavaScript, aún debe verse la ayuda.
        page=browser.new_page(**device,java_script_enabled=False)
        page.route('https://fonts.googleapis.com/**',lambda r:r.abort())
        page.goto(url)
        assert 'Activa JavaScript' in page.inner_text('#main')
        assert page.is_visible('#boot a')
    finally:
        browser.close()
        server.shutdown()
