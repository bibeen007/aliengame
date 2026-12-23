"""Offline smoke test of the unmodified HTML bundle using Python Playwright."""
from pathlib import Path
import os
import shutil
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / "dist"
page_source = (dist/"AlienGame.html").read_text()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("BROWSER_BIN") or shutil.which("chromium"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    print("Browser", browser.version, flush=True)
    errors = []
    requests = []
    for touch in (False,True):
        page = browser.new_page(viewport=({"width":390,"height":844} if touch else {"width":1280,"height":720}),
                                has_touch=touch,offline=True)
        page.on("pageerror",lambda err: errors.append(str(err)))
        page.on("console",lambda msg: errors.append(msg.text[:300]) if msg.type=="error" else None)
        url = "https://aliengame.test/"
        page.on("request",lambda req: requests.append(req.url[:90])
                if req.url.startswith("http") and req.url != url else None)
        # Give localStorage a real origin. Even navigation is fulfilled in memory.
        page.route(url, lambda route: route.fulfill(content_type="text/html", body=page_source))
        page.goto(url, timeout=120000)
        page.wait_for_selector("#start:enabled")
        assert not page.is_visible("#problem")
        page.click("#help")
        assert page.is_visible("#controls")
        page.focus("#voiceVolume")
        page.keyboard.press("Home")
        assert page.inner_text("#voiceLevel") == "Muet"
        assert page.get_attribute("#audio","aria-pressed") == "true"
        assert not page.is_visible("#voiceNote")
        page.focus("#fxVolume")
        page.keyboard.press("End")
        assert page.inner_text("#fxLevel") == "100 %"
        assert page.input_value("#voiceVolume") == "0"
        assert page.input_value("#guardKey") == "ShiftLeft"
        if not touch:
            assert page.input_value("#reelIn") == "KeyW"
            assert page.input_value("#reelOut") == "KeyS"
            assert page.locator('#hookKey option[value="KeyS"]').is_disabled()
            page.select_option("#reelIn", "KeyV")
            assert page.locator('#guardKey option[value="KeyV"]').is_disabled()
            page.select_option("#reelIn", "KeyW")
            page.select_option("#guardKey", "KeyC")
        page.click("#closePanel")
        page.click("#credits")
        assert page.is_visible("#notices")
        page.keyboard.press("Escape")
        assert not page.is_visible("#panel")
        page.screenshot(path=dist/("mobile.png" if touch else "Accueil.png"))
        if touch:
            page.tap("#start")
            page.tap('[data-key="Space"]')
            page.wait_for_function("document.querySelector('#jump1').style.opacity === '0.23'")
            page.tap("#pauseButton")
            assert page.is_visible("#actions")
        else:
            page.click("#start")
            page.wait_for_function("document.querySelector('#jump1').style.opacity === '1'")
            meter = page.locator(".meter").bounding_box()
            page.mouse.move(730,420)
            page.mouse.wheel(0,-120)
            page.wait_for_function("document.querySelector('#zoom').textContent === '120 %'")
            assert page.locator(".meter").bounding_box() == meter
            page.wait_for_function("Number(localStorage.getItem('aliengame.camera.zoom.v1')) > 1")
            page.reload()
            page.wait_for_selector("#start:enabled")
            assert page.input_value("#voiceVolume") == "0"
            assert page.input_value("#fxVolume") == "100"
            page.click("#start")
            assert page.inner_text("#zoom") == "120 %"
            assert page.evaluate("""() => !document.querySelector('#world').dispatchEvent(
                new WheelEvent('wheel',{deltaY:120,ctrlKey:true,bubbles:true,cancelable:true}))""")
            assert page.inner_text("#zoom") == "100 %"
            page.keyboard.press("-")
            assert page.inner_text("#zoom") == "87 %"
            page.click("#zoom")
            assert page.inner_text("#zoom") == "100 %"
            for width,height in [(960,540),(1920,1080),(1024,768),(1280,720)]:
                page.set_viewport_size(dict(width=width,height=height))
                page.wait_for_function("world.width === innerWidth && world.height === innerHeight")
                assert page.evaluate("scrollY === 0 && devicePixelRatio === 1")
            assert page.input_value("#guardKey") == "KeyC"
            page.mouse.move(975,260)
            page.keyboard.down("c")
            page.wait_for_selector("#guardStatus[data-phase=active]")
            page.keyboard.press("t")
            page.wait_for_function("document.querySelector('#hint').textContent === 'Tir bloqué'")
            page.wait_for_function("document.querySelector('#hint').textContent === 'Grappin repoussé'")
            page.keyboard.press("t")
            page.keyboard.up("c")
            page.wait_for_selector("#guardStatus[data-phase=cooldown]")
            page.mouse.move(340,60)
            page.mouse.wheel(0,-120)
            page.wait_for_function("document.querySelector('#zoom').textContent === '120 %'")
            page.mouse.down(button="right")
            page.wait_for_selector("#ropeMeter:visible")
            length = int(page.get_attribute("#ropeMeter","data-length"))
            page.keyboard.down("w")
            page.wait_for_function("start => +document.getElementById('ropeMeter').dataset.length < start-15",arg=length)
            page.keyboard.up("w")
            page.wait_for_function("document.querySelector('#jump1').style.opacity === '0.23'")
            page.screenshot(path=dist/"Grappin.png")
            short = int(page.get_attribute("#ropeMeter","data-length"))
            page.keyboard.down("s")
            page.wait_for_function("short => +document.getElementById('ropeMeter').dataset.length > short",arg=short)
            page.keyboard.up("s")
            page.mouse.up(button="right")
            page.wait_for_selector("#ropeMeter",state="hidden")
            page.keyboard.press("r")
            page.wait_for_function("document.querySelector('#jump1').style.opacity === '1'")
            page.keyboard.press("Space")
            page.wait_for_function("document.querySelector('#jump1').style.opacity === '0.23'")
            # The core must see a released tick between the two presses.
            # On a fast runner both keyboard calls can land inside 20 ms.
            page.wait_for_timeout(50)
            page.keyboard.press("w")
            page.wait_for_function("document.querySelector('#jump2').style.opacity === '0.23'")
            page.keyboard.press("3")
            assert page.inner_text("#marker") == "RIVAL"
            page.wait_for_function("document.getElementById('windup').style.transform === 'scaleX(1)'")
            page.mouse.click(980,360)
            page.wait_for_function("flight.textContent.includes('619 u')")
            page.keyboard.press("3")
            assert page.inner_text("#marker") == "+ ALLIÉ"
            page.wait_for_function("document.getElementById('windup').style.transform === 'scaleX(1)'")
            page.mouse.click(980,360)
            page.wait_for_function("flight.textContent.includes('619 u') && !flight.hidden")
            page.keyboard.press("3")
            page.wait_for_function("document.getElementById('windup').style.transform === 'scaleX(1)'")
            page.mouse.click(980,360)
            page.wait_for_function("flight.textContent.includes('251 u') && !flight.hidden")
            page.keyboard.press("3")
            page.wait_for_function("document.getElementById('windup').style.transform === 'scaleX(1)'")
            page.mouse.click(980,360)
            page.wait_for_function("flight.textContent.includes('619 u') && !flight.hidden")
            page.keyboard.press("3")
            page.keyboard.press("3")
            assert not page.is_visible("#marker")
            page.keyboard.press("2")
            assert page.get_attribute("#rifle","aria-pressed") == "true"
            assert page.inner_text("#ammo") == "8/8"
            page.keyboard.press("3")
            page.mouse.move(980,360)
            page.mouse.down()
            page.wait_for_function("marker.textContent.includes('80 PV')")
            page.wait_for_timeout(500)
            page.mouse.up()
            assert page.inner_text("#ammo") == "7/8"
            assert "80 PV" in page.inner_text("#marker")
            page.keyboard.press("4")
            assert page.inner_text("#ammo") == "8/8"
            page.keyboard.press("3")
            page.mouse.click(980,360)
            page.wait_for_function("ammo.textContent === '7/8' && marker.textContent.includes('100 PV')")
            assert "ALLIÉ" in page.inner_text("#marker")
            page.keyboard.down("d")
            page.wait_for_timeout(220)
            page.keyboard.up("d")
            page.keyboard.press("m")
            assert page.get_attribute("#audio","aria-pressed")=="false"
            page.keyboard.press("Escape")
            assert page.is_visible("#panel")
            page.uncheck("#swing")
            assert not page.is_checked("#swing")
            page.click("#again")
            assert not page.is_visible("#panel")
            page.click("#retry")
            page.click("#pauseButton")
        page.click("#back")
        assert page.is_visible("#home")
        page.close()
        print("OK offline", "touch" if touch else "desktop",flush=True)
    browser.close()
    assert not errors,errors
    assert not requests,requests
