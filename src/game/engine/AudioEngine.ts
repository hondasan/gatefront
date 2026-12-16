export type BgmScene = 'none' | 'title' | 'battle' | 'boss';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private seGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;

  private muted = false;
  private bgmEnabled = true;
  private paused = false;
  private feverMode = false;
  private currentBgmScene: BgmScene = 'none';
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private lastShotSoundAt = 0;
  private lastHitSoundAt = 0;
  private lastKillSoundAt = 0;
  private lastGateStepAt = 0;
  private lastOrbSoundAt = 0;
  private lastExplosionAt = 0;
  private lastLightningAt = 0;
  private lastLaserAt = 0;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.lowpass = this.ctx.createBiquadFilter();
      this.lowpass.type = 'lowpass';
      this.lowpass.frequency.value = 18000;

      this.seGain = this.ctx.createGain();
      this.seGain.gain.value = 0.34;
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.14;

      this.seGain.connect(this.lowpass);
      this.bgmGain.connect(this.lowpass);
      this.lowpass.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyVolumes();
  }

  setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    this.applyVolumes();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.applyVolumes();
  }

  setFeverMode(active: boolean): void {
    if (this.feverMode === active) return;
    this.feverMode = active;
    if (this.currentBgmScene === 'battle' && typeof window !== 'undefined') {
      if (this.bgmTimer !== null) {
        window.clearInterval(this.bgmTimer);
      }
      const intervalMs = this.feverMode ? 86 : 115;
      this.bgmTimer = window.setInterval(() => {
        this.tickBgm();
      }, intervalMs);
    }
  }

  setBgmScene(scene: BgmScene): void {
    if (this.currentBgmScene === scene) return;
    this.currentBgmScene = scene;
    this.bgmStep = 0;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (scene === 'none' || typeof window === 'undefined') return;

    const intervalMs =
      scene === 'boss'
        ? 105
        : scene === 'battle'
          ? this.feverMode
            ? 86
            : 115
          : 170;
    this.bgmTimer = window.setInterval(() => {
      this.tickBgm();
    }, intervalMs);
  }

  dispose(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
    const bgmTarget = this.bgmEnabled && !this.muted ? (this.paused ? 0.04 : 0.14) : 0;
    this.bgmGain.gain.setTargetAtTime(bgmTarget, now, 0.05);
  }

  private tickBgm(): void {
    if (!this.ctx || !this.bgmGain || this.muted || !this.bgmEnabled || this.paused) return;
    if (this.ctx.state !== 'running') return;

    const step = this.bgmStep++ % 16;
    const now = this.ctx.currentTime;

    if (this.currentBgmScene === 'title') {
      const notes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 392.0];
      const freq = notes[step % notes.length];
      if (step % 2 === 0) {
        this.playNote(this.bgmGain, freq, 'triangle', 0.15, 0.2, now);
      }
      if (step % 4 === 0) {
        this.playNote(this.bgmGain, freq / 2, 'sine', 0.2, 0.32, now);
      }
      return;
    }

    if (this.currentBgmScene === 'battle') {
      const bass = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
      const lead = [440, 0, 523.25, 587.33, 659.25, 0, 587.33, 523.25];
      if (step % 2 === 0) {
        this.playNote(this.bgmGain, bass[(step / 2) % bass.length], 'sawtooth', 0.14, 0.09, now);
      }
      const leadFreq = lead[step % lead.length];
      if (leadFreq > 0) {
        this.playNote(this.bgmGain, leadFreq, 'square', 0.09, 0.07, now);
        if (this.feverMode) {
          this.playNote(this.bgmGain, leadFreq * 2, 'triangle', 0.08, 0.06, now);
        }
      }
      return;
    }

    if (this.currentBgmScene === 'boss') {
      const bass = [92.5, 92.5, 110, 123.47, 92.5, 138.59, 123.47, 110];
      const lead = [369.99, 440, 0, 554.37, 493.88, 0, 440, 369.99];
      this.playNote(this.bgmGain, bass[step % bass.length], 'sawtooth', 0.11, 0.1, now);
      const l = lead[step % lead.length];
      if (l > 0) {
        this.playNote(this.bgmGain, l, 'sawtooth', 0.12, 0.08, now);
      }
    }
  }

  private playNote(
    dest: AudioNode,
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    startTime: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  playShot(weaponId: string, soldiersCount: number = 0): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastShotSoundAt < 55) return;
    this.lastShotSoundAt = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    let startFreq = 520;
    let endFreq = 180;
    let wave: OscillatorType = 'triangle';
    let vol = 0.12;

    if (weaponId.includes('rail') || weaponId.includes('beam') || weaponId.includes('helix') || weaponId.includes('sniper')) {
      startFreq = weaponId.includes('sniper') ? 1200 : 980;
      endFreq = weaponId.includes('sniper') ? 190 : 260;
      wave = 'sawtooth';
      vol = 0.14;
    } else if (weaponId.includes('cannon') || weaponId.includes('shotgun') || weaponId.includes('missile') || weaponId.includes('wave')) {
      startFreq = weaponId.includes('wave') ? 420 : 260;
      endFreq = 70;
      wave = 'square';
      vol = 0.15;
    } else if (weaponId.includes('gatling') || weaponId.includes('flamer')) {
      startFreq = weaponId.includes('flamer') ? 340 : 640;
      endFreq = weaponId.includes('flamer') ? 120 : 240;
      wave = weaponId.includes('flamer') ? 'sawtooth' : 'square';
      vol = 0.085;
    } else if (weaponId.includes('boomerang')) {
      startFreq = 760;
      endFreq = 460;
      wave = 'triangle';
      vol = 0.13;
    }

    osc.type = wave;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.065);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.seGain);
    osc.start(now);
    osc.stop(now + 0.08);

    // 随伴兵士が増えた際の低音パンチレイヤー
    if (soldiersCount >= 3) {
      const punchOsc = this.ctx.createOscillator();
      const punchGain = this.ctx.createGain();
      punchOsc.type = 'triangle';
      punchOsc.frequency.setValueAtTime(115 + Math.min(40, soldiersCount * 1.5), now);
      punchOsc.frequency.exponentialRampToValueAtTime(55, now + 0.055);
      const punchVol = Math.min(0.11, 0.04 + soldiersCount * 0.003);
      punchGain.gain.setValueAtTime(punchVol, now);
      punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      punchOsc.connect(punchGain);
      punchGain.connect(this.seGain);
      punchOsc.start(now);
      punchOsc.stop(now + 0.065);
    }
  }

  playHit(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastHitSoundAt < 45) return;
    this.lastHitSoundAt = nowMs;
    this.playNote(this.seGain, 190, 'triangle', 0.04, 0.08, this.ctx.currentTime);
  }

  playKill(combo: number = 1): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastKillSoundAt < 35) return;
    this.lastKillSoundAt = nowMs;

    const penta = [1.0, 1.122, 1.26, 1.498, 1.682, 2.0, 2.245, 2.52];
    const idx = Math.min(penta.length - 1, Math.floor(Math.max(0, combo - 1) / 3));
    const mul = penta[idx];
    const now = this.ctx.currentTime;
    this.playNote(this.seGain, 280 * mul, 'sawtooth', 0.085, 0.13, now);
    this.playNote(this.seGain, 420 * mul, 'triangle', 0.08, 0.12, now + 0.028);
  }

  playGateStep(stepHint: number = 0): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastGateStepAt < 40) return;
    this.lastGateStepAt = nowMs;

    const freq = 520 * Math.pow(1.09, Math.min(8, Math.max(0, stepHint)));
    const now = this.ctx.currentTime;
    this.playNote(this.seGain, freq, 'triangle', 0.07, 0.18, now);
    this.playNote(this.seGain, freq * 1.5, 'sine', 0.06, 0.11, now + 0.02);
  }

  playGatePass(positive: boolean): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (positive) {
      this.playNote(this.seGain, 523.25, 'triangle', 0.1, 0.22, now);
      this.playNote(this.seGain, 659.25, 'triangle', 0.12, 0.22, now + 0.05);
      this.playNote(this.seGain, 783.99, 'triangle', 0.16, 0.22, now + 0.1);
    } else {
      this.playNote(this.seGain, 220, 'sawtooth', 0.14, 0.24, now);
      this.playNote(this.seGain, 146.83, 'sawtooth', 0.2, 0.24, now + 0.08);
    }
  }

  playGateInvert(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playNote(this.seGain, 698.46, 'sine', 0.1, 0.24, now);
    this.playNote(this.seGain, 880.0, 'triangle', 0.12, 0.24, now + 0.035);
    this.playNote(this.seGain, 1046.5, 'triangle', 0.16, 0.26, now + 0.07);
    this.playNote(this.seGain, 1396.91, 'sine', 0.24, 0.25, now + 0.105);
  }

  playDodgeSlow(): void {
    if (!this.ctx || !this.seGain || !this.lowpass || this.muted || this.ctx.state !== 'running')
      return;
    const now = this.ctx.currentTime;
    this.lowpass.frequency.setValueAtTime(18000, now);
    this.lowpass.frequency.exponentialRampToValueAtTime(1400, now + 0.08);
    this.lowpass.frequency.exponentialRampToValueAtTime(18000, now + 0.42);
    this.playNote(this.seGain, 880, 'sine', 0.14, 0.28, now);
    this.playNote(this.seGain, 1318.5, 'triangle', 0.24, 0.25, now + 0.06);
  }

  playOverdrive(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playNote(this.seGain!, f, 'sawtooth', 0.15, 0.2, now + idx * 0.04);
    });
  }

  playSupportStrike(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      this.playNote(this.seGain, 130 - i * 18, 'sawtooth', 0.24, 0.3, now + i * 0.09);
      this.playNote(this.seGain, 65, 'square', 0.22, 0.24, now + i * 0.09 + 0.03);
    }
  }

  playBossBreak(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playNote(this.seGain, 160, 'sawtooth', 0.26, 0.3, now);
    this.playNote(this.seGain, 587.33, 'square', 0.18, 0.22, now + 0.06);
    this.playNote(this.seGain, 880, 'triangle', 0.24, 0.25, now + 0.13);
  }

  playAlert(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playNote(this.seGain, 740, 'square', 0.09, 0.18, now);
    this.playNote(this.seGain, 554.37, 'square', 0.11, 0.16, now + 0.1);
  }

  playClick(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    this.playNote(this.seGain, 680, 'triangle', 0.05, 0.16, this.ctx.currentTime);
  }

  playOrbPickup(streak: number = 0): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastOrbSoundAt < 45) return;
    this.lastOrbSoundAt = nowMs;

    const freq = 780 * Math.pow(1.06, Math.min(10, Math.max(0, streak)));
    const now = this.ctx.currentTime;
    this.playNote(this.seGain, freq, 'sine', 0.065, 0.12, now);
    this.playNote(this.seGain, freq * 1.5, 'triangle', 0.055, 0.08, now + 0.018);
  }

  playExplosion(chainCount: number = 1): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastExplosionAt < 50) return;
    this.lastExplosionAt = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140 + Math.min(80, chainCount * 22), now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.seGain);
    osc.start(now);
    osc.stop(now + 0.28);

    this.playNote(this.seGain, 68, 'square', 0.18, 0.22, now);
  }

  playJackpot(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, idx) => {
      this.playNote(this.seGain!, f, 'triangle', 0.14, 0.24, now + idx * 0.045);
    });
  }

  playEvolution(tier: number): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const baseNotes =
      tier >= 3
        ? [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51]
        : tier === 2
          ? [349.23, 440.0, 587.33, 880.0, 1174.66]
          : [293.66, 392.0, 523.25, 783.99];
    this.playNote(this.seGain, 110, 'sawtooth', 0.35, 0.24, now);
    baseNotes.forEach((f, idx) => {
      this.playNote(this.seGain!, f, 'triangle', 0.22, 0.24, now + 0.04 + idx * 0.045);
      this.playNote(this.seGain!, f * 1.5, 'sine', 0.16, 0.12, now + 0.06 + idx * 0.045);
    });
  }

  playLightning(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastLightningAt < 70) return;
    this.lastLightningAt = nowMs;

    const now = this.ctx.currentTime;
    this.playNote(this.seGain, 1520, 'sawtooth', 0.045, 0.12, now);
    this.playNote(this.seGain, 980, 'square', 0.055, 0.09, now + 0.02);
  }

  playMissileSalvo(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      this.playNote(this.seGain, 420 + i * 95, 'triangle', 0.075, 0.11, now + i * 0.032);
    }
  }

  playOrbitalLaser(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastLaserAt < 180) return;
    this.lastLaserAt = nowMs;

    const now = this.ctx.currentTime;
    this.playNote(this.seGain, 85, 'sawtooth', 0.42, 0.22, now);
    this.playNote(this.seGain, 820, 'sine', 0.36, 0.15, now + 0.02);
  }
}
