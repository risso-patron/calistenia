"""Keep the illustration alongside the controls on desktop and above them on mobile."""


def check_cover(browser, url):
    for pupil in ('kai', 'aki'):
        page = browser.new_page(service_workers='block', reduced_motion='reduce')
        try:
            page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
            page.add_init_script(f"localStorage.setItem('mi-dojo-pupil','{pupil}')")
            page.goto(url)
            page.click('[data-day=B]')
            for width in (1080, 1348, 761, 760, 375, 1080):
                page.set_viewport_size({'width': width, 'height': 800})
                image = page.locator('#main .dawn')
                image.evaluate('img => img.decode()')
                layout = image.evaluate("""img => {
                    const art = img.getBoundingClientRect();
                    const controls = document.querySelector('.training').getBoundingClientRect();
                    return {
                        pupil: img.parentElement.dataset.cover,
                        above: art.bottom <= controls.top + 1,
                        beside: art.left + art.width / 2 > controls.right &&
                                Math.abs(art.top + art.height / 2 - controls.top - controls.height / 2) < 2,
                        visible: art.height > 0 && art.width > 0 && art.right <= innerWidth + 1
                    };
                }""")
                assert layout['pupil'] == pupil and layout['visible'], (width, layout)
                assert layout['beside' if width > 760 else 'above'], (width, layout)
                assert page.get_attribute('[data-day=B]', 'aria-pressed') == 'true'
            print('Portada verificada en escritorio y móvil', pupil, flush=True)
        finally:
            page.close()
