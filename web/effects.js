// All cues are triggered on confirmed steps. Only the audio clock schedules tails.
const levels = {
  heal: .17, pellets: .14, pod: .17,
  boink: .27, swing: .095, wobble: .075, plop: .19, splatch: .16, ploc: .14, empty: .14,
  inflate: .14, ploing: .23, deflate: .115, ready: .08, zip: .16, stick: .14,
  stretch: .062, retract: .115,
  fwoop: .21, slap: .17, hiss: .066, squeal: .093, kablopop: .29, hollow: .14,
};

export class EffectsBus {
  constructor(audio, clips) {
    this.audio = audio;
    this.clips = clips;
    this.master = audio.createGain();
    this.master.connect(audio.destination);
    this.next = {};
    this.active = new Set();
  }
  stop() {
    for (const source of this.active) source.stop();
    this.active.clear();
  }
  setVolume(amount) {
    this.master.gain.value = amount;
    if (!amount) this.stop();
  }
  play(key, rate = 1, delay = 0) {
    const variants = this.clips[key];
    if (!variants?.length || !this.master.gain.value) return;
    const index = this.next[key] || 0;
    this.next[key] = (index + 1) % variants.length;
    const source = this.audio.createBufferSource();
    const level = this.audio.createGain();
    source.buffer = variants[index];
    source.playbackRate.value = rate;
    level.gain.value = levels[key] ?? .21;
    source.connect(level).connect(this.master);
    this.active.add(source);
    source.onended = () => this.active.delete(source);
    source.start(this.audio.currentTime + delay);
  }
}

export class EquipmentCues {
  constructor() { this.reset(); }
  reset() {
    this.nextStretch = 0;
  }
  step(s, old, guard, previousGuard, sound) {
    if (guard === 1 && previousGuard !== 1) sound('inflate');
    if (guard === 2 && previousGuard === 1) sound('deflate');
    if (guard === 0 && previousGuard === 2) sound('ready');

    // A nearby wall can turn a launch into an attachment within a single step.
    const flying = 4, grabbed = 5;
    const active = s[6] === flying || s[6] === grabbed;
    if (!old[6] && (active || (s[7] & 8))) sound('zip');
    if (s[6] === grabbed && old[6] !== grabbed) sound('stick');
    if ((old[6] === flying || old[6] === grabbed) && !active) sound('retract');
    if (s[32] && old[32] && s[32] !== old[32] && s[28] >= this.nextStretch) {
      sound('stretch', s[32] > old[32] ? .9 : 1.12);
      this.nextStretch = s[28] + 15;
    }
  }
}
