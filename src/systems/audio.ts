export class AudioSystem {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private step = 0;
  private bossMode = false;
  private unlocked = false;
  bgmVolume = 0.55;
  sfxVolume = 0.8;

  unlock(): void {
    if (this.unlocked) {
      void this.ctx?.resume();
      return;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.bgmGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.12;
    this.bgmGain.gain.value = this.bgmVolume * 0.22;
    this.sfxGain.gain.value = this.sfxVolume * 0.7;
    this.bgmGain.connect(limiter);
    this.sfxGain.connect(limiter);
    limiter.connect(this.ctx.destination);
    this.unlocked = true;
    this.startBgm();
    void this.ctx.resume();
  }

  setVolumes(bgm: number, sfx: number): void {
    this.bgmVolume = bgm;
    this.sfxVolume = sfx;
    if (this.bgmGain) this.bgmGain.gain.value = bgm * 0.22;
    if (this.sfxGain) this.sfxGain.gain.value = sfx * 0.7;
  }

  setBossMode(on: boolean): void {
    this.bossMode = on;
  }

  stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  play(kind: SfxKind): void {
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    switch (kind) {
      case 'shot':
        this.blip(now, 880, 0.05, 'square', 0.12);
        this.noise(now, 0.04, 0.08);
        break;
      case 'hit':
        this.blip(now, 240, 0.07, 'sawtooth', 0.16);
        break;
      case 'break':
        this.blip(now, 140, 0.16, 'sawtooth', 0.22);
        this.noise(now, 0.12, 0.18);
        break;
      case 'explode':
        this.noise(now, 0.28, 0.28);
        this.blip(now, 90, 0.3, 'triangle', 0.2);
        break;
      case 'dash':
        this.sweep(now, 220, 740, 0.16, 0.16);
        break;
      case 'skill':
        this.sweep(now, 420, 980, 0.22, 0.18);
        break;
      case 'ult':
        this.sweep(now, 160, 620, 0.45, 0.24);
        this.blip(now + 0.08, 980, 0.2, 'square', 0.12);
        break;
      case 'combo':
        this.blip(now, 660, 0.08, 'triangle', 0.14);
        this.blip(now + 0.07, 990, 0.1, 'triangle', 0.12);
        break;
      case 'siren':
        this.sweep(now, 420, 180, 0.55, 0.2);
        this.sweep(now + 0.28, 420, 180, 0.55, 0.18);
        break;
      case 'ui':
        this.blip(now, 520, 0.05, 'square', 0.08);
        break;
      case 'hurt':
        this.blip(now, 110, 0.12, 'sawtooth', 0.2);
        break;
      case 'thunder':
        this.noise(now, 0.55, 0.32);
        this.sweep(now, 90, 40, 0.5, 0.18);
        break;
      case 'rail':
        this.sweep(now, 1400, 220, 0.18, 0.16);
        break;
      case 'scatter':
        this.noise(now, 0.1, 0.16);
        this.blip(now, 180, 0.08, 'square', 0.12);
        break;
      case 'chain':
        this.blip(now, 720, 0.06, 'sawtooth', 0.12);
        this.blip(now + 0.04, 1080, 0.05, 'square', 0.08);
        break;
      case 'missile':
        this.sweep(now, 300, 640, 0.14, 0.12);
        break;
      case 'unlock':
        this.blip(now, 523, 0.09, 'triangle', 0.12);
        this.blip(now + 0.08, 659, 0.1, 'triangle', 0.12);
        this.blip(now + 0.16, 784, 0.16, 'triangle', 0.14);
        this.blip(now + 0.28, 1046, 0.22, 'sine', 0.1);
        break;
    }
  }

  private startBgm(): void {
    if (!this.ctx || this.bgmTimer !== null) return;
    this.bgmTimer = window.setInterval(() => this.tickBgm(), 180);
  }

  private tickBgm(): void {
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const scale = this.bossMode ? [110, 130.8, 146.8, 164.8, 196] : [98, 123.5, 146.8, 164.8, 196, 246.9];
    const note = scale[this.step % scale.length]!;
    const bass = this.bossMode ? 55 : 49;
    this.tone(now, bass, 0.22, 'sine', 0.09, this.bgmGain);
    if (this.step % 2 === 0) this.tone(now, note, 0.16, this.bossMode ? 'sawtooth' : 'triangle', 0.05, this.bgmGain);
    if (this.bossMode && this.step % 4 === 0) this.tone(now, note * 2, 0.08, 'square', 0.03, this.bgmGain);
    this.step += 1;
  }

  private blip(time: number, freq: number, dur: number, type: OscillatorType, gain: number): void {
    if (!this.ctx || !this.sfxGain) return;
    this.tone(time, freq, dur, type, gain, this.sfxGain);
  }

  private sweep(time: number, from: number, to: number, dur: number, gain: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(from, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), time + dur);
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g).connect(this.sfxGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private tone(time: number, freq: number, dur: number, type: OscillatorType, gain: number, dest: AudioNode): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private noise(time: number, dur: number, gain: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const buffer = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = buffer;
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(g).connect(this.sfxGain);
    src.start(time);
  }
}

export type SfxKind = 'shot' | 'hit' | 'break' | 'explode' | 'dash' | 'skill' | 'ult' | 'combo' | 'siren' | 'ui' | 'hurt' | 'thunder' | 'rail' | 'scatter' | 'chain' | 'missile' | 'unlock';
