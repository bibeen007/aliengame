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

export function poseHands(state, facing, time, weapon, rope, ko) {
  const bounce = Math.sin(time*.14);
  const stride = Math.sin(time*.45) * clamp(state[2]/9, -1, 1);
  const drift = clamp(state[3]/13, -1, 1);
  const tilt = state[12], stretch = state[11];
  function free(side) {
    return {
      x: side*(22 + Math.abs(drift)*3 - stretch*8) - clamp(state[2]*.18, -3, 3),
      y: ko ? 8 : 2 + side*(stride*4 + bounce) - 6*drift + tilt*9*side,
    };
  }
  if (ko) return [free(-facing), free(facing)];
  const main = weapon?.[0] || free(-facing);
  let off = rope || weapon?.[1] || free(weapon ? -facing : facing);
  // Aligned hook and weapon: slide the rope fist along the same strand.
  if (rope && Math.hypot(main.x-off.x, main.y-off.y)<12) {
    const k = (Math.hypot(main.x,main.y)+12)/Math.hypot(off.x,off.y);
    off = {x: off.x*k, y: off.y*k};
  }
  return [main,off];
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
