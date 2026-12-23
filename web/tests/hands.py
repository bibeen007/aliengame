"""Capture the production renderer with a controlled frame clock and real input."""
import os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1]/'dist'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('BROWSER_BIN') or shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page = browser.new_page(offline=True,viewport={'width':960,'height':720},device_scale_factor=1 if os.getenv('NATURAL') else 1.5)
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.add_init_script("""
    localStorage.setItem('aliengame.camera.zoom.v1','ZOOM');
    const instantiate = WebAssembly.instantiate;
    WebAssembly.instantiate = async (...args) => {
      const result = await instantiate(...args);
      const e = result.instance.exports;
      window.read = key => [...new Float32Array(e.memory.buffer,e[key](),34)];
      return result;
    };
    """.replace("ZOOM", "1" if os.getenv("NATURAL") else "1.8"))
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
    def snap(name):
        if os.getenv('CAPTURE') and (not os.getenv('ONLY') or name in os.environ['ONLY'].split(',')):
            page.screenshot(path=dist/(os.environ['CAPTURE']+name+'.png'),clip=dict(x=220,y=120,width=520,height=410))
        print(name,flush=True)
    if os.getenv('NATURAL'):
        assert page.inner_text('#zoom') == '100 %'
        for side, x in [('Left',150), ('Right',810)]:
            if side == 'Right':
                run(510)  # Resets preserve the shield cooldown.
            key('6')
            move(x,360)
            for slot,name in [('2','Blaster'), ('5','Launcher'), ('1','Hammer')]:
                key(slot)
                run(6)
                snap(side+name)
            page.mouse.click(x,360)
            run(3)
            snap(side+'Wind')
            run(5)
            snap(side+'Swing')
            run(36)
            page.keyboard.down('ShiftLeft')
            run(8)
            assert page.evaluate("read('state')[30]")
            snap(side+'Shield')
            page.keyboard.up('ShiftLeft')
            key('6')
            key('2')
            move(290,60)  # Solid overhang on the spawn side.
            page.mouse.down(button='right')
            run(16)
            assert page.evaluate("read('state')[6]") == 5
            move(x,310)
            run(3)
            assert page.evaluate("read('state')[6]") == 5
            snap(side+'Rope')
            page.mouse.up(button='right')
            run(12)
        assert not errors, errors
        browser.close()
        exit()
    key('6')
    move(800,360)
    key('2')
    run(12)
    snap('Blaster')
    key('1')
    run(2)
    snap('Hammer')
    page.mouse.click(800,360)
    run(3)
    snap('Wind')
    run(5)
    snap('Swing')
    run(11)
    snap('Rest')
    if os.getenv('BASELINE'):
        assert not errors, errors
        browser.close()
        exit()
    run(24)
    move(150,360)
    page.mouse.click(150,360)
    run(8)
    assert page.evaluate("read('hammer')[4]") == 7
    snap('Left')
    run(38)
    key('Space')
    run(5)
    page.mouse.click(780,260)
    run(8)
    assert page.evaluate("read('hammer')[4]===7 && !read('state')[9]")
    snap('Air')
    run(42)
    key('r')
    key('5')
    move(150,360)
    run(15)
    snap('Launcher')
    page.mouse.click(150,360)
    run(3)
    assert page.evaluate("read('launcher')[0]") == 2
    snap('Launch')
    key('r')
    key('2')
    page.mouse.click(800,360)
    run(3)
    assert page.evaluate("read('blaster')[0]") == 7
    snap('Fire')
    page.keyboard.down('ShiftLeft')
    move(180,360)
    run(9)
    snap('Shield')
    for x,y in [(480,40),(740,120),(810,360),(690,580),(480,650),(200,580),(190,110)]:
        move(x,y)
        run(2)
        assert page.evaluate("read('state')[30]") == 1
        if x==480: snap("Shield"+str(y))
    page.keyboard.up('ShiftLeft')

    run(10)
    for slot in ['2','1','5']:
        key(slot)
        for x,y in [(480,40),(730,110),(810,360),(690,580),(480,655),(230,585),(150,360),(200,110)]:
            move(x,y)
            run(2)
            if x==480 or y==110: snap(slot+'-'+str(x)+'-'+str(y))
    key('2')
    page.keyboard.down('a')
    run(7)
    snap('Course')
    page.keyboard.up('a')
    run(3)
    snap('Brake')
    move(790,360)
    page.keyboard.down('d')
    run(8)
    snap('RightRun')
    page.keyboard.up('d')
    key('Space')
    run(7)
    snap('Jump')
    key('Space')
    run(3)
    snap('Double')
    run(30)
    snap('Fall')
    key('6')
    move(290,60)
    page.mouse.down(button='right')
    run(16)
    assert page.evaluate("read('state')[6]") == 5
    move(780,320)
    page.mouse.click(780,320)
    run(2)
    snap('Rope')
    page.keyboard.down('w')
    page.keyboard.down('d')
    run(10)
    page.keyboard.up('w')
    page.keyboard.up('d')
    run(4)
    snap('SwingRope')
    page.mouse.up(button='right')
    key('3')
    key('1')
    page.mouse.click(800,360)
    run(8)
    snap('Duo')
    run(15)
    snap('Projection')
    key('3')
    key('t')
    run(10)
    snap('Hit')
    key('t')
    for _ in range(4):
        key('t')
        run(10)
        key('t')
    assert page.evaluate("read('supplies')[0]") == 0
    run(35)
    snap('KO')
    key('6')
    run(210)
    move(680,320)
    for _ in range(4):
        page.mouse.wheel(0,300)
        run(2)
    assert page.inner_text('#zoom')=='65 %'
    for slot in ['1','2','5']:
        key(slot)
        run(4)
        snap('Wide'+slot)
    assert not errors, errors
    browser.close()
