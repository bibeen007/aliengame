import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { initEngine } from '../sim.js';

const read = (name) => readFileSync('dist/' + name).toString('base64');
const {
  engine: e,
  state: s,
  shots,
} = await initEngine({ wasm: read('engine.wasm'), map: { collision: read('collision.bin') } });
assert.equal(e.init(0), 0);
assert.deepEqual([...s.slice(0, 2)], [2096, 912]);
e.step(0, 1, 0, 1000, 0, 0);
assert.equal(s[7] & 1, 1);
e.step(0, 0, 0, 1000, 0, 0);
e.step(0, 1, 0, 1000, 0, 0);
assert.equal(s[7] & 2, 2);
e.step(0, 0, 0, 1000, 0, 0);
e.step(0, 1, 0, 1000, 0, 0);
assert.equal(s[7] & 2, 0);
e.reset();
for (let i = 0; i < 8; i++) e.step(0, 0, 1, -707, -707, 0);
assert.equal(s[6], 5);
assert.equal(s[1], 913, 'no automatic winch');
for (let i = 0; i < 8; i++) e.step(0, 0, 1, -707, -707, 0, 0, -1);
assert.ok(s[1] < 900, 'manual winch');
e.step(0, 0, 0, -707, -707, 0);
assert.equal(s[6], 0);
e.reset();
let rejected = false;
for (let i = 0; i < 8; i++) {
  e.step(0, 0, 1, 960, 280, 0);
  rejected ||= !!(s[7] & 16);
}
assert.ok(rejected, 'orange no-hook tile rejected');
e.reset();
let hit = false;
for (let i = 0; i < 10; i++) {
  e.step(0, 0, 0, -707, -707, i === 0 ? 1 : 0);
  hit ||= shots[4] === 2;
}
assert.ok(hit, 'practice shot reached solid terrain');
e.reset();
for (let i = 0; i < 176; i++) e.step(0, 0, 0, 1000, 0, 0);
assert.equal(s[10], 13, 'bubble');
assert.equal(s[9], 1);

const commands = [],
  outputs = [];
for (let run = 0; run < 16; run++) {
  e.reset();
  commands.push([2, 0, 0, 0, 0, 0, 0]);
  outputs.push([...s.slice(0, 10), s[32], s[33]]);
  for (let t = 0; t < 200; t++) {
    const angle = (run * Math.PI) / 8 + Math.floor(t / 30);
    const input = [
      ((Math.floor(t / 43) + run) % 3) - 1,
      +[5, 16].includes(t % 65),
      +(t % 30 < 19),
      Math.round(1000 * Math.cos(angle)),
      Math.round(1000 * Math.sin(angle)),
      +(t % 13 === 0),
    ];
    const reel = ((Math.floor(t / 7) + run) % 3) - 1;
    e.step(...input, 0, reel);
    assert.ok(s.every(Number.isFinite));
    commands.push([...input, reel]);
    outputs.push([...s.slice(0, 10), s[32], s[33]]);
  }
}
const native = execFileSync('dist/native', {
  input: commands.map((v) => v.join(' ')).join('\n') + '\n',
});
const ref = new Float32Array(native.buffer, native.byteOffset, native.length / 4);
assert.equal(ref.length, outputs.length * 34);
outputs.forEach((v, i) =>
  assert.deepEqual(
    v,
    [...ref.slice(i * 34, i * 34 + 10), ref[i * 34 + 32], ref[i * 34 + 33]],
    'native mismatch at command ' + i,
  ),
);
console.log(
  'OK: jump, double jump, no triple jump, hook, release, rejection, shot, gum, 3200 exact C++ / WASM states.',
);
