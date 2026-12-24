"""Play through the bundled game in Chromium. Only inspect WebAssembly memory."""
from pathlib import Path
import os
import shutil
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / "dist"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("BROWSER_BIN") or shutil.which("chromium"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(offline=True, viewport={"width": 1100, "height": 720})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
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

    def lane(mode):
        for _ in range(6):
            if read('hammer',2)[1] == mode:
                break
            press('3')
        assert read('hammer',2)[1] == mode
        run(51)
        press('r')
        if mode:
            press('4')
        run(2)
        sounds()

    press('5')
    assert page.get_attribute('#cannon','aria-pressed') == 'true'
    lane(0)
    click(250,360)
    run(6)
    assert read('bubbles')[0:6:5] == [2,1]  # Left wall
    run(45)
    click(300,110)
    run(10)
    assert read('bubbles',24)[18] == 1  # Ceiling
    snap('Mur')
    run(41)
    click(550,115)
    run(8)
    assert read('bubbles',36)[28] < read('state',2)[1] - 120
    run(43)
    click(880,360)
    run(2)
    assert read('launcher')[0] == 0 and 'hollow' in dict(sounds())
    assert page.inner_text('#bombAmmo') == '0/3'
    lane(1)
    for i in range(5):
        press('=')
    page.mouse.move(900,360)
    run(2)
    snap('Canon')
    page.mouse.down()
    run(2)
    assert read('blaster',5)[4] == 70 and read('hammer',16)[14] > 25 and read('state',4)[2] < -10
    run(3)
    snap('Impact')
    run(50)
    page.mouse.up()
    assert read('launcher')[0] == 2
    lane(1)
    click(700,385)
    run(1)
    assert read('bubbles')[0] == 2
    page.mouse.move(800,300)
    run(7)
    snap('Colle')
    run(54)
    snap('Gonfle')
    run(33)
    snap('Pression')
    run(5)
    assert read('bubbles')[7] == 99
    run(1)
    assert read('bubbles')[0] == 3
    assert 12 < read('bubbles')[10] < 30
    assert read('state',4)[2] < -15 and read('hammer',16)[14] > 15
    events = sounds()
    print('Blast', read('bubbles'), events, flush=True)
    cues = dict(events)
    assert cues['kablopop'] - cues['slap'] == 100
    assert cues['squeal'] == cues['kablopop'] - 20 and 'fwoop' in cues and 'hiss' in cues
    assert 'HAMMER_HIT' in cues
    run(4)
    snap('Explosion')
    lane(2)
    click(700,410)
    run(101)
    assert read('blaster',5)[4] == 100 and read('bubbles')[9] > 0
    lane(3)
    click(900,360)
    run(1)
    assert read('bubbles')[0] == 4 and 'ploing' in dict(sounds())
    run(51)
    click(550,560)
    run(101)
    assert read('bubbles')[10] > 0 and read('hammer',25)[24] == 2  # Guard elapsed
    lane(3)
    click(550,560)
    run(101)
    protected = read('bubbles')
    assert protected[11] == 2 and protected[10] == 0
    lane(4)
    click(550,560)
    run(101)
    assert read('bubbles')[10] > 0 and abs(read('bubbles')[9] - 2*protected[9]) < .001
    assert read('state',4)[3] < -25
    run(4)
    snap('Jump')
    lane(1)
    press('0')
    click(830,160)
    run(10)
    assert read('bubbles')[0] == 1
    snap('Arc')
    lane(0)
    page.mouse.move(340,150)
    page.mouse.down(button='right')
    run(10)
    assert read('state',7)[6] == 5
    click(550,570)
    run(1)
    assert read('state',7)[6] == 5 and read('launcher')[0] == 1
    run(100)
    assert read('bubbles')[8] > 0 and read('state',7)[6] == 5
    run(4)
    snap('Corde')
    page.mouse.up(button='right')
    # A second isolated instance of the shipped WASM with a single extra
    # solid tile between the two players. No write into the game's live map.
    blocked = page.evaluate("""async () => {
      const data = JSON.parse(document.getElementById('assets').textContent);
      const bin = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0));
      const tiles = bin(data.map.collision);
      tiles[72*270 + 104] = 1;
      const { instance } = await WebAssembly.instantiate(bin(data.wasm),
        {wasi_snapshot_preview1:{random_get:()=>0}});
      const e = instance.exports;
      e._initialize();
      new Uint8Array(e.memory.buffer,e.indices(),tiles.length).set(tiles);
      e.init(tiles.length);
      e.practice(1);
      e.equip(2);
      for(let i=0;i<=100;i++) e.step(0,0,0,1,0,!i,0,0);
      return [read('bubbles',12), read('blaster',5)[4]];
    }""")
    assert blocked[0][0] == 3 and blocked[0][8] > 0
    assert blocked[0][9] == 0 and blocked[1] == 100
    assert not errors, errors
    print('OK',browser.version,'Bubble Launcher, impacts, surfaces, rope, shields, voices and ammo.')
    browser.close()
