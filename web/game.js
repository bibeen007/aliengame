import {createMatch} from './ctf.js';
import {setupMatchUI} from './ctf-ui.js';
import { stockHud } from './resources.js';
import { EffectsBus, EquipmentCues } from './effects.js';
import { Reactions } from './reactions.js';
import { VoiceBus, decodeBanks, volumeKey } from './voices.js';
import { setupBindings } from './bindings.js';
import { loadZoom, limitZoom, wheelZoom, ZOOM_KEY } from './camera.js';
import { fixedClock } from './clock.js';
import { initEngine, bytes } from './sim.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);
const data = JSON.parse($('assets').textContent);
for (const [name, url] of Object.entries(data.images))
  document.documentElement.style.setProperty('--' + name, 'url("' + url + '")');
const canvas = $('world'),
  panel = $('panel');
const coarse = matchMedia('(pointer: coarse)').matches;
let sim,
  view,
  playing = false,
  paused = false,
  muted = false,
  zoom = loadZoom();
const prev = new Float32Array(28), old = new Float32Array(34),
  keys = new Set(),
  taps = new Set();
let mouseX = 0,
  mouseY = 0,
  angle = 0,
  touchId = null,
  touchTime = 0;
const controls = setupBindings();
const { guardKey: binding, reelIn, reelOut, leftKey, rightKey, hookKey } = controls;
const remappable = Object.values(controls);
let windingWithW = false;
const labelOf = (control) => control.selectedOptions[0].text;
function ropeHud(s) {
  const attached = s[32] > 0;
  $('ropeMeter').hidden = !attached;
  if (!attached) return;
  const units = Math.round(s[32]);
  if ($('ropeMeter').dataset.length !== String(units)) {
    $('ropeMeter').dataset.length = units;
    $('ropeLength').textContent = units + ' u';
  }
  const prompt = coarse ? 'Corde' : labelOf(reelIn) + ' ↑   ' + labelOf(reelOut) + ' ↓';
  if ($('reelKeys').textContent !== prompt) $('reelKeys').textContent = prompt;
}
const initialHint = coarse
  ? 'Maintiens le doigt sur un rail turquoise pour t’accrocher.'
  : $('hint').textContent;
const BLASTER = 0, HAMMER = 1, LAUNCHER = 2;
const equipment = [$('rifle'), $('mallet'), $('cannon')];
let drill = false, practice = 0, equipped = HAMMER, variation = 0;
const modes = ['Cibles', 'Adversaire', 'Allié', 'Face', 'Dos', 'Riposte'];
let triggerAngle, triggerTime;
const earliestPress = [0, 0, 0];
function ammoHud() {
  for (const [id, mag] of [['ammo', sim.blaster], ['bombAmmo', sim.launcher]]) {
    const [left, capacity] = mag;
    const ammo = $(id);
    const text = left + '/' + capacity;
    if (ammo.textContent !== text) {
      ammo.textContent = text;
      ammo.classList.toggle('empty', !left);
    }
  }
  $('refill').hidden = !!match || !(practice || drill) || equipped === HAMMER;
  const mag = equipped === LAUNCHER ? sim.launcher : sim.blaster;
  $('refill').disabled = mag[0] >= mag[1];
}
$('refill').onclick = () => {
  sync();
  sim.engine.trainingRefill();
  ammoHud();
  $('refill').blur();
};
function equip(active) {
  if(match && (!match.running || match.current.dead)) return;
  sync();
  if (active !== equipped) taps.delete('Fire');
  equipped = active;
  ammoHud();
  sim.engine.equip(active);
  equipment.forEach((button, index) => button.setAttribute('aria-pressed', String(index === active)));
}
let central = false;
$('centre').onclick = () => {
  central = !central;
  sim.engine.center(+central);
  $('centre').setAttribute('aria-pressed', String(central));
  setPractice(0);
  $('centre').blur();
};
function setPractice(next) {
  sync();
  if (drill) toggleDrill();
  practice = next;
  $('marker').hidden = !next;
  $('marker').textContent = next === 2 ? '+ ALLIÉ' : 'RIVAL';
  $('marker').classList.toggle('ally', next === 2);
  sim.engine.practice(next);
  $('target').querySelector('span').textContent = modes[next];
  $('target').setAttribute('aria-pressed', String(!!next));
  $('hint').textContent = !next ? initialHint : next === 5 ?
    'Vise à droite et lève ton bouclier avant la frappe.' :
    coarse ? 'Touche la cible pour attaquer. ↻ pour recommencer.' :
    'Vise à droite et attaque au clic gauche. R pour recommencer · 3 pour changer de cible.';
  equip(equipped);
  reset();
  mouseX = innerWidth * 0.75;
  mouseY = innerHeight * 0.5;
}
$('target').onclick = () => setPractice((practice + 1) % modes.length);
equipment.forEach((button, index) => { button.onclick = () => equip(index); });
function toggleDrill() {
  sync();
  if (practice) setPractice(0);
  drill = !drill;
  $('hint').textContent = initialHint;
  sim.engine.drill(+drill);
  ammoHud();
  $('practice').setAttribute('aria-pressed', String(drill));
  $('practice').querySelector('span').textContent = drill ? 'Arrêter' : 'Exercice';
  $('practice').blur();
}
$('practice').onclick = toggleDrill;
const phases = ['ready', 'active', 'cooldown'];
function guardHud(s) {
  const d = sim.defense;
  const status = $('guardStatus');
  const phase = phases[d[20]];
  const ticks = d[21];
  const left = ticks * d[7];
  const fraction = phase === 'active' ? ticks / d[22] : 1 - ticks / d[23];
  const key = coarse ? 'Maintenir' : binding.selectedOptions[0].text;
  const label = phase === 'active' ? 'Actif' : phase === 'cooldown' ? 'Recharge' : 'Bouclier';
  const seconds = (Math.ceil(left / 100) / 10).toFixed(1).replace('.', ',') + ' s';
  const value = phase === 'ready' ? key : seconds;
  if (status.dataset.phase !== phase) {
    status.classList.toggle('charged', status.dataset.phase === 'cooldown' && phase === 'ready');
    status.dataset.phase = phase;
    $('guardLabel').textContent = label;
  }
  if ($('guardValue').textContent !== value) $('guardValue').textContent = value;
  status.classList.toggle('warning', phase === 'active' && ticks <= d[22] / 5);
  $('guardFill').style.transform = 'scaleX(' + fraction + ')';
  if (!drill) return;
  const recent = d[14] && s[28] - d[17] < 44;
  const message = recent
    ? { 1: 'Tir bloqué', 2: 'Grappin repoussé', '-1': 'Tir reçu', '-2': 'Accroché !' }[d[14]]
    : 'Au départ, vise à droite et maintiens ' +
      (coarse ? 'le bouclier' : binding.selectedOptions[0].text);
  if ($('hint').textContent !== message) $('hint').textContent = message;
}
let audio, voices, banks, effects, clips;
const cues = new EquipmentCues();
const voiceVolume = $('voiceVolume');
const profiles = ['volt', 'volt'];
const reactions = new Reactions((actor, category) => {
  if (muted || !banks || !voices) return;
  const distance = actor === 0 ? 0 :
    Math.hypot(sim.hammer[12] - sim.state[0], sim.hammer[13] - sim.state[1]);
  voices.play(actor, category, banks[profiles[actor]], distance);
});
function slider(control, label, key, update) {
  try {
    control.value = localStorage.getItem(key) ?? control.value;
  } catch { /* Session only. */ }
  function adjust() {
    label.textContent = control.valueAsNumber ? control.value + ' %' : 'Muet';
    update(control.valueAsNumber / 100);
  }
  control.oninput = () => {
    adjust();
    try { localStorage.setItem(key, control.value); } catch { /* Session only. */ }
  };
  adjust();
  return adjust;
}
const adjustVoices = slider(voiceVolume, $('voiceLevel'), volumeKey, value => voices?.setVolume(value));
const adjustEffects = slider($('fxVolume'), $('fxLevel'), 'aliengame.effects.v1', value => effects?.setVolume(value));

async function prepareAudio() {
  // Decode in memory before Play, without opening a speaker or requiring autoplay.
  try {
    const decoder = new OfflineAudioContext(1, 1, 32000);
    const decoded = await decodeBanks(decoder, { ...data.voices, effects: data.sounds }, bytes,
      () => { $('voiceNote').hidden = false; });
    banks = decoded;
    clips = decoded.effects;
  } catch {
    $('voiceNote').hidden = false;
  }
}
function enableAudio() {
  if (!window.AudioContext || !clips || muted) return;
  if (!audio) {
    audio = new AudioContext();
    voices = new VoiceBus(audio);
    effects = new EffectsBus(audio, clips);
    adjustVoices();
    adjustEffects();
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}
function silence() {
  voices?.stop();
  effects?.stop();
}
function sound(key, rate, delay) {
  if (!muted) effects?.play(key, rate, delay);
}
function clear() {
  windingWithW = false;
  keys.clear();
  taps.clear();
  touchId = null;
}
// The CTF session owns six independent simulation instances. The existing
// training reactor and its settings are restored on exit.
let match=null, solo, loading=false;
function selectActor(p) {
  clear();
  match.current=p;
  sim=p.sim;
  equipped=p.weapon;
  old.set(p.s);
  prev.set(sim.hammer);
  earliestPress.fill(0);
  cues.reset();
  view.reset();
  equipment.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===equipped)));
  ammoHud();
  stockHud(sim,()=>{});
  guardHud(p.s);
  ropeHud(p.s);
  clock.reset(performance.now());
  match.hud();
}
function leaveMatch() {
  if(!match) return;
  clear();
  silence();
  match=null;
  sim=solo;
  $('swing').parentElement.hidden=false;
  $('flags').hidden=$('arena').hidden=true;
  document.body.classList.remove('ctf');
  $('gear').classList.remove('locked');
  mode(false);
  equipped=sim.hammer[0];
  equip(equipped);
  reset();
  stockHud(sim,()=>{});
}
async function openMatch() {
  if(loading) return;
  loading=true;
  enableAudio();
  $('start').disabled=$('ctf').disabled=true;
  try {
    const next=await createMatch(data);
    if(!match) solo=sim;
    canvas.style.cursor='none';
    $('swing').parentElement.hidden=true;
    silence();
    match=next;
    playing=true;
    paused=false;
    document.body.classList.add('ctf');
    $('home').hidden=true;
    for(const id of ['flags','arena','hud','pauseButton']) $(id).hidden=false;
    mouseX=innerWidth*.8;
    mouseY=innerHeight*.5;
    match.current=match.actors[0];
    function speak(actor,category) {
      if(muted||!voices||!banks) return;
      const s=match.actors[actor]?.s, local=match.current.s;
      const distance=s?Math.hypot(s[0]-local[0],s[1]-local[1]):0;
      voices.play(actor,category,banks.volt,distance);
    }
    for(const p of match.actors) {
      p.reactions=new Reactions((_,key)=>speak(p.id,key));
      p.reactions.reset(p.sim);
    }
    setupMatchUI(match,{select:selectActor,leave:leaveMatch,again:openMatch,clear,
      call(type,p) {
        speak('announcer',type);
        if(p && (type==='CAPTURE'||type==='RETURN')) {
          p.reactions.local.react('reply','VICTORY','FLAG_'+type,p.s[28]*20,650,
            (_,category)=>speak(p.id,category));
        }
      }});
    selectActor(match.current);
    document.activeElement?.blur();
  } finally {
    loading=false;
    $('start').disabled=$('ctf').disabled=false;
  }
}
$('ctf').onclick=openMatch;

function reset() {
  clear();
  sim.engine.reset();
  reactions.reset(sim);
  cues.reset();
  silence();
  $('flight').hidden = true;
  old.set(sim.state);
  prev.set(sim.hammer);
  $('windup').style.transform = 'scaleX(' + (1 - prev[2] / prev[3]) + ')';
  guardHud(sim.state);
  ropeHud(sim.state);
  view.reset();
  clock.reset(performance.now());
}
function mode(active) {
  playing = active;
  paused = false;
  $('home').hidden = active;
  for (const item of ['hud', 'retry', 'pauseButton']) $(item).hidden = !active;
  canvas.style.cursor = active ? 'none' : 'auto';
  if (active) {
    enableAudio();
    mouseX = innerWidth * 0.32;
    mouseY = innerHeight * 0.18;
    reset();
  }
}
function closePanel() {
  panel.close();
  paused = false;
  clock.reset(performance.now());
  document.activeElement?.blur();
}
function openPanel(name) {
  if (panel.open) return;
  silence();
  paused = playing;
  clear();
  $('heading').textContent = name;
  $('actions').hidden = !playing;
  $('controls').hidden = name === 'Crédits';
  $('notices').hidden = name !== 'Crédits';
  panel.showModal();
  panel.scrollTop = 0;
}
panel.oncancel = (e) => {
  e.preventDefault();
  closePanel();
};
$('closePanel').onclick = $('again').onclick = closePanel;
$('back').onclick = () => {
  closePanel();
  if(match) return leaveMatch();
  mode(false);
};
$('help').onclick = () => openPanel('Commandes');
$('credits').onclick = () => openPanel('Crédits');
$('pauseButton').onclick = () => openPanel('Pause');
$('retry').onclick = reset;
$('start').onclick = () => {
  document.activeElement.blur();
  mode(true);
};
$('audio').onclick = () => {
  muted = !muted;
  if (muted) silence();
  $('audio').setAttribute('aria-pressed', String(!muted));
  if (!muted) {
    enableAudio();
    sound('jump');
  }
};
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('fullscreen').hidden = true;
  }
};

const clock = fixedClock(tick);
function sync() {
  if (playing && !paused) clock.sample(performance.now());
}
let saveTimer;
function saveZoom() {
  try {
    localStorage.setItem(ZOOM_KEY, String(zoom));
  } catch {
    /* Storage may be blocked. */
  }
}
function setZoom(value, persist = true) {
  zoom = limitZoom(value);
  view.setZoom(zoom);
  $('zoom').textContent = Math.round(zoom * 100) + ' %';
  if (persist) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveZoom, 120);
  }
}
window.addEventListener('pagehide', () => {
  if (saveTimer) saveZoom();
});
$('zoom').onclick = () => setZoom(1);
document.querySelector('main').addEventListener(
  'wheel',
  (e) => {
    if (!playing || paused) return;
    e.preventDefault();
    const mode = e.deltaMode;
    if (e.deltaY) setZoom(wheelZoom(zoom, e.deltaY, mode));
    if (e.target === canvas) aim(e);
  },
  { passive: false },
);
function press(key) {
  sync();
  // Do not buffer a press from the last fraction of a cooldown tick.
  if ((key === binding.value || key === 'Shield') && sim.defense[20] === 2) return;
  if (key === 'Fire' && equipped !== HAMMER) {
    // Reject early clicks even within the last 20 ms. The simulation still
    // enforces the whole-tick interval, including across pauses and resets.
    const now = performance.now();
    const mag = equipped === LAUNCHER ? sim.launcher : sim.blaster;
    if (now < earliestPress[equipped] || mag[2] > 1 || sim.state[30] || sim.state[31] || taps.has(key)) return;
    triggerTime = now;
    triggerAngle = view.aim(mouseX, mouseY);
  }
  keys.add(key);
  taps.add(key);
}
function use(...codes) {
  return codes.some((code) => keys.has(code) || taps.has(code));
}
window.addEventListener('keydown', (e) => {
  if (panel.open) return;
  if(match) {
    if(e.code==='Tab' || (e.code==='Escape' && !$('scoreboard').hidden)) {
      e.preventDefault();
      if(!e.repeat) match.toggle();
      return;
    }
    if(!$('scoreboard').hidden || !match.running) return;
    if(['KeyR','Digit6','Digit3','Digit4','KeyT'].includes(e.code)) return;
  }
  if (playing && !e.altKey && ['=', '+', '-', '0'].includes(e.key)) {
    e.preventDefault();
    setZoom(e.key === '0' ? 1 : zoom * (e.key === '-' ? 1 / 1.15 : 1.15));
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!e.repeat) {
    if (playing && e.code === 'Digit1') equip(HAMMER);
    if (playing && e.code === 'Digit2') equip(BLASTER);
    if (playing && e.code === 'Digit5') equip(LAUNCHER);
    if (playing && e.code === 'Digit6') $('centre').click();
    if (playing && e.code === 'Digit3') $('target').click();
    if (playing && e.code === 'Digit4' && !$('refill').hidden) $('refill').click();
    if (playing && e.code === 'KeyT') toggleDrill();
    if (e.code === 'KeyM') $('audio').click();
    if (e.code === 'KeyF') $('fullscreen').click();
    if (playing && e.code === 'Escape') {
      e.preventDefault();
      openPanel('Pause');
      return;
    }
    if (playing && e.code === 'KeyR') reset();
  }
  if (!playing) return;
  if (
    remappable.some((control) => e.code === control.value) ||
    ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', 'KeyQ', 'KeyW'].includes(e.code)
  ) {
    e.preventDefault();
    if (!e.repeat) press(e.code);
  }
});
function lift(code) {
  sync();
  keys.delete(code);
  if (code === 'KeyW') windingWithW = false;
}
window.addEventListener('keyup', (e) => lift(e.code));
window.addEventListener('blur', () => {
  if (playing && !paused) openPanel('Pause');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) openPanel('Pause');
});
function aim(e) {
  sync();
  mouseX = e.clientX;
  mouseY = e.clientY;
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointermove = (e) => {
  if (e.pointerType !== 'touch' || touchId === e.pointerId) aim(e);
};
canvas.onpointerdown = (e) => {
  if (!playing || paused) return;
  if (e.pointerType === 'touch') e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  aim(e);
  if (e.pointerType === 'touch') {
    touchId = e.pointerId;
    touchTime = performance.now();
  } else if (e.button === 2) press('Hook');
  // Mouse buttons are sampled once by mousedown, including chorded clicks.
  else if (e.pointerType === 'pen' && e.button === 0) press('Fire');
};
function release(e) {
  sync();
  if (touchId === e.pointerId) {
    touchId = null;
    if (e.type !== 'pointercancel' && performance.now() - touchTime < 150) {
      press('Fire');
      keys.delete('Fire');
    }
    keys.delete('Hook');
  } else if (e.pointerType !== 'touch') keys.delete(e.button === 2 ? 'Hook' : 'Fire');
}
canvas.onpointerup = canvas.onpointercancel = release;
canvas.onmousedown = (e) => {
  if (e.button === 2) press('Hook');
  if (e.button === 0) {
    aim(e);
    press('Fire');
  }
};
window.addEventListener('mouseup', (e) => lift(e.button === 2 ? 'Hook' : 'Fire'));
for (const btn of document.querySelectorAll('[data-key]')) {
  btn.onpointerdown = (e) => {
    btn.setPointerCapture(e.pointerId);
    press(btn.dataset.key);
  };
  btn.onlostpointercapture = () => lift(btn.dataset.key);
}
function tick(time) {
  if (touchId !== null && time - touchTime >= 150) keys.add('Hook');
  angle = view.aim(mouseX, mouseY);
  const { engine, state: s } = sim;
  old.set(s);
  prev.set(sim.hammer);
  const move =
    Number(use(rightKey.value, 'Right', 'ArrowRight')) -
    Number(use(leftKey.value, 'Left', 'ArrowLeft', 'KeyQ'));
  const hooked = s[32] > 0;
  const reel = hooked ? Number(use(reelOut.value, 'PayOut')) - Number(use(reelIn.value, 'Wind')) : 0;
  // Do not convert a held winch key into an unintended air jump on release.
  if (!use('KeyW')) windingWithW = false;
  else if (hooked && [reelIn.value, reelOut.value].includes('KeyW')) windingWithW = true;
  const holdingGuard = use(binding.value, 'Shield');
  const shoot = equipped !== HAMMER && taps.has('Fire');
  const previousGuard = sim.defense[20];
  const oldKO = sim.supplies[2];
  const command = [
    move,
    +(use('Space', 'ArrowUp') || (!windingWithW && use('KeyW'))),
    +use('Hook', hookKey.value),
    Math.round(Math.cos(angle) * 1000),
    Math.round(Math.sin(angle) * 1000),
    +taps.has('Fire'),
    +holdingGuard,
    reel,
    shoot ? Math.round(Math.cos(triggerAngle) * 10000) : 0,
    shoot ? Math.round(Math.sin(triggerAngle) * 10000) : 0,
  ];
  let died;
  if(match) {
    const commands=[];
    commands[match.current.id]={keys:command,weapon:equipped};
    const before=match.now;
    match.tick(commands);
    match.hud();
    if(before===match.now) { taps.clear(); return; }
    for(const p of match.actors) {
      if(p.reactions.health===0 && p.sim.supplies[0]) p.reactions.reset(p.sim);
      else if(!p.dead || p.dead===match.respawn) p.reactions.confirm(p.sim,!!p.s[30]);
    }
    if(oldKO && !sim.supplies[2]) {
      old.set(s);
      equipped=match.current.weapon;
      equipment.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===equipped)));
      view.reset();
    }
    ammoHud();
  } else died=engine.step(...command);
  taps.clear();
  if (died) {
    reactions.reset(sim);
    cues.reset();
    silence();
    $('flight').hidden = true;
    old.set(s);
    prev.set(sim.hammer);
  }
  if(!match) reactions.confirm(sim, holdingGuard);
  const supplied = stockHud(sim, sound);
  if (died || supplied) ammoHud();
  if (sim.supplies[2] && sim.supplies[2] < oldKO) { guardHud(s); return; }
  const m = sim.hammer;
  if (!match && practice && m[7] === 0) $('flight').hidden = false;
  if (!$('flight').hidden && (prev[27] !== m[27] || m[7] === 0)) {
    $('flight').textContent = (m[10] ? 'Parade' : 'Projection') + ' · ' + m[27] + ' u';
  }
  if (m[4] === 3) sound('swing');
  if (m[7] === 0) {
    const pitch = [1, 0.94, 1.055, 0.975][variation++ % 4];
    sound('boink', pitch);
    sound('wobble', pitch, .124);
    if (m[10]) sound('ploing', 1.1);
  }
  if (sim.defense[17] === s[28] && [1, 2].includes(sim.defense[14])) sound('ploing');
  if (!died) cues.step(s, old, sim.defense[20], previousGuard, sound);
  if (m[2] !== prev[2] || !s[28]) $('windup').style.transform = 'scaleX(' + (1 - m[2] / m[3]) + ')';
  if (s[7] & 1) sound('jump');
  if (s[7] & 2) sound('air');
  if (s[7] & 16) sound('reject');
  if (s[27] === 0 || sim.blaster[3]) {
    if (!sim.blaster[3]) earliestPress[BLASTER] = triggerTime + sim.blaster[7];
    sound(sim.blaster[3] ? 'empty' : 'plop', 1 + Math.sin(++variation * 2) * 0.055);
    ammoHud();
  }
  for (let i = 4; i < sim.shots.length; i += 5) {
    const hit = sim.shots[i];
    if (hit < 2 || (drill && hit === 3)) continue;
    sound(hit === 2 ? 'ploc' : hit === 3 ? 'ploing' : 'splatch', 1 + Math.cos(++variation * 2) * 0.06);
  }
  const { launcher, bubbles } = sim;
  if (launcher[4] === 0 || launcher[3]) {
    if (!launcher[3]) earliestPress[LAUNCHER] = triggerTime + launcher[7];
    sound(launcher[3] ? 'hollow' : 'fwoop');
    ammoHud();
  }
  $('pressure').style.transform = 'scaleX(' + (1 - launcher[2] * sim.defense[7] / launcher[7]) + ')';
  for (let i = 0; i < bubbles.length; i += 12) {
    const phase = bubbles[i], age = bubbles[i + 7];
    if (phase === 2) {
      if (!age) sound('slap');
      if (age === 8 || age === Math.floor(launcher[8] / 2)) sound('hiss', age === 8 ? 1 : 1.28);
      if (age === launcher[8] - launcher[10]) sound('squeal');
    }
    if (phase === 3) {
      sound('kablopop');
      if (bubbles[i + 11]) sound('ploing');
    }
    if (phase === 4) sound('ploing');
  }
  view.effects(s, sim.shots, bubbles, launcher);
  $('jump1').style.opacity = s[9] ? 1 : 0.23;
  $('jump2').style.opacity = s[8] & 2 ? 0.23 : 1;
  guardHud(s);
  ropeHud(s);
  $('hint').style.opacity = drill || (s[28] < 270 && !s[32] && m[7] > s[28]) ? 1 : 0;
}

let lastFace = -1,
  openedAt = 0;
function frame(now) {
  if (!playing) {
    const time = (now - openedAt) % 8200;
    const face =
      time < 3500
        ? 0
        : time < 4250
          ? 10
          : time < 4540
            ? 11
            : time < 4910
              ? 12
              : time < 6580
                ? 13
                : time < 6700
                  ? 14
                  : time < 7290
                    ? 15
                    : time < 7600
                      ? 4
                      : 0;
    if (lastFace !== face) {
      $('face').style.backgroundPosition = ((face % 4) * 100) / 3 + '% ' + ((face >> 2) * 100) / 3 + '%';
      lastFace = face;
    }
  } else if (!paused) {
    const alpha = clock.sample(now);
    angle = view.aim(mouseX, mouseY);
    $('sight').style.left = mouseX + 'px';
    $('sight').style.top = mouseY + 'px';
    view.draw(old, sim.state, sim.shots, alpha, angle, sim.defense, sim.hammer, prev, sim.blaster, sim.launcher, sim.bubbles, sim.supplies, sim, match);
  }
  requestAnimationFrame(frame);
}
if (coarse) $('hint').textContent = 'Maintiens le doigt sur un rail turquoise pour t’accrocher.';
Promise.all([initEngine(data), createView(canvas, data, reactions), prepareAudio()])
  .then(([simulation, scene]) => {
    sim = simulation;
    view = scene;
    $('swing').onchange = () => sim.engine.pendulum(+$('swing').checked);
    $('swing').onchange();
    setZoom(zoom, false);
    equip(HAMMER);
    reset();
    view.draw(old, sim.state, sim.shots, 0, 0, sim.defense, sim.hammer, prev, sim.blaster, sim.launcher, sim.bubbles, sim.supplies, sim, match);
    $('ctf').disabled = $('start').disabled = false;
    $('start').querySelector('span').textContent = 'Jouer';
    openedAt = performance.now();
    requestAnimationFrame(frame);
  })
  .catch((error) => {
    console.error(error);
    $('problem').hidden = false;
    $('problem').textContent =
      'Chargement impossible. Ouvre le fichier dans Chrome, Edge ou Firefox avec WebGL 2 et l’accélération graphique activés.';
  });
