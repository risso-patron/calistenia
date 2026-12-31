from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    br=pw.chromium.launch(channel='chrome',args=['--no-sandbox'])
    p=br.new_page(viewport={'width':375,'height':800})
    p.set_default_timeout(12000)
    p.on('pageerror',lambda e:print('ERROR',e))
    p.add_init_script('''{
      const NativeAudio=window.Audio;
      window.Audio=function(){return window.track=new NativeAudio()};
      const NativeContext=window.AudioContext;
      window.AudioContext=function(){return window.ctx=new NativeContext()};
      window.records=()=>JSON.parse(localStorage.getItem("f15-recs")||"[]");
    }''')
    p.goto(Path('index.html').resolve().as_uri()+'#meditar')
    assert not p.locator('link[rel=preload][as=image]').count()
    click=lambda a:p.click('[data-a="'+a+'"]')
    ev=p.evaluate
    def check_scene():
        assert ev("""async () => {
          const svg=document.querySelector('.garden svg');
          const image=new Image();
          image.src='assets/sakura.webp';
          await image.decode();
          const box=svg.getBoundingClientRect();
          const garden=svg.parentElement.getBoundingClientRect();
          const lamp=svg.querySelector('circle').getBoundingClientRect();
          return getComputedStyle(svg).backgroundImage.includes('sakura.webp')
            && box.width>=garden.width-1 && box.height>=garden.height-1 && garden.height>100
            && Math.abs(box.width/box.height-image.width/image.height)<0.005
            && Math.abs(lamp.x+lamp.width/2-box.x-box.width*978/1672)<1
            && svg.querySelector('.mist').getAnimations().length===1
            && svg.querySelector('.fall').getAnimations().length===1;
        }""")
    check_scene()
    p.emulate_media(reduced_motion="reduce")
    assert not p.locator('.motion').is_visible()
    assert ev("document.querySelector('.garden').getAnimations({subtree:true}).length===0")
    p.emulate_media(reduced_motion="no-preference")
    assert p.locator("[data-mt=guided]").inner_text()=="Meditación guiada"
    p.set_viewport_size({"width":1280,"height":800})
    check_scene()
    assert ev("document.documentElement.scrollWidth<=innerWidth")
    p.set_viewport_size({"width":375,"height":800})
    assert ev('document.documentElement.scrollWidth<=innerWidth')
    click('medGo')
    p.wait_for_function('window.track.currentTime>0')
    click('motion')
    assert ev("!window.track.paused && document.querySelector('.garden.still')!==null")
    click('motion')
    click('toggleAudio')
    assert ev('window.track.paused')
    click('toggleAudio')
    p.wait_for_function('window.track.duration>899')
    ev('window.track.currentTime=899.6')
    p.wait_for_selector('[data-a=medBack]')
    assert ev('records().length===1')
    assert ev("records()[0].mins===15")
    assert 'Primer silencio' in p.locator('.tea .rewards').inner_text()
    click('medBack')
    p.click('[data-mt=music]')
    click('medGo')
    p.wait_for_function('window.track.currentTime>0')
    ev('window.prev=window.track')
    p.click('nav a[href="#hoy"]')
    p.wait_for_function('prev.paused')
    assert p.title()=='Mi Dojo'
    assert p.locator('.brand').text_content()=='Mi Dojo'
    p.locator('.dawn').evaluate('img => img.decode()')
    for width in (375, 1280):
        p.set_viewport_size({'width':width,'height':800})
        assert ev('document.documentElement.scrollWidth<=innerWidth')
        assert p.locator('[data-a=start]').bounding_box()['y'] < 700
        assert p.is_visible('#sectionJump') == (width==375)
        if width==375:
            assert ev("document.querySelector('[data-a=start]').getBoundingClientRect().bottom <= document.querySelector('nav').getBoundingClientRect().top")
    p.set_viewport_size({'width':375,'height':800})
    click('start')
    stage=p.locator('#run .tatami')
    assert stage.locator('svg.fig:visible').count()==2
    chest=stage.locator('.chest').first
    p.wait_for_function("prev=>document.querySelector('#run .chest').getAttribute('transform')!==prev",arg=chest.get_attribute('transform'))
    assert ev("new Set([...document.querySelectorAll('#run .chest')].map(e=>e.getAttribute('transform'))).size===1")
    assert 'patio.webp' in stage.evaluate("el=>getComputedStyle(el,'::before').backgroundImage")
    ambient=stage.locator('.ambient')
    effects=stage.locator('[data-a=ambient]')
    assert ambient.evaluate("e=>e.getAnimations({subtree:true}).length>0")
    p.emulate_media(reduced_motion="reduce")
    assert not effects.is_visible() and not ambient.is_visible()
    p.emulate_media(reduced_motion="no-preference")
    click('ambient')
    assert effects.get_attribute('aria-pressed')=='false' and ambient.count()==0
    assert ev("localStorage.getItem('mi-dojo-ambient')==='off'")
    assert stage.locator('svg.fig:visible').count()==2
    click('ambient')
    assert effects.get_attribute('aria-pressed')=='true'
    p.locator('#run .portrait img').evaluate('img=>img.decode()')
    for width in (320,375,768,1280):
        p.set_viewport_size({'width':width,'height':800})
        assert ev("['#run','.rtop','.rbody','.tatami','.ract'].every(sel=>{const e=document.querySelector(sel);return e.scrollWidth<=e.clientWidth+1})")
    p.set_viewport_size({'width':375,'height':800})
    assert ev("document.querySelector('main').inert && document.querySelector('header.top').inert")
    for width,height in [(320,568),(568,320),(667,375),(844,390),(390,844)]:
        p.set_viewport_size({'width':width,'height':height})
        assert ev('''() => {
            const controls=[...document.querySelectorAll('#run .rtop button,#run .ract button')];
            const clock=document.querySelector(innerHeight<=550?'#run .rtop time':'#clk');
            return controls.every(btn=>{
                const r=btn.getBoundingClientRect();
                return r.width>=44 && r.height>=44 && r.top>=0 && r.bottom<=innerHeight+1 && r.left>=0 && r.right<=innerWidth+1;
            }) && clock.getBoundingClientRect().height>0 && clock.getBoundingClientRect().bottom<=document.querySelector('.ract').getBoundingClientRect().top;
        }'''
        )
    p.set_viewport_size({'width':375,'height':800})
    click('view')
    assert stage.locator('svg.fig:visible').count()==1
    click('pause')
    assert stage.get_attribute('data-view')=='side'
    assert ambient.evaluate("e=>e.getAnimations({subtree:true}).every(a=>a.playState==='paused')")
    assert 'Seguir' in p.locator('#run .ren').inner_text()
    frozen=chest.get_attribute('transform')
    time=p.locator('#clk').inner_text()
    click('focusMode')
    assert not ambient.is_visible() and not effects.is_visible()
    assert not p.locator('#run .upcoming').is_visible()
    assert p.locator('#run .ren p').is_visible()
    assert p.locator('#clk').inner_text()==time
    click('view')
    assert stage.locator('svg[data-v=f]:visible').count()==1
    click('view')
    assert stage.get_attribute('data-view')=='side'
    click('focusMode')
    assert ambient.is_visible() and stage.get_attribute('data-view')=='side'
    click('view')
    assert stage.locator('svg[data-v=f]:visible').count()==1
    assert time==p.locator('#clk').inner_text()
    assert frozen==stage.locator('svg[data-v=f] .chest').get_attribute('transform')
    click('pause')
    click('view')
    assert stage.locator('svg.fig:visible').count()==2
    click('snd'); click('snd')
    p.wait_for_function("window.ctx.state==='running'")
    click('exit')
    p.click('dialog button[value=stay]')
    p.wait_for_selector('dialog',state='detached')
    click('exit');p.click('dialog button[value=exit]')
    p.wait_for_selector('#run',state='hidden')
    p.click('nav a[href="#meditar"]')
    p.click('[data-mt=calm]')
    click('medGo');click('medStop')
    ev("window.Audio=function(){const a=document.createElement('audio');Object.defineProperty(a,'src',{set(){a.setAttribute('src','missing-test.mp3')}});return a}")
    p.click('[data-mt=guided]');click('medGo')
    p.wait_for_selector('#toast.on')
    assert ev('records().length===1')
    assert p.locator('nav svg').count()==4
    for view in ('ejercicios','progreso'):
        p.click(f'nav a[href="#{view}"]')
        p.locator('.landscape img').evaluate('img => img.decode()')
        assert p.locator('nav [aria-current=page]').get_attribute('href')=='#'+view
        for width in (320,375,768,1280):
            p.set_viewport_size({'width':width,'height':800})
            assert ev("document.documentElement.scrollWidth <= innerWidth")
            assert ev("Array.from(document.querySelectorAll('nav a')).every(a=>a.clientHeight>=44 && a.scrollWidth<=a.clientWidth)")
        p.set_viewport_size({'width':375,'height':800})
        if view=='ejercicios':
            assert p.locator('.tk .cur').count()==8
            assert p.locator('.inspect').count()==p.locator('.lvl').count()
            # Abrir el catálogo no construye los grupos fuera de pantalla.
            p.wait_for_selector('#group-push .cur .head',state='attached')
            assert not p.locator('#group-mob .head').count()
            # Visitar también los niveles plegados antes de validar todas las piezas.
            p.emulate_media(reduced_motion='reduce')
            p.set_viewport_size({'width':1280,'height':800})
            for card in p.locator('.lvl').all():
                if not card.locator('.head').count():
                    card.scroll_into_view_if_needed()
                    card.locator('.head').first.wait_for(state='attached')
            p.evaluate('window.scrollTo(0,0)')
            p.set_viewport_size({'width':375,'height':800})
            assert p.locator('.lvl .head').count()==p.locator('.lvl svg.fig').count()
            # El cinturón sigue al torso y queda por delante de la pierna de perfil.
            assert ev('''Array.from(document.querySelectorAll('.lvl .fig:not([data-v])')).every(svg=>{
                const belt=svg.querySelector('.sideBelt'),leg=svg.querySelector('.thigh:not(.far)');
                return belt && (leg.compareDocumentPosition(belt)&Node.DOCUMENT_POSITION_FOLLOWING)
                    && belt.getAttribute('transform')===svg.querySelector('.gi').getAttribute('transform');
            })''')
            assert p.locator('.lvl .fig[data-v=f] .sideBelt').count()==0
            # Un mismo rango, complexión y tono no deben reutilizar el cuerpo del otro personaje.
            def outlines():
                return p.locator('#group-push .cur .fig').evaluate_all('''figs=>figs.map(svg=>
                    ['gi','arm','forearm','thigh','shin'].map(part=>
                      svg.querySelector('.'+part+':not(.far) path').getAttribute('d')))''')
            # Comparar la misma fase, pues el contorno ahora varía con la repetición.
            p.click('button[data-pupil=kai]')
            original=p.locator('.lvl .head').first.inner_html()
            kai=outlines()
            assert len(kai)==2
            p.click('button[data-pupil=aki]')
            assert original!=p.locator('.lvl .head').first.inner_html()
            aki=outlines()
            assert all(a!=b for x,y in zip(kai,aki) for a,b in zip(x,y))
            p.click('button[data-pupil=kai]')
            assert outlines()==kai
            p.click('button[data-pupil=aki]')
            assert outlines()==aki
            p.emulate_media(reduced_motion='no-preference')
            p.reload()
            p.wait_for_selector('button[data-pupil=aki][aria-pressed=true]')
            p.wait_for_selector('#group-push .cur .head',state='attached')
            assert not p.locator('#group-push .lvl:not(.cur) .head').count()
            assert not p.locator('#group-mob .head').count()
            assert p.locator('.compare-levels:visible').count()==8
            assert p.locator('.tk:not(#group-mob) .lvl:visible').count()==8
            assert p.locator('#group-mob .lvl:visible').count()==p.locator('#group-mob .lvl').count()
            p.set_viewport_size({'width':1024,'height':800})
            assert not p.is_visible('.compare-levels')
            assert p.locator('.lvl:visible').count()==p.locator('.lvl').count()
            p.set_viewport_size({'width':375,'height':800})
            p.click('#group-push .compare-levels')
            assert p.locator('#group-push .lvl:visible').count()==5
            assert p.locator('#group-core .lvl:visible').count()==1
            p.locator('#group-push .inspect').first.click()
            p.click('dialog [data-angle=front]')
            assert p.locator('dialog .fig[data-v=f]').count()==1
            head=p.locator('dialog .head')
            arm=p.locator('dialog .arm').first
            triceps=arm.locator('.extend')
            start_width=arm.locator('path').first.get_attribute('d')
            start_tension=float(triceps.get_attribute('opacity'))
            start=head.get_attribute('transform')
            lips=head.locator('.lips').get_attribute('d')
            assert head.locator('.effort-mouth').get_attribute('opacity')=='0'
            start_gaze=head.locator('.gaze').first.get_attribute('transform')
            cheeks=head.locator('.warmth')
            assert float(cheeks.get_attribute('opacity'))==0
            chest_pose=p.locator('dialog .chest').get_attribute('transform')
            p.locator('dialog input').press('End')
            assert start!=head.get_attribute('transform')
            assert arm.locator('path').first.get_attribute('d')!=start_width
            assert float(triceps.get_attribute('opacity'))>start_tension
            assert float(p.locator('dialog .pecs').get_attribute('opacity'))==1
            assert lips!=head.locator('.lips').get_attribute('d')
            assert head.locator('.gaze').first.get_attribute('transform')!=start_gaze
            assert head.locator('.effort-mouth').get_attribute('opacity')=='1'
            p.click('dialog [data-angle=side]')
            assert head.locator('.gaze').count()==1
            assert head.locator('.effort-mouth').get_attribute('opacity')=='1'
            p.click('dialog [data-angle=front]')
            assert head.locator('.effort-mouth').get_attribute('opacity')=='1'
            assert float(cheeks.get_attribute('opacity'))>0
            assert p.locator('dialog .chest').get_attribute('transform')!=chest_pose
            tails=p.locator('dialog .belt-end')
            assert tails.count()==2
            assert tails.first.get_attribute('transform')!=tails.last.get_attribute('transform')
            assert head.locator('.eye-closed').count()==2
            assert 'NaN' not in p.locator('dialog .fig').inner_html()
            p.click('dialog [data-slow]')
            assert p.locator('dialog [data-slow]').get_attribute('aria-pressed')=='true'
            p.click('dialog [data-play]')
            p.wait_for_function("document.querySelector('dialog input').valueAsNumber<95")
            p.click('dialog [data-play]')
            pos=p.locator('dialog input').input_value()
            p.click('dialog [data-angle=side]')
            assert p.locator('dialog input').input_value()==pos
            p.click('dialog [data-play]')
            p.locator('dialog input').press('Home')
            assert p.locator('dialog [data-play]').inner_text()=='Reproducir'
            assert float(cheeks.get_attribute('opacity'))==0
            p.click('dialog form button')
            p.wait_for_selector('dialog',state='detached')
            assert ev('records().length===1')
            p.locator('#group-push .inspect').nth(4).click()
            p.click('dialog [data-angle=front]')
            archer=p.locator('dialog .fig')
            assert archer.get_attribute('data-tempo')=='push:5'
            hands=archer.locator('.hand')
            fixed=hands.evaluate_all("els=>els.map(e=>e.getAttribute('transform'))")
            for key in ('Home','End'):
                p.locator('dialog input').press(key)
                assert hands.evaluate_all("els=>els.map(e=>e.getAttribute('transform'))")==fixed
                assert archer.evaluate("svg=>Array.from(svg.querySelectorAll('path')).every(p=>p.getTotalLength()>0)")
            assert archer.locator('.head').evaluate('e=>e.transform.baseVal[0].matrix.e>89')
            p.click('dialog form button')
            p.wait_for_selector('dialog',state='detached')
            p.select_option('#groupJump','core')
            assert ev("document.activeElement.id==='group-core'")
            assert p.locator('#group-core').bounding_box()['y']>=60
            p.click('#group-core summary')
            assert p.locator('#group-core details').evaluate('d => d.open')
        else:
            assert p.locator('.progress-pane:visible').count()==1
            p.locator('#tab-resumen').press('ArrowLeft')
            assert p.is_visible('.backup')
            p.locator('#tab-historial').press('Home')
            assert p.is_visible('.journey')
            assert p.locator('.journey .n').all_text_contents()[-1]=='15'
            report=p.locator('.ren-report')
            assert '15 min' in report.inner_text()
            assert report.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            p.click('[data-report=previous]')
            assert 'Semana completa' in report.inner_text()
            assert ev("document.activeElement.dataset.report==='previous'")
            p.click('[data-report=current]')
            assert 'Hasta hoy' in report.inner_text()
            assert 'Propuesta para la próxima semana' in report.inner_text()
            assert p.locator('.cal i').count()==28
            p.click('[data-tr=core]')
            assert p.locator('[data-tr=core]').get_attribute('aria-pressed')=='true'
            assert p.locator('#ch').is_visible()
    assert ev('records().length===1')
    p.click('nav a[href="#hoy"]')
    def check_mood(selector, mood, column, row):
        avatar=p.locator(selector+' .portrait')
        assert avatar.get_attribute('data-mood')==mood
        avatar.locator('img').evaluate('img => img.decode()')
        assert avatar.evaluate("""(el, pos) => {
          const img=el.querySelector('img');
          return img.offsetLeft===-pos[0]*el.clientWidth && img.offsetTop===-pos[1]*el.clientHeight;
        }""",[column,row])
    p.click('[data-today=missions]')
    assert p.locator('.missions .won').count()==1
    assert p.locator('.weekly .complete').count()==1
    assert p.locator('.weekly .marked').count()==1
    p.click('.weekly summary')
    assert 'máximo de tres' in p.inner_text('.weekly details')
    assert ev("document.querySelector('.weekly').scrollWidth<=document.querySelector('.weekly').clientWidth")
    p.click('.weekly summary')
    click('chooseTraining')
    assert ev("document.activeElement.matches('.chips [aria-pressed=true]')")
    check_mood('.welcome','welcome',0,0)
    assert 'Soy Ren' in p.locator('.welcome').inner_text()
    p.click('[data-day="D"]')
    check_mood('.welcome','calm',0,1)
    click('start')
    for _ in range(20):
        if p.locator('[data-pain=no]').count():
            break
        click('skip')
    p.click('[data-pain=no]')
    click('finish')
    assert 'En armonía' in p.locator('#run .rewards').inner_text()
    assert p.locator('#run [data-salute=badge] .head').is_visible()
    check_mood('#run','proud',1,0)
    assert 'Primer entrenamiento' in p.locator('#run .ren').inner_text()
    click('close')
    p.click('[data-today=missions]')
    assert p.locator('.missions .won').count()==2
    assert p.locator('.weekly .complete').count()==2
    assert p.locator('.weekly [aria-current=date].marked').count()==2
    assert 'Ya entrenaste' in p.locator('.welcome').inner_text()
    p.click('.welcome a')
    assert p.locator('.achievements li').count()==6
    assert p.locator('.achievements .won').count()==3
    check_mood('.rank-summary','proud',1,0)
    album_before=ev('JSON.stringify(records())')
    assert p.locator('.album svg').count()==6
    assert ev("document.querySelector('.album').scrollWidth<=document.querySelector('.album').clientWidth")
    p.click('[data-badge="和"]')
    assert 'Desbloqueada' in p.inner_text('dialog.badge-detail strong')
    assert p.is_visible('.badge-detail [data-chibi=medal]')
    p.keyboard.press('Escape')
    p.wait_for_selector('.badge-detail',state='detached')
    assert ev("document.activeElement.dataset.badge==='和'")
    p.click('[data-badge="道"]')
    assert 'A · B · C' in p.inner_text('.badge-detail .ren')
    assert p.is_visible('.badge-detail [data-chibi=ready]')
    assert p.locator('.badge-detail progress').get_attribute('value')=='1'
    p.click('.badge-detail form button')
    p.wait_for_selector('.badge-detail',state='detached')
    assert ev('JSON.stringify(records())')==album_before
    p.click('#tab-historial')
    before_stamps=ev('JSON.stringify(records())')
    today=p.locator('.cal [aria-current=date]')
    assert today.locator('.seal').count()==2
    today.click()
    assert 'Día D' in p.locator('.stamp-info').inner_text()
    assert 'En armonía' in p.locator('.stamp-info').inner_text()
    assert p.locator('.journal-rank svg').get_attribute('data-stage')=='0'
    assert p.locator('.stamp-info div').count()==2
    assert ev("document.querySelector('.cal').scrollWidth<=document.querySelector('.cal').clientWidth")
    click('olderStamps')
    assert p.locator('.cal .seal').count()==0
    click('newerStamps')
    assert today.locator('.seal').count()==2
    assert ev('JSON.stringify(records())')==before_stamps
    p.click('#tab-aventura')
    assert 'Aki' in p.locator('#evolution-title').inner_text()
    current=p.locator('.comparison figure').first
    preview=p.locator('.comparison figure').last
    assert current.locator('.fig').get_attribute('data-stage')=='0'
    assert preview.locator('.fig').get_attribute('data-stage')=='1'
    history=ev('JSON.stringify(records())')
    p.select_option('#compareRank',index=6)
    assert 'Leyenda' in preview.inner_text()
    assert '199 entrenos' in preview.inner_text()
    assert current.locator('.arm path').first.get_attribute('d')!=preview.locator('.arm path').first.get_attribute('d')
    transforms="e=>Array.from(e.querySelectorAll('.piece'),part=>part.getAttribute('transform'))"
    assert current.evaluate(transforms)==preview.evaluate(transforms)
    assert current.locator('.head').inner_html()==preview.locator('.head').inner_html()
    assert ev('JSON.stringify(records())')==history
    p.click('#tab-logros')
    p.click('.ranks summary')
    assert p.locator('.ranks li').count()==7
    assert p.locator('.ranks .earned').count()==1
    assert p.locator('#renOutfit option:enabled').count()==1
    assert p.input_value('#renOutfit')=='0'
    assert p.locator('.ranks progress').get_attribute('value')=='1'
    for width in (320, 375, 1280):
        p.set_viewport_size({'width':width,'height':800})
        assert ev('document.documentElement.scrollWidth<=innerWidth')
    assert ev('records().length===2')
    # Historial de prueba solo en el perfil temporal de Chrome.
    p.evaluate('''() => {
        const data=records();
        data.find(r=>r.kind==='train').pain='leve';
        localStorage.setItem('f15-recs',JSON.stringify(data));
    }''')
    p.reload()
    check_mood('.rank-summary','care',1,1)
    assert p.locator('.progress-pane:visible').count()==4
    p.set_viewport_size({'width':375,'height':800})
    p.click('nav a[href="#hoy"]')
    check_mood('.welcome','care',1,1)
    p.evaluate('''() => {
        const data=records();
        data.find(r=>r.kind==='train').date='2020-01-01';
        localStorage.setItem('f15-recs',JSON.stringify(data));
    }''')
    p.reload()
    check_mood('.welcome','focus',0,0)
    assert p.locator('.dawn').get_attribute('src')=='assets/aki.webp'
    assert p.locator('.belt-label').inner_text()=='Cinturón blanco'
    p.evaluate('''() => {
        const data=records();
        const session=data.find(r=>r.kind==='train');
        for(let i=0;i<4;i++)data.push({...session,id:'s'+(session.ts+100+i),ts:session.ts+100+i});
        localStorage.setItem('f15-recs',JSON.stringify(data));
    }''')
    p.reload()
    assert p.locator('.belt-label').inner_text()=='Cinturón amarillo'
    assert p.locator('link[rel=preload][as=image][type="image/avif"]').get_attribute('href')=='assets/aki.avif'
    p.locator('.dawn').evaluate('img=>img.decode()')
    assert p.locator('.dawn').evaluate("img=>img.currentSrc.endsWith('/assets/aki.avif')")
    p.click('nav a[href="#ejercicios"]')
    p.click('button[data-pupil=kai]')
    p.wait_for_selector('#group-push .cur .head',state='attached')
    assert p.locator('#group-push .cur .fig').first.get_attribute('data-stage')=='1'
    click('evolution')
    p.wait_for_function("document.activeElement.id==='evolution-title'")
    assert 'Kai' in p.locator('#evolution-title').inner_text()
    journal_before=ev('JSON.stringify(records())')
    p.click('#tab-historial')
    p.select_option('#journalJump',value='2020-01-01')
    assert p.locator('.cal [aria-pressed=true]').get_attribute('data-stamp')=='2020-01-01'
    assert 'Ascenso a Discípulo' in p.locator('.stamp-info').inner_text()
    assert p.locator('.journal-rank svg').get_attribute('data-stage')=='1'
    assert p.locator('.stamp-info article').count()==5
    assert p.locator('.stamp-book').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    assert ev('JSON.stringify(records())')==journal_before
    p.click('#tab-aventura')
    assert current.locator('.fig').get_attribute('data-stage')=='1'
    p.select_option('#compareRank',index=6)
    p.click('nav a[href="#ejercicios"]')
    assert p.locator('.obi').first.evaluate("el=>getComputedStyle(el).fill")=='rgb(255, 224, 58)'
    p.click('nav a[href="#hoy"]')
    p.locator('.dawn').evaluate('img => img.decode()')
    assert p.locator('.dawn').get_attribute('src')=='assets/kai.webp'
    assert p.locator('.dawn').evaluate("img=>img.currentSrc.endsWith('/assets/kai.avif')")
    p.click('nav a[href="#progreso"]')
    p.click('#tab-logros')
    assert p.locator('.rank-summary .belt-label').inner_text()=='Cinturón amarillo'
    assert p.locator('.ranks li.earned').count()==2
    assert p.locator('.route button.open').count()==2
    assert p.locator('.route button').count()==7
    p.click('#tab-aventura')
    for stop in ['patio','cascada','sendero','pagoda','sakura','monasterio','fuji']:
        p.click('[data-stop='+stop+']')
        p.locator('.atlas img').evaluate('img=>img.decode()')
        assert p.locator('.atlas img').get_attribute('src')=='assets/'+stop+'.webp'
    assert p.locator('.destination progress').get_attribute('max')=='200'
    assert p.locator('.destination button').count()==0
    p.click('[data-stop=cascada]')
    p.click('[data-place=cascada]')
    p.reload()
    p.wait_for_selector('[data-stop=cascada][aria-pressed=true]')
    assert 'activo' in p.locator('.destination').inner_text()
    p.click('nav a[href="#hoy"]')
    click('openMap')
    p.wait_for_function("document.activeElement.id==='map-title'")
    assert ev('records().length===6')
    p.click('nav a[href="#ejercicios"]')
    previous=ev('JSON.stringify(records())')
    click('wardrobe')
    hand=p.locator('.mirror .hand').first
    p.wait_for_function("""() => {
        const fingers=document.querySelector('.mirror .fingers')
        const hand=document.querySelector('.mirror .hand')
        return fingers && fingers.transform.baseVal.getItem(0).matrix.d>.85 && hand.transform.baseVal.getItem(0).matrix.f<22
    }""")
    p.click('[data-idle]')
    assert p.inner_text('[data-idle]')=='Ver gestos'
    assert p.locator('.mirror .fingers').count()==0
    assert hand.evaluate("e=>e.transform.baseVal.getItem(0).matrix.f===57")
    p.click('[data-idle]')
    assert p.locator('.mirror .fingers').count()==1
    p.emulate_media(reduced_motion='reduce')
    p.wait_for_selector('[data-idle]',state='hidden')
    assert p.locator('.mirror .fingers').count()==0
    p.emulate_media(reduced_motion='no-preference')
    p.wait_for_selector('[data-idle]')
    for width in (320,375,1280):
        p.set_viewport_size({'width':width,'height':800})
        assert ev("document.querySelector('.wardrobe').scrollWidth<=document.querySelector('.wardrobe').clientWidth")
    p.set_viewport_size({'width':375,'height':800})
    p.click('[data-item=sakura]')
    assert p.locator('[data-equip]').is_disabled()
    assert '25 entrenamientos' in p.locator('.wardrobe [role=status]').inner_text()
    p.click('[data-item=bamboo]')
    p.click('[data-item=ice]')
    p.click('[data-equip]')
    p.wait_for_selector('.wardrobe',state='detached')
    assert p.locator('.fingers').count()==0
    p.reload()
    def shirt():
        return p.locator('.library .gi path').first.evaluate('el=>getComputedStyle(el).fill')
    assert shirt()=='rgb(140, 215, 120)'
    assert p.locator('.library .forearm path').nth(1).evaluate('el=>getComputedStyle(el).fill')=='rgb(53, 110, 184)'
    p.click('button[data-pupil=aki]')
    assert shirt()=='rgb(67, 217, 200)'
    click('wardrobe')
    p.click('[data-item=snow]')
    p.keyboard.press('Escape')
    assert shirt()=='rgb(67, 217, 200)'
    click('wardrobe')
    p.click('[data-item=snow]')
    p.click('.look summary')
    assert p.locator('[data-look=beard]').count()==0
    p.click('[data-page=colors]')
    for width in (320,375,1280):
        p.set_viewport_size({'width':width,'height':800})
        assert p.locator('.wardrobe').evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    p.set_viewport_size({'width':375,'height':800})
    p.check('[data-color=hair][value=plum]')
    assert '#422654' in p.inner_html('.mirror .head')
    assert p.get_attribute('[data-portrait]','aria-pressed')=='true'
    p.click('button[data-facing=back]')
    assert '#422654' in p.inner_html('.mirror .nape')
    assert p.locator('.mirror .eye-open,.mirror .belt-end').count()==0
    assert p.locator('.mirror .gi path').first.evaluate('el=>getComputedStyle(el).fill')=='rgb(255, 243, 212)'
    p.click('[data-portrait]')
    assert p.inner_text('[data-portrait]')=='Ver peinado'
    p.check('[data-color=eyes][value=jade]')
    assert p.get_attribute('button[data-facing=front]','aria-pressed')=='true'
    assert p.locator('.mirror .iris').first.get_attribute('fill')=='#157957'
    p.emulate_media(reduced_motion="reduce")
    p.select_option('[data-expression]','proud')
    assert p.get_attribute('.mirror .proud-mouth','opacity')=='1'
    assert p.locator('.mirror .eye-closed').first.get_attribute('opacity')=='1'
    for width in (320,375,1280):
        p.set_viewport_size({'width':width,'height':800})
        assert p.locator('.wardrobe').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        assert p.locator('[data-expression]').bounding_box()['height']>=44
    p.set_viewport_size({'width':375,'height':800})
    p.emulate_media(reduced_motion="no-preference")
    p.click('button[data-facing=chibi]')
    assert p.locator('.mirror .chibi .training-face').count()==0
    assert not p.is_visible('[data-expression]')
    mini=p.locator('.mirror .chibi')
    assert mini.get_attribute('data-who')=='aki'
    assert p.inner_text('.chibi-line')=='A tu ritmo.'
    assert mini.locator('.peace').evaluate("el=>getComputedStyle(el).animationName")=='akiWave'
    assert mini.locator('.sakura-petal').count()==2
    assert '#422654' in mini.inner_html()
    assert mini.evaluate("el=>getComputedStyle(el).getPropertyValue('--gi').trim()")=='#fff3d4'
    p.emulate_media(reduced_motion="reduce")
    p.click('[data-reaction]')
    assert mini.locator('.cup').count()==1
    assert p.inner_text('.chibi-line')=='Un sorbo de calma.'
    assert mini.evaluate("el=>el.getAnimations({subtree:true}).length===0")
    for gesture,phrase in [('medal','Cada paso cuenta.'),('victory','¡Mira cuánto creciste!')]:
        p.click('[data-reaction]')
        assert mini.get_attribute('data-chibi')==gesture
        assert p.inner_text('.chibi-line')==phrase
        assert not mini.evaluate("el=>el.getAnimations({subtree:true}).length")
        assert p.locator('.mirror').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    p.emulate_media(reduced_motion="no-preference")
    p.check('[data-color=eyes][value=blue]')
    assert mini.locator('.iris').first.get_attribute('fill')=='#1958ab'
    assert p.inner_text('.chibi-line')=='A tu ritmo.'
    p.check('[data-color=eyes][value=jade]')
    p.click('button[data-facing=front]')
    assert not p.is_visible('.chibi-line')
    assert ev('JSON.stringify(records())')==previous
    p.click('[data-page=traits]')
    assert not p.is_visible('#colors')
    p.click('[data-equip]')
    assert shirt()=='rgb(255, 243, 212)'
    assert '#422654' in p.locator('.library .head').first.inner_html()
    p.click('button[data-pupil=kai]')
    assert '#422654' not in p.locator('.library .head').first.inner_html()
    assert shirt()=='rgb(140, 215, 120)'
    assert ev('JSON.stringify(records())')==previous
    p.click('nav a[href="#hoy"]')
    p.click('[data-day="A"]')
    click('start')
    assert stage.locator('.fig').first.get_attribute('data-stage')=='1'
    assert ambient.locator('.stream').count()==11
    assert ambient.locator('.stream').first.evaluate("e=>e.getAnimations()[0].playState==='running'")
    assert 'cascada.webp' in stage.evaluate("el=>getComputedStyle(el,'::before').backgroundImage")
    assert p.locator('#run .gi path').first.evaluate('el=>getComputedStyle(el).fill')=='rgb(140, 215, 120)'
    click('pause')
    click('skip')
    assert p.locator('#run [data-a=pause]').inner_text()=='Pausa'
    p.wait_for_function("document.querySelector('#clk').textContent!=='0:30'")
    for _ in range(3):
        click("skip")
    click('pause')
    assert p.is_visible('#run .rest [data-chibi=tea]')
    assert p.is_visible('#run .rest .hot-drop')
    assert not p.locator('#run .chibi-line').count()
    assert not p.is_visible('#run .rest [data-chibi=ready]')
    assert p.locator('#run .rest-buddy').evaluate("el=>!el.getAnimations({subtree:true}).length")
    def seconds():
        m,s=p.locator('#clk').inner_text().split(':')
        return int(m)*60+int(s)
    left=seconds()
    click('add')
    assert seconds()==left+15
    click('exit')
    p.click('dialog button[value=stay]')
    p.wait_for_selector('dialog',state='detached')
    assert seconds()==left+15 and p.locator('[data-a=pause]').inner_text()=='Seguir'
    assert p.locator('#run .portrait').get_attribute('data-mood')=='calm'
    click('skip')
    assert p.locator('#run .portrait').get_attribute('data-mood')=='focus'
    assert p.locator('#run .cues li').count()==2
    click('focusMode')
    assert not p.locator('#run .cues').is_visible()
    assert p.locator('#run .wn').is_visible()
    assert stage.locator('svg.fig:visible').count()==1
    click('done')
    p.fill('#reps','7')
    click('focusMode')
    assert p.input_value('#reps')=='7'
    click('focusMode')
    click('snd')
    assert p.input_value('#reps')=='7'
    click('snd')
    assert p.locator('#run .tatami').count()==0
    click('save')
    assert p.locator('#run .nxt').count()==1
    assert not p.locator('#run .nxt').is_visible()
    assert not p.is_visible('#run .rest-buddy')
    assert p.locator('#clk').is_visible()
    click('focusMode')
    assert p.locator('#run .nxt').is_visible()
    recovery=p.locator('#run .rest .recovery .sweat')
    assert float(recovery.get_attribute('opacity'))>0
    face=p.locator('#run .rest .recovery[data-v=f]')
    assert face.locator('.fingers').count()==1
    assert p.locator('#run .nxt .fingers').count()==0
    assert face.locator('.eye-open').count()==2
    assert float(face.locator('.under-eye').get_attribute('opacity'))>0
    assert float(face.locator('.warmth').get_attribute('opacity'))>0
    p.wait_for_function("""() => {
        const s=document.querySelector('.recovery .shoulders')
        return s && !s.getAttribute('transform').startsWith('translate(70 30)')
    }""")
    assert p.locator('#run .nxt .sweat').count()==0
    click('pause')
    frozen_load=recovery.get_attribute('opacity')
    frozen_pose=face.inner_html()
    click('add')
    assert recovery.get_attribute('opacity')==frozen_load
    assert face.inner_html()==frozen_pose
    # Avanza el reloj de esta pestaña hasta el aviso final sin esperar un descanso entero.
    click('pause')
    ev("offset=>{window.realNow=Date.now;const fixed=Date.now()+offset;Date.now=()=>fixed}",(seconds()-4)*1000)
    encouragement=p.locator('#run .rest [data-chibi=ready]')
    encouragement.wait_for()
    assert encouragement.locator('.pump').evaluate("el=>getComputedStyle(el).animationName")=='kaiLift'
    assert not face.is_visible()
    click('pause')
    assert encouragement.is_visible()
    clock_box=p.locator('#clk').bounding_box()
    click('add')
    assert face.is_visible() and not encouragement.is_visible()
    assert p.locator('#clk').bounding_box()==clock_box
    ev("Date.now=window.realNow")
    # Destinos avanzados en el perfil temporal de pruebas.
    ev('''() => {
        const sample=records().find(r=>r.kind==='train');
        const data=Array.from({length:200},(_,i)=>({...sample,id:'s'+(i+1),ts:sample.ts+i}));
        localStorage.setItem('f15-recs',JSON.stringify(data));
    }''')
    # Las recargas de estas escenas sustituyen la sesión anterior de prueba.
    def replace_pending(dialog):
        assert dialog.message == "¿Descartar la sesión pendiente y empezar otra?"
        dialog.accept()
    p.on("dialog", replace_pending)
    for place,kind in [('sendero','leaves'),('pagoda','maple'),('sakura','petals'),('monasterio','snow'),('fuji','motes')]:
        p.evaluate("id=>localStorage.setItem('mi-dojo-place',id)",place)
        p.reload()
        click('start')
        assert stage.locator('.fig').first.get_attribute('data-stage')=='6'
        assert stage.locator('.ambient.'+kind).is_visible()
        assert ambient.evaluate("e=>e.getAnimations({subtree:true}).some(a=>a.playState==='running')")
    click('ambient')
    p.reload()
    click('start')
    assert effects.get_attribute('aria-pressed')=='false' and ambient.count()==0
    # Ascenso de cuatro a cinco entrenamientos en el perfil temporal.
    ev("localStorage.setItem('f15-recs',JSON.stringify(records().slice(0,4)));localStorage.setItem('mi-dojo-ambient','on')")
    p.reload()
    p.click('[data-day="D"]')
    click('start')
    for _ in range(20):
        if p.locator('[data-pain=no]').count():
            break
        click('skip')
    p.click('[data-pain=no]')
    click('finish')
    ceremony=p.locator('dialog.promotion')
    ceremony.wait_for()
    salute=p.locator('#run [data-salute=rank]')
    assert salute.get_attribute('data-stage')=='1'
    assert salute.evaluate("svg=>svg.lastElementChild.classList.contains('head')")
    assert salute.locator('.head .smile').count()==1
    upright=salute.locator('.head').get_attribute('transform')
    assert 'Discípulo' in ceremony.inner_text()
    assert 'Cinturón amarillo' in ceremony.inner_text()
    assert 'Bambú dorado' in ceremony.inner_text()
    assert ceremony.locator('.ren-print.costume').is_visible()
    assert ceremony.locator('[data-chibi=victory]').is_visible()
    assert ceremony.locator('.chibi-pose').evaluate("el=>getComputedStyle(el).animationName")=='kaiJump'
    assert ceremony.locator('.chibi').evaluate("el=>getComputedStyle(el).getPropertyValue('--belt').trim()")=='#ffe03a'
    assert 'Cascada de jade' in ceremony.inner_text()
    assert 'Uniforme Bambú' in ceremony.inner_text()
    assert ceremony.locator('.sash .ends').evaluate("el=>getComputedStyle(el).animationName")=='tieEnds'
    for width in (320,375,1280):
        p.set_viewport_size({'width':width,'height':640})
        assert ceremony.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    assert salute.locator('.head').get_attribute('transform')==upright
    ceremony.locator('button').click()
    ceremony.wait_for(state='detached')
    p.wait_for_function("prev=>document.querySelector('#run .salute .head').getAttribute('transform')!==prev",arg=upright)
    click('close')
    assert ev('records().length===5')
    previous=ev('JSON.stringify(records())')
    p.click('nav a[href="#progreso"]')
    p.click('.ranks summary')
    assert p.locator('[data-ritual]').count()==1
    assert p.locator('#renOutfit option:enabled').count()==2
    assert p.input_value('#renOutfit')=='1'
    p.select_option('#renOutfit','0')
    assert not p.locator('.ren-archive .costume').count()
    p.select_option('#renOutfit','1')
    assert p.locator('.ren-archive .costume').is_visible()
    assert ev('JSON.stringify(records())')==previous
    p.emulate_media(reduced_motion='reduce')
    p.click('[data-ritual="5"]')
    assert ceremony.locator('.sash .ends').evaluate("el=>getComputedStyle(el).animationName")=='none'
    p.keyboard.press('Escape')
    ceremony.wait_for(state='detached')
    assert ev('JSON.stringify(records())')==previous
    # Sesión B completa con datos temporales y control del tiempo de plancha.
    p.set_viewport_size({'width':667,'height':375})
    p.click('nav a[href="#hoy"]')
    p.emulate_media(reduced_motion='no-preference')
    p.click('[data-day=B]')
    click('start')
    for _ in range(5):
        click('skip')
    for round_index in range(3):
        for exercise in range(2):
            if round_index or exercise:
                assert float(stage.locator('.sweat').first.get_attribute('opacity'))>0
            else:
                assert stage.locator('.sweat').count()==0
            click('done')
            p.fill('#reps','8')
            click('save')
            click('skip')
        click('hold')
        p.wait_for_function("document.querySelector('#clk').textContent!=='0:40'")
        click('pause')
        left=seconds()
        assert p.locator('.rtop time').inner_text()==p.locator('#clk').inner_text()
        click('stopHold')
        if round_index<2:
            click('skip')
    for _ in range(6):
        if not p.locator("#run [data-a=skip]").count():
            break
        click('skip')
    p.click('[data-pain=no]')
    click('finish')
    assert ev("records().at(-1).day==='B' && records().at(-1).ex.length===3")
    assert ev("records().at(-1).ex.find(e=>e.tr==='plank').sets.length===3")
    click('close')
    assert ev("!document.querySelector('main').inert && !document.querySelector('header.top').inert")
    # Perfil temporal con cinco días distintos. Vista previa y persistencia del equipo.
    ev("""() => {
        const session=records().find(r=>r.kind==='train');
        const data=Array.from({length:5},(_,i)=>({...session,id:'s'+(i+1),ts:i+1,date:'2026-10-0'+(i+1)}));
        localStorage.setItem('f15-recs',JSON.stringify(data));
        localStorage.setItem('mi-dojo-pupil','kai');
    }""")
    p.goto(Path('index.html').resolve().as_uri()+'#progreso')
    p.reload()
    p.set_viewport_size({'width':320,'height':800})
    assert 'Nivel 2' in p.inner_text('.xp-panel')
    assert '100 XP' in p.inner_text('.xp-panel strong')
    assert ev("document.querySelector('.xp-panel').scrollWidth<=document.querySelector('.xp-panel').clientWidth")
    p.click('[data-preview=dusk]')
    assert p.locator('[data-equip]').is_disabled()
    assert '100 XP' in p.inner_text('.wardrobe [role=status]')
    p.keyboard.press('Escape')
    p.wait_for_selector('.wardrobe',state='detached')
    p.click('[data-preview=tide]')
    assert p.locator('[data-item=tide]').get_attribute('aria-pressed')=='true'
    p.click('[data-equip]')
    p.reload()
    assert ev("document.body.style.getPropertyValue('--outfit-wrap')==='#156575'")
    p.click('nav a[href="#ejercicios"]')
    p.click('button[data-pupil=aki]')
    assert ev("document.body.style.getPropertyValue('--outfit-wrap')!=='#156575'")
    assert ev('records().length===5')
    from pwa import check_pwa
    check_pwa(br)
    br.close()
