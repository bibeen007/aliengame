import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {initEngine} from '../sim.js';
import {fixedClock} from '../clock.js';

const wasm = readFileSync('dist/engine.wasm','base64');
const collision = readFileSync('dist/collision.bin','base64');
const start = () => initEngine({wasm,map:{collision}});

async function replay(hz) {
  const {engine:e,supplies:r,blaster:b} = await start();
  e.center(1);
  e.reset();
  e.drill(1);
  let ticks = 0;
  const frames = [];
  const clock = fixedClock(() => {
    if (ticks === 10) e.drill(0);
    e.step(ticks >= 10 && ticks < 37 ? -1 : 0,0,0,100,0,+(ticks === 1),0,0);
    if (ticks === 8) assert.equal(r[0],80);
    if (ticks === 22) assert.deepEqual([...r.slice(7,11)],[750,750,0,20]);
    if (ticks === 54) {
      assert.equal(b[0],8);
      assert.ok(r[23] > 0);
      e.reset();
    }
    if (ticks === 771) assert.equal(r[7],1);
    if (ticks === 772) assert.equal(r[7],0);
    frames.push([...r,b[0]]);
    ticks++;
  });
  clock.reset(0);
  for (let i=1;i<=16*hz;i++) clock.sample(i*1000/hz);
  assert.equal(ticks,800);
  return frames;
}
const reference = await replay(60);
for (const hz of [30,144,240]) assert.deepEqual(await replay(hz),reference);

const {engine:e,supplies:r,blaster:b,launcher:l} = await start();
const run = n => {while(n--) e.step(0,0,0,100,0,0,0,0);};
e.center(1);
e.reset();
for(const weapon of [0,2]) {
  e.equip(weapon);
  e.step(0,0,0,100,0,1,0,0);
  run(160);
}
assert.deepEqual([b[0],l[0]],[7,2]);
for(let n=1;n<=5;n++) {
  e.drill(1);
  run(10);
  e.drill(0);
  assert.equal(r[0],100-20*n);
  if(n<5) run(80);
}
assert.ok(r[2] > 190 && r[2] <= 200);
e.reset();
run(r[2]-1);
assert.deepEqual([r[0],b[0],l[0]],[0,7,2]);
run(1);
assert.deepEqual([r[0],b[0],l[0]],[100,8,3]);
console.log('OK: supply timers 30–240 Hz, actual gains, no passive refill, KO and full respawn');
