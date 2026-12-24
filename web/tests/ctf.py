"""Offline Chromium. Use real keys and the optional placement controls."""
import os,shutil,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("BROWSER_BIN") or shutil.which("chromium"),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(offline=True,viewport={'width':1200,'height':760})
    errors=[]
    def error(e):
        print(e,flush=True)
        errors.append(str(e))
    page.on('pageerror',error)
    page.on('console',lambda m:error(m.text) if m.type=='error' else None)
    page.route('https://game.test/',lambda r:r.fulfill(content_type='text/html',path=root/'dist/index.html'))
    page.add_init_script("""
      window.calls=[];
      const clips=new Map(), decode=OfflineAudioContext.prototype.decodeAudioData;
      OfflineAudioContext.prototype.decodeAudioData=async function(bytes) {
        const bank=window.voiceBank??=JSON.parse(document.getElementById('assets').textContent).voices.volt;
        const key=btoa(Array.from(new Uint8Array(bytes),b=>String.fromCharCode(b)).join(''));
        const clip=await decode.call(this,bytes);
        for(const [name,variants] of Object.entries(bank))
          if(variants.includes(key)) clips.set(clip,name);
        return clip;
      };
      const play=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args) {
        if(clips.has(this.buffer)) calls.push(clips.get(this.buffer));
        return play.apply(this,args);
      };
    """)
    page.goto('https://game.test/',timeout=120000)
    page.wait_for_selector('#ctf:enabled',timeout=120000)
    page.evaluate("""() => {
      let t=Math.ceil(performance.now()), frame;
      window.requestAnimationFrame = cb => {frame=cb;window.ready=true};
      performance.now = () => t;
      window.run = n => {while(n>0){t+=20*Math.min(12,n);frame(t);n-=12}};
    }""")
    page.wait_for_function('window.ready',polling=100)
    def click(id):
        page.evaluate('id=>document.getElementById(id).click()',id)
    def run(n):
        page.evaluate('n=>run(n)',n)
    def snap(label):
        print(label,page.inner_text('#matchHud'),flush=True)
        if os.getenv('CAPTURE'):
            page.screenshot(path=os.environ['CAPTURE']+label+'.png')
    def wait(id):
        page.wait_for_function("id=>!document.getElementById(id).hidden",arg=id,polling=100)
    click('ctf')
    wait('arena')
    snap('Teams')
    click('lab')
    click('beginMatch')
    run(251)
    snap('Base')
    for i in range(5):
        for base,direction in [('blueBase','d'),('redBase','a')]:
            page.keyboard.press('Tab')
            wait('places')
            click(base)
            page.keyboard.down(direction)
            run(10)
            page.keyboard.up(direction)
            run(2)
            if base=='blueBase':
                assert page.is_visible('#carrying')
                if i==0: snap('Carrier')
            else:
                assert page.inner_text('#score0')==str(i+1)
        print('Score',i+1,flush=True)
    assert page.is_visible('#againMatch')
    snap('Victory')
    calls=page.evaluate('calls')
    print('Announcer',calls)
    assert 'START' in calls and 'VICTORY' in calls
    assert page.locator('#scores tr:first-child td').nth(3).inner_text()=='5'
    click('againMatch')
    page.wait_for_function("!document.getElementById('beginMatch').hidden",polling=100)
    assert page.inner_text('#score0')=='0'
    click('leaveMatch')
    assert page.is_visible('#home')
    bundle=subprocess.check_output([root/'node_modules/.bin/esbuild','tests/ctf-cases.js',
        '--bundle','--format=iife','--global-name=cases'],cwd=root,text=True)
    print(page.evaluate("async () => {"+bundle+
        ";return await cases.scenarios(JSON.parse(document.getElementById('assets').textContent))}"))
    assert not errors,errors
    browser.close()
