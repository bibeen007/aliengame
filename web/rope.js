// Fit the painted cable to a hanging quadratic. Search by arc length, keeping
// the curve on the near side of map tiles. Only the simulation applies forces.
export function drawCable(batch, tiles, x, y, hx, hy, slack, vx, vy, tension, clear) {
  const dx = hx - x,
    dy = hy - y;
  const chord = Math.hypot(dx, dy);
  if (chord < 1) return;
  // A slightly lateral belly keeps a loosely hanging vertical rope readable.
  const bx = 0.32 * (dy / chord) ** 2 - 0.025 * vx;
  const by = Math.max(0.35, 1 - 0.025 * vy);
  const target = chord + slack;
  const samples = Math.max(8, Math.ceil(target / 6));
  let sag = 0,
    arc = chord;
  if (slack > 0.71) {
    let hi = target / (2 * Math.hypot(bx, by));
    for (let n = 0; n < 10; n++) {
      const trial = (sag + hi) / 2;
      let length = 0,
        u = x,
        v = y;
      for (let i = 1; i <= samples; i++) {
        const f = i / samples,
          bend = 4 * trial * f * (1 - f);
        const px = x + dx * f + bx * bend,
          py = y + dy * f + by * bend;
        if (i < samples) {
          const tile = tiles[Math.floor(py / 32) * 270 + Math.floor(px / 32)];
          if (tile === 1 || tile === 3) {
            length = Infinity;
            break;
          }
        }
        length += Math.hypot(px - u, py - v);
        u = px;
        v = py;
      }
      if (length > target) hi = trial;
      else {
        sag = trial;
        arc = length;
      }
    }
  }

  // Shared normals at strip joints keep adjacent atlas cells seamless.
  const count = Math.min(36, Math.ceil(arc / 15.8));
  // The rendered strip has fewer sections than the length estimator.
  // Check the actual chords continuously, including both ends at corners.
  if (sag && clear) {
    let u=x, v=y;
    for (let i=1; i<=count; ++i) {
      const f=i/count, bend=4*sag*f*(1-f);
      const px=x+dx*f+bx*bend, py=y+dy*f+by*bend;
      if (!clear(u,v,px,py)) {
        sag=0;
        break;
      }
      u=px;
      v=py;
    }
  }
  const halfWidth = 2.65 + Math.min(0.8, slack / 65) - Math.min(0.75, tension / 9);
  const w = 512, h = 512;
  // First visible section of this exact strip, including any slack.
  let hand, previousX = 0, previousY = 0;
  let leftX, leftY, rightX, rightY;
  for (let i = 0; i <= count; i++) {
    const f = i / count,
      bend = 4 * sag * f * (1 - f);
    const px = x + dx * f + bx * bend,
      py = y + dy * f + by * bend;
    const tx = dx + 4 * sag * bx * (1 - 2 * f),
      ty = dy + 4 * sag * by * (1 - 2 * f);
    const bulge = 1 + 0.57 * Math.pow(2 * f - 1, 6) + 0.085 * Math.sin(13 * f + chord * 0.04);
    const scale = halfWidth * bulge / Math.max(0.01, Math.hypot(tx, ty));
    const nx = -ty * scale,
      ny = tx * scale;
    if (i) {
      if (!hand) {
        const rx = px-x, ry = py-y;
        const d = Math.hypot(rx,ry);
        const hold = 24 + Math.max(0,-ry/Math.max(1,d))*9 + Math.min(2,tension);
        if (d >= hold) {
          const before = Math.hypot(previousX,previousY);
          const a = Math.max(0, (hold-before)/Math.max(.01,d-before));
          hand = {x: previousX+(rx-previousX)*a,y: previousY+(ry-previousY)*a};
        }
        previousX = rx;
        previousY = ry;
      }
      batch.vertex(leftX, leftY, 272 / w, 276 / h);
      batch.vertex(px - nx, py - ny, 502 / w, 276 / h);
      batch.vertex(rightX, rightY, 272 / w, 323 / h);
      batch.vertex(px + nx, py + ny, 502 / w, 323 / h);
    }
    leftX = px - nx;
    leftY = py - ny;
    rightX = px + nx;
    rightY = py + ny;
  }
  return hand;
}
