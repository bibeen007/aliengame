"""Offline smoke test of the unmodified HTML bundle using Python Playwright."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / "dist"
page_source = (dist/"AlienGame.html").read_text()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    errors = []
    requests = []
    for touch in (False,True):
        page = browser.new_page(viewport=({"width":390,"height":844} if touch else {"width":1280,"height":720}),
                                has_touch=touch,offline=True)
        page.on("pageerror",lambda err: errors.append(str(err)))
        page.on("request",lambda req: requests.append(req.url[:90]) if req.url.startswith("http") else None)
        page.set_content(page_source)
        page.wait_for_selector("#start:enabled")
        assert not page.is_visible("#problem")
        page.click("#help")
        assert page.is_visible("#controls")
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
            page.mouse.move(340,60)
            page.mouse.down(button="right")
            page.wait_for_function("document.querySelector('#jump1').style.opacity === '0.23'")
            page.screenshot(path=dist/"Grappin.png")
            page.mouse.up(button="right")
            page.keyboard.press("r")
            page.wait_for_function("document.querySelector('#jump1').style.opacity === '1'")
            page.keyboard.press("Space")
            page.wait_for_function("document.querySelector('#jump1').style.opacity === '0.23'")
            page.keyboard.press("Space")
            page.wait_for_function("document.querySelector('#jump2').style.opacity === '0.23'")
            page.mouse.click(960,390)
            page.keyboard.down("d")
            page.wait_for_timeout(220)
            page.keyboard.up("d")
            page.keyboard.press("m")
            assert page.get_attribute("#audio","aria-pressed")=="false"
            page.keyboard.press("Escape")
            assert page.is_visible("#panel")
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
