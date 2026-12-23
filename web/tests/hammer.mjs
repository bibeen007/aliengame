import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fixedClock } from '../clock.js';
import { initEngine } from '../sim.js';

const wasm = readFileSync('dist/engine.wasm', 'base64');
const tiles = readFileSync('dist/collision.bin');
async function lane(mode, map = tiles) {
  const sim = await initEngine({ wasm, map: { collision: map.toString('base64') } });
  sim.engine.practice(mode);
  const step = ({ move = 0, jump = 0, hook = 0, x = 1000, y = 0, fire = 0, guard = 0, reel = 0 } = {}) =>
    sim.engine.step(move, jump, hook, x, y, fire, guard, reel);
  return { ...sim, step };
}

// The measured distance is the displacement after coming to rest, not the
// launch velocity. Target has normal 28-unit physics and no movement inputs.
for (const mode of [1, 2, 3, 4]) {
  const { step, hammer: m, shots } = await lane(mode);
  const start = m[12];
  step({ fire: 1 });
  for (let i = 0; i < 7; i++) {
    assert.equal(m[4], i);
    assert.equal(m[12], start);
    step({ x: -1000 }); // turning during the swing cannot redirect this hit
  }
  assert.equal(m[7], 0);
  assert.equal(m[10], +(mode === 3));
  assert.equal(m[22], mode === 3 ? 19 : 38);
  assert.equal(m[23], mode === 3 ? -5.5 : -11);
  assert.ok(m[12] - start > 0 && m[12] - start < 45);
  assert.ok(shots.every(v => v === 0));
  for (let i = 8; i < 80; i++) { step(); assert.equal(m[7], i - 7); }
  assert.ok(Math.abs(m[14]) <= 1 / 256); // Core velocity quantization.
  if (mode >= 3) {
    assert.equal(m[16], 1);
    assert.equal(m[19], 71);
    for (let i = 0; i < 71; i++) step();
    assert.equal(m[24], 2);
    assert.equal(m[19], 500);
  }
  const diameters = (m[12] - start) / 28;
  if (mode === 3) assert.ok(diameters < 15);
  else assert.ok(diameters >= 15 && diameters <= 25);
  console.log('Hammer lane', mode, m[12] - start, 'units');
}

{
  const { engine, step, hammer: m, defense: d } = await lane(1);
  step({ guard: 1, hook: 1, fire: 1 });
  assert.equal(m[2], 0);
  for (let i = 0; i < 8; i++) {
    step({ fire: 1 });
    assert.equal(m[2], 0);
  }
  step({ fire: 1 });
  assert.equal(m[2], 40);
  assert.equal(m[4], 0);
  assert.equal(d[21], 492);
  engine.equip(0);
  step();
  engine.equip(1);
  engine.reset();
  for (let i = 2; i < 40; i++) {
    step({ fire: 1 });
    assert.equal(m[2], 40 - i);
  }
  step({ fire: 1 });
  assert.equal(m[2], 40);
  for(let i=0;i<7;i++) step();
  assert.equal(m[7], 0);
}
{
  const { step, hammer: m } = await lane(1);
  step({ move: 1 });
  step({ move: 1, fire: 1, y: -200 });
  for(let i=0;i<7;i++) step({move:1});
  assert.ok(m[22] > 38 && m[23] < -11);
}
for (const x of [-1000, 0]) {
  const { step, hammer: m } = await lane(1);
  step({ fire: 1, x, y: -100 });
  assert.equal(m[2], 40, 'miss uses the cooldown');
  for(let i=0;i<18;i++) step();
  assert.equal(m[4],18);
  assert.equal(m[22], 0);
}
for (const x of [104, 108]) {
  const grid = Buffer.from(tiles);
  for (let y = 60; y < 73; y++) grid[270 * y + x] = 1;
  const { step, hammer: m } = await lane(1, grid);
  step({ fire: 1 });
  for(let i=0;i<7;i++) step();
  assert.equal(m[22], x === 104 ? 0 : 38);
  for (let i = 0; i < 65; i++) {
    assert.ok(x === 104 || m[12] + 14 < 108 * 32, 'cannot tunnel through a wall');
    step();
  }
}
for (const x of [-1000, 0, 500, 1000]) {
  const { step, state: s, hammer: m, defense: d } = await lane(5);
  const y = x === 500 ? -866 : x === 0 ? -1000 : 0;
  for (let i = 0; i < 50; i++) step({ guard: 1, x, y });
  assert.equal(m[11], 1);
  assert.equal(m[22], x >= 500 ? -19 : -38);
  assert.equal(d[21], 101);
  assert.equal(s[10], 5);
  step({ jump: 1, guard: 1 });
  assert.ok(s[7] & 2, 'air jump remains available without stun');
}
{
  const { step, state: s, hammer: m } = await lane(1);
  for (let i = 0; i < 8; i++) step({ hook: 1, x: 0, y: 1000 });
  const len = s[32];
  assert.ok(len > 0);
  step({ hook: 1, fire: 1, reel: 1 });
  assert.equal(s[32], len + 5);
  for(let i=0;i<7;i++) step({hook:1});
  assert.equal(m[7], 0);
  step({ guard: 1, hook: 1, fire: 1 });
  assert.equal(s[32], 0);
}

async function replay(hz) {
  const { step, state, hammer } = await lane(3);
  const samples = [];
  const clock = fixedClock(() => {
    step({ fire: 1 });
    samples.push([...state, ...hammer]);
  });
  clock.reset(0);
  for (let i = 1; i <= hz * 4; i++) clock.sample(1000 * i / hz);
  assert.equal(samples.length, 200);
  return samples;
}
const reference = await replay(60);
for (const hz of [30, 75, 120, 144, 240]) assert.deepEqual(await replay(hz), reference);
console.log('OK: hammer power, contacts, guard, momentum, rope, cooldown and 30–240 Hz replay.');


// Keep the calibration independent of the end wall of the Outpost lane.
const flat = Buffer.alloc(tiles.length);
flat[54 * 270 + 120] = 193;
flat.fill(1, 73 * 270, 74 * 270);
for (const mode of [1, 3]) {
  const { step, hammer: m } = await lane(mode, flat);
  for (let i = 0; i < 100; i++) step({ fire: +(i === 0) });
  assert.equal(m[27], mode === 1 ? 619 : 251);
}

const raw = execFileSync('dist/native', ['hammer']);
const expected = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
const actual = await initEngine({ wasm, map: { collision: tiles.toString('base64') } });
let cursor = 0;
for (let mode = 1; mode <= 5; mode++) {
  actual.engine.practice(mode);
  for (let i = 0; i < 200; i++) {
    actual.engine.step(0, 0, 0, 1000, 0, +(mode !== 5), +(mode === 5), 0);
    assert.deepEqual([...actual.hammer], [...expected.subarray(cursor, cursor + 28)]);
    cursor += 28;
  }
}
assert.equal(cursor, expected.length);
console.log('OK: 1000 native / WebAssembly hammer snapshots, unobstructed calibration.');

for (const cancel of ['shield','switch','reset']) {
  const { step, engine, hammer: m } = await lane(1);
  step({ fire: 1 });
  if (cancel === 'switch') engine.equip(0);
  if (cancel === 'reset') engine.reset();
  step({ guard: +(cancel === 'shield') });
  engine.equip(1);
  for(let i=0;i<10;i++) step();
  assert.equal(m[27], 0);
  assert.equal(m[2], 29);
}

// Sample the same vertices sent to Three.js. A miss must traverse an arc,
// emit the ribbon and settle at the current idle pose, even without a target.
const { mallet } = await import('../gum.js');
function pose(ms, angle, contact = false) {
  let vertices = 0, head;
  mallet({
    vertex() { vertices++; },
    quad(x, y, w, h) { head = { x, y, w, h, vertices }; },
  }, { quad() {} }, 0, 0, angle, 0, ms / 20, contact, 64);
  return head;
}
for (const a of [0, Math.PI, Math.PI/2, -Math.PI/2]) {
  const rest = pose(0, a), raised = pose(50, a), impact = pose(140, a);
  assert.ok(Math.hypot(raised.x - rest.x, raised.y - rest.y) > 42);
  assert.ok(pose(110, a).vertices > rest.vertices);
  assert.ok(impact.x * Math.cos(a) + impact.y * Math.sin(a) > 63);
  assert.ok(pose(165, a, true).w < 0.7 * pose(165, a).w);
  assert.deepEqual(pose(350, a), rest);
}

{
  const { engine, step, hammer: m } = await lane(0);
  engine.equip(1);
  for (let i = 0; i <= 80; i++) {
    step({ fire: 1 });
    assert.equal(m[4], i % 40);
    assert.equal(m[27], 0);
  }
}
console.log('OK: empty swings, ribbon, contact pose, recovery and rapid commands.');

// The camera's Y axis points down. Compare in the aim frame so a mirrored
// or diagonal strike must still lift through the exact gameplay contact.
for (const a of [0, Math.PI, -0.6, Math.PI + 0.6, 0.5, Math.PI - 0.5]) {
  const c = Math.cos(a), s = Math.sin(a);
  const local = (ms) => {
    const { x, y } = pose(ms, a, ms >= 140);
    return { along: c * x + s * y, down: Math.sign(c) * (c * y - s * x) };
  };
  const start = local(50);
  assert.ok(start.along < -48 && start.down > -10 && start.down < 0);
  assert.ok(local(120).along > 35 && local(120).down > 0);
  assert.ok(Math.abs(local(140).along - 64) < 1e-6 && Math.abs(local(140).down) < 1e-6);
  for (let ms = 115; ms <= 175; ms += 5)
    assert.ok(local(ms).down < local(ms - 5).down, 'upward through impact');
  assert.ok(local(200).down < -50 && local(200).along < 0);
}
console.log('OK: low backswing, ascending contact and high finish on both sides.');
