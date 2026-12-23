// Only the fixed-step simulation decides when a bubble attaches or bursts.
const FLYING = 1, STUCK = 2, BURST = 3, BLOCKED = 4;
const tau = 2 * Math.PI;
export function cannon(batch, glove, x, y, angle, load, t) {
  const c = Math.cos(angle), s = Math.sin(angle), flip = c < 0;
  const age = load[4] + t;
  const pressure = age < 10 ? Math.cos(age * .88) * Math.exp(-age * .33) : 0;
  const kick = age < 10 ? Math.sin(age * .53) * Math.exp(-age * .32) * 9 : 0;
  const part = (d, w, h, u, sw) =>
    batch.quad(x + c*d, y + s*d, w, h, u, 0, sw, 316, angle, false, flip);
  part(load[5] - 36 - kick * .38, 34, 29 + pressure * 2, 0, 398);
  part(load[5] - 12 - kick, 31 - pressure * 3, 30 + pressure * 7, 400, 368);
  const offset = flip ? -8 : 8, grip = load[5] - 36 - kick * .38;
  glove.quad(x + c * grip - s * offset, y + s * grip + c * offset, 16, 16, 0, 0, 128, 128, angle, false, flip);
}

function drawBomb(batch, row, i, load, t) {
  const phase = row[i], age = row[i+7] + t, radius = load[6];
  const x = row[i+3], y = row[i+4];
  if (phase === FLYING) {
    const dx = x - row[i+1], dy = y - row[i+2];
    const a = Math.atan2(dy, dx);
    const px = x - (age < 2 ? 0 : dx * (1-t)), py = y - (age < 2 ? 0 : dy * (1-t));
    batch.quad(px - 13*Math.cos(a), py - 13*Math.sin(a), 29, 11, 576, 512, 192, 60, a);
    batch.quad(px, py, radius*2.45, radius*2.1, 0, 320, 192, 192, .09*Math.sin(age), dx < 0);
  } else if (phase === STUCK) {
    const nx = row[i+5], ny = row[i+6], p = age / load[8];
    const danger = age >= load[8] - load[10];
    const wiggle = Math.sin(age * (.25 + p*p)) * (danger ? 1.6 : .4);
    const squash = .33 * Math.exp(-age * .22) * Math.cos(age * .61) + wiggle * .05;
    const size = 2.24 * radius * (1 + 1.08*p);
    const w = size * (1 + squash*(Math.abs(ny) - Math.abs(nx))), h = size*size/w;
    // Grow out from the contact plane. Keep the eyes upright on all four surfaces.
    const rise = .44 * Math.hypot(w*nx, h*ny) - radius;
    const bx = x + nx*rise - ny*wiggle, by = y + ny*rise + nx*wiggle;
    const face = danger ? 3 : p < .25 ? 1 : 2;
    batch.quad(x - nx*radius, y - ny*radius, size*.87, 7, 0, 512, 316, 256, Math.atan2(nx,-ny));
    batch.quad(bx, by, w, h, 192*face, 320, 192, 192, wiggle*.05);
    if (danger) batch.quad(bx + (nx < 0 ? -1 : 1)*w*.61, by + (ny > 0 ? 1 : -1)*h*.52,
      12, 19 + 3*wiggle, 584, 640, 88, 120, .15);
  }
}

const rays = 48;
// Clip the cosmetic wave and droplets to the near side of solid tiles.
function visibleRadii(tiles, x, y, radius) {
  const limits = new Float32Array(rays);
  for (let i = 0; i < rays; ++i) {
    const a = tau*i/rays, c = Math.cos(a), s = Math.sin(a);
    let r = 0;
    for (; r < radius; r += 2) {
      const tile = tiles[Math.floor((y+s*r)/32)*270 + Math.floor((x+c*r)/32)];
      if (tile === 1 || tile === 3) break;
    }
    limits[i] = Math.min(radius, r);
  }
  return limits;
}

export function createLauncher(batch, tiles) {
  const barrel = batch('launcher', 2, 201);
  const bombs = batch('launcher', 32, 203);
  const waves = batch('launcher', 460, 198);
  const clouds = [];
  function effects(tick, rows, load, impacts) {
    for (let i = 0; i < rows.length; i += 12) {
      const x = rows[i+3], y = rows[i+4];
      if (rows[i] === BLOCKED)
        impacts.push({ x, y, born: tick, kind: 3, angle: Math.atan2(y-rows[i+2], x-rows[i+1]) });
      if (rows[i] === BURST) {
        const radius = load[9];
        clouds.push({ x, y, born: tick, radius, limits: visibleRadii(tiles,x,y,radius) });
      }
    }
    while (clouds.length && tick - clouds[0].born >= 16) clouds.shift();
  }
  function draw(time, t, load, rows) {
    for (let i = 0; i < rows.length; i += 12) drawBomb(bombs, rows, i, load, t);
    for (const { x, y, born, radius, limits } of clouds) {
      const p = Math.min(1, (time - born)/16);
      const r = radius * (1 - (1-p)**4);
      // Sample the painted annulus in polar coordinates. The outside never
      // travels beyond the gameplay radius, even at the end of the rebound.
      if (p < .8) for (let i = 0; i < rays; i++) {
        for (let k = 0; k < 4; k++) {
          const j = (i + (k>>1)) % rays, a = tau*j/rays;
          const c = Math.cos(a), s = Math.sin(a), uv = k&1 ? 126 : 104;
          const dist = Math.min(limits[j], r * (k&1 ? 1 : .81 + .23*p));
          waves.vertex(x + c*dist, y + s*dist, (448+c*uv)/768, (640+s*uv)/768);
        }
      }
      const size = 30 + 88*Math.sin(Math.min(1, p*1.55)*Math.PI);
      if (p < .62) waves.quad(x, y, size, size*.86, 0, 512, 316, 256, p*.66);
      for (let i = 0; i < rays; i += 3) {
        const a = tau*i/rays, reach = limits[i] * (.42 + .45*(i%7)/6);
        const d = reach * (1-(1-p)**2);
        if (d < 6) continue;
        waves.quad(x+Math.cos(a)*d, y+Math.sin(a)*d, 25*(1-p), 13*(1-p), 576, 573, 102, 62, a);
      }
    }
  }
  function trail(actor, now, x, y, vx, vy) {
    if (actor.action?.kind !== 'blast') return;
    const p = (now - actor.action.start)/360;
    if (p >= 1 || Math.hypot(vx,vy) < 5) return;
    const a = Math.atan2(vy,vx);
    for (let i = -1; i <= 1; i++) {
      const d = (i ? 33 : 45) * (1-p);
      waves.quad(x - d*Math.cos(a) - i*10*Math.sin(a), y - d*Math.sin(a) + i*10*Math.cos(a),
        d*1.5, i ? 4 : 7, 576, 512, 192, 60, a);
    }
  }
  return { barrel, batches: [barrel, bombs, waves], effects, draw, trail, reset: () => { clouds.length = 0; } };
}
