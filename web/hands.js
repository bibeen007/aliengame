// Coordinates relative to the core, with +Y down. The weapon supplies its
// grips after recoil and flex. The rope can claim only the support hand.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function grips(angle, rear, front, lift, supportLift, bend = () => 0) {
  const c = Math.cos(angle), s = Math.sin(angle);
  // The portrait sits above the core. Bring the grip out past the brow
  // when raised, but keep the grips below the reservoir when level.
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

// Anchor the centres on the painted sphere, then transform positions only.
// The hand sprites keep a constant diameter through squash and stretch.
export function createHands(batch) {
  const dots = batch('hands', 4, 205);
  const diameter = 7.5;
  const radius = 18.2;
  function draw(x, y, frame, facing, weapon, rope, ko) {
    const {cx, cy, width, height, shear, cos, sin} = frame;
    function dot(angle, distance = radius) {
      const u = distance*Math.cos(angle), v = distance*Math.sin(angle);
      const dx = width*u + shear*v, dy = shear*u + height*v;
      dots.quad(cx + cos*dx - sin*dy, cy + sin*dx + cos*dy,
        diameter, diameter, 0, 0, 96, 96);
    }

    const grip = !ko && weapon?.[0];
    const side = grip ? weapon.restSide || Math.sign(grip.x) || facing : facing;
    // A tug only nudges the free hand along the rim, even on a long rope.
    const lift = rope ? clamp(rope.y/180, -.12, .12) : 0;
    const rest = (ko ? .72 : .52) + lift;
    const free = side > 0 ? Math.PI - rest : rest;
    dot(free);
    if (!grip) {
      dot(Math.PI - free);
      return;
    }

    // Map the grip into the portrait's local frame (unit determinant).
    const dx = x + grip.x - cx, dy = y + grip.y - cy;
    const a = cos*dx + sin*dy, b = cos*dy - sin*dx;
    const aim = Math.atan2(width*b - shear*a, height*a - shear*b);
    // Leave room for the stationary support hand on the backswing.
    const gap = Math.atan2(Math.sin(aim-free), Math.cos(aim-free));
    dot(Math.abs(gap) < .53 ? free + .53*(Math.sign(gap) || side) : aim, 19.6);
  }
  return {draw, batch: dots};
}
