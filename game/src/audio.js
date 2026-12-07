// Golden Hour Derby — synthesized sound: every effect is built with the
// Web Audio API at run time, so the game ships no audio files at all.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  click() { this._tone(660, 0.07, 'triangle', 0.18); }
  kick(power = 1) {
    this._noise(0.09, 0.35 * power, 900);
    this._tone(150, 0.1, 'sine', 0.3 * power, 60);
  }
  pass() { this._noise(0.06, 0.2, 1400); this._tone(320, 0.06, 'triangle', 0.12, 420); }
  bounce() { this._tone(180, 0.06, 'sine', 0.12, 90); }
  whistle(long = false) {
    this._tone(2350, long ? 0.5 : 0.16, 'square', 0.12);
    if (long) setTimeout(() => this._tone(2350, 0.4, 'square', 0.12), 550);
  }
  cheer() {
    this._noise(1.6, 0.5, 1100);
    this._tone(523, 0.35, 'triangle', 0.14, 784);
    setTimeout(() => this._tone(659, 0.35, 'triangle', 0.14, 880), 120);
    setTimeout(() => this._tone(784, 0.5, 'triangle', 0.16, 1046), 240);
  }
  groan() { this._noise(0.9, 0.25, 500); this._tone(220, 0.5, 'sawtooth', 0.05, 160); }
}
