"""Deterministic speech adapter. These tests do not require audio hardware."""


def check_ren_voice(browser, url):
    page = browser.new_page(viewport={'width': 375, 'height': 800}, service_workers='block')
    page.set_default_timeout(9000)
    page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""{
        window.spoken=[];
        window.speakingNow=false;
        const service = new EventTarget();
        service.getVoices=()=>[
            {lang:'es-MX',name:'Remota',voiceURI:'remote',localService:false},
            {lang:'en-US',name:'English',voiceURI:'en',localService:true},
            {lang:'es-PA',name:'Local',voiceURI:'local',localService:true}
        ];
        service.speak=u=>{spoken.push([u.text,u.lang,u.rate]);window.speakingNow=true};
        service.cancel=()=>{window.speakingNow=false};
        Object.defineProperty(window,'speechSynthesis',{value:service});
        Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class {constructor(t){this.text=t}}});
    }""")

    def click(action):
        page.click('[data-a="'+action+'"]')

    try:
        page.goto(url)
        page.select_option('#feeling', 'low')
        greeting = page.text_content('.welcome .ren p')
        assert 'descansar hoy' in greeting
        page.click('#renSpeech summary')
        page.wait_for_function("document.querySelector('#renSelect').options.length===2")
        assert page.is_disabled('#renPreview')
        assert page.evaluate('spoken') == []
        page.select_option('#renSelect', 'local')
        page.click('#renPreview')
        assert page.evaluate('spoken[0][0]') == greeting
        assert page.evaluate('spoken[0].slice(1)') == ['es-PA', .95]
        page.click('#renPreview')
        assert not page.evaluate('speakingNow')
        page.reload()
        click('start')
        assert page.evaluate('spoken.length') == 1
        assert page.text_content('#run .ren p') in page.evaluate('spoken[0][0]')
        click('pause')
        assert not page.evaluate('speakingNow')
        click('pause')
        click('skip')
        assert page.evaluate('speakingNow')
        click('snd')
        assert not page.evaluate('speakingNow')
        click('skip')
        assert page.evaluate('spoken.length') == 2
        click('snd')
        click('skip')
        assert page.evaluate('speakingNow')
        click('exit')
        assert not page.evaluate('speakingNow')
        assert not errors, errors
        print('Ren: voz local simulada, pausa, silencio y salida verificados', flush=True)
    finally:
        page.close()
