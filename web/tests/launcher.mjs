import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { initEngine } from '../sim.js';
import { fixedClock } from '../clock.js';
import { Reactions } from '../reactions.js';

const wasm = readFileSync('dist/engine.wasm', 'base64');
const tiles = readFileSync('dist/collision.bin');
async function lane(mode = 1, map = tiles) {
  const sim = await initEngine({ wasm, map: { collision: map.toString('base64') } });
  sim.engine.practice(mode);
  sim.engine.equip(2);
  const step = (fire = 0, x = 1000, y = 0, guard = 0, hook = 0, jump = 0, move = 0, reel = 0) =>
    sim.engine.step(move, jump, hook, x, y, fire, guard, reel);
  return { ...sim, step, advance(n) { while (n-- > 0) step(); } };
}
const near = (a,b,eps=.001) => assert.ok(Math.abs(a-b)<eps, a+' != '+b);

// Direct contact, shield arc, one damage pass and no feedback on replay.
for (const mode of [1,3,4]) {
  const sim = await lane(mode);
  const { state, hammer, bubbles, launcher, blaster, step } = sim;
  const events = [];
  const actors = new Reactions((id, category) => events.push([id,category]));
  actors.reset(sim);
  for (let i=0; i<2; i++) {
    step(1);
    actors.confirm(sim, false);
    actors.confirm(sim, false);
    if (i === 0) {
      assert.equal(bubbles[0], mode === 3 ? 4 : 1);
      assert.equal(state[2],0);
    }
  }
  assert.equal(launcher[0],2);
  if (mode === 3) {
    assert.deepEqual(events, [[1,'SHIELD_BLOCK']]);
    assert.equal(blaster[4],100);
    assert.equal(hammer[14],0);
    assert.equal(hammer[19],149);
  } else {
    assert.equal(blaster[4],70);
    assert.equal(bubbles[10],30);
    assert.ok(state[2] < 0 && hammer[14] > 27 && hammer[14] < 38);
    assert.deepEqual(events, [[0,'BLAST'],[1,'BLAST']]);
    assert.equal(actors.partner.action.face, 'PANIC');
  }
  for (let i=0; i<61; ++i) step(1);
  assert.equal(launcher[0],2);
  assert.equal(blaster[4],mode === 3 ? 100 : 70);
}

// Independent magazines, rejected edges, fire lock and practice-only refills.
{
  const { step, launcher: l, blaster, advance, engine } = await lane(0);
  step(1,0,1,1);
  for(let i=0;i<8;i++) step(+(i%2===0));
  assert.equal(l[0],3);
  step(1,0,1);
  assert.equal(l[0],2);
  advance(48);
  step(1);
  advance(5);
  assert.equal(l[0],2);
  step(1,0,1);
  assert.equal(l[0],1);
  advance(49);
  step(1,0,1);
  assert.equal(l[0],0);
  engine.reset();
  engine.trainingRefill();
  advance(500);
  step(1);
  assert.equal(l[3],1);
  assert.equal(l[0],0);
  engine.practice(1);
  engine.equip(2);
  engine.trainingRefill();
  engine.trainingRefill();
  assert.equal(l[0],3);
  assert.equal(blaster[0],8);
  step();
  step(1);
  engine.equip(0);
  step();
  step(1);
  assert.equal(blaster[0],7);
  engine.equip(2);
  step();
  step(1);
  assert.equal(l[0],2);
}

// A wall before the muzzle blocks both the projectile and the blast.
// Non-hookable tiles also stick. The physical map alone controls these tests.
for (const tile of [1,3]) {
  const map = Buffer.from(tiles);
  map[72*270 + 104] = tile;
  const { step, bubbles: b, advance, state, blaster, hammer } = await lane(1,map);
  step(1);
  assert.equal(b[0],2);
  assert.equal(b[3]-state[0],8);
  assert.equal(b[5],-1);
  advance(99);
  assert.equal(b[7],99);
  assert.equal(b[0],2);
  step();
  assert.equal(b[0],3);
  assert.equal(b[9],0);
  assert.equal(hammer[14],0);
  assert.equal(blaster[4],100);
  assert.ok(state[2]<-25);
  step();
  assert.equal(b[0],0);
}

// Same placement, both sides of guard, expiration and a teammate.
async function floorHit(mode, offset=0, wait=0) {
  const sim = await lane(mode);
  sim.advance(wait);
  sim.step(1,offset,7);
  assert.equal(sim.bubbles[0],2);
  assert.equal(sim.bubbles[6],-1);
  const center = sim.bubbles.slice(3,5);
  sim.advance(99);
  assert.deepEqual(sim.bubbles.slice(3,5),center);
  sim.step();
  assert.equal(sim.bubbles[0],3);
  return sim;
}
const far = await floorHit(1), close = await floorHit(1,42);
const ally = await floorHit(2,42), front = await floorHit(3), rear = await floorHit(4);
const expired = await floorHit(3,0,51);
assert.ok(far.bubbles[10] > 0 && far.bubbles[10] < close.bubbles[10] && close.bubbles[10] < 30);
assert.ok(far.bubbles[9] < close.bubbles[9]);
assert.equal(ally.blaster[4],100);
near(ally.bubbles[9],close.bubbles[9]);
near(front.bubbles[9]*2, rear.bubbles[9]);
assert.equal(front.bubbles[10],0);
assert.equal(rear.bubbles[10],far.bubbles[10]);
assert.equal(expired.bubbles[10],rear.bubbles[10]);
assert.ok(far.state[3] <= -27);
far.step();
assert.ok(far.state[1] < 2300);
const protectedSelf = await lane();
protectedSelf.step(1,0,1);
protectedSelf.advance(99);
protectedSelf.step(0,0,1,1);
near(protectedSelf.state[3],-14);
assert.equal(protectedSelf.bubbles[11],1);

// Confirm analytic arc while airborne, no velocity inheritance or recoil.
const empty = Buffer.alloc(tiles.length);
empty[80*270+28] = tiles[28*270+65];
{
  const sim = await lane(0, empty), control = await lane(0,empty);
  const { bubbles: b, state: s, launcher: l } = sim;
  const [x,y] = s;
  for (let i=0; i<=60; ++i) {
    for(const a of [sim,control]) a.step(+(i===0 && a===sim),3,-4,0,0,+(i===10),1);
    assert.deepEqual(s.slice(0,10),control.state.slice(0,10));
    near(b[3],x+.6*(l[5]+920*i/50),.02);
    near(b[4],y-.8*(l[5]+920*i/50)+625*(i/50)**2,.02);
  }
}
{
  const { step, advance, bubbles: b } = await lane(0,empty);
  // The bounded map keeps a falling player in range of the simulation.
  step(1,0,-1);
  advance(149);
  assert.equal(b[0],1);
  step();
  assert.equal(b[0],3);
  step();
  assert.equal(b[0],0);
}
{
  const a = await lane(0), control = await lane(0);
  for(let t=0;t<37;t++){
    for(const sim of [a,control]) sim.step(+(sim===a && t===8),-1,-1,0,1,0,1,t<20?-1:1);
    assert.deepEqual(a.state.slice(0,10),control.state.slice(0,10));
    assert.equal(a.state[32],control.state[32]);
  }
  assert.equal(a.launcher[0],2);
  assert.equal(a.bubbles[0],2);
}

async function replay(hz) {
  const sim = await lane(1);
  const frames = [];
  const clock = fixedClock(ms=>{
    sim.step(+[20,1020,2020].includes(ms),ms===20 ? 42 : 0,7);
    frames.push([...sim.launcher, ...sim.bubbles, ...sim.state.slice(0,4), sim.blaster[4]]);
  });
  clock.reset(0);
  for(let i=1;i<=hz*5;i++) clock.sample(i*1000/hz);
  return frames;
}
const reference = await replay(60);
for (const hz of [30,75,120,144,240]) assert.deepEqual(await replay(hz),reference);
const native = execFileSync('dist/native',['bubble']);
assert.deepEqual([...new Float32Array(native.buffer,native.byteOffset,native.length/4)],reference.flat());
console.log('OK: Bubble Launcher, 250 native/WASM steps, 30–240 Hz, fuse, shield, rope, blast, wall, ammo and ally.');
