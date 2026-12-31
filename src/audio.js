// Procedural Web Audio API synthesizer (zero external assets required)
// Includes DynamicsCompressorNode limiter so SFX & music stay loud, punchy, and clip-free.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.muted = false;
    this.coinStreak = 0;
    this.lastCoinTime = 0;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicPlaying = false;
    this.baseVolume = 0.85;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.baseVolume;
      this.master.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : this.baseVolume, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  _ready() {
    if (!this.ctx || !this.master || this.muted) return false;
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx.state === "running";
  }

  _tone(type, freqStart, freqEnd, duration, gainPeak = 0.3, delay = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + duration);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.025);
  }

  _noise(duration, freq, gainPeak = 0.24, q = 1.2) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const bufSize = Math.max(128, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  playLane() {
    this._tone("triangle", 320, 540, 0.085, 0.28);
    this._noise(0.055, 1600, 0.08, 1.5);
  }

  playJump(superJump = false) {
    if (superJump) {
      this._tone("triangle", 260, 880, 0.22, 0.42);
      this._tone("sine", 420, 1180, 0.24, 0.28, 0.03);
    } else {
      this._tone("triangle", 260, 620, 0.14, 0.36);
      this._tone("sine", 420, 740, 0.11, 0.18, 0.02);
    }
  }

  playRoll() {
    this._noise(0.18, 520, 0.32, 0.85);
    this._tone("triangle", 240, 95, 0.16, 0.26);
  }

  playLand() {
    this._tone("sine", 145, 50, 0.095, 0.28);
    this._noise(0.05, 320, 0.12, 1.0);
  }

  playCoin() {
    const now = performance.now();
    if (now - this.lastCoinTime < 460) {
      this.coinStreak = Math.min(12, this.coinStreak + 1);
    } else {
      this.coinStreak = 0;
    }
    this.lastCoinTime = now;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
    const semi = scale[this.coinStreak] ?? 0;
    const base = 784 * Math.pow(2, semi / 12);
    this._tone("sine", base, base * 1.02, 0.11, 0.34);
    this._tone("triangle", base * 1.5, base * 1.52, 0.13, 0.2, 0.035);
  }

  playPowerup() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this._tone("triangle", n, n * 1.02, 0.16, 0.36, i * 0.055));
  }

  playZoneChange() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => this._tone("sine", n, n, 0.24, 0.18, i * 0.07));
  }

  playBoardOn() {
    this._tone("sawtooth", 200, 680, 0.22, 0.24);
    this._tone("triangle", 400, 980, 0.26, 0.3, 0.04);
  }

  playBoardBreak() {
    this._noise(0.3, 1200, 0.44, 0.7);
    this._tone("sawtooth", 540, 85, 0.28, 0.34);
  }

  playStumble() {
    this._noise(0.22, 340, 0.38, 0.8);
    this._tone("sawtooth", 210, 75, 0.24, 0.34);
    // Whistle warning from guard
    this._tone("sine", 1480, 1740, 0.09, 0.22, 0.12);
    this._tone("sine", 1640, 1340, 0.11, 0.22, 0.22);
  }

  playCrash() {
    this._noise(0.42, 620, 0.52, 0.6);
    this._tone("sawtooth", 190, 42, 0.4, 0.46);
    this._tone("square", 115, 38, 0.34, 0.26, 0.04);
  }

  playHorn() {
    // Deep resonant temple gong warning for oncoming river rafts/stone blocks
    this._tone("sine", 146.83, 142, 0.65, 0.24);
    this._tone("triangle", 220, 215, 0.5, 0.14, 0.02);
    this._tone("sine", 293.66, 286, 0.36, 0.08, 0.04);
  }

  playClick() {
    this._tone("triangle", 540, 740, 0.07, 0.28);
  }

  startMusic() {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.musicStep = 0;

    // Upbeat 16-step arcade groove (funky bass + bright lead + punchy drums)
    const bass = [110, 0, 110, 130.81, 146.83, 0, 130.81, 98, 110, 0, 110, 164.81, 146.83, 130.81, 123.47, 98];
    const lead = [523.25, 0, 659.25, 0, 587.33, 523.25, 493.88, 0, 523.25, 0, 783.99, 0, 659.25, 587.33, 523.25, 0];
    const bpm = 138;
    const stepMs = (60 / bpm / 2) * 1000;

    this.musicTimer = setInterval(() => {
      if (!this.musicPlaying || !this.ctx || this.muted) return;
      if (this.ctx.state !== "running") {
        this.ctx.resume().catch(() => {});
        return;
      }
      const i = this.musicStep % 16;

      // Punchy kick on 1, 3, 5, 7...
      if (i % 4 === 0 || i === 10) {
        this._tone("sine", 145, 42, 0.12, 0.34);
      }
      // Snappy snare/clap on backbeats
      if (i % 8 === 4) {
        this._noise(0.09, 1900, 0.16, 0.85);
        this._tone("triangle", 220, 120, 0.06, 0.12);
      }
      // Crisp off-beat hi-hat
      if (i % 2 === 1) {
        this._noise(0.035, 7200, 0.085, 2.0);
      }
      // Bouncy bassline
      if (bass[i] > 0) {
        this._tone("sawtooth", bass[i], bass[i] * 0.98, 0.14, 0.1);
        this._tone("triangle", bass[i] * 2, bass[i] * 1.98, 0.11, 0.08);
      }
      // Catchy synth melody
      if (lead[i] > 0) {
        this._tone("triangle", lead[i], lead[i], 0.12, 0.12);
        this._tone("square", lead[i], lead[i], 0.06, 0.038);
      }
      this.musicStep++;
    }, stepMs);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
