import { drawCable } from './rope.js';
const segments = 48;
const limit = (x) => Math.max(0, Math.min(1, x));

export function createShield(batch, terrain) {
  const field = batch('gum', segments, 207);
  const flare = batch('gum', 8, 208);
  const source = batch('combat', 2, 198);
  const line = batch('gum', 40, 199);
  let raised = false,
    changed = -1000,
    lastAngle = 0;

  function reset() {
    raised = false;
    changed = -1000;
  }
  function draw(d, st, x, y, alpha, m) {
    const [radius, offset, half, , raiseMs, fadeMs, impactMs, tickMs] = d;
    const tick = st[28];
    if (raised !== !!st[30]) {
      raised = !raised;
      changed = tick;
    }
    if (raised) lastAngle = Math.atan2(d[19], d[18]);
    const ms = (tick - changed + alpha) * tickMs;
    const age = ((tick - d[17] + alpha) * tickMs) / impactMs;
    const hit = d[14] > 0 && age >= 0 && age < 1;
    const pulse = hit ? 1 - age : 0;
    const hammerHit = m && d[14] === 3;
    const dx = hammerHit ? m[25] : d[15] - x;
    const dy = hammerHit ? m[26] : d[16] - y;
    const phase = tick + alpha;
    const inflate = raised ? 0.3 + 0.7 * Math.sin(limit(ms / raiseMs) * Math.PI / 2) : 1 - limit(ms / fadeMs);
    if (raised || ms < fadeMs) {
      const opacity = raised ? 0.94 + 0.06 * (1 - limit(ms / raiseMs)) : 0.45 * (1 - ms / fadeMs);
      field.mesh.material.opacity = Math.min(1, opacity + 0.25 * pulse);
      const cx = x + offset * Math.cos(lastAngle),
        cy = y + offset * Math.sin(lastAngle);
      for (let i = 0; i < segments; i++) {
        for (let k = 0; k < 4; k++) {
          const f = (i + (k >> 1)) / segments;
          const a = lastAngle + (2 * f - 1) * half;
          const nx = Math.cos(a),
            ny = Math.sin(a);
          const local = Math.max(0, 1 - Math.hypot(nx * radius - dx, ny * radius - dy) / 24);
          const dent = hit ? 8 * pulse * local * Math.sin(age * Math.PI * 3.5) : 0;
          // The external contour stays at the exact gameplay radius.
          const outer = k & 1;
          const thick = 21 + 0.75 * Math.sin(phase * 0.3 + f * 8) - dent;
          const r = radius + (outer ? 0.9 : -thick * inflate) - (raised ? 0 : 11 * (1 - inflate));
          field.vertex(cx + nx * r, cy + ny * r, (outer ? 502 : 274) / 512, (87 + 179 * f) / 512);
        }
      }
    }
    if (hit) {
      flare.mesh.material.opacity = pulse;
      const a = Math.atan2(dy, dx);
      const size = 12 + age * 28;
      flare.quad(d[15], d[16], size, size, 596, 658, 420, 356, a);
      for (let i = -2; i <= 2; i++) {
        const dir = a + 0.75 * i, dist = 4 + age * (i % 2 ? 24 : 16);
        flare.quad(d[15] + Math.cos(dir) * dist, d[16] + Math.sin(dir) * dist,
          9, 9, 420, i % 2 ? 832 : 674, 152, 156, dir);
      }
    }
    if (!d[8]) return;
    const sx = d[9],
      sy = d[10];
    const aim = Math.atan2(y - sy, x - sx);
    source.quad(
      sx - 21 * Math.cos(aim),
      sy - 21 * Math.sin(aim),
      48,
      24,
      64,
      128,
      128,
      64,
      aim,
      false,
      x < sx,
    );
    if (d[11] <= 0) return;
    // Follow the core's three retract states, with a short lateral kick.
    const retract = d[11] <= 3 ? (d[11] - 1 + alpha) / 3 : 0;
    const kick = Math.sin(retract * Math.PI) * 4;
    const ex = (d[12] - sx) * (1 - retract) - kick * Math.sin(aim);
    const ey = (d[13] - sy) * (1 - retract) + kick * Math.cos(aim);
    drawCable(line, terrain, sx, sy, sx + ex, sy + ey, 0, 0, 0, 0);
    line.quad(sx + ex, sy + ey, 18, 19, 0, 680, 256, 288, Math.atan2(ey, ex));
  }
  return { draw, reset, batches: [field, flare, source, line] };
}
