// Coordinates use the 512-unit viewBox of assets/gum.svg (exported at 2x).
const clamp = (x) => Math.max(0, Math.min(1, x));
export function mallet(gum, glove, x, y, angle, ticks, age, hit, reach) {
  const facing = Math.cos(angle) < 0 ? -1 : 1;
  const idle = Math.sin(ticks * 0.139);
  const ms = age * 20;
  const ease = (v) => v * v * (3 - 2 * v);
  const wind = ease(clamp(ms / 50));
  const strike = clamp((ms - 50) / 80);
  const sweep = strike * strike * (2 - strike);
  const contact = clamp((ms - 130) / 70);
  const recover = clamp((ms - 200) / 150);
  const rebound = Math.sin(recover * Math.PI * 2) * (1 - recover);
  const rest = 0.86 + idle * 0.044;
  const raised = rest + 1.02 * wind;
  const follow = hit ? 0.12 : -0.47;
  const offset = raised * (1 - sweep) + follow * ease(contact) * (1 - ease(recover))
    + rest * ease(recover) + 0.64 * rebound;
  const wrist = angle - facing * offset;
  const squash = hit ? Math.sin(Math.PI * contact) : 0;
  const flex = Math.sin(strike * Math.PI);
  const length = 53 - 5 * wind * (1 - sweep) + (reach - 53) * sweep * (1 - ease(recover))
    + 8 * flex - 5 * squash - 6 * rebound;
  const c = Math.cos(wrist), s = Math.sin(wrist);
  const curve = facing * (1.1 * idle + 10 * flex - 7 * squash - 6 * rebound);
  // A tapering ribbon follows the angular sweep, even on a missed swing.
  if (ms > 50 && ms < 200) {
    const tail = (1 - contact) * sweep;
    for (let i = 0; i < 16; i++) {
      for (let k = 0; k < 4; k++) {
        const f = (i + (k >> 1)) / 16;
        const a = wrist - facing * (1 - f) * 1.8 * tail;
        const r = length + (k & 1 ? 11 : -11) * f * tail;
        gum.vertex(x + r * Math.cos(a), y + r * Math.sin(a),
          (272 + 230 * f) / 512, (k & 1 ? 323 : 276) / 512);
      }
    }
  }
  const grip = length - 10;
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
  const stretch = 1 + 0.038 * idle + 0.18 * wind * (1 - sweep) - 0.29 * flex - 0.38 * squash + 0.27 * rebound;
  gum.quad(x + c * length, y + s * length, 40 * stretch, 52 / Math.sqrt(stretch),
    0, 0, 512, 640, wrist - facing * (0.075 * idle + 0.36 * flex - 0.23 * rebound), false, facing < 0);
  glove.quad(x + 22 * c - curve * s, y + 22 * s + curve * c, 19, 19,
    0, 0, 128, 128, wrist - facing * 0.35, false, facing < 0);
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
