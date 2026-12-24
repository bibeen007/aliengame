"""Capture the production renderer with a controlled frame clock and real input."""
import os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1]/'dist'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('BROWSER_BIN') or shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page = browser.new_page(offline=True,viewport={'width':960,'height':720},device_scale_factor=1)
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on("console",lambda m: errors.append(m.text) if m.type=="error" else None)
    page.add_init_script("""
    localStorage.setItem('aliengame.camera.zoom.v1','0.65');
    const instantiate = WebAssembly.instantiate;
    WebAssembly.instantiate = async (...args) => {
      const result = await instantiate(...args);
      const e = result.instance.exports;
      window.read = key => [...new Float32Array(e.memory.buffer,e[key](),34)];
      window.path = () => {
        const s = read('state'), p = e.ropePath(s[0],s[1]);
        return [...new Float32Array(e.memory.buffer,p,2+2*new Float32Array(e.memory.buffer,p,1)[0])];
      };
      return result;
    };
    """)
    page.route('https://game.test/',lambda route: route.fulfill(content_type='text/html',path=os.getenv('BUNDLE') or dist/'index.html'))
    page.goto('https://game.test/', timeout=120000)
    page.wait_for_selector('#start:enabled')
    page.evaluate("""() => {
      let t = Math.ceil(performance.now()), frame;
      window.requestAnimationFrame = cb => {frame=cb; window.ready=true};
      performance.now = () => t;
      window.run = n => {while(n>0){t+=20*Math.min(12,n);frame(t);n-=12}};
    }""")
    page.wait_for_function('window.ready',polling=100)
    page.evaluate("document.querySelector('#start').click()")

    key = page.keyboard.press
    move = page.mouse.move
    def run(n):
        page.evaluate('n=>run(n)',n)
    def check(label, corners):
        s,path = page.evaluate("[read('state'),path()]")
        print(label,s[:7],s[32],path,flush=True)
        assert s[6] == 5 and path[0] == 1 + corners
        if os.getenv('CAPTURE'):
            page.screenshot(path=os.environ['CAPTURE']+label+'.png')
        return s
    key('6')
    page.keyboard.down('a')
    run(12)
    move(300,110)
    page.mouse.down(button='right')
    run(31)
    start = check('Corner',1)
    page.keyboard.down('s')
    run(14)
    page.keyboard.up('s')
    assert check('Long',1)[32] > start[32]
    run(3)
    page.keyboard.down('w')
    run(8)
    page.keyboard.up('w')
    run(9)
    page.keyboard.up('a')
    page.keyboard.down('d')
    run(5)
    short = check('Double',2)
    assert short[32] == 348
    run(22)
    check('Back',1)
    run(19)
    end = check('Free',0)
    assert end[4:6] == start[4:6] and end[32] == short[32]
    page.keyboard.down('ShiftLeft')
    run(2)
    assert page.evaluate("read('state')[30] && !path()[0]")
    cases = Path(__file__).with_name('wrap-cases.js').read_text().replace('export async','async')
    print(page.evaluate("""async () => {
      const assets = JSON.parse(document.getElementById('assets').textContent);
      const bytes = b => Uint8Array.from(atob(b),c=>c.charCodeAt(0));
    """ + cases + """
      return await wrappingCases(bytes(assets.wasm),bytes(assets.map.collision));
    }"""))
    assert not errors, errors
    browser.close()
