import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fixedClock } from '../clock.js';
import { initEngine } from '../sim.js';

const read = (name) => readFileSync('dist/' + name, 'base64');
const data = { wasm: read('engine.wasm'), map: { collision: read('collision.bin') } };
const { engine: e, state: s, shots, defense: d } = await initEngine(data);
const step = ({ move = 0, jump = 0, hook = 0, x = 1000, y = 0, fire = 0, guard = 1 } = {}) =>
  e.step(move, jump, hook, x, y, fire, guard);
function fresh() {
  e.drill(0);
  e.reset();
  for (let i=0; i<=500; i++) step({guard:0});
  e.reset();
  assert.equal(d[20],0);
}
assert.deepEqual([...d.slice(22)], [150,500]);
assert.equal(d[0], 40);
assert.equal(d[3], 150);
assert.equal(d[7], 20);
assert.ok(Math.abs((d[2] * 180) / Math.PI - 60) < 0.001);

for (const [x, y, expected] of [
  [1000, 0, 1],
  [0, 1000, -1],
  [-1000, 0, -1],
]) {
  fresh();
  e.drill(1);
  for (let i = 1; i <= 78; i++) {
    step({ x, y, hook: 1, fire: 1 });
    assert.equal(s[30], 1);
    assert.equal(s[6], 0);
    assert.ok(s[27] > 500);
    if (i === 6) {
      assert.equal(d[14], expected);
      assert.equal(shots[4], expected === 1 ? 3 : 4);
      if (expected === 1) assert.ok(Math.abs(Math.hypot(s[0] - d[15], s[1] - d[16]) - d[0]) < 0.001);
    }
    if (i === 7) assert.equal(shots[4], 0);
  }
  assert.equal(d[14], 2 * expected);
  assert.equal(d[11], expected === 1 ? 1 : 5);
  if (expected === 1) {
    for (const phase of [2, 3, -1]) {
      step();
      assert.equal(d[11], phase);
    }
  } else {
    for (let i = 0; i < 5; i++) step({ x, y });
    assert.ok(s[2] > 0, 'ordinary unblocked pull');
  }
}

// A last-tick turn counts. Impacts do not consume shield time.
fresh();
e.drill(1);
for (let i = 0; i < 5; i++) step({ x: -1000 });
step();
assert.equal(d[14], 1);
for (let i = 0; i < 144; i++) {
  step();
  assert.ok(d[14] > 0 && s[30]);
}
e.drill(0);
fresh();
for (let i = 0; i < 5; i++) step({ guard: 0, move: -1 });
assert.equal(s[2], -10);
step({ move: -1 });
assert.equal(s[2], -10);
for (let i = 0; i < 10; i++) step({ move: -1 });
assert.equal(s[2], -5);
step({move:-1,guard:0});
assert.equal(s[2],-7);

const other = await initEngine(data);
fresh();
for (let i = 0; i < 8; i++) {
  for (const sim of [e, other.engine]) sim.step(0, 0, 1, -707, -707, 0, 0);
}
assert.equal(s[6], 5);
step({ hook: 1, fire: 1 });
other.engine.step(0, 0, 0, 1000, 0, 0, 0);
assert.deepEqual(
  [...s.slice(0, 10)],
  [...other.state.slice(0, 10)],
  'same momentum as ordinary release',
);
assert.equal(s[6], 0);
step({ guard: 0, hook: 1 });
assert.notEqual(s[6], 0, 'hook independent from attack delay');

fresh();
other.engine.reset();
for (let i = 0; i < 18; i++) {
  const jump = +(i === 0 || i === 10);
  step({ move: 1, jump, guard: +(i > 2) });
  other.engine.step(1, jump, 0, 1000, 0, 0, 0);
  assert.deepEqual([...s.slice(0, 10)], [...other.state.slice(0, 10)], 'airborne momentum');
  if (i === 10) assert.ok(s[7] & 2);
}
fresh();
step({ jump: 1, hook: 1, fire: 1 });
assert.ok(s[7] & 1);
for (let i = 0; i < 8; i++) {
  step({ guard: 0, fire: 1 });
  assert.equal(s[31], 8 - i);
  assert.ok(s[27] > 500);
}
step({ guard: 0, fire: 1 });
assert.ok(s[27] > 500);
step({ guard: 0 });
step({ guard: 0, fire: 1 });
assert.equal(s[27], 0);
// Exact boundaries, including a held button and repeated respawns.
fresh();
for(let i=0;i<150;i++){
  step({hook:1,fire:1});
  assert.deepEqual([...d.slice(20,22)],[1,150-i]);
  assert.equal(s[6],0);
}
for(let i=0;i<500;i++){
  step({fire:1});
  assert.deepEqual([...d.slice(20,22)],[2,500-i]);
  assert.ok(s[27] > 500, "held click never fires after auto-lower");
}
for(let i=0;i<60;i++){step();assert.equal(d[20],0);}
step({guard:0});step();
assert.equal(s[30],1);
step({guard:0});
assert.deepEqual([...d.slice(20,22)],[2,500]);
for(let i=1;i<500;i++){
  if(i===123 || i===321) e.reset();
  step({guard:i%2});
  assert.deepEqual([...d.slice(20,22)],[2,500-i]);
}
step();assert.equal(d[20],0);
step({guard:0});step();assert.equal(d[20],1);
e.reset();assert.deepEqual([...d.slice(20,22)],[2,500]);
e.reset();assert.equal(s[31],8);
for(let i=1;i<500;i++)step({guard:0});
step();assert.equal(d[20],1,'fresh press on first available tick');

async function replay(hz) {
  const { engine: e, state: s, shots, defense: d } = await initEngine(data);
  e.drill(1);
  const samples = [];
  const c = fixedClock((time) => {
    e.step(0,0,0,time < 2000 ? 1000 : -1000,0,1,+(time < 13300 || time >= 13600));
    samples.push([...s, ...d, ...shots]);
  });
  c.reset(0);
  for (let i = 1; i <= hz * 14; i++) c.sample((i * 1000) / hz);
  assert.equal(samples.length, 700);
  return samples;
}
const expected = await replay(60);
for (const hz of [30, 75, 120, 144, 240]) assert.deepEqual(await replay(hz), expected);
console.log(
  'OK: shield, incoming shots and hooks, movement, jumps, input priority, delay, rotation, 30–240 Hz',
);
