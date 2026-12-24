import {wrappingCases} from './wrap-cases.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initEngine } from '../sim.js';

const wasm = readFileSync('dist/engine.wasm', 'base64');
const map = () => {
  const grid = Buffer.alloc(270 * 120);
  for (let y = 20; y <= 42; y++) {
    for (let x = 39; x <= 61; x++) {
      if (y === 20 || y === 42 || x === 39 || x === 61) grid[y * 270 + x] = 1;
    }
  }
  grid[30 * 270 + 50] = 193; // red spawn
  return grid;
};
const room = (grid = map()) => initEngine({ wasm, map: { collision: grid.toString('base64') } });
const speed = (s) => Math.hypot(s[2], s[3]);
const distance = (s) => Math.hypot(s[0] - s[4], s[1] - s[5]);
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, actual + ' vs ' + expected);

for (const [x, y, hx, hy] of [
  [0, -1000, 1616, 671],
  [0, 1000, 1616, 1344], // final partial flight step
  [-1000, 0, 1279, 976],
  [1000, 0, 1952, 976],
]) {
  const { engine: e, state: s } = await room();
  for (let i = 0; i < 5; i++) {
    const initial = Math.hypot(s[0] - hx, s[1] - hy);
    e.step(0, 0, 1, x, y, 0, 0, -1);
    if (s[6] === 5) {
      near(s[32], initial);
      break;
    }
    assert.equal(s[32], 0);
  }
  assert.deepEqual([...s.slice(4, 7)], [hx, hy, 5]);
  const len = s[32];
  for (let i = 0; i < 10; i++) e.step(0, 0, 1, -x, -y, 0, 0, 0);
  assert.deepEqual([...s.slice(4, 7)], [hx, hy, 5]);
  assert.equal(s[32], len);
}

{
  const { engine: e, state: s } = await room(readFileSync('dist/collision.bin'));
  e.step(0, 0, 1, 0, 1000, 0, 0, 0); // floor inside the 42-unit launch offset
  assert.deepEqual([...s.slice(4, 7)], [2096, 928, 5]);
  assert.equal(s[32], 32);
  e.reset();
  for (let i = 0; i < 8; i++) e.step(0, 0, 1, -707, -707, 0, 0, 0);
  assert.deepEqual([...s.slice(0, 4)], [2096, 913, 0, 0], 'no automatic pull');
}

{
  const { engine: e, state: s } = await room();
  const wind = (input) => e.step(0, 0, 1, 0, -1000, 0, 0, input);
  for (let i = 0; i < 95; i++) {
    const y = s[1];
    wind(-1);
    assert.ok(Math.abs(s[1] - y) <= 4);
  }
  assert.equal(s[32], 32);
  assert.equal(s[1], 703);
  wind(1);
  assert.equal(s[32], 37);
  assert.equal(s[3], 0.5, 'gravity only');
  assert.ok(s[29] > 0);
  for (let i = 0; i < 90; i++) wind(1);
  assert.equal(s[32], 380);
  for (let i = 0; i < 4; i++) {
    for (let n = 0; n < 12; n++) wind(-1);
    assert.equal(s[6], 5, 'can reattach');
    const vy = s[3];
    e.step(0, 0, 0, 0, -1000, 0, 0, -1);
    assert.equal(s[32], 0);
    near(s[3], vy + 0.5);
  }
}

async function swing() {
  const sim = await room();
  for (let i = 0; i < 21; i++) sim.engine.step(1, 0, 1, 0, -1000, 0, 0, 0);
  assert.ok(speed(sim.state) > 10);
  return sim;
}
{
  const { engine: e, state: s } = await swing();
  const [vx, vy] = s.slice(2, 4);
  e.step(1, 0, 0, 0, -1000, 0, 0, 0);
  near(s[2], vx);
  near(s[3], vy + 0.5);
  const guarded = await swing();
  guarded.engine.step(1, 0, 1, 0, -1000, 1, 1, -1);
  assert.deepEqual(guarded.state.slice(0, 10), s.slice(0, 10));
  assert.equal(guarded.state[30], 1);
  assert.equal(guarded.state[32], 0);
}
{
  const { engine: e, state: s } = await swing();
  const len = s[32];
  let left = false;
  for (let i = 1; i <= 800; i++) {
    e.step(i <= 2 ? 1 : 0, 0, 1, 0, -1000, 0, 0, i <= 10 ? -1 : i <= 20 ? 1 : 0);
    if (i === 10) near(s[32], len - 40);
    if (i >= 20) near(s[32], len + 10);
    assert.ok(distance(s) <= s[32] + 0.71);
    assert.ok(speed(s) <= 36.01);
    if (s[0] < s[4] - 150) left = true;
  }
  assert.ok(left, 'crosses to the other side of the pendulum');
}

{
  const grid = map();
  grid[25 * 270 + 52] = 1;
  const { engine: e, state: s } = await room(grid);
  for (let i = 0; i < 14; i++) e.step(1, 0, 1, 0, -1000, 0, 0, 0);
  assert.equal(s[6], 5, 'intervening tile keeps the cable attached');
  assert.ok(s[32] > 300);
}

{
  const grid = map();
  for (let x = 46; x < 49; x++) grid[26 * 270 + x] = 1;
  const { engine: e, state: s } = await room(grid);
  for (let i = 0; i < 3000; i++) {
    const a = Math.floor(i / 53) * 2.4;
    e.step(i % 160 < 80 ? 1 : -1, +(i % 43 === 0), +(i % 53 !== 0),
      Math.round(1000 * Math.cos(a)), Math.round(1000 * Math.sin(a)), 0, 0, i % 53 < 40 ? -1 : 1);
    assert.ok(s.every(Number.isFinite));
    assert.ok(s[0] >= 1294 && s[0] < 1938 && s[1] >= 686 && s[1] < 1330);
    for (const x of [s[0] - 14, s[0] + 14])
      for (const y of [s[1] - 14, s[1] + 14])
        assert.notEqual(grid[Math.floor(y / 32) * 270 + Math.floor(x / 32)], 1);
  }
}
console.log('OK: rope contacts, lengths, pendulum, reel, release, chaining, shield, obstacles and swept box.');

console.log(await wrappingCases(Buffer.from(wasm,'base64'),new Uint8Array(readFileSync('dist/collision.bin'))));

// Repeated seam hits, close corners, blocked winching and direction reversals.
{
  const {engine:e,state:s,ropePath} = await room(readFileSync('dist/collision.bin'));
  let wrapped=0;
  for(let i=0;i<60000;i++) {
    if(i%1000===0) {
      e.center(+(i%2000!==0));
      e.reset();
    }
    const angle=Math.floor(i/64)*2.4;
    const before=s[32], hook=+(i%64!==0), reel=i%70<33?-1:i%70>47?1:0;
    e.step(i%200<100?1:-1, +(i%43===0), hook,
      Math.round(1000*Math.cos(angle)), Math.round(1000*Math.sin(angle)),0,0,reel);
    if(before && hook) {
      assert.equal(s[6],5);
      if(!reel) assert.equal(s[32],before);
    }
    if(!s[32]) continue;
    const path=ropePath(s[0],s[1]), n=path[0];
    assert.ok(n>0 && n<=17);
    if(n>1) {
      wrapped++;
      assert.ok(path[1]+Math.hypot(path[2*n]-s[0],path[2*n+1]-s[1])<=s[32]+.72);
    }
  }
  assert.ok(wrapped>1000);
  console.log('OK: 60000 steps including',wrapped,'wrapped steps');
}
