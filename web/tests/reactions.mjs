import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { initEngine } from '../sim.js';
import { Reactions, healthBand, faces } from '../reactions.js';
import { VoiceBus, limits, policy } from '../voices.js';

const data = {
  wasm: readFileSync('dist/engine.wasm', 'base64'),
  map: { collision: readFileSync('dist/collision.bin', 'base64') },
};
async function setup(mode, hammer = false) {
  const sim = await initEngine(data);
  const { engine, state, blaster, shots, defense } = sim;
  engine.practice(mode);
  engine.equip(+hammer);
  const events = [];
  const rx = new Reactions((id, category) => events.push([id, category]), () => 0);
  rx.reset(sim);
  function step(fire = 0, guard = 0, aim = 1000) {
    engine.step(0, 0, 0, aim, 0, fire, guard, 0);
    const before = [...state, ...blaster, ...shots, ...defense, ...sim.hammer];
    rx.confirm(sim, guard);
    rx.local.sample(state, state[28] * 20);
    rx.partner.sample(state, state[28] * 20);
    rx.confirm(sim, guard);
    assert.deepEqual([...state, ...blaster, ...shots, ...defense, ...sim.hammer], before);
  }
  return { sim, events, rx, step, advance(n) { while (n--) step(); } };
}

assert.deepEqual([51,50,26,25,1,0].map(hp => healthBand(hp,100)),
  ['IDLE','WORRIED','WORRIED','CRITICAL','CRITICAL','DEFEAT']);
assert.equal(healthBand(60, 200, {low: 0.4, critical: 0.3}), 'CRITICAL');
{
  const { sim, events, rx, step, advance } = await setup(1);
  const cells = new Set();
  for (let i = 0; i < 5; i++) {
    step(1);
    assert.equal(events.length, i);
    step();
    assert.equal(events.length, i + 1);
    assert.equal(sim.blaster[4], 80 - i * 20);
    const { action } = rx.partner;
    assert.equal(action.start, sim.state[28] * 20);
    const base = new Float32Array(34);
    if (i < 4) {
      assert.ok(action.end - action.start >= 200 && action.end - action.start <= 350);
      assert.ok(rx.partner.sample(base, action.start)[17] > 0.5);
      const p = rx.partner.sample(base, action.start + 90);
      cells.add(p[10]);
      assert.ok(p[18] > 0 && p[19] > 0 && p[11] !== 0);
      assert.equal(rx.partner.sample(base, action.end)[10], [0,0,6,5][i]);
    } else {
      assert.equal(rx.partner.sample(base, action.start + 900)[10], faces.DEFEAT);
    }
    advance(16);
  }
  assert.equal(cells.size, 3);
  assert.deepEqual(events.map(e => e[1]), ['DAMAGE_LIGHT', 'DAMAGE_REPEATED', 'DAMAGE_LOW', 'DAMAGE_CRITICAL', 'DEATH']);
  sim.engine.equip(1);
  step(1); advance(8);
  assert.equal(rx.partner.action.kind, 'down');
  assert.equal(events.length, 5);
  advance(50);
  assert.deepEqual(events.slice(5), [[0, 'KILL']]);
  sim.engine.reset(); rx.reset(sim);
  assert.equal(rx.partner.action, null);
  assert.equal(rx.partner.band, 'IDLE');
}

for (const lane of [2,3,4]) {
  const { rx, events, step, advance } = await setup(lane);
  step(1); advance(3);
  if (lane === 2) assert.deepEqual(events, []);
  if (lane === 3) {
    assert.equal(rx.partner.action.face, 'SMUG');
    advance(147);
    assert.deepEqual(events, [[1,'SHIELD_BLOCK'],[1,'SHIELD_EXPIRED']]);
  }
  if (lane === 4) assert.deepEqual(events, [[1,'DAMAGE_LIGHT']]);
}
for (const lane of [1,2,3]) {
  const { sim, events, rx, step, advance } = await setup(lane, true);
  step(1); advance(7);
  assert.deepEqual(events, [[1, lane === 2 ? 'ALLY_BOOST' : 'HAMMER_HIT']]);
  assert.equal(rx.partner.action.face, lane === 2 ? 'LAUGH' : 'PANIC');
  assert.equal(sim.blaster[4], 100);
  assert.equal(rx.partner.action.intensity < 0.6, lane === 3);
}
// A return swing and a travelling pellet land in the very same confirmed step.
{
  const { events, rx, step, advance } = await setup(5);
  advance(48); step(1); step();
  assert.deepEqual(events, [[1,'DAMAGE_LIGHT'],[0,'HAMMER_HIT']]);
  assert.equal(rx.partner.action.start, rx.local.action.start);
}
for (const aim of [-1000,1000]) {
  const { sim, events, step } = await setup(0);
  sim.engine.drill(1);
  for (let i = 0; i < 7; i++) step(0, 1, aim);
  step();
  assert.deepEqual(events, aim === 1000 ? [[0,'SHIELD_BLOCK']] : [[0,'DAMAGE_LIGHT']]);
}

for (const hold of [0, 1]) {
  const { events, step } = await setup(0);
  for (let i = 0; i < 150; i++) step(0, 1);
  step(0, hold);
  assert.deepEqual(events, hold ? [[0, 'SHIELD_EXPIRED']] : []);
}

// A second hit can qualify as repeated after the one-second voice gap.
{
  const { step, advance, events } = await setup(1);
  step(1); advance(55); step(1); step();
  assert.deepEqual(events, [[1,'DAMAGE_LIGHT'],[1,'DAMAGE_REPEATED']]);
}

// Test audio scheduling independently of Web Audio wall time.
const ctx = {
  currentTime: 0,
  createGain: () => ({ gain: {value: 1}, connect() {} }),
  createBufferSource: () => ({
    playbackRate: {}, start() {}, stop() { this.stopped = true; },
    connect(node) { this.node = node; return node; },
  }),
};
const voices = new VoiceBus(ctx, limits, () => 0);
const clips = Object.fromEntries(Object.keys(policy).map(k => [k, [{}, {}, {}]]));
const play = (id, key, distance = 0) => voices.play(id,key,clips,distance);
assert.equal(voices.play(0, 'DEATH', {}, 0), false);
assert.ok(play(1,'DAMAGE_LIGHT'));
const first = voices.active.get(1).source;
first.onended();
ctx.currentTime = 0.999;
assert.ok(!play(1,'DAMAGE_LIGHT'));
ctx.currentTime = 1;
assert.ok(play(1,'DAMAGE_LIGHT'));
assert.notEqual(voices.active.get(1).source.buffer, first.buffer);
assert.ok(play(2,'TAUNT',500));
const taunt = voices.active.get(2).source;
assert.ok(taunt.node.gain.value < first.node.gain.value);
assert.ok(!play(4,'DEATH',900));
assert.ok(play(3,'HAMMER_HIT'));
assert.ok(!play(4,'TAUNT'));
assert.ok(play(4,'DAMAGE_CRITICAL'));
assert.ok(taunt.stopped);
assert.equal(voices.active.size, 3);
const interrupted = voices.active.get(4).source;
assert.ok(play(4,'DEATH'));
interrupted.onended();
assert.ok(interrupted.stopped && voices.active.get(4).source !== interrupted);
voices.setVolume(0);
assert.equal(voices.active.size, 0);
assert.ok(!play(5,'DEATH'));
voices.setVolume(0.5);
assert.equal(voices.master.gain.value, 0.5);
assert.ok(play(5,'SHIELD_BLOCK'));
assert.ok(play(5,'DAMAGE_LIGHT'));
voices.random = () => 0.9;
assert.ok(!play(6,'SHIELD_BLOCK'));
console.log('OK: HP thresholds, 3 flinches, guard, launch, dual contacts, KO, deduplication and voice scheduling.');
