// Procedural cozy Web Audio synth engine — zero external files required.

const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class CozyAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private scrapeSource: AudioBufferSourceNode | null = null;
  private scrapeFilter: BiquadFilterNode | null = null;
  private scrapeGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;
  private lastScrapeTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.42;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Build shared 1.5s soft white/pink-tinted noise buffer for snow scrape & boost
      const length = Math.floor(ctx.sampleRate * 1.5);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.05;
        b1 = 0.96 * b1 + white * 0.12;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + white * 0.45) * 0.9));
      }
      this.noiseBuffer = buffer;

      // Cozy engine purr (filtered triangle + gentle sub sine)
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 180;
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const engineOsc = ctx.createOscillator();
      engineOsc.type = 'triangle';
      engineOsc.frequency.value = 54;
      engineOsc.connect(engineFilter);

      const engineSubOsc = ctx.createOscillator();
      engineSubOsc.type = 'sine';
      engineSubOsc.frequency.value = 27;
      engineSubOsc.connect(engineFilter);

      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      engineSubOsc.start();

      this.engineOsc = engineOsc;
      this.engineSubOsc = engineSubOsc;
      this.engineGain = engineGain;

      // Continuous velocity-gated snow scrape loop
      const scrapeSrc = ctx.createBufferSource();
      scrapeSrc.buffer = buffer;
      scrapeSrc.loop = true;

      const scrapeFilter = ctx.createBiquadFilter();
      scrapeFilter.type = 'bandpass';
      scrapeFilter.frequency.value = 1150;
      scrapeFilter.Q.value = 1.1;

      const scrapeGain = ctx.createGain();
      scrapeGain.gain.value = 0;

      scrapeSrc.connect(scrapeFilter);
      scrapeFilter.connect(scrapeGain);
      scrapeGain.connect(master);
      scrapeSrc.start();

      this.scrapeSource = scrapeSrc;
      this.scrapeFilter = scrapeFilter;
      this.scrapeGain = scrapeGain;
      this.initialized = true;
    } catch {
      // Ignore Web Audio errors on restricted devices
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public updateLoop(speedNorm: number, scraping: boolean, boosting: boolean, active: boolean): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc || !this.scrapeGain || !this.scrapeFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const baseFreq = 48 + speedNorm * 46 + (boosting ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.05 + speedNorm * 0.065 + (boosting ? 0.04 : 0), now, 0.08);

    const scrapeLevel = scraping ? Math.min(0.22, 0.06 + speedNorm * 0.14 + (boosting ? 0.05 : 0)) : 0;
    this.scrapeGain.gain.setTargetAtTime(scrapeLevel, now, scraping ? 0.03 : 0.09);
    this.scrapeFilter.frequency.setTargetAtTime(boosting ? 1850 : 950 + speedNorm * 650, now, 0.05);
  }

  public playSnowPop(comboMult: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastScrapeTime < 0.048) return;
    this.lastScrapeTime = now;

    const noteIdx = Math.min(PENTATONIC_HZ.length - 1, Math.floor((comboMult - 1) + Math.random() * 2));
    const freq = PENTATONIC_HZ[noteIdx] * (1 + (Math.random() - 0.5) * 0.04);

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.065);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playDriftBurst(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Warm low thump
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(140, now);
    thump.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    tg.gain.setValueAtTime(0.24, now);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    thump.connect(tg);
    tg.connect(this.masterGain);
    thump.start(now);
    thump.stop(now + 0.2);

    // Sparkling crunch burst
    if (this.noiseBuffer) {
      const nsrc = this.ctx.createBufferSource();
      nsrc.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(2200, now);
      nf.frequency.exponentialRampToValueAtTime(900, now + 0.18);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      nsrc.connect(nf);
      nf.connect(ng);
      ng.connect(this.masterGain);
      nsrc.start(now);
      nsrc.stop(now + 0.22);
    }

    // Bright reward chime
    this.playTone(659.25, 0.22, 'sine', 0.12, 0.02);
    this.playTone(987.77, 0.28, 'sine', 0.09, 0.06);
  }

  public playComboLevelUp(mult: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const baseIdx = Math.min(PENTATONIC_HZ.length - 3, Math.max(0, mult - 1));
    this.playTone(PENTATONIC_HZ[baseIdx], 0.18, 'triangle', 0.13, 0);
    this.playTone(PENTATONIC_HZ[baseIdx + 2], 0.24, 'sine', 0.11, 0.055);
  }

  public playBoostWhoosh(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1600, now + 0.16);
      filter.frequency.exponentialRampToValueAtTime(620, now + 0.34);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.2, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.38);
    }
    this.playTone(220, 0.22, 'triangle', 0.08, 0);
  }

  public playUpgrade(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playTone(392.0, 0.14, 'triangle', 0.14, 0);
    this.playTone(523.25, 0.18, 'triangle', 0.14, 0.065);
    this.playTone(659.25, 0.24, 'sine', 0.15, 0.13);
    this.playTone(783.99, 0.32, 'sine', 0.12, 0.19);
  }

  public playPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playTone(587.33, 0.15, 'sine', 0.14, 0);
    this.playTone(880.0, 0.24, 'sine', 0.15, 0.055);
    this.playTone(1174.66, 0.3, 'triangle', 0.08, 0.11);
  }

  public playBump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      this.playTone(f, 0.55, i % 2 === 0 ? 'triangle' : 'sine', 0.13, i * 0.085);
    });
  }

  public playShiftOver(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playTone(440.0, 0.36, 'triangle', 0.12, 0);
    this.playTone(392.0, 0.42, 'sine', 0.11, 0.16);
    this.playTone(329.63, 0.55, 'sine', 0.12, 0.34);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay: number,
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(volume, start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.scrapeSource?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore close errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
