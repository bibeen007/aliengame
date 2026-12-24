import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fixedClock } from '../clock.js';
import { initEngine } from '../sim.js';

const wasm = readFileSync('dist/engine.wasm', 'base64');
const tiles = readFileSync('dist/collision.bin');
async function lane(mode, map = tiles) {
  const sim = await initEngine({ wasm, map: { collision: map.toString('base64') } });
  sim.engine.practice(mode);
  sim.engine.equip(0);
  const step = ({ move = 0, jump = 0, hook = 0, x = 1000, y = 0, fire = 0, guard = 0, reel = 0 } = {}) =>
    sim.engine.step(move, jump, hook, x, y, fire, guard, reel);
  return { ...sim, step };
}

const fire = { fire: 1 };
for (const mode of [1, 2, 3, 4]) {
  const { step, blaster: b, shots, hammer: m, state } = await lane(mode);
  const rival = mode === 1 || mode === 4;
  step(fire);
  assert.deepEqual([...b.slice(0, 5)], [7, 8, 18, 0, 100]);
  assert.equal(shots[4], mode === 3 ? 3 : 1);
  assert.equal(shots[2] - state[0], mode === 3 ? 44 : b[5]);
  step(fire);
  assert.equal(shots[4], rival ? 4 : mode === 3 ? 0 : 1);
  assert.equal(b[4], rival ? 80 : 100);
  assert.ok(Math.abs(m[14] - (rival ? 1.6 : 0)) < 0.001);
  for (let i = 0; i < 80; i++) step(fire);
  assert.equal(b[0], 7);
  assert.equal(b[4], rival ? 80 : 100);
  if (mode >= 3) assert.deepEqual([...m.slice(16, 20)], [1, mode === 3 ? -1 : 1, 0, 69]);
}

{
  const { step, blaster: b, engine, state } = await lane(1);
  step(fire);
  for (let i = 1; i <= 16; i++) step();
  step(fire);
  assert.equal(b[2], 1);
  for (let i = 0; i < 40; i++) step(fire);
  assert.equal(b[0], 7, 'late rejected press is never buffered');
  step();
  for (let i = 1; i < 8; i++) {
    step(fire);
    assert.equal(state[27], 0);
    for (let n = 1; n < 18; n++) step();
    assert.equal(b[4], Math.max(0, 100 - 20 * (i + 1)));
  }
  step(fire);
  assert.equal(b[3], 1);
  assert.equal(b[0], 0);
  engine.reset();
  engine.equip(1);
  step();
  engine.equip(0);
  for (let i = 0; i < 600; i++) step();
  assert.equal(b[0], 0);
  engine.practice(0);
  engine.trainingRefill();
  assert.equal(b[0], 0);
  engine.drill(1);
  engine.trainingRefill();
  engine.trainingRefill();
  assert.equal(b[0], 8);
}

{
  const { step, blaster: b, engine } = await lane(1);
  step({ guard: 1, fire: 1 });
  for (let i = 0; i < 8; i++) step({ fire: +(i % 2 === 0) });
  assert.equal(b[0], 8);
  step(fire);
  assert.equal(b[0], 7);
  engine.reset();
  for (let i = 0; i < 16; i++) step();
  step(fire);
  assert.equal(b[0], 7);
}

// A wall in the gap to the muzzle wins over the partner and its membrane.
{
  const map = Buffer.from(tiles);
  map[72 * 270 + 104] = 1;
  const { step, shots, state, blaster } = await lane(3, map);
  step(fire);
  assert.equal(shots[4], 2);
  assert.equal(shots[2] - state[0], 16 - blaster[6]);
  step();
  assert.equal(shots[4], 0);
  assert.equal(blaster[4], 100);
}

// Open space. The pellet remains on the original ray while the shooter falls.
{
  const map = Buffer.alloc(tiles.length);
  map[27 * 270 + 65] = tiles[28 * 270 + 65];
  const { step, state, shots, blaster } = await lane(0, map);
  const [x, y] = state;
  for (let i = 0; i <= 36; i++) {
    step({ x: 3, y: -4, fire: +(i === 0), move: -1 });
    const d = blaster[5] + 40 * i;
    assert.equal(shots[4], 1);
    assert.ok(Math.abs(shots[2] - x - 0.6 * d) < 0.001);
    assert.ok(Math.abs(shots[3] - y + 0.8 * d) < 0.001);
  }
  step();
  assert.equal(shots[4], 0);
}

for (const mode of [0, 5]) {
  const firing = await lane(mode), control = await lane(mode);
  for (let i = 0; i < 110; i++) {
    const input = mode ? {} : { x: -707, y: -707, hook: +(i < 60),
      reel: i < 20 ? -1 : 1, move: +(i > 25), jump: +(i === 65 || i === 87) };
    firing.step({ ...input, fire: +[9, 30, 52, 72, 92].includes(i) });
    control.step(input);
    for (const range of [[0, 10], [29, 34]])
      assert.deepEqual(firing.state.slice(...range), control.state.slice(...range));
    if (i === 52 && mode) assert.ok(firing.state[2] < -20);
  }
  assert.equal(firing.blaster[0], 3);
}

async function replay(hz) {
  const { step, blaster, shots, hammer } = await lane(1);
  const frames = [];
  const clock = fixedClock(time => {
    step({ fire: +(time % 360 === 20) });
    frames.push([...blaster, ...shots, ...hammer]);
  });
  clock.reset(0);
  for (let i = 1; i <= 3 * hz; i++) clock.sample(i * 1000 / hz);
  return frames;
}
const reference = await replay(60);
for (const hz of [30, 75, 120, 144, 240]) assert.deepEqual(await replay(hz), reference);
console.log('OK: Gum Blaster, click edges, ammo, defense, sweeps, flight, team, impulse, rope and 30–240 Hz.');
