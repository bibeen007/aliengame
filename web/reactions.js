// Presentation only. All ages come from confirmed 50 Hz simulation steps.
export const tuning = {
  low: 0.5, critical: 0.25, repeatedMs: 1450, replyMs: 580, expiryChance: 0.35,
  normalMs: 240, lowMs: 280, criticalMs: 320, launchMs: 420, blockMs: 340,
  referenceImpulse: 40,
};

// Existing painted cells in characters/volt.png, with independent mesh poses below.
export const faces = {
  IDLE: 0, SMUG: 0, FOCUSED: 2, ANGRY: 3, HURT: 5, SHOCKED: 4, PANIC: 7,
  DIZZY: 4, LAUGH: 1, CRITICAL: 5, VICTORY: 8, DEFEAT: 9, WORRIED: 6,
};
const flinches = ['HURT', 'SHOCKED', 'PANIC'];
const priority = { pickup: 0, reply: 0, expiry: 1, block: 2, launch: 3, blast: 4, damage: 4, down: 5 };
const saturate = x => Math.max(0, Math.min(1, x));
const ease = x => x * x * (3 - 2 * x);

export function healthBand(hp, max, config = tuning) {
  if (hp <= 0) return 'DEFEAT';
  if (hp <= max * config.critical) return 'CRITICAL';
  return hp <= max * config.low ? 'WORRIED' : 'IDLE';
}

class Actor {
  constructor(id) {
    this.id = id;
    // Extend the 34 presentation fields with pupil X/Y and brow asymmetry.
    this.pose = new Float32Array(37);
    this.variant = -1;
    this.reset();
  }
  reset() {
    this.band = 'IDLE';
    this.lastDamage = -Infinity;
    this.action = null;
  }
  react(kind, face, voice, now, duration, speak, intensity = 1, side = 1) {
    const old = this.action;
    if (old && now < old.end && priority[kind] < priority[old.kind]) return;
    this.action = { kind, face, start: now, end: now + duration, intensity, side };
    speak(this.id, voice);
  }
  damage(now, speak) {
    const repeat = now - this.lastDamage < tuning.repeatedMs;
    this.lastDamage = now;
    if (this.band === 'DEFEAT') {
      this.react('down', 'DEFEAT', 'DEATH', now, Infinity, speak);
      return;
    }
    this.variant = (this.variant + 1) % flinches.length;
    const critical = this.band === 'CRITICAL', low = this.band === 'WORRIED';
    const voice = critical ? 'DAMAGE_CRITICAL' : low ? 'DAMAGE_LOW' :
      repeat ? 'DAMAGE_REPEATED' : 'DAMAGE_LIGHT';
    this.react('damage', flinches[this.variant], voice, now,
      critical ? tuning.criticalMs : low ? tuning.lowMs : tuning.normalMs, speak);
  }

  // Operate on a scratch copy, never on the WASM view. The feet and weapon
  // retain their original anchors. The portrait mesh keeps its area constant.
  sample(base, now) {
    const p = this.pose;
    p.set(base);
    p.fill(0, 34);
    if (this.band === 'WORRIED' || this.band === 'CRITICAL') {
      const panic = this.band === 'CRITICAL';
      p[10] = faces[this.band];
      p[18] = panic ? 0.8 : 0.45;
      p[19] = panic ? 0.45 + 0.3 * Math.sin(now * 0.032) : -0.15;
      p[12] += (panic ? 0.047 : 0.012) * Math.sin(now * (panic ? 0.043 : 0.012));
      p[17] = 0;
      p[34] = panic ? Math.sin(now * 0.033) * 0.017 : -0.012;
      p[35] = panic ? Math.cos(now * 0.029) * 0.014 : 0.008;
    }
    const a = this.action;
    if (!a || now >= a.end) return p;
    const age = now - a.start;
    let face = a.face;
    const progress = saturate(age / (a.end - a.start));
    const weight = 1 - ease(saturate((progress - 0.48) / 0.52));
    const snap = Math.exp(-age / 95) * Math.cos(age * 0.039);
    let stretch = 0, tilt = 0, lid = 0, jaw = 0, brow = 0;
    if (a.kind === 'down') {
      // The KO pose lasts until respawn. Never turn a local KO into a match result.
      face = age < 180 ? 'PANIC' : age < 460 ? 'DIZZY' : 'DEFEAT';
      stretch = -0.12 * snap - 0.065 * ease(saturate(age / 500));
      tilt = Math.sin(age * 0.023) * 0.22 * Math.exp(-age / 300) - 0.09;
      if (face === 'DIZZY') {
        p[34] = 0.044 * Math.cos(age * 0.042);
        p[35] = 0.039 * Math.sin(age * 0.042);
      }
      jaw = age < 180 ? 0.65 : 0;
      lid = age < 70 ? 0.85 * (1 - age / 70) : 0;
      brow = Math.exp(-age / 200);
    } else if (a.kind === 'damage') {
      const squint = 1 - ease(saturate(age / 80));
      lid = squint * (face === 'SHOCKED' ? 0.52 : 0.94);
      stretch = -0.125 * snap;
      tilt = (face === 'PANIC' ? 0.19 : 0.12) + 0.045 * snap;
      p[34] -= 0.026 * snap;
      p[35] -= 0.025 * weight;
      brow = 1 - 1.65 * squint;
      jaw = 0.84 - 0.68 * squint;
      if (face === 'HURT' && age < 42) face = 'ANGRY';
    } else if (a.kind === 'launch' || a.kind === 'blast') {
      stretch = -a.intensity * (0.055 + 0.085 * snap);
      tilt = a.side * a.intensity * (0.26 + 0.08 * snap);
      brow = 0.9;
      jaw = 0.6 + 0.2 * Math.cos(age * 0.034);
    } else {
      stretch = -0.065 * snap;
      tilt = a.kind === 'block' ? -0.115 : 0.13;
      brow = 0.85;
      jaw = a.kind === 'block' ? -0.35 : 0.75;
      if (a.kind === 'block') p[36] = weight * 0.055;
    }
    // Blink across the return to hide the painted cell change.
    if (progress < 0.83) p[10] = faces[face];
    p[11] = Math.max(-0.18, Math.min(0.18, p[11] + weight * stretch));
    p[12] += weight * tilt;
    p[14] += weight * 0.14 * snap * a.side;
    p[17] = Math.max(lid, 0.88 * saturate(1 - Math.abs(progress - 0.83) / 0.16), p[17] * (1 - weight));
    p[18] += (brow - p[18]) * weight;
    p[19] += (jaw - p[19]) * weight;
    p[20] *= 1 - weight;
    return p;
  }
}

export class Reactions {
  constructor(speak, random = Math.random) {
    this.speak = speak;
    this.random = random;
    this.local = new Actor(0);
    this.partner = new Actor(1);
  }

  reset(sim) {
    this.local.reset();
    this.partner.reset();
    this.hp = sim.blaster[4];
    this.max = sim.supplies[1];
    this.health = sim.supplies[0];
    this.local.band = healthBand(this.health, this.max);
    this.guard = this.cover = 0;
    this.tick = sim.state[28];
    this.replyAt = null;
  }

  confirm({ state: s, blaster: b, hammer: m, defense: d, shots, bubbles, supplies }, holdingGuard) {
    const tick = s[28];
    if (tick <= this.tick) return; // Duplicate or stale snapshot in this round.
    this.tick = tick;
    const now = tick * d[7];
    const { local, partner, speak } = this;
    const lane = m[1];
    if (this.hp < b[4]) partner.reset();
    partner.band = healthBand(b[4], this.max);
    let blocked = false, body = false;
    for (let i = 4; i < shots.length; i += 5) {
      if (shots[i] === 3) blocked = true;
      if (shots[i] === 4) body = true;
    }
    local.band = healthBand(supplies[0], this.max);
    if (supplies[0] < this.health) local.damage(now, speak);
    this.health = supplies[0];
    for (let i = 4; i < supplies.length; i += 8) {
      if (supplies[i+6] && this.random() < .65) {
        const actor = supplies[i+5] === 0 ? local : partner;
        actor.react('pickup', 'LAUGH', supplies[i] ? 'AMMO_PICKUP' : 'HEALTH_PICKUP', now, 360, speak);
      }
    }
    let selfPush = 0, otherPush = 0, blastDamage = 0;
    for (let i = 0; i < bubbles.length; i += 12) {
      if (bubbles[i] === 4) blocked = true;
      if (bubbles[i] !== 3) continue;
      selfPush = Math.max(selfPush, bubbles[i + 8]);
      otherPush = Math.max(otherPush, bubbles[i + 9]);
      blastDamage += bubbles[i + 10];
    }
    if (lane && (body || blastDamage) && b[4] < this.hp) {
      if (!blastDamage || !b[4]) partner.damage(now, speak);
      // Let the defeated rival finish speaking before the shooter's comeback.
      if (b[4] === 0 && lane !== 2) this.replyAt = now + tuning.replyMs;
    }
    if (this.replyAt !== null && now >= this.replyAt) {
      if (lane && !b[4]) local.react('reply', 'LAUGH', 'KILL', now, 480, speak);
      this.replyAt = null;
    }
    this.hp = b[4];
    if (lane && m[7] === 0) {
      const ally = lane === 2;
      const victim = m[11] ? local : partner;
      const force = Math.hypot(m[22], m[23]) / tuning.referenceImpulse;
      victim.react('launch', ally ? 'LAUGH' : 'PANIC', ally ? 'ALLY_BOOST' : 'HAMMER_HIT',
        now, tuning.launchMs, speak, Math.min(1.35, force), Math.sign(m[22]));
    }
    // Prioritize the KO over a launch and coalesce simultaneous bursts per actor.
    if (selfPush) local.react('blast', 'SHOCKED', 'BLAST', now, tuning.launchMs, speak,
      Math.min(1, selfPush / 24), Math.sign(s[2]));
    if (otherPush && b[4]) partner.react('blast', 'PANIC', 'BLAST', now, tuning.launchMs, speak,
      Math.min(1, otherPush / 24), Math.sign(m[14]));
    if (blocked && (lane || (d[14] === 1 && d[17] === tick)))
      (lane ? partner : local).react('block', 'SMUG', 'SHIELD_BLOCK', now, tuning.blockMs, speak);
    if (holdingGuard && this.guard === 1 && d[20] === 2 && this.random() < tuning.expiryChance)
      local.react('expiry', 'SHOCKED', 'SHIELD_EXPIRED', now, tuning.normalMs, speak);
    if (lane && this.cover === 1 && m[24] === 2 && this.random() < tuning.expiryChance)
      partner.react('expiry', 'SHOCKED', 'SHIELD_EXPIRED', now, tuning.normalMs, speak);
    this.guard = d[20] === 1 ? d[21] : 0;
    this.cover = m[24] === 1 ? m[19] : 0;
  }
}
