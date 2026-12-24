import { createHands, posture } from './hands.js';
import { createSupplies } from './resources.js';
import { createLauncher, cannon } from './launcher.js';
import { drawBlaster, pellet, burst } from './blaster.js';
import { mallet, splat } from './gum.js';
import { drawCable } from './rope.js';
import { createShield } from './shield.js';
import { projection } from './camera.js';
import * as T from 'three';
import { bytes } from './sim.js';

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.max(0, Math.min(1, x));
const TAU = Math.PI * 2;

// One draw call per painted layer or moving sprite sheet, including the cable.
class Batch {
  constructor(scene, texture, count, order, dynamic = false, opacity = 1) {
    this.image = texture.image;
    this.pos = new T.BufferAttribute(new Float32Array(count * 12), 3);
    this.uv = new T.BufferAttribute(new Float32Array(count * 8), 2);
    if (dynamic) for (const attr of [this.pos, this.uv]) attr.setUsage(T.DynamicDrawUsage);
    this.geometry = new T.BufferGeometry();
    this.geometry.setAttribute('position', this.pos);
    this.geometry.setAttribute('uv', this.uv);
    const indices = [];
    for (let i = 0; i < count * 4; i += 4) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
    this.geometry.setIndex(indices);
    const mat = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity,
      side: T.DoubleSide,
      depthTest: false,
      depthWrite: false,
      forceSinglePass: true,
    });
    this.mesh = new T.Mesh(this.geometry, mat);
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.n = 0;
  }
  vertex(x, y, u, v) {
    this.pos.setXY(this.n, x, y);
    this.uv.setXY(this.n++, u, v);
  }
  quad(x, y, w, h, sx, sy, sw, sh, angle = 0, flipX = false, flipY = false) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (let i = 0; i < 4; i++) {
      const r = i & 1,
        d = i >> 1;
      const dx = (r - 0.5) * w,
        dy = (d - 0.5) * h;
      this.vertex(
        x + c * dx - s * dy,
        y + s * dx + c * dy,
        (sx + (flipX ? 1 - r : r) * sw) / this.image.width,
        (sy + (flipY ? 1 - d : d) * sh) / this.image.height,
      );
    }
  }
  flush() {
    this.geometry.setDrawRange(0, this.n * 1.5);
    this.pos.needsUpdate = this.uv.needsUpdate = true;
    this.n = 0;
  }
}

// Same local controls as the 005C portrait, sampled on the 12x12 painted mesh.
const rows = new Float32Array(2 * 13 * 2);
function portrait(batch, state, cx, baseY, ax, ay) {
  const face = state[10],
    width = 1 - state[11],
    shear = state[13],
    height = (1 + shear * shear) / width;
  const facing = ax < 0 ? -1 : 1,
    angle = state[12] + ay * facing * 0.09;
  // The spherical underside ends at row 251 of each 256 px frame.
  // Project its vertical radius through the same stretch, shear and tilt as the mesh.
  const size = 42;
  const c = Math.cos(angle) * size,
    s = Math.sin(angle) * size;
  const radius = (251 / 256 - 0.5) * Math.hypot(s * width + c * shear, s * shear + c * height);
  const cy = baseY - radius;
  for (let j = 0; j <= 12; j++) {
    const y = j / 12,
      top = clamp(1 - 3 * y),
      eyes = clamp(1 - 4 * Math.abs(y - 0.5));
    const lids = clamp((0.34 - Math.abs(y - 0.5)) * 6),
      brow = clamp(1 - 7 * Math.abs(y - 0.32)),
      mouth = clamp(1 - 5 * Math.abs(y - 0.76));
    const row = (j % 2) * 26;
    for (let i = 0; i <= 12; i++) {
      const x = i / 12,
        front = clamp((x - 0.27) * 7);
      const pupil = eyes * clamp(1 - 6 * Math.min(Math.abs(x - 0.63), Math.abs(x - 0.86)));
      const gum = state[20] * clamp((x - 0.55) * 3) * mouth;
      const dx =
        (x - 0.5 + pupil * (0.024 * (Math.abs(ax) - 1) + state[34]) + 0.073 * gum) * facing + state[14] * top * 0.48;
      const dy =
        y -
        0.5 +
        pupil * (0.031 * ay + state[35]) -
        front * (lids * (y - 0.5) * state[17] * 0.83 + brow * (state[18] * 0.028 + (x - 0.6) * state[36])) +
        front * mouth * state[19] * 0.064 +
        gum * (y - 0.74) * 0.52;
      const X = width * dx + shear * dy,
        Y = height * dy + shear * dx;
      rows[row + i * 2] = cx + c * X - s * Y;
      rows[row + i * 2 + 1] = cy + s * X + c * Y;
    }
    if (j === 0) continue;
    for (let i = 0; i < 12; i++)
      for (let k = 0; k < 4; k++) {
        const a = i + (k & 1),
          b = j - 1 + (k >> 1),
          offset = (b % 2) * 26 + 2 * a;
        batch.vertex(
          rows[offset],
          rows[offset + 1],
          ((face % 4) + a / 12) / 4,
          ((face >> 2) + b / 12) / 4,
        );
      }
  }
  return {cx, cy, width, height, shear, cos: c/size, sin: s/size};
}

export async function createView(canvas, data, reactions) {
  const textures = {};
  const loader = new T.TextureLoader();
  await Promise.all(
    Object.entries(data.images).map(async ([name, url]) => {
      const t = await loader.loadAsync(url);
      t.flipY = false;
      t.colorSpace = T.SRGBColorSpace;
      t.magFilter = t.minFilter = T.LinearFilter;
      t.generateMipmaps = false;
      textures[name] = t;
    }),
  );
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false });
  renderer.setClearColor(0x28213d);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, -1, 1, 0, 20);
  camera.position.z = 10;
  let w,
    h,
    rect,
    zoom = 1,
    lens,
    dpr;
  function project() {
    lens = projection(rect, zoom);
    ({ w, h } = lens);
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = -h / 2;
    camera.bottom = h / 2;
    camera.updateProjectionMatrix();
  }
  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    rect = bounds;
    project();
    dpr = devicePixelRatio;
    renderer.setDrawingBufferSize(rect.width, rect.height, Math.min(dpr, 1.6));
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);
  function setZoom(value) {
    zoom = value;
    project();
  }

  // Original fixed-point quads and group parallax factors from alien_outpost.map.
  const layers = new Map();
  for (const [name, px, py, ...q] of data.map.quads) {
    const alpha = q[16],
      key = [name, px, py, alpha].join('/');
    if (!layers.has(key))
      layers.set(key, {
        px,
        py,
        b: new Batch(scene, textures[name], 64, layers.size, false, alpha / 255),
      });
    const { b } = layers.get(key);
    for (let i = 0; i < 8; i += 2)
      b.vertex(q[i] / 1024, q[i + 1] / 1024, q[i + 8] / 1024, q[i + 9] / 1024);
  }
  for (const { b } of layers.values()) b.flush();

  // Cull distant tiles in blocks and reuse the same hull texture on both layers.
  const chunks = [];
  for (const layer of data.map.tiles) {
    const cells = bytes(layer);
    for (let y = 0; y < 120; y += 24)
      for (let x = 0; x < 270; x += 24) {
        let block;
        for (let j = y; j < Math.min(120, y + 24); j++)
          for (let i = x; i < Math.min(270, x + 24); i++) {
            const n = cells[j * 270 + i];
            if (!n) continue;
            if (!block) block = new Batch(scene, textures.ao_hull, 576, 50 + chunks.length);
            block.quad(
              16 + i * 32,
              16 + j * 32,
              32.04,
              32.04,
              (n % 16) * 64 + 0.5,
              (n >> 4) * 64 + 0.5,
              63,
              63,
            );
          }
        if (block) {
          block.flush();
          chunks.push({ x: x * 32, y: y * 32, mesh: block.mesh });
        }
      }
  }
  const batch = (name, n, z, alpha) => new Batch(scene, textures[name], n, z, true, alpha);
  const terrain = bytes(data.map.collision);
  const cable = batch('gum', 480, 200),
    gun = batch('blaster', 48, 201);
  const hands = createHands((name,n,z)=>batch(name,3*n,z));
  const feet = batch('feet', 12, 203),
    body = batch('volt', 864, 204);
  const bolts = batch('blaster', 144, 206),
    fx = batch('combat', 60, 199, 0.78);
  const dust = batch('particles', 40, 197, 0.48),
    sparks = batch('flux', 40, 198, 0.81);
  const shield = createShield(batch, terrain), secondShield = createShield(batch, terrain);
  const hammer = batch('gum', 480, 201), splash = batch('gum', 72, 209);
  const partner = new Float32Array(34), cover = new Float32Array(24);
  let cast = -100, release = -100, lastX = 0, lastY = 0, attached = false;
  const launcher = createLauncher(batch, terrain);
  const drawSupplies = createSupplies(batch);
  const active = [...launcher.batches, ...shield.batches, ...secondShield.batches, hammer, splash, cable, gun, hands.batch, feet, body, bolts, fx, dust, sparks];
  const extra = new Map();
  function rig(id) {
    if(!extra.has(id)) {
      const shield=createShield(batch,terrain), launcher=createLauncher(batch,terrain);
      active.push(...shield.batches,...launcher.batches);
      extra.set(id,{shield,launcher});
    }
    return extra.get(id);
  }
  const marker = document.getElementById('marker');
  const motes = [], impacts = [];
  function reset() {
    motes.length = impacts.length = 0;
    for(const r of extra.values()) { r.shield.reset(); r.launcher.reset(); }
    shield.reset();
    secondShield.reset();
    launcher.reset();
    cast = release = -100;
    attached = false;
    cover.fill(0);
  }
  function effects(st, shots, bubbles, load) {
    launcher.effects(st[28], bubbles, load, impacts);
    for (let i = 0; i < shots.length; i += 5) {
      if (shots[i + 4] < 2) continue;
      const x = shots[i + 2], y = shots[i + 3];
      impacts.push({ x, y, kind: shots[i + 4], born: st[28],
        angle: Math.atan2(y - shots[i + 1], x - shots[i]) });
    }
    while (impacts.length && st[28] - impacts[0].born >= 8) impacts.shift();
    if (st[6] > 0) {
      if (!attached) cast = st[28];
      attached = true;
      lastX = st[4];
      lastY = st[5];
    } else if (attached) {
      attached = false;
      release = st[28];
    }
    if (!st[28]) reset();
    const add = (b, x, y, vx, vy, u, v, scale, lifetime, rotation = 0) => {
      if (motes.length < 40)
        motes.push({ b, x, y, vx, vy, u, v, scale, lifetime, rotation, born: st[28] });
    };
    if (st[23] > 0)
      for (const side of [-1, 1])
        add(
          dust,
          st[0] + 9 * side,
          st[1] + 12,
          side * 1.3 * st[23] - 0.08 * st[2],
          -0.88,
          0,
          64,
          9 + 13 * st[23],
          10,
        );
    if (st[24] > 0) {
      const a = Math.atan2(st[3], st[2]);
      add(
        dust,
        st[0] - Math.cos(a) * 28,
        st[1] - Math.sin(a) * 28,
        st[2] * 0.18,
        st[3] * 0.18,
        0,
        0,
        18 + 17 * st[24],
        6,
        a,
      );
    }
    if (st[7] & 8) for (const side of [-1, 1]) add(sparks, st[4], st[5], side * 1.8, -1.2, 64, 0, 18, 8);
    if (st[7] & 16) add(sparks, st[4], st[5], 0, -1, 320, 0, 28, 8);
  }

  function draw(old, st, shots, t, angle, defense, m, prev, blaster, load, bubbles, supplies, sim, match) {
    if (dpr !== devicePixelRatio) resize();
    const x = mix(old[0], st[0], t),
      y = mix(old[1], st[1], t);
    camera.position.x = x;
    camera.position.y = y;
    for (const { px, py, b } of layers.values()) {
      b.mesh.position.set(x * (1 - px / 100), y * (1 - py / 100), 0);
      // Cover wide and portrait views at minimum zoom with the sky alone.
      if (px === 2) b.mesh.scale.setScalar(Math.max(1, w / 1500, h / 1060));
    }
    for (const chunk of chunks)
      chunk.mesh.visible =
        chunk.x < x + w / 2 &&
        chunk.y < y + h / 2 &&
        chunk.x + 768 > x - w / 2 &&
        chunk.y + 768 > y - h / 2;
    const time = st[28] + t;
    const now = time * defense[7];
    drawSupplies(supplies, time);
    launcher.draw(time, t, load, bubbles);
    launcher.trail(match?.current.reactions.local ?? reactions.local, now, x, y, st[2], st[3]);
    if (m[1]) {
      const px = mix(prev[12], m[12], t), py = mix(prev[13], m[13], t);
      marker.style.transform = 'translate(-50%, -100%) translate(' +
        ((px - x) * rect.width / w) + 'px,' + ((py - y - 37) * rect.height / h) + 'px)';
      const name = m[1] === 2 ? '+ ALLIÉ' : m[16] ? 'GARDE ' + Math.ceil(m[19] / 50) + ' s' : 'RIVAL';
      const status = m[0] === 1 ? name : name + ' · ' + blaster[4] + ' PV';
      if (marker.textContent !== status) marker.textContent = status;
      const hurt = !m[11] && m[7] < 24;
      const back = m[1] === 4, age = m[7] + t;
      const attackAge = m[3] - m[20] + t;
      partner[10] = m[16] ? 2 : attackAge < 8 ? 3 : 0;
      partner[17] = Math.max(0, 1 - Math.abs(time % 156 - 145) / 3);
      partner[28] = st[28];
      partner[30] = m[16];
      for (const side of [-1, 1])
        feet.quad(px + 8 * side, py + 11, 16, 8.6, 18, 47, 92, 50, hurt ? 0.45 * side : 0, !back);
      launcher.trail(reactions.partner, now, px, py, m[14], m[15]);
      partner[2] = m[14];
      partner[3] = m[15];
      const pose = reactions.partner.sample(partner, now);
      posture(pose, back ? 1 : -1, m[1] === 5 ? attackAge : Infinity, back ? 1 : -1, !blaster[4]);
      const frame = portrait(body, pose, px, py + 11, back ? 1 : -1, 0);
      if (reactions.partner.band === 'DEFEAT') {
        const age = now - reactions.partner.action.start;
        if (age < 600)
          fx.quad(px, py - 32, 21, 21, 480, 0, 64, 64, age * 0.014);
      }
      const held = m[16] ? [{x: back ? 29 : -29,y:0}] :
        m[1] === 5 && blaster[4] ? mallet(hammer, px, py, Math.PI, time, attackAge, m[11] && age < 12, m[21]) : null;
      hands.draw(px, py, frame, back ? 1 : -1, held, null, !blaster[4]);
      cover.set(defense.subarray(0, 8));
      cover[18] = m[17];
      cover[19] = m[18];
      cover[14] = !m[11] && m[10] ? 3 : 0;
      cover[15] = px + m[25];
      cover[16] = py + m[26];
      cover[17] = st[28] - m[7];
      for (const hit of impacts) {
        if (hit.kind !== 3 || hit.born < cover[17]) continue;
        cover[14] = 1;
        cover[15] = hit.x;
        cover[16] = hit.y;
        cover[17] = hit.born;
      }
      secondShield.draw(cover, partner, px, py, t);
    }
    if(match) {
      for(const p of match.actors) {
        if(p.sim===sim || !p.active) continue;
        const u=mix(p.old[0],p.s[0],t),v=mix(p.old[1],p.s[1],t);
        const r=rig(p.id);
        r.launcher.draw(time,t,p.sim.launcher,p.sim.bubbles);
        const visible=match.visible(p,u,v,x,y);
        if(visible) r.launcher.trail(p.reactions.local,now,u,v,p.s[2],p.s[3]);
        drawActor(u,v,p.angle,p.old,p.sim,r.shield,r.launcher,p.reactions.local,p.flag,false,visible);
      }
      match.overlay(x,y,w,h,t);
    }
    drawActor(x,y,angle,old,sim,shield,launcher,match?.current.reactions.local??reactions.local,match?.current.flag,true,true);
    function drawActor(x,y,angle,old,sim,shield,launcher,actor,carrying,local,visible) {
      const {state:st,hammer:m,blaster,launcher:load,shots,defense,supplies}=sim;
      const ax=Math.cos(angle),ay=Math.sin(angle),flip=ax<0;
      if(visible) {
        if (m[7] < 13) splat(splash, m[8], m[9], Math.atan2(m[23], m[22]), m[7] + t);
        let weapon, rope, swingAge = Infinity;
        let facing = flip ? -1 : 1;
        const retract = !local ? 1 : clamp((time - release) / 5);
        // Never stretch the cosmetic release tail back through a platform.
        if (st[6] > 0 || (retract < 1 && sim.engine.ropeClear(x,y,lastX,lastY))) {
          // Query a copy of the simulation path at the interpolated player
          // position. Only the last section receives the remaining slack.
          const path = st[6] === 5 ? sim.ropePath(x,y) : null;
          const n = path?.[0] || 0;
          const hx = n ? path[2] : st[6] <= 0 ? mix(lastX, x, retract) : old[6] > 0 ? mix(old[4], st[4], t) : st[4],
            hy = n ? path[3] : st[6] <= 0 ? mix(lastY, y, retract) : old[6] > 0 ? mix(old[5], st[5], t) : st[5];
          const dir = Math.atan2(hy - (n>1 ? path[5] : y), hx - (n>1 ? path[4] : x));
          const dx = Math.cos(dir), dy = Math.sin(dir);
          const tension = mix(old[33], st[33], t);
          const tipX = n ? path[2*n] : hx, tipY = n ? path[2*n+1] : hy;
          if(n && local) {
            lastX = tipX;
            lastY = tipY;
          }
          const slack = n ? Math.max(0, mix(old[32],st[32],t) - path[1] - Math.hypot(tipX-x,tipY-y)) : 0;
          const strand = drawCable(cable, terrain, x, y, tipX, tipY, slack,
            mix(old[2], st[2], t), mix(old[3], st[3], t), tension, sim.engine.ropeClear);
          for(let i=2; i<2*n; i+=2) {
            drawCable(cable,terrain,path[i],path[i+1],path[i+2],path[i+3],0,0,0,tension);
            // A small gum bead covers the two strip ends on a sharp bend.
            cable.quad(path[i+2],path[i+3],8,8,420,674,152,156,dir);
          }
          const spread = st[6] === 5 ? 1 + 0.27 * Math.sin((time - cast) * 1.5) * Math.exp(-(time - cast) / 10) : 0.55;
          cable.quad(hx, hy, 17, 23 * spread, 0, 680, 256, 288, dir);
          if (st[6] === 5) cable.quad(hx - dx * 7, hy - dy * 7, 8, 8, 420, 674, 152, 156, dir);
          if (st[6] > 0) {
            const hold = 24 + Math.max(0,-dy)*9 + Math.min(2,tension);
            rope = strand || (n > 1 ? {x:tipX-x,y:tipY-y} : {x:dx*hold,y:dy*hold});
          }
        }
        shield.draw(defense, st, x, y, t, m);
        if (!supplies[0] || carrying) {
          // During the KO both wrists hang loose. No floating held sprite.
          weapon = null;
        } else if (st[30]) {
          weapon = [{x:29*ax,y:29*ay}];
        } else if (m[0] === 2) {
          weapon = cannon(launcher.barrel, x, y, angle, load, t);
        } else if (m[0] === 1) {
          const age = m[4] + t;
          const impact = Math.atan2(m[6], m[5]);
          const delta = Math.atan2(Math.sin(angle - impact), Math.cos(angle - impact));
          const dir = angle - delta * clamp((17.5 - age) / 7.5);
          swingAge = age;
          facing = Math.cos(dir) < 0 ? -1 : 1;
          weapon = mallet(hammer, x, y, dir, time, age, !m[11] && m[7] === m[4] - 7, m[21]);
        } else {
          weapon = drawBlaster(gun, x, y, angle, st[27] + t, blaster[5]);
        }
        // One support plane for both soles. The core rests 14 units above
        // the last free pixel. Positive Y points down in this camera.
        const support = y + 15;
        const air = 1 - mix(old[9], st[9], t);
        const speed = mix(old[2], st[2], t);
        const walk = (1 - air) * clamp(Math.abs(speed) / 6);
        const phase = (x / 100) * TAU;
        const stride = walk * Math.sin(phase);
        const lift = walk * Math.cos(phase);
        const slide = mix(old[16], st[16], t);
        const kick = mix(old[15], st[15], t);
        // ag_volt.png, left 128px cell. Opaque bounds [19,109) x [48,96).
        // Rotate the cropped shoe about its sole, independent of the face.
        const scale = 22 / 128;
        const halfHeight = 24 * scale;
        for (let side = -1; side <= 1; side += 2) {
          const swing = Math.max(0, side * lift);
          const roll = side * (air * (0.28 + kick) + swing * 0.22);
          const soleX = x + side * (8 + stride * 4 + air * 2) + slide;
          const soleY = support - swing * 3 - air * 1.5;
          feet.quad(
            soleX + Math.sin(roll) * halfHeight,
            soleY - Math.cos(roll) * halfHeight,
            92 * scale,
            50 * scale,
            18,
            47,
            92,
            50,
            roll,
            flip,
          );
        }
        // Overlap only the cuffs. Keep the contact point stable on landing.
        const pose = actor.sample(st, now);
        posture(pose, facing, swingAge, ax, !supplies[0]);
        const frame = portrait(
          body,
          pose,
          x - ax * st[21] * 1.35,
          support - halfHeight - ay * st[21] * 1.35 - Math.abs(lift),
          ax,
          ay,
        );
        hands.draw(x, y, frame, facing, weapon, rope, !supplies[0]);
      }
      for (let i = 0; i < shots.length; i += 5) {
        if (!shots[i + 4]) continue;
        const sx = mix(shots[i], shots[i + 2], t),
          sy = mix(shots[i + 1], shots[i + 3], t);
        const dx = shots[i + 2] - shots[i], dy = shots[i + 3] - shots[i + 1];
        if (shots[i + 4] === 1)
          pellet(bolts, sx, sy, dx || dy ? Math.atan2(dy, dx) : angle, blaster[6], Math.hypot(dx, dy));
      }
    }
    for (const hit of impacts) burst(bolts, hit, time - hit.born);
    if (st[25]) fx.quad(x, y + 14, 68 - 28 * st[25], 11, 640, 384, 128, 128);
    if (st[26]) fx.quad(x, y - 31, 20 * st[26], 20 * st[26], 480, 0, 64, 64);
    for (let i = motes.length - 1; i >= 0; i--) {
      const m = motes[i],
        age = st[28] + t - m.born;
      if (age >= m.lifetime) {
        motes.splice(i, 1);
        continue;
      }
      const size = m.scale * (1 - age / m.lifetime);
      m.b.quad(m.x + m.vx * age, m.y + m.vy * age, size, size, m.u, m.v, 64, 64, m.rotation);
    }
    for (const b of active) b.flush();
    renderer.render(scene, camera);
  }
  return {
    draw,
    reset,
    effects,
    setZoom,
    aim: (x, y) => lens.aim(x, y),
  };
}
