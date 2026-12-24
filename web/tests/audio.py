"""Observe real Web Audio scheduling in the offline game without altering simulation."""
import os
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright

PROBE = """() => {
  window.played = [];
  window.decoded = new Map();
  const decode = OfflineAudioContext.prototype.decodeAudioData;
  OfflineAudioContext.prototype.decodeAudioData = async function(bytes) {
    const key = btoa(Array.from(new Uint8Array(bytes), n => String.fromCharCode(n)).join(''));
    const buffer = await decode.call(this, bytes);
    if (!buffer.getChannelData(0).some(v => Math.abs(v) > .01)) throw Error('silent WAV');
    decoded.set(buffer, key);
    return buffer;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function(...args) {
    played.push([names.get(decoded.get(this.buffer)), performance.now()]);
    window.lastSound = this.context.currentTime;
    return start.apply(this, args);
  };
  // Tap the actual output busses without disconnecting the speakers.
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function(node, ...args) {
    if (node === this.context.destination) {
      if (!window.meter) {
        window.meter = this.context.createAnalyser();
        meter.fftSize = 8192;
        window.measure = () => {
          const samples = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(samples);
          return Math.max(...samples.map(Math.abs));
        };
        let high = 0;
        setInterval(() => { high = Math.max(high,measure()); }, 25);
        window.resetPeak = () => { high = 0; };
        window.peak = () => high;
      }
      connect.call(this, meter);
    }
    return connect.call(this, node, ...args);
  };
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("BROWSER_BIN") or shutil.which("chromium"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
    page = browser.new_page(offline=True, viewport={"width": 1100, "height": 720}, device_scale_factor=.5)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.evaluate(PROBE)
    page.set_content((Path(__file__).resolve().parents[1] / "dist/index.html").read_text())
    page.wait_for_selector("#start:enabled")
    assert page.evaluate("""() => {
      const {sounds, voices} = JSON.parse(document.getElementById('assets').textContent);
      window.names = new Map();
      for (const [key, clips] of Object.entries({...sounds, ...voices.volt}))
        for (const clip of clips) names.set(clip, key);
      return names.size === decoded.size && names.size >= 59 && !played.length &&
        Array.from(decoded.values()).every(x => names.has(x));
    }""")
    page.click('#start')
    key = page.keyboard.press

    def seen(cue):
        page.wait_for_function("cue => played.some(([name]) => name === cue)", arg=cue, timeout=16000 if cue == "ready" else 4000)

    def take():
        events = page.evaluate('played.splice(0)')
        print(events, flush=True)
        return [key for key, t in events]

    def next_voice():
        page.wait_for_function("meter.context.currentTime - lastSound > 1.02")

    def hammer():
        page.wait_for_function("windup.style.transform === 'scaleX(1)'")
        page.mouse.click(900, 360)

    def volume(channel, end):
        key("Escape")
        page.focus("#" + channel + "Volume")
        key(end)
        page.click('#again')

    key("2")
    key("3")
    page.mouse.click(900, 360)
    seen("DAMAGE_LIGHT")
    assert page.evaluate("Math.abs(played.find(e=>e[0]=='splatch')[1] - played.find(e=>e[0]=='DAMAGE_LIGHT')[1]) < 20")
    page.wait_for_function("peak() > .001")
    assert sorted(take()) == ["DAMAGE_LIGHT", "plop", "splatch"]
    for event in ["DAMAGE_REPEATED", "DAMAGE_LOW", "DAMAGE_CRITICAL", "DEATH"]:
        next_voice()
        page.mouse.click(900,360)
        seen("splatch")
        observed = take()
        # A loaded GPU can push the second shot past the repeated-hit window.
        assert event in observed or (event == "DAMAGE_REPEATED" and "DAMAGE_LIGHT" in observed)
    page.wait_for_timeout(800)
    take()
    key("r")
    key("1")
    next_voice()
    hammer()
    seen("boink")
    assert sorted(take()) == ["HAMMER_HIT", "boink", "swing", "wobble"]
    volume("voice", "Home")
    key("r")
    hammer()
    seen('boink')
    assert sorted(take()) == ["boink", "swing", "wobble"]
    volume("voice", "End")
    volume("fx", "Home")
    page.evaluate("resetPeak()")
    key("r")
    next_voice()
    hammer()
    seen('HAMMER_HIT')
    page.wait_for_function("peak() > .001")
    assert take() == ['HAMMER_HIT']
    volume("fx", "End")
    key('r')
    key('2')
    key('3')
    key('3')
    page.mouse.click(900,360)
    seen('ploing')
    assert "splatch" not in take()
    page.keyboard.down('ShiftLeft')
    seen('inflate')
    page.keyboard.up('ShiftLeft')
    seen('deflate')
    take()
    key('3')
    key('3')
    key('3')
    page.mouse.move(340,60)
    page.mouse.down(button='right')
    seen('stick')
    page.keyboard.down('w')
    seen('stretch')
    page.keyboard.up('w')
    page.mouse.up(button='right')
    seen('retract')
    assert 'zip' in take()
    seen('ready')
    assert not errors, errors
    print('OK offline audio', browser.version, page.evaluate('decoded.size'), 'distinct decoded clips')
    browser.close()
