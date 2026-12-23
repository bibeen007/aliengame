import { grips } from './hands.js';
// Coordinates use the 512-unit viewBox of assets/gum.svg (exported at 2x).
const clamp = (x) => Math.max(0, Math.min(1, x));
export function mallet(gum, x, y, angle, ticks, age, hit, reach) {
  const facing = Math.cos(angle) < 0 ? -1 : 1;
  const idle = Math.sin(ticks * 0.139);
  const ms = age * 20;
  const ease = (v) => v * v * (3 - 2 * v);
  const wind = ease(clamp(ms / 50));
  const strike = clamp((ms - 50) / 90);
  const follow = clamp((ms - 140) / 60);
  const recover = clamp((ms - 200) / 150);
  const rebound = Math.sin(recover * Math.PI * 2) * (1 - recover);
  const rest = 0.86 + idle * 0.044;
  const squash = hit ? Math.sin(Math.PI * follow) : 0;
  const flex = Math.sin(strike * Math.PI);
  // Project the low, near-horizontal part of the swing into the view.
  // The handle points towards the camera as the head passes across the body.
  const back = Math.PI - 0.145;
  const top = 1.89;
  function arc(progress) {
    const a = Math.PI * (1 - progress * progress * (2 - progress));
    const forward = Math.cos(a);
    return [forward * (forward < 0 ? 51 : reach),
      6 * Math.sin(a) + Math.min(0, forward) * 7.4];
  }
  function finish(progress) {
    const tilt = top * progress * (1 + progress - progress * progress);
    const radius = reach + (56 - reach) * ease(progress)
      - (hit ? 6 * Math.sin(Math.PI * progress) : 0);
    return [radius * Math.cos(tilt), -radius * Math.sin(tilt)];
  }
  let along, down;
  if (ms < 50 || ms >= 200) {
    const tilt = ms < 50 ? rest + (back - rest) * wind :
      rest + (top - rest) * (1 - ease(recover)) + 0.28 * rebound;
    const radius = ms < 50 ? 53 - 1.47 * wind : 53 + 3 * (1 - ease(recover)) - 4 * rebound;
    along = radius * Math.cos(tilt);
    down = -radius * Math.sin(tilt);
  } else if (ms < 140) {
    [along, down] = arc(strike);
  } else {
    [along, down] = finish(follow);
  }
  // Local +Y is below the aim ray in either facing direction.
  const wrist = angle + facing * Math.atan2(down, along);
  const length = Math.hypot(along, down);
  const c = Math.cos(wrist), s = Math.sin(wrist);
  const curve = facing * (1.1 * idle - 5 * wind * (1 - strike) - 7 * flex + 7 * squash + 5 * rebound);
  if (ms > 50 && ms < 200) {
    const tail = strike * (1 - follow);
    for (let i = 0; i < 16; i++) {
      for (let k = 0; k < 4; k++) {
        const f = (i + (k >> 1)) / 16;
        const sample = ms - (1 - f) * Math.min(52, ms - 50);
        const [u, v] = sample < 140 ? arc((sample - 50) / 90) : finish((sample - 140) / 60);
        const edge = (k & 1 ? 9 : -9) * f * tail;
        const tilt = clamp((sample - 125) / 70) * Math.PI * 0.84;
        const dx = u + edge * Math.sin(tilt);
        const dy = v + edge * Math.cos(tilt);
        gum.vertex(x + dx * Math.cos(angle) - facing * dy * Math.sin(angle),
          y + dx * Math.sin(angle) + facing * dy * Math.cos(angle),
          (272 + 230 * f) / 512, (k & 1 ? 323 : 276) / 512);
      }
    }
  }
  const grip = Math.max(14, length - 10);
  for (let i = 0; i < 7; i++) {
    for (let k = 0; k < 4; k++) {
      const u = (i + (k >> 1)) / 7;
      const dx = 14 + (grip - 14) * u;
      const side = k & 1 ? 1 : -1;
      const dy = 4 * u * (1 - u) * curve + side * 6;
      gum.vertex(x + dx * c - dy * s, y + dx * s + dy * c,
        (263 + 244 * u) / 512, (39 + side * 39) / 512);
    }
  }
  const stretch = 1 + 0.038 * idle + 0.24 * wind * (1 - strike) + 0.22 * flex - 0.39 * squash + 0.19 * rebound;
  // Shorten the projected head while it passes end-on across the shoes.
  const near = strike === 1 ? 0 : Math.sin(Math.PI * strike * strike * (2 - strike));
  const low = 1 - 0.46 * near;
  gum.quad(x + c * length, y + s * length, 40 * stretch * low, 52 * low / Math.sqrt(stretch),
    0, 0, 512, 640, wrist - facing * (0.075 * idle - 0.32 * flex + 0.22 * rebound), false, facing < 0);
  // Use exactly the centreline of the seven handle sections above.
  const points = grips(wrist, 22, 33, 0, 0, d => {
    const u = clamp((d - 14) / Math.max(1, grip - 14));
    return 4 * u * (1-u) * curve;
  });
  points.restSide = Math.cos(angle - facing*.86) < 0 ? -1 : 1;
  return points;
}

export function splat(batch, x, y, angle, age) {
  const t = clamp(age / 13);
  if (t >= 1) return;
  const width = 20 + 58 * Math.sqrt(t);
  batch.mesh.material.opacity = 1 - t * t;
  batch.quad(x, y, width * 0.58, width, 596, 658, 420, 356, angle);
  for (let i = 0; i < 7; i++) {
    const a = angle + (i - 3) * 0.94;
    const r = 7 + Math.sqrt(t) * (i % 2 ? 26 : 41);
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r + t * t * 14;
    if (i % 2) {
      batch.quad(px, py, 12 * (1 - t), 16 + 22 * Math.sin(t * Math.PI),
        264, 688, 154, 264, a + 1.9);
    } else {
      const d = 14 - 10 * t;
      batch.quad(px, py, d, d, 420, i === 4 ? 832 : 674, 152, 156, a - t);
    }
  }
}
