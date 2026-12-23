// Atlas in assets/blaster.svg. Local X follows aim, local Y always points
// down when facing horizontally. The front lip rests on the simulation muzzle.
export function drawBlaster(gun, glove, x, y, angle, age, muzzle) {
  const ax = Math.cos(angle), ay = Math.sin(angle), flip = ax < 0;
  const pulse = age < 8 ? Math.sin(age * 0.84) * Math.exp(-0.44 * age) : 0;
  const kick = 6 * pulse;
  const part = (d, w, h, u, v, sw, sh) =>
    gun.quad(x + ax * d, y + ay * d, w, h, u, v, sw, sh, angle, false, flip);
  part(muzzle - 10 - kick * 1.5, 21 - kick, 17 + kick, 320, 0, 192, 160);
  part(muzzle - 25 - kick, 32 - kick, 25 + kick, 0, 0, 304, 240);
  if (age < 3) part(muzzle + 5 - kick, 20 - age * 4, 16 - age * 4, 224, 228, 200, 150);
  const grip = muzzle - 29 - kick, offset = flip ? -6 : 6;
  glove.quad(x + ax * grip - ay * offset, y + ay * grip + ax * offset,
    15, 15, 0, 0, 128, 128, angle, false, flip);
}

export function pellet(batch, x, y, angle, radius, speed) {
  const stretch = Math.min(1, speed / 40);
  const length = radius * (3 + 2 * stretch);
  const tail = length * 0.22;
  batch.quad(x - Math.cos(angle) * tail, y - Math.sin(angle) * tail,
    length, radius * (2.6 - 0.4 * stretch), 0, 256, 210, 90, angle);
}

export function burst(batch, hit, age) {
  const { x, y, angle } = hit;
  const fade = 1 - age / 8;
  const size = (hit.kind === 4 ? 36 : 27) * Math.sin(fade * 2.5);
  batch.quad(x, y, hit.kind === 3 ? size * 0.4 : size, size, 0, 352, 192, 160, angle);
  for (let i = -1; i <= 1; i++) {
    const dir = angle + i * 1.14;
    const r = 6 + age * (i ? 2 : 1.5);
    batch.quad(x - Math.cos(dir) * r, y - Math.sin(dir) * r + age * age * 0.1,
      8 * fade, 5 * fade, 216, 398, 64, 64, dir);
  }
}
