// Trace of the cyan edge of shield.png, sampled every 16 px from y=8.
// The mesh maps this painted rim onto the physical arc. Only the inside ripples.
const rim = [72, 99, 123, 141, 154, 165, 173, 180, 186, 193, 198, 201, 204, 206, 207, 208, 208];
const segments = 48;
const limit = (x) => Math.max(0, Math.min(1, x));

export function createShield(batch) {
  const field = batch('shield', segments, 207);
  const flare = batch('flux', 8, 208);
  const source = batch('combat', 2, 198);
  const line = batch('combat', 32, 199);
  let raised = false,
    changed = -1000,
    lastAngle = 0;

  function reset() {
    raised = false;
    changed = -1000;
  }
  function draw(d, st, x, y, alpha) {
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
    const dx = d[15] - x,
      dy = d[16] - y;
    if (raised || ms < fadeMs) {
      const opacity = raised ? 0.75 + 0.25 * (1 - limit(ms / raiseMs)) : 0.45 * (1 - ms / fadeMs);
      field.mesh.material.opacity = Math.min(1, opacity + 0.25 * pulse);
      const cx = x + offset * Math.cos(lastAngle),
        cy = y + offset * Math.sin(lastAngle);
      for (let i = 0; i < segments; i++) {
        for (let k = 0; k < 4; k++) {
          const f = (i + (k >> 1)) / segments;
          const a = lastAngle + (2 * f - 1) * half;
          const nx = Math.cos(a),
            ny = Math.sin(a);
          const row = 31 * Math.min(f, 1 - f);
          const j = Math.floor(row);
          const u = rim[j] + (rim[j + 1] - rim[j]) * (row - j);
          const local = Math.max(0, 1 - Math.hypot(nx * radius - dx, ny * radius - dy) / 22);
          const dent = hit ? 3 * pulse * local * Math.sin(age * Math.PI * 2) : 0;
          const outer = k & 1;
          const r = radius + (outer ? 1.6 : -12 + dent);
          field.vertex(cx + nx * r, cy + ny * r, (u + (outer ? 11 : -106)) / 256, (8 + 496 * f) / 512);
        }
      }
    }
    if (hit) {
      flare.mesh.material.opacity = pulse;
      const a = Math.atan2(dy, dx);
      const size = 12 + age * 28;
      flare.quad(d[15], d[16], size, size, 256, 64, 128, 128, a);
      flare.quad(d[15], d[16], 30, 30, 64, 0, 64, 64, a);
      for (let i = -2; i <= 2; i++) {
        const dir = a + 0.75 * i,
          dist = 5 + age * (i % 2 ? 24 : 16);
        flare.quad(
          d[15] + Math.cos(dir) * dist,
          d[16] + Math.sin(dir) * dist,
          10,
          10,
          128,
          0,
          64,
          64,
          dir,
        );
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
    const count = Math.min(30, Math.ceil(Math.hypot(ex, ey) / 16));
    const dir = Math.atan2(ey, ex);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      line.quad(sx + t * ex, sy + t * ey, Math.hypot(ex, ey) / count + 0.5, 16, 64, 0, 32, 32, dir);
    }
    line.quad(sx + ex, sy + ey, 24, 16, 96, 0, 64, 32, dir);
  }
  return { draw, reset, batches: [field, flare, source, line] };
}
