// Coordinates use the 512-unit viewBox of assets/gum.svg (exported at 2x).
const clamp = (x) => Math.max(0, Math.min(1, x));
export function mallet(gum, glove, x, y, angle, ticks, age, hit, reach) {
  const facing = Math.cos(angle) < 0 ? -1 : 1;
  const idle = Math.sin(ticks * 0.139);
  const bounce = Math.sin(age * 1.20) * Math.exp(-age * 0.24);
  const swing = Math.exp(-age * 0.34);
  const squash = hit ? Math.exp(-age * 0.62) : 0;
  // The handle flexes through an arc, the heavier head follows the wrist.
  const lift = 0.86 + idle * 0.044;
  const wrist = angle - facing * (lift * (1 - swing) - 0.38 * bounce + 0.14 * swing);
  const length = 53 + (reach - 53) * swing + bounce * 7;
  const c = Math.cos(wrist), s = Math.sin(wrist);
  const curve = facing * (1.1 * idle + 8 * bounce);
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
  const stretch = 1 + 0.038 * idle + 0.36 * bounce + 0.26 * swing - 0.65 * squash;
  gum.quad(x + c * length, y + s * length, 40 * stretch, 52 / Math.sqrt(stretch),
    0, 0, 512, 640, wrist - facing * (0.075 * idle + 0.37 * bounce), false, facing < 0);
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
