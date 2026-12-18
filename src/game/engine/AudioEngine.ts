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
  private chestFanfareTimer: number | null = null;
  private chestFanfareStep = 0;
  private bgmDucking = false;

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
    this.stopChestFanfare();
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
    const bgmTarget =
      this.bgmEnabled && !this.muted
        ? this.chestFanfareTimer !== null || this.bgmDucking
          ? 0.02
          : this.paused
            ? 0.04
            : 0.14
        : 0;
    this.bgmGain.gain.setTargetAtTime(bgmTarget, now, 0.05);
  }

  private tickBgm(): void {
    if (!this.ctx || !this.bgmGain || this.muted || !this.bgmEnabled || this.paused) return;
    if (this.ctx.state !== 'running') return;

    const step = this.bgmStep++ % 16;
    const now = this.ctx.currentTime;

    if (this.currentBgmScene === 'title') {
      // ヨナ抜き音階（D, E, G, A, B）による戦国タイトル曲
      const notes = [293.66, 329.63, 392.0, 440.0, 493.88, 440.0, 392.0, 329.63];
      const freq = notes[step % notes.length];
      if (step % 2 === 0) {
        this.playNote(this.bgmGain, freq, 'triangle', 0.16, 0.2, now);
      }
      if (step % 4 === 0) {
        this.playTaikoBeat(this.bgmGain, now, 0.26);
      }
      return;
    }

    if (this.currentBgmScene === 'battle') {
      // 和太鼓の4つ打ちビート（step 0, 4, 8, 12）
      if (step % 4 === 0) {
        this.playTaikoBeat(this.bgmGain, now, 0.24);
      } else if (step % 4 === 2) {
        this.playNote(this.bgmGain, 146.83, 'triangle', 0.06, 0.09, now);
      }
      // ヨナ抜き音階（ニ調ペンタトニック：D4, E4, G4, A4, B4, D5）三味線・尺八風シンセ
      const melody = [
        587.33, 0, 493.88, 440.0, 392.0, 0, 440.0, 493.88,
        587.33, 659.25, 587.33, 0, 440.0, 392.0, 329.63, 0,
      ];
      const leadFreq = melody[step];
      if (leadFreq > 0) {
        this.playNote(this.bgmGain, leadFreq, 'triangle', 0.085, 0.1, now);
        if (this.feverMode) {
          this.playNote(this.bgmGain, leadFreq * 2, 'sine', 0.08, 0.065, now);
        }
      }
      return;
    }

    if (this.currentBgmScene === 'boss') {
      // 都節音階（陰旋法：D, Eb, G, A, Bb）＋緊迫の和太鼓連打
      if (step % 2 === 0) {
        this.playTaikoBeat(this.bgmGain, now, step % 4 === 0 ? 0.3 : 0.16);
      }
      const miyakobushi = [
        587.33, 466.16, 440.0, 0, 392.0, 311.13, 293.66, 0,
        440.0, 466.16, 587.33, 622.25, 587.33, 0, 440.0, 392.0,
      ];
      const l = miyakobushi[step];
      if (l > 0) {
        this.playNote(this.bgmGain, l, 'sawtooth', 0.1, 0.09, now);
      }
    }
  }

  private playTaikoBeat(dest: AudioNode, startTime: number, volume: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.14);
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.2);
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

  playKill(combo: number = 1): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastKillSoundAt < 35) return;
    this.lastKillSoundAt = nowMs;

    // ヨナ抜き音階で駆け上がる小気味よい斬撃ヒット音
    const yonanuki = [1.0, 1.122, 1.335, 1.498, 1.682, 2.0, 2.245, 2.67];
    const idx = Math.min(yonanuki.length - 1, Math.floor(Math.max(0, combo - 1) / 3));
    const mul = yonanuki[idx];
    const now = this.ctx.currentTime;
    this.playNote(this.seGain, 293.66 * mul, 'sawtooth', 0.075, 0.12, now);
    this.playNote(this.seGain, 440.0 * mul, 'triangle', 0.07, 0.11, now + 0.025);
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
    // 刀の鍔鳴り「カキン！」（金属的高音倍音＋浄化和音）
    this.playNote(this.seGain, 2850, 'triangle', 0.07, 0.22, now);
    this.playNote(this.seGain, 4280, 'sine', 0.09, 0.18, now + 0.012);
    this.playNote(this.seGain, 587.33, 'triangle', 0.14, 0.2, now + 0.03);
    this.playNote(this.seGain, 880.0, 'sine', 0.22, 0.2, now + 0.06);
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
    // 千本火矢の雨：和太鼓ドォン＋法螺貝風＋矢雨連続ヒット音
    this.playTaikoBeat(this.seGain, now, 0.34);
    this.playHoragai(this.seGain, now + 0.04, 0.42);
    for (let i = 0; i < 5; i++) {
      this.playNote(this.seGain, 520 - i * 45, 'sawtooth', 0.12, 0.18, now + 0.12 + i * 0.07);
    }
  }

  playBossAlert(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playTaikoBeat(this.seGain, now, 0.38);
    this.playTaikoBeat(this.seGain, now + 0.22, 0.36);
    this.playHoragai(this.seGain, now + 0.06, 0.65);
  }

  private playHoragai(dest: AudioNode, startTime: number, duration: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, startTime);
    osc.frequency.linearRampToValueAtTime(247, startTime + duration * 0.45);
    osc.frequency.linearRampToValueAtTime(294, startTime + duration);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.18, startTime + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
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
    this.playTaikoBeat(this.seGain, now, 0.36);
    this.playHoragai(this.seGain, now + 0.03, 0.45);
    const baseNotes =
      tier >= 3
        ? [293.66, 392.0, 440.0, 587.33, 783.99, 1174.66]
        : tier === 2
          ? [293.66, 392.0, 493.88, 587.33, 880.0]
          : [293.66, 392.0, 493.88, 587.33];
    baseNotes.forEach((f, idx) => {
      this.playNote(this.seGain!, f, 'triangle', 0.22, 0.22, now + 0.05 + idx * 0.045);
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

  playKobanChime(streak: number = 0): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastOrbSoundAt < 42) return;
    this.lastOrbSoundAt = nowMs;

    const baseFreq = 1174.66 * Math.pow(1.045, Math.min(10, Math.max(0, streak)));
    const now = this.ctx.currentTime;
    this.playNote(this.seGain, baseFreq, 'sine', 0.075, 0.12, now);
    this.playNote(this.seGain, baseFreq * 2.02, 'triangle', 0.09, 0.08, now + 0.015);
  }

  playTaikoRollTick(progress: number = 0): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const p = Math.max(0, Math.min(1, progress));
    this.playTaikoBeat(this.seGain, now, 0.2 + p * 0.14);
    this.playNote(this.seGain, 440 + p * 440, 'triangle', 0.04, 0.07, now);
  }

  playRouletteWin(tier: 1 | 3 | 5): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playTaikoBeat(this.seGain, now, 0.42);
    if (tier >= 3) {
      this.playHoragai(this.seGain, now + 0.04, 0.5);
    }
    const notes =
      tier === 5
        ? [587.33, 659.25, 783.99, 880.0, 1174.66, 1567.98]
        : tier === 3
          ? [587.33, 783.99, 880.0, 1174.66]
          : [587.33, 880.0, 1174.66];
    notes.forEach((f, idx) => {
      this.playNote(this.seGain!, f, 'triangle', 0.22, 0.24, now + 0.03 + idx * 0.055);
    });
  }

  playHit(kind: 'slash' | 'impact' | 'explode' | 'crit'): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastHitSoundAt < 42) return;
    this.lastHitSoundAt = nowMs;

    const now = this.ctx.currentTime;
    if (kind === 'slash') {
      this.playNote(this.seGain, 660, 'sawtooth', 0.045, 0.11, now);
      this.playNote(this.seGain, 1180, 'triangle', 0.055, 0.08, now + 0.012);
    } else if (kind === 'explode') {
      this.playNote(this.seGain, 95, 'sawtooth', 0.11, 0.16, now);
      this.playNote(this.seGain, 58, 'square', 0.12, 0.14, now + 0.01);
    } else if (kind === 'crit') {
      this.playNote(this.seGain, 987.77, 'triangle', 0.075, 0.15, now);
      this.playNote(this.seGain, 1480.0, 'sine', 0.09, 0.12, now + 0.018);
    } else {
      this.playNote(this.seGain, 260, 'triangle', 0.042, 0.1, now);
      this.playNote(this.seGain, 180, 'sine', 0.045, 0.08, now + 0.01);
    }
  }

  startChestFanfare(tier: 1 | 3 | 5): void {
    this.stopChestFanfare();
    if (typeof window === 'undefined' || !this.ctx || !this.seGain || this.muted) return;
    this.bgmDucking = true;
    this.applyVolumes();
    this.chestFanfareStep = 0;

    // ヴァンサバ参考の段階的ビルドアップ＆祝祭ファンファーレ（和太鼓＋三味線/箏＋祝祭シンセ）
    const totalSteps = tier === 5 ? 46 : tier === 3 ? 32 : 20;
    const stepMs = tier === 5 ? 115 : tier === 3 ? 112 : 105;

    const tick = () => {
      if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') {
        this.stopChestFanfare();
        return;
      }
      const s = this.chestFanfareStep;
      this.chestFanfareStep += 1;
      const now = this.ctx.currentTime;

      const buildEnd = tier === 5 ? 20 : tier === 3 ? 14 : 8;
      if (s < buildEnd) {
        // 焦らしクレッシェンド：太鼓ロール＋上昇三味線アルペジオ
        const p = s / buildEnd;
        const scale = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77, 1174.66];
        const note = scale[Math.min(scale.length - 1, Math.floor(p * scale.length) + (s % 2))];
        this.playTaikoBeat(this.seGain, now, 0.16 + p * 0.18);
        this.playNote(this.seGain, note, 'triangle', 0.09, 0.11 + p * 0.08, now);
        if (tier === 5 && s === Math.floor(buildEnd * 0.55)) {
          this.playHoragai(this.seGain, now, 0.55);
        }
      } else if (s === buildEnd) {
        // 解禁クライマックス一閃！
        this.playTaikoBeat(this.seGain, now, 0.44);
        if (tier >= 3) this.playHoragai(this.seGain, now + 0.02, 0.52);
        const chord = tier === 5 ? [587.33, 739.99, 880.0, 1174.66, 1479.98] : [587.33, 783.99, 880.0, 1174.66];
        chord.forEach((f, idx) => {
          this.playNote(this.seGain!, f, 'sawtooth', 0.34, 0.14, now + idx * 0.025);
        });
      } else if (s < totalSteps) {
        // 祝祭サビ＋小判ジャラジャラシャワー
        const melody =
          tier === 5
            ? [1174.66, 1318.51, 1479.98, 1760.0, 1479.98, 1567.98, 1760.0, 2349.32]
            : [880.0, 987.77, 1174.66, 1318.51, 1174.66, 1479.98, 1567.98, 1760.0];
        const mIdx = (s - buildEnd - 1) % melody.length;
        const mf = melody[mIdx];
        this.playNote(this.seGain, mf, 'triangle', 0.18, 0.16, now);
        this.playNote(this.seGain, mf * 0.5, 'sine', 0.14, 0.12, now);
        if (s % 2 === 0) {
          this.playNote(this.seGain, 1567.98 + (s % 3) * 140, 'sine', 0.08, 0.08, now + 0.03);
        }
        if (s % 4 === 0) {
          this.playTaikoBeat(this.seGain, now, 0.24);
        }
      } else {
        this.stopChestFanfare();
      }
    };

    tick();
    this.chestFanfareTimer = window.setInterval(tick, stepMs);
  }

  stopChestFanfare(): void {
    if (this.chestFanfareTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.chestFanfareTimer);
      this.chestFanfareTimer = null;
    }
    if (this.bgmDucking) {
      this.bgmDucking = false;
      this.applyVolumes();
    }
  }

  playAwakening(): void {
    if (!this.ctx || !this.seGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.playTaikoBeat(this.seGain, now, 0.42);
    this.playHoragai(this.seGain, now + 0.03, 0.55);
    const notes = [440.0, 587.33, 659.25, 880.0, 1174.66];
    notes.forEach((f, idx) => {
      this.playNote(this.seGain!, f, 'sine', 0.28, 0.2, now + 0.04 + idx * 0.05);
    });
  }
}
