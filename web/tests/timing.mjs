import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fixedClock } from '../clock.js';
import { projection, wheelZoom } from '../camera.js';
import { initEngine } from '../sim.js';

const read = (name) => readFileSync('dist/' + name, 'base64');
const data = { wasm: read('engine.wasm'), map: { collision: read('collision.bin') } };
const { engine, state } = await initEngine(data);
for (const [width, height] of [
  [390, 844],
  [1280, 720],
  [1920, 1080],
  [2560, 1440],
  [3840, 2160],
  [3440, 1440],
]) {
  for (const z of [0.65, 1, 1.8]) {
    const rect = { left: 23, top: 45, width, height };
    const lens = projection(rect, z);
    assert.ok(Math.abs(lens.w / lens.h - width / height) < 1e-10);
    assert.ok(Math.abs(lens.w - projection(rect, 1).w / z) < 1e-9, 'width scales uniformly');
    for (const [x, y] of [
      [55, -90],
      [-40, 60],
      [90, 80],
      [-26, -50],
    ]) {
      const angle = lens.aim(23 + width * (0.5 + x / lens.w), 45 + height * (0.5 + y / lens.h));
      assert.ok(Math.abs(angle - Math.atan2(y, x)) < 1e-10);
    }
  }
}
assert.equal(wheelZoom(1, -32, 0), wheelZoom(1, -1, 1));
assert.equal(wheelZoom(1, -240, 0), wheelZoom(1, -1, 2));
assert.equal(wheelZoom(1.7, -120, 0), 1.8);
assert.equal(wheelZoom(0.75, 120, 0), 0.65);

for (const mode of [0, 1]) {
  engine.reset();
  engine.pendulum(mode);
  for (let i = 0; i < 8; i++) engine.step(0, 0, 1, -707, -707, 0);
  assert.deepEqual([...state.slice(4, 7)], [1951, 767, 5]);
  if (!mode) assert.deepEqual([...state.slice(0, 4)], [2068, 879, -7.875, -9.69140625]);
  let slack = false;
  for (let i = 0; i < 40; i++) {
    engine.step(0, 0, 1, -707, -707, 0, 0, 1);
    slack ||= state[29] > 0;
  }
  assert.equal(slack, !!mode);
  engine.step(0, 0, 0, -707, -707, 0);
  assert.equal(state[29], 0);
}

// Same timestamped actions between frames, including a press shorter than 20 ms.
function replay(hz) {
  engine.reset();
  let move = 0,
    hook = 0,
    jump = 0;
  const samples = [];
  const clock = fixedClock(() => {
    engine.step(move, jump, hook, -707, -707, 0, 0, samples.length % 40 < 18 ? -1 : 1);
    samples.push(Array.from(state));
  });
  clock.reset(0);
  const events = [
    [13, () => (hook = 1)],
    [537, () => (hook = 0)],
    [612, () => (move = 1)],
    [819, () => (jump = 1)],
    [831, () => (jump = 0)],
    [1111, () => (move = -1)],
    [2013, () => (hook = 1)],
    [2521, () => (hook = 0)],
    [3001, () => (move = 0)],
  ];
  for (let f = 1; f <= 4 * hz; f++) {
    const now = (f * 1000) / hz;
    while (events.length && events[0][0] <= now) {
      const [at, change] = events.shift();
      clock.sample(at);
      change();
    }
    clock.sample(now);
  }
  assert.equal(samples.length, 200);
  return samples;
}
const expected = replay(60);
for (const hz of [30, 50, 75, 90, 120, 144, 165, 240]) assert.deepEqual(replay(hz), expected);
let steps = 0;
const clock = fixedClock(() => steps++);
clock.reset(0);
clock.sample(500);
assert.equal(steps, 12);
clock.sample(500);
clock.sample(500);
assert.equal(steps, 25);
clock.reset(60000);
clock.sample(60019);
assert.equal(steps, 25);
console.log('OK: camera, rope, pause and catch-up, identical 50 Hz states at 30–240 Hz.');
const players = await Promise.all(Array.from({ length: 6 }, () => initEngine(data)));
const start = performance.now();
for (let i = 0; i < 5000; i++) {
  for (const [id, sim] of players.entries())
    sim.engine.step(
      i % 90 < 45 ? 1 : -1,
      +(i % 75 === 0),
      +(i % 60 < 39),
      id % 2 ? 707 : -707,
      -707,
      +(i % 10 === 0),
    );
}
console.log(
  '6 isolated WASM simulations × 5000 ticks (no network or graphics):',
  (performance.now() - start).toFixed(1),
  'ms',
);
