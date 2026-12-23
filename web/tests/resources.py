"""Play through the bundled game in Chromium. Only inspect WebAssembly memory."""
from pathlib import Path
import os
import shutil
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / "dist"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("BROWSER_BIN") or shutil.which("chromium"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(offline=True, viewport={"width": 1100, "height": 720}, device_scale_factor=.75)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
    Math.random = () => .01;
    const instantiate = WebAssembly.instantiate;
    WebAssembly.instantiate = async (...args) => {
      const result = await instantiate(...args);
      window.core = result.instance.exports;
      window.read = (key,n) => [...new Float32Array(core.memory.buffer,core[key](),n)];
      return result;
    };
    window.sounds = [];
    const decode = OfflineAudioContext.prototype.decodeAudioData;
    const start = AudioBufferSourceNode.prototype.start;
    const clips = new Map();
    OfflineAudioContext.prototype.decodeAudioData = async function(raw) {
      if (!window.keysByData) {
        const {sounds, voices} = JSON.parse(document.getElementById('assets').textContent);
        window.keysByData = new Map();
        for(const [key, files] of Object.entries({...sounds,...voices.volt}))
          for(const f of files) keysByData.set(f,key);
      }
      const id = btoa(Array.from(new Uint8Array(raw), v=>String.fromCharCode(v)).join(''));
      const buf = await decode.call(this,raw);
      clips.set(buf,keysByData.get(id));
      return buf;
    };
    AudioBufferSourceNode.prototype.start = function(...args) {
      sounds.push([clips.get(this.buffer), read('state',29)[28]]);
      return start.apply(this,args);
    };
    """)
    page.route("https://game.test/",lambda route: route.fulfill(content_type="text/html",path=dist/"index.html"))
    page.goto("https://game.test/", timeout=120000)
    page.wait_for_selector('#start:enabled')
    assert not page.is_visible('#voiceNote')
    # Control only the frame clock. Each step still goes through game.js and the real core.
    page.evaluate("""() => {
      let t = Math.ceil(performance.now()), frame;
      window.requestAnimationFrame = callback => {frame=callback; window.frameReady=true};
      performance.now = () => t;
      window.run = n => {while(n>0){t+=20*Math.min(12,n);frame(t);n-=12}};
    }""")
    page.wait_for_function("window.frameReady", polling=100)
    page.evaluate("document.querySelector('#start').click()")
    press = page.keyboard.press
    click = page.mouse.click

    def run(n):
        page.evaluate('n => run(n)', n)

    def read(name, count=12):
        return page.evaluate('([name, n])=>read(name,n)', [name,count])

    def snap(name):
        if os.getenv('CAPTURE'):
            page.screenshot(path=dist/f'{name}.png')

    def sounds():
        return page.evaluate("window.sounds.splice(0)")

    press('6')
    run(4)
    snap("Centre")
    press('2')
    click(820,360)
    press('t')
    run(12)
    press('t')
    assert read('supplies')[0] == 80 and page.inner_text('#ammo') == '7/8'
    run(65)
    assert read('supplies')[0] == 80 and read('blaster')[0] == 7
    page.wait_for_timeout(1100)
    page.keyboard.down('a')
    run(13)
    assert read('supplies')[7:11] == [750,750,0,20], read('supplies')
    assert page.inner_text('#hp') == '100/100 HP'
    assert page.inner_text('#gain') == '+20 HP'
    snap("Health")
    run(14)
    page.keyboard.up('a')
    run(17)
    assert page.inner_text('#ammo') == '8/8' and page.inner_text('#gain') == '+1 Gum Ammo'
    cues = [key for key,t in sounds()]
    print('Audio',cues,flush=True)
    assert 'heal' in cues and 'pellets' in cues and 'HEALTH_PICKUP' in cues
    press('r')
    run(1)
    assert read('supplies')[7] == 718
    run(717)
    assert read('supplies')[7] == 1 and read('supplies',24)[23] == 0
    run(1)
    assert read('supplies')[7] == 0
    page.keyboard.down('a')
    run(13)
    page.keyboard.up('a')
    assert read('supplies')[7] == 0
    press('r')
    press('5')
    click(840,360)
    run(3)
    assert page.inner_text('#bombAmmo') == '2/3'
    # Five separate defense volleys without hooks.
    for _ in range(5):
        press('t')
        run(10)
        press('t')
    assert read('supplies')[0] == 0
    wait = read('supplies')[2]
    run(wait-1)
    assert read('supplies')[0] == 0
    run(1)
    assert read('supplies')[0] == 100 and page.inner_text('#bombAmmo') == '3/3'
    # Relocate the exercise spawn only, on the existing high ledge.
    page.evaluate("""() => {
      core.center(0);
      const tiles = new Uint8Array(core.memory.buffer,core.indices(),32400);
      const spawn = tiles[28*270+65];
      for(let i=0;i<tiles.length;i++) if(tiles[i]===spawn) tiles[i]=0;
      tiles[58*270+120] = spawn;
      core.init(tiles.length);
    }""")
    press('r')
    run(55)
    snap('Capsule')
    click(850,360)
    run(1)
    assert read('supplies',44)[39:43] == [750,750,0,1], read('supplies',44)
    assert page.inner_text('#bombAmmo') == '3/3'
    assert 'pod' in [key for key,t in sounds()]
    # Separate fixture reactor, never shipped with the game.
    import base64
    assert page.evaluate("""async data => {
      const tiles = new Uint8Array(core.memory.buffer,core.indices(),32400).slice();
      const {instance:{exports:e}} = await WebAssembly.instantiate(
        Uint8Array.from(atob(data),c=>c.charCodeAt(0)), {wasi_snapshot_preview1:{random_get:()=>0}});
      e._initialize();
      new Uint8Array(e.memory.buffer,e.indices(),tiles.length).set(tiles);
      if(!e.init(tiles.length)) throw Error('map');
      return e.contest();
    }""",base64.b64encode((dist/'contest.wasm').read_bytes()).decode()) == 0
    assert not errors, errors
    print('OK Chromium, health, ammo, HUD, timers, KO, sounds and two-body arbitration')
    browser.close()
