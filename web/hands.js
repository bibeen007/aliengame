// Coordinates relative to the core, with +Y down. The weapon supplies its
// grips after recoil and flex. The rope can claim only the support hand.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function grips(angle, rear, front, lift, supportLift, bend = () => 0) {
  const c = Math.cos(angle), s = Math.sin(angle);
  // The portrait sits above the core. Bring the grip out past the brow
  // when raised, but keep both fists below the reservoir when level.
  const rise = Math.max(0, -s);
  const a = Math.max(rear, 20 + 10 * rise);
  const b = Math.max(front, a + 10.5);
  function at(d, offset) {
    const h = offset + bend(d);
    return { x: c*d-s*h, y: s*d+c*h };
  }
  return [at(a, lift), at(b, supportLift)];
}

// Keep the body turn on the same 20 ms clock as the painted hammer arc.
// Positive angles turn clockwise on the web canvas.
function smooth(t) {
  const u = clamp(t, 0, 1);
  return u*u*(3-2*u);
}

export function swingTurn(age) {
  if (age < 0 || age >= 17.5) return 0;
  const degrees = -12*smooth(age/2.5) + 27*smooth((age-2.5)/4.5)
    + 3*smooth((age-7)/1.6) - 18*smooth((age-8.6)/8.9);
  return degrees*Math.PI/180;
}

// Only mutate the disposable portrait copy returned by Reactions.sample.
export function posture(pose, facing, age, aimX, ko) {
  if (ko) return;
  const turn = swingTurn(age);
  // Volt already supplies run lean, rope tension, jump squash and weapon
  // kick. Counter the residual forward lean when the feet start sliding.
  const brake = clamp(pose[16]*.055, -.15, .15);
  const brace = pose[30] ? aimX*.082 : 0;
  const base = pose[12] - brake + brace + facing*pose[15]*.11;
  pose[12] = clamp(base + facing*turn, -.35, .35);
}

export function poseHands(state, facing, time, weapon, rope, ko) {
  const drift = clamp(state[3]/13, -1, 1);
  const stride = state[9]*clamp(Math.abs(state[2])/6,0,1)*Math.sin(state[0]*Math.PI/50);
  function anchor(side) {
    const lean = side*state[12];
    const radius = 22.5 - state[11]*7 + Math.abs(drift)*1.6;
    const lag = clamp(state[2]*.12, -1.5, 1.5);
    return {
      x: side*radius - lag,
      y: ko ? 8 : 1 + side*stride*3 + lean*15 - drift*4 + state[15]*4,
    };
  }
  const left = anchor(-1), right = anchor(1);
  if (ko || !weapon) return facing > 0 ? [right,left] : [left,right];
  const main = weapon[0];
  // Use the resting side, even when the hammer crosses behind the back.
  const side = weapon.restSide || Math.sign(main.x) || facing;
  const free = side > 0 ? left : right;
  if (rope) {
    if (Math.hypot(main.x-rope.x,main.y-rope.y) >= 11) return [main,rope];
    // Slide along an aligned strand rather than stacking both dots.
    const scale = (Math.hypot(main.x,main.y)+11)/Math.hypot(rope.x,rope.y);
    return [main,{x:rope.x*scale,y:rope.y*scale}];
  }
  // Clear the returning handle without moving the free hand through the face.
  const clearance = Math.sqrt(Math.max(0, 11*11-(main.y-free.y)**2));
  if (clearance && side*main.x < 0)
    free.x = -side*Math.max(Math.abs(free.x), Math.abs(main.x)+clearance);
  return [main,free];
}

// One fixed-size sprite per hand. The world camera scales them together
// with Volt, but no portrait stretch, arm mesh or weapon squash applies.
const diameter = 9;
export function createHands(batch) {
  const dots = batch('hands', 4, 205);
  function draw(x, y, state, facing, time, weapon, rope, ko) {
    const [primary, support] = poseHands(state, facing, time, weapon, rope, ko);
    for (const hand of [support, primary])
      dots.quad(x + hand.x, y + hand.y, diameter, diameter, 0, 0, 96, 96);
  }
  return {draw, batch: dots};
}
