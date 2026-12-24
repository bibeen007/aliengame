// [priority, probability]. A bank maps each category to several decoded clips.
// Empty categories remain silent. Future events have no gameplay emitters here.
export const policy = {
  DAMAGE_LIGHT: [70, 1], DAMAGE_LOW: [75, 1], DAMAGE_CRITICAL: [80, 1],
  DAMAGE_REPEATED: [70, 1], BLAST: [70, 1], HAMMER_HIT: [60, 1], ALLY_BOOST: [50, 0.85],
  SHIELD_BLOCK: [25, 0.33], SHIELD_EXPIRED: [20, 0.6],
  START:[92,1],STEAL:[90,1],DROP:[92,1],RECOVER:[91,1],RETURN:[91,1],
  CAPTURE:[96,1],MINUTE:[55,1],OVERTIME:[99,1],
  KILL: [90, 0.7], DEATH: [100, 1],
  HEALTH_PICKUP: [15, 0.25], AMMO_PICKUP: [15, 0.25],
  FLAG_CAPTURE: [50, 0.7], FLAG_RETURN: [40, 0.5],
  VICTORY: [101, 1], DEFEAT: [101, 1], TAUNT: [5, 0.2], LAUGH: [10, 0.3],
};
export const limits = { gapMs: 1000, simultaneous: 3, fullDistance: 128, silentDistance: 900, gain: 0.22 };
export const volumeKey = 'aliengame.voices.v1';

export class VoiceBus {
  constructor(audio, options = limits, random = Math.random) {
    this.audio = audio;
    this.options = options;
    this.random = random;
    this.active = new Map();
    this.last = new Map();
    this.previous = new Map();
    this.master = audio.createGain();
    this.master.connect(audio.destination);
  }

  setVolume(value) {
    this.master.gain.value = Math.max(0, Math.min(1, value));
    if (!value) this.stop();
  }
  stop() {
    for (const playing of this.active.values()) playing.source.stop();
    this.active.clear();
  }

  play(actor, category, bank, distance) {
    // Reuse Volt's cries of panic, without duplicating the samples in the build.
    const clips = bank?.[category] ?? (category === 'BLAST' ? bank?.HAMMER_HIT : null);
    if (!clips?.length || !this.master.gain.value || !policy[category]) return false;
    const { gapMs, simultaneous, fullDistance, silentDistance, gain } = this.options;
    const [priority, probability] = policy[category];
    const time = this.audio.currentTime * 1000;
    const last = this.last.get(actor);
    if (distance >= silentDistance || this.random() >= probability) return false;
    // A death can interrupt anything. Urgent damage may replace a quip,
    // but ordinary successive impacts must still respect the per-actor gap.
    if (last && time - last.time < gapMs && category !== 'DEATH' && priority<=100 &&
        !(priority >= 70 && last.priority < 70)) return false;

    let replace = this.active.get(actor);
    if (!replace && this.active.size >= simultaneous) {
      for (const entry of this.active.values())
        if (!replace || entry.priority < replace.priority) replace = entry;
    }
    if (replace) {
      if (replace.priority >= priority) return false;
      replace.source.stop();
      this.active.delete(replace.actor);
    }
    const previous = this.previous.get(actor);
    const choices = clips.length > 1 ? clips.filter(clip => clip !== previous) : clips;
    const clip = choices[Math.floor(this.random() * choices.length)];
    const source = this.audio.createBufferSource();
    const level = this.audio.createGain();
    source.buffer = clip;
    source.playbackRate.value = 0.97 + this.random() * 0.06;
    const falloff = Math.max(0, (distance - fullDistance) / (silentDistance - fullDistance));
    level.gain.value = gain * (1 - falloff) ** 2;
    source.connect(level).connect(this.master);
    source.onended = () => {
      if (this.active.get(actor)?.source === source) this.active.delete(actor);
    };
    source.start();
    this.previous.set(actor, clip);
    this.active.set(actor, { actor, source, priority });
    this.last.set(actor, { time, priority });
    return true;
  }
}

// Keep working clips available even if one file cannot be decoded.
export async function decodeBanks(audio, encoded, bytes, onError) {
  const banks = Object.create(null);
  const pending = [];
  for (const [profile, groups] of Object.entries(encoded)) {
    const bank = banks[profile] = Object.create(null);
    for (const [category, files] of Object.entries(groups)) {
      const decode = async file => {
        try {
          return await audio.decodeAudioData(bytes(file).buffer);
        } catch {
          onError(profile, category);
          return null;
        }
      };
      pending.push(Promise.all(files.map(decode)).then(clips => {
        bank[category] = clips.filter(Boolean);
      }));
    }
  }
  await Promise.all(pending);
  return banks;
}
