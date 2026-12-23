// Coordinates relative to the core, with +Y down. The weapon supplies its
// grips after recoil and flex. The rope can claim only the support hand.
const sections = 8;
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

export function poseArms(state, facing, time, weapon, rope, ko) {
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

export function createArms(batch) {
  // Two actors, two continuous strips per actor. The portrait occludes
  // the shoulders and elbows, never the contact between fist and handle.
  const skin = batch('arm', 4*sections, 202);
  const hands = batch('hands', 4, 205);
  function draw(x, y, state, facing, time, weapon, rope, ko) {
    const targets = poseArms(state, facing, time, weapon, rope, ko);
    for (let i=1; i>=0; --i) {
      const target = targets[i];
      // When the tether crosses behind the player, give it the nearer
      // shoulder. Both arms can otherwise be hidden along the same chord.
      const reverse = !ko && (rope ? rope.x*facing < 0 : weapon && !weapon[1]);
      const side = (i ? 1 : -1)*facing*(reverse ? -1 : 1);
      const sx = side*13*(1-state[11]), sy = -4+side*state[12]*12;
      const tx = target.x, ty = target.y;
      const dx = tx-sx, dy = ty-sy;
      const length = Math.max(1,Math.hypot(dx,dy));
      const bend = (i ? -1 : 1) * facing;
      const lag = clamp(state[2]*.13,-2,2);
      const flex = (i ? 8 : 13) + Math.sin(time*.17+i)*1.3 + state[15]*3 + state[19]*2;
      // For an overhead grip the shortest path would run behind the
      // entire portrait. Swing both elbows around opposite sides instead.
      const overhead = clamp((-ty-14)/13,0,1) *
        (rope && i ? 1 : clamp(1-Math.abs(tx)/23,0,1));
      const elbow = (sx+tx)*.5 - bend*dy/length*flex;
      const ex = elbow + (side*41-elbow)*overhead - lag;
      const ey = (sy+ty)*.5 + bend*dx/length*flex - clamp(state[3]*.2,-3,3);
      for(let j=0;j<sections;j++) {
        for(let k=0;k<4;k++) {
          const u=(j+(k>>1))/sections, v=1-u;
          const ax=v*(ex-sx)+u*(tx-ex), ay=v*(ey-sy)+u*(ty-ey);
          const width=(k&1 ? 1 : -1)*(3.9-.7*u)/Math.max(.01,Math.hypot(ax,ay));
          skin.vertex(x+v*v*sx+2*v*u*ex+u*u*tx-ay*width,
            y+v*v*sy+2*v*u*ey+u*u*ty+ax*width,u,k&1);
        }
      }
      // The painted fist points right. Mirror the thumb about the wrist.
      const dir = Math.atan2(ty-ey,tx-ex);
      const size = i ? 10.6 : 11.6;
      hands.quad(x+tx,y+ty,size,size*.91,22,25,85,78,dir,false,tx<ex);
    }
  }
  return {draw,batches:[skin,hands]};
}
