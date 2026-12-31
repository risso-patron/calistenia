"""Exercise a real profile, reload in the middle and retry a failed write. Isolated context."""
import json
from ren_voice import check_ren_voice


def check_program(browser, url):
    check_ren_voice(browser, url)
    page = browser.new_page(viewport={'width': 375, 'height': 750}, is_mobile=True,
                            has_touch=True, service_workers='block', timezone_id='America/Panama',
                            reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(8000)
    page.route('https://fonts.googleapis.com/**', lambda route: route.abort())

    def click(action):
        page.click('[data-a="' + action + '"]')

    def draft():
        return json.loads(page.evaluate("localStorage.getItem('mi-dojo-draft-v1')"))

    try:
        page.goto(url)
        page.wait_for_selector('[data-a=start]')
        page.click('nav a[href="#progreso"]')
        page.click('#tab-logros')
        page.click('.bond > details > summary')
        assert 'La segunda taza' in page.inner_text('.bond')
        assert page.locator('.bond article').count() == 1
        page.locator('.chapter-art').scroll_into_view_if_needed()
        page.wait_for_function("document.querySelector('.chapter-art')?.naturalWidth === 612")
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.click('nav a[href="#hoy"]')
        page.wait_for_selector('[data-a=start]')
        page.evaluate("""() => {
          localStorage.setItem('mi-dojo-user-profile', JSON.stringify({program:'A',testResults:{}}));
          localStorage.setItem('mi-dojo-rest-times', JSON.stringify({prep:25,sideTrans:8,between:30,rounds:45}));
        }""")
        page.reload()
        page.select_option('#feeling', 'wrists')
        assert 'Día D' in page.text_content('.hero .k')
        assert page.get_attribute('[data-day=D]', 'aria-pressed') == 'true'
        assert page.is_disabled('[data-day=A]')
        assert 'sin banda' in page.inner_text('.hero .meta')
        page.select_option('#feeling', 'normal')
        page.select_option('#minutes', '5')
        names = page.locator('#todayPlan .ex b').all_text_contents()
        assert len(names) == 4, names
        click('start')
        for _ in range(5):
            click('skip')
        assert page.text_content('#run h2') == names[0]
        assert not page.locator('[data-a=finish]').count()
        click('done')
        page.fill('#reps', '7')
        original = draft()['options']
        page.evaluate("""() => {
          localStorage.setItem('mi-dojo-user-profile', JSON.stringify({program:'E',testResults:{}}));
          localStorage.setItem('mi-dojo-rest-times', JSON.stringify({prep:55,sideTrans:8,between:60,rounds:45}));
        }""")
        page.reload()
        click('restore')
        assert page.input_value('#reps') == '7'
        assert draft()['options'] == original
        click('save')
        assert 0 < draft()['rem'] <= 30000
        for _ in range(40):
            if page.locator('[data-pain=no]').count():
                break
            action = page.locator('#run .ract button[data-a]:is([data-a=skip],[data-a=done],[data-a=save],[data-a=hold],[data-a=stopHold])')
            click(action.first.get_attribute('data-a'))
        page.click('[data-pain=no]')
        page.evaluate("""() => {
          const write=Storage.prototype.setItem;
          Storage.prototype.setItem=function(k,v){
            if(k==='f15-recs')throw new DOMException('Prueba','QuotaExceededError');
            return write.call(this,k,v);
          };
        }""")
        click('finish')
        assert 'Retomar sesión' in page.inner_text('#run')
        pending = draft()['pendingRecord']
        assert pending['programSession']['code'] == 'A'
        assert len(pending['programSession']['series']) == 4
        assert pending['programSession']['series'][0]['sets'] == [7]
        page.reload()
        click('restore')
        click('finish')
        assert '¡Sesión guardada!' in page.inner_text('#run')
        page.reload()
        assert not page.locator('[data-a=restore]').count()
        assert page.evaluate("JSON.parse(localStorage.getItem('f15-recs'))") == [pending]
        page.click('[data-today=perfil]')
        click('changeProgram')
        click('continueP2')
        click('classifyProgram')
        click('mapProgram')
        click('saveMeasurements')
        page.check('[name=special-condition][value=no]')
        assert page.is_visible('#nutrition-options')
        page.check('[name=special-condition][value=yes]')
        assert not page.is_visible('#nutrition-options')
        page.click('[data-today=routine]')
        assert 'Programa A' in page.text_content('.hero')
        assert page.evaluate("JSON.parse(localStorage.getItem('f15-recs'))") == [pending]
        assert not errors, errors
        print('Programa recuperado tras cambio de perfil, fallo y recarga. Un registro.', flush=True)
    finally:
        page.close()
