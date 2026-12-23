import assert from 'node:assert/strict';
import { createArms } from '../arms.js';
import { drawBlaster } from '../blaster.js';
import { mallet } from '../gum.js';
import { cannon } from '../launcher.js';

const mesh = {vertex() {}, quad() {}};
const hands = [];
let vertices = 0;
const rig = createArms((key,capacity) => key==='arm' ? {
  vertex(x,y) { assert.ok(Number.isFinite(x+y)); vertices++; },
} : {
  quad(x,y,w,h,u,v,a,b,r) {
    assert.ok(Number.isFinite(x+y+r));
    hands.push({x,y});
  },
});
const state = new Float32Array(37);
const load = [0,0,0,0,0,58];
for(let deg=0;deg<360;deg+=5) {
  const angle = Math.PI*deg/180;
  const c = Math.cos(angle), s = Math.sin(angle);
  const facing = c<0 ? -1 : 1;
  const rope = {x:32*c,y:32*s};
  for(let age=0;age<=18;age+=.5) {
    state[2]=24*c;
    state[3]=18*s;
    state[11]=.1*Math.cos(age);
    state[12]=.12*Math.sin(age);
    load[4]=age;
    const hammer = mallet(mesh,0,0,angle,age,age,true,64);
    const gun = drawBlaster(mesh,0,0,angle,age,48);
    const launcher = cannon(mesh,0,0,angle,load,0);
    for(const [weapon,line,ko] of [
      [gun],[launcher],[hammer],[gun,rope],[launcher,rope],[hammer,rope],
      [[{x:29*c,y:29*s}]],[null],[null,null,true],
    ]) {
      hands.length=vertices=0;
      rig.draw(0,0,state,facing,age,weapon,line,ko);
      assert.equal(vertices,64);
      assert.equal(hands.length,2);
      const [support,primary]=hands;
      assert.ok(Math.hypot(primary.x-support.x,primary.y-support.y)>=10);
      if(weapon) assert.deepEqual(primary,weapon[0]);
      if(line) assert.ok(Math.abs(line.x*support.y-line.y*support.x)<1e-6);
      else if(weapon?.[1]) assert.deepEqual(support,weapon[1]);
    }
  }
}
console.log('OK: two independent arm strips, paired grips, shield, rope priority, recoil and KO');
