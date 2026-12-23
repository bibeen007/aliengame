import assert from 'node:assert/strict';
import { createHands, posture, swingTurn } from '../hands.js';
import { drawBlaster } from '../blaster.js';
import { mallet } from '../gum.js';
import { cannon } from '../launcher.js';

const mesh = {vertex() {}, quad() {}};
const hands = [];
const rig = createHands((key, capacity) => {
  assert.equal(key,'hands');
  assert.equal(capacity,4);
  return {quad(x,y,w,h) {
    assert.ok(Number.isFinite(x+y));
    assert.equal(w,9);
    assert.equal(h,9);
    hands.push({x,y});
  }};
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
      hands.length=0;
      rig.draw(0,0,state,facing,age,weapon,line,ko);
      assert.equal(hands.length,2);
      const [support,primary]=hands;
      assert.ok(Math.hypot(primary.x-support.x,primary.y-support.y)>=10);
      if(weapon) assert.deepEqual(primary,weapon[0]);
      if(line) assert.ok(Math.abs(line.x*support.y-line.y*support.x)<1e-6);
      else if(weapon !== hammer || age >= 17.5) {
        assert.ok(support.x*primary.x <= 0, 'opposite resting anchors');
        assert.ok(Math.abs(support.x) >= 19 && Math.abs(support.x) < 27);
      }
    }
  }
}
console.log('OK: two fixed-size floating hands, independent anchors, shield, rope priority, recoil and KO');

for (const side of [-1, 1]) {
  for (const [age, degrees] of [[0,0],[2.5,-12],[7,15],[8.6,18],[17.5,0],[40,0]]) {
    const pose = new Float32Array(37);
    posture(pose,side,age,side,false);
    assert.ok(Math.abs(pose[12]*180/Math.PI - side*degrees)<.001);
    pose[12]=0;
    assert.ok(pose.every(x=>x===0),'only tilt changes');
  }
  const pose = new Float32Array(37);
  pose[30]=1;
  posture(pose,side,Infinity,side,false);
  assert.ok(side*pose[12]>0);
  pose.fill(0);
  pose[16]=side*2;
  posture(pose,side,Infinity,side,false);
  assert.ok(side*pose[12]<0);
}
for (let t=0;t<18;t+=.05) assert.ok(Math.abs(swingTurn(t))<=Math.PI/10+.0001);
console.log('OK: mirrored wind-up, impact, overshoot, recovery, braking and guard');
