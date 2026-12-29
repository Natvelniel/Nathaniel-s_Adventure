export class ForestAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private muted = false;
  private heartbeatTimer = 0;

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.45, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.45;
    this.masterGain.connect(this.ctx.destination);

    this.startWindLoop();
  }

  private startWindLoop(): void {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (last + 0.02 * white) / 1.02;
      last = data[i];
      data[i] *= 2.5;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.08;

    src.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    src.start();
  }

  updateHeartbeat(dt: number, lowHp: boolean): void {
    if (!lowHp || this.muted || !this.ctx || this.ctx.state !== 'running') {
      this.heartbeatTimer = 0;
      return;
    }
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = 0.85;
      this.playTone(58, 0.12, 'sine', 0.24, 34);
      setTimeout(() => {
        this.playTone(52, 0.1, 'sine', 0.16, 32);
      }, 150);
    }
  }

  play(name: string): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    switch (name) {
      case 'swing':
        this.playNoise(0.09, 950, 0.16);
        this.playTone(220, 0.08, 'triangle', 0.09, 100);
        break;
      case 'hit':
        this.playTone(170, 0.08, 'sawtooth', 0.18, 60);
        this.playNoise(0.06, 600, 0.14);
        break;
      case 'crit':
        this.playTone(520, 0.14, 'triangle', 0.2, 260);
        this.playTone(880, 0.1, 'sine', 0.12, 440);
        break;
      case 'playerHurt':
        this.playTone(140, 0.18, 'sawtooth', 0.26, 48);
        this.playNoise(0.14, 350, 0.22);
        break;
      case 'dash':
        this.playNoise(0.14, 1400, 0.18);
        this.playTone(300, 0.11, 'sine', 0.08, 120);
        break;
      case 'slashWave':
        this.playTone(460, 0.24, 'sawtooth', 0.14, 150);
        this.playNoise(0.2, 1800, 0.1);
        break;
      case 'flare':
        this.playTone(620, 0.35, 'sine', 0.22, 1240);
        this.playTone(310, 0.4, 'triangle', 0.14, 620);
        break;
      case 'ward':
        this.playTone(260, 0.32, 'triangle', 0.18, 390);
        break;
      case 'potion':
        this.playTone(420, 0.18, 'sine', 0.15, 760);
        setTimeout(() => this.playTone(660, 0.2, 'sine', 0.14, 990), 90);
        break;
      case 'pickup':
        this.playTone(760, 0.1, 'sine', 0.1, 1080);
        break;
      case 'runeLit':
        this.playTone(523, 0.28, 'sine', 0.18, 659);
        break;
      case 'puzzleWrong':
        this.playTone(190, 0.28, 'sawtooth', 0.18, 110);
        setTimeout(() => this.playTone(145, 0.3, 'sawtooth', 0.18, 95), 140);
        break;
      case 'gateOpen':
        this.playTone(95, 0.85, 'sawtooth', 0.22, 52);
        this.playTone(392, 0.7, 'triangle', 0.16, 587);
        this.playNoise(0.65, 220, 0.18);
        break;
      case 'bossRoar':
        this.playTone(130, 0.7, 'sawtooth', 0.28, 46);
        this.playTone(92, 0.75, 'square', 0.12, 40);
        this.playNoise(0.6, 260, 0.22);
        break;
      case 'slam':
        this.playTone(98, 0.24, 'sine', 0.28, 34);
        this.playNoise(0.22, 300, 0.2);
        break;
      case 'enemyShoot':
        this.playTone(340, 0.12, 'triangle', 0.1, 180);
        break;
      case 'enemyLunge':
        this.playNoise(0.11, 680, 0.12);
        break;
      case 'teleport':
        this.playTone(680, 0.22, 'sine', 0.14, 180);
        break;
      case 'upgrade':
        this.playTone(440, 0.14, 'triangle', 0.16, 554);
        setTimeout(() => this.playTone(659, 0.2, 'triangle', 0.16, 880), 90);
        break;
      case 'victory': {
        const notes = [392, 494, 587, 784];
        notes.forEach((freq, i) => {
          setTimeout(() => this.playTone(freq, 0.55, 'triangle', 0.18, freq * 1.02), i * 140);
        });
        break;
      }
      case 'parry':
        this.playTone(1040, 0.18, 'triangle', 0.25, 1680);
        this.playTone(520, 0.14, 'square', 0.08, 780);
        break;
      case 'buy':
        this.playTone(660, 0.09, 'sine', 0.14, 990);
        setTimeout(() => this.playTone(880, 0.12, 'sine', 0.12, 1320), 65);
        break;
      case 'chestOpen':
        this.playTone(330, 0.22, 'triangle', 0.16, 494);
        setTimeout(() => this.playTone(587, 0.28, 'sine', 0.18, 880), 90);
        break;
      case 'legendary': {
        [523, 659, 784, 1046].forEach((freq, i) => {
          setTimeout(() => this.playTone(freq, 0.42, 'sine', 0.2, freq * 1.01), i * 95);
        });
        break;
      }
      case 'mimic':
        this.playTone(165, 0.25, 'sawtooth', 0.25, 62);
        setTimeout(() => this.playTone(230, 0.2, 'sawtooth', 0.22, 85), 110);
        break;
      case 'switchHero':
        this.playTone(390, 0.09, 'triangle', 0.14, 720);
        this.playNoise(0.08, 1600, 0.09);
        break;
      case 'shieldBreak':
        this.playTone(980, 0.16, 'square', 0.14, 240);
        this.playTone(1480, 0.22, 'sine', 0.18, 520);
        this.playNoise(0.18, 2200, 0.18);
        break;
      case 'loreUnlock':
        [523, 659, 784].forEach((freq, i) => {
          setTimeout(() => this.playTone(freq, 0.34, 'sine', 0.12, freq * 1.01), i * 80);
        });
        break;
      case 'typewriterBlip':
        this.playTone(460 + Math.random() * 110, 0.032, 'triangle', 0.04, 380);
        break;
      case 'step':
        this.playNoise(0.04, 290, 0.04);
        break;
    }
  }

  private playTone(
    startFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, freq: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const size = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.1;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }
}
