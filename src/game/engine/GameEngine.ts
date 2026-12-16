import { getBaseUpgradeValue } from '../data/baseUpgrades';
import { getCardRerollCost } from '../data/cards';
import { EQUIPMENT_MAP } from '../data/equipment';
import { getStageForDistance } from '../data/stages';
import type {
  ActiveRunSnapshot,
  FloatingTextEvent,
  FrameSnapshot,
  GameScreenMode,
  HitCrossEvent,
  HudState,
  ImpactPillarEvent,
  ParticleBurstEvent,
  ShockwaveEvent,
  UpgradeCardDef,
} from '../data/types';
import {
  clearActiveRunSnapshot,
  finalizeRunInSave,
  saveActiveRunSnapshot,
  spendPoints,
  unlockEquipmentInSave,
} from '../../store/persistence';
import { createInitialHudState, gameStore } from '../../store/useGameStore';
import { AudioEngine } from './AudioEngine';
import { GameLoop } from './GameLoop';
import { InputManager } from './InputManager';
import { SeededRandom } from './Random';
import { BossSystem } from '../systems/BossSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { DefenseLaneSystem } from '../systems/DefenseLaneSystem';
import { DodgeSystem } from '../systems/DodgeSystem';
import { EncounterSystem } from '../systems/EncounterSystem';
import { GateSystem } from '../systems/GateSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';

export interface RendererTarget {
  renderFrame(snapshot: FrameSnapshot): void;
}

export class GameEngine {
  readonly audio = new AudioEngine();
  readonly input: InputManager;
  private loop: GameLoop;
  private renderer: RendererTarget | null = null;

  private rng = new SeededRandom();
  private gateSystem = new GateSystem();
  private combatSystem = new CombatSystem();
  private defenseSystem = new DefenseLaneSystem();
  private dodgeSystem = new DodgeSystem();
  private encounterSystem = new EncounterSystem();
  private bossSystem = new BossSystem();
  private upgradeSystem = new UpgradeSystem();

  private screenMode: GameScreenMode = 'title';
  private transitionTimer = 0;
  private readonly transitionDuration = 0.45;

  private playerX = 0;
  private prevPlayerX = 0;
  private scrollDistance = 0;
  private distance = 0;
  private tier = 1;
  private bossKills = 0;
  private hp = 100;
  private maxHp = 100;
  private armor = 0;
  private readonly maxArmor = 7;
  private score = 0;
  private elapsedSec = 0;

  private baseDamagePct = 100;
  private baseBullets = 1;
  private bonusDamagePct = 0;
  private bonusFireRatePct = 0;
  private bonusBullets = 0;
  private bonusRange = 0;
  private bonusScoreMul = 1.0;
  private dodgeGraceBonus = 0;
  private overdriveDurationBonus = 0;
  private gateInvertSpeedMul = 1.0;
  private pressureReliefBonus = 0;

  private supportCharge = 15;
  private supportCooldownRemaining = 0;
  private supportCooldownMax = 16;
  private airstrikeLevel = 0;
  private airstrikeTimer = 0;
  private airstrikeInterval = 9.5;
  private manualSupportVisualTimer = 0;
  private airstrikeVisualTimer = 0;

  private nextBossDistance = 750;
  private chestChoices: UpgradeCardDef[] = [];
  private chestRerollsUsed = 0;
  private runSummary: HudState['runSummary'] = null;
  private lastCaptainEvoTier: 0 | 1 | 2 | 3 = 0;

  private alertTimer = 0;
  private alertPriority = 0;
  private centerAlert: HudState['centerAlert'] = null;
  private muzzleFlashTimer = 0;
  private shootRecoilTimer = 0;
  private statToasts: Array<{ id: number; text: string; tone: 'mint' | 'gold' | 'warn'; ttl: number }> = [];
  private nextToastId = 1;
  private pendingBursts: ParticleBurstEvent[] = [];
  private pendingShockwaves: ShockwaveEvent[] = [];
  private pendingHitCrosses: HitCrossEvent[] = [];
  private pendingFloatingTexts: FloatingTextEvent[] = [];
  private pendingImpactPillars: ImpactPillarEvent[] = [];
  private cameraShake = 0;
  private screenFlash: { tone: 'damage' | 'cyan' | 'gold'; ttl: number; maxTtl: number } | null = null;
  private gateStepCombo = 0;
  private feverGauge = 0;
  private feverTimer = 0;
  private scoreOrbs: Array<{
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    scoreValue: number;
    feverValue: number;
  }> = [];
  private orbPickupStreak = 0;
  private orbStreakTimer = 0;
  private enemyProjectiles: Array<{
    fromX: number;
    fromY: number;
    fromZ: number;
    targetX: number;
    targetZ: number;
    elapsed: number;
    duration: number;
  }> = [];
  private hudEmitAccum = 0;
  private totalTime = 0;

  constructor() {
    this.input = new InputManager({
      onSupportTrigger: () => this.triggerManualSupport(),
      onPauseToggle: () => {
        if (this.screenMode === 'playing') {
          this.pauseGame();
        } else if (this.screenMode === 'paused') {
          this.resumeGame();
        }
      },
      onCardKeySelect: (index) => {
        if (this.screenMode === 'chest' && this.chestChoices[index]) {
          this.selectChestCard(this.chestChoices[index].id);
        }
      },
      onFirstGesture: () => {
        this.audio.unlock();
        if (this.screenMode === 'title') {
          this.audio.setBgmScene('title');
        }
      },
    });

    this.loop = new GameLoop(
      (dt) => this.step(dt),
      () => this.render()
    );
  }

  setRenderer(renderer: RendererTarget | null): void {
    this.renderer = renderer;
  }

  startLoop(): void {
    const settings = gameStore.getSnapshot().save.profile.settings;
    this.audio.setMuted(settings.muted);
    this.audio.setBgmEnabled(settings.bgmEnabled ?? true);
    this.loop.start();
  }

  stopLoop(): void {
    this.loop.stop();
    this.audio.dispose();
  }

  syncAudioSettings(): void {
    const settings = gameStore.getSnapshot().save.profile.settings;
    this.audio.setMuted(settings.muted);
    this.audio.setBgmEnabled(settings.bgmEnabled ?? true);
  }

  startNewRun(): void {
    this.audio.unlock();
    this.audio.playClick();
    const save = gameStore.getSnapshot().save;
    const freshSave = clearActiveRunSnapshot(save);
    gameStore.setSave(freshSave);

    this.rng = new SeededRandom(Date.now() >>> 0);
    this.baseBullets = getBaseUpgradeValue('startBullets', save.baseUpgrades.startBullets);
    this.maxHp = getBaseUpgradeValue('captainHp', save.baseUpgrades.captainHp);
    this.hp = this.maxHp;
    this.baseDamagePct = getBaseUpgradeValue('baseDamage', save.baseUpgrades.baseDamage);
    this.armor = Math.min(
      this.maxArmor,
      getBaseUpgradeValue('startArmor', save.baseUpgrades.startArmor)
    );
    this.supportCharge = getBaseUpgradeValue('supportCharge', save.baseUpgrades.supportCharge);

    this.distance = 0;
    this.scrollDistance = 0;
    this.tier = 1;
    this.bossKills = 0;
    this.score = 0;
    this.elapsedSec = 0;
    this.playerX = 0;
    this.prevPlayerX = 0;

    this.bonusDamagePct = 0;
    this.bonusFireRatePct = 0;
    this.bonusBullets = 0;
    this.bonusRange = 0;
    this.bonusScoreMul = 1.0;
    this.dodgeGraceBonus = 0;
    this.overdriveDurationBonus = 0;
    this.gateInvertSpeedMul = 1.0;
    this.pressureReliefBonus = 0;

    this.supportCooldownRemaining = 0;
    this.supportCooldownMax = 16;
    this.airstrikeLevel = 0;
    this.airstrikeTimer = 0;
    this.airstrikeInterval = 9.5;
    this.nextBossDistance = 750;

    this.gateSystem.reset(0);
    this.combatSystem.reset(0);
    this.defenseSystem = new DefenseLaneSystem(0, 0);
    this.dodgeSystem = new DodgeSystem();
    this.encounterSystem.reset(0, 30);
    this.bossSystem.activeBoss = null;
    this.enemyProjectiles = [];
    this.pendingFloatingTexts = [];
    this.pendingImpactPillars = [];
    this.cameraShake = 0;
    this.screenFlash = null;
    this.shootRecoilTimer = 0;
    this.alertPriority = 0;
    this.gateStepCombo = 0;
    this.feverGauge = 0;
    this.feverTimer = 0;
    this.scoreOrbs = [];
    this.orbPickupStreak = 0;
    this.orbStreakTimer = 0;
    this.audio.setFeverMode(false);
    this.runSummary = null;
    this.lastCaptainEvoTier = 0;
    this.upgradeSystem = new UpgradeSystem();
    this.input.reset();

    // 初期の視覚的ワクワク感のために前方へ最初のゲートペアを配置
    this.gateSystem.spawnPair(1, this.rng, -50, this.upgradeSystem.state.primaryWeaponIds);

    if (
      import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('qaBoss') === '1'
    ) {
      this.distance = 746;
      this.combatSystem.addSoldiers(12);
      this.bonusDamagePct += 180;
    }

    this.transitionTimer = 0;
    this.screenMode = 'transition';
    gameStore.setModal(null);
    this.audio.setBgmScene('battle');
    this.showAlert('アズール港湾ハイウェイへ出撃!', 'info', '左右移動でゲートや赤ゲートを狙え');
    this.emitHud();
  }

  resumeFromSnapshot(snapshot: ActiveRunSnapshot): void {
    this.audio.unlock();
    this.audio.playClick();
    this.rng = new SeededRandom(snapshot.rngSeed);

    const save = gameStore.getSnapshot().save;
    this.baseBullets = getBaseUpgradeValue('startBullets', save.baseUpgrades.startBullets);
    this.baseDamagePct = getBaseUpgradeValue('baseDamage', save.baseUpgrades.baseDamage);

    this.distance = snapshot.distance;
    this.scrollDistance = snapshot.distance;
    this.tier = snapshot.tier;
    this.bossKills = snapshot.bossKills;
    this.hp = snapshot.hp;
    this.maxHp = snapshot.maxHp;
    this.armor = snapshot.armor;
    this.score = snapshot.score;
    this.elapsedSec = snapshot.elapsedSec;
    this.supportCharge = snapshot.supportCharge;
    this.supportCooldownRemaining = snapshot.supportCooldownRemaining;
    this.supportCooldownMax = snapshot.supportCooldownMax;
    this.airstrikeLevel = snapshot.airstrikeLevel;
    this.airstrikeTimer = snapshot.airstrikeTimer;
    this.playerX = snapshot.playerX;
    this.prevPlayerX = snapshot.playerX;
    this.nextBossDistance = snapshot.nextBossDistance;

    this.bonusDamagePct = snapshot.bonusDamagePct;
    this.bonusFireRatePct = snapshot.bonusFireRatePct;
    this.bonusBullets = snapshot.bonusBullets;
    this.bonusRange = snapshot.bonusRange;
    this.bonusScoreMul = snapshot.bonusScoreMul;
    this.dodgeGraceBonus = snapshot.dodgeGraceBonus;
    this.overdriveDurationBonus = snapshot.overdriveDurationBonus;
    this.gateInvertSpeedMul = snapshot.gateInvertSpeedMul;
    this.pressureReliefBonus = snapshot.pressureReliefBonus;

    this.gateSystem.reset(snapshot.soloGatePassCount);
    this.combatSystem.reset(snapshot.soldiersCount);
    this.combatSystem.combo = snapshot.combo;
    this.defenseSystem = new DefenseLaneSystem(snapshot.leftPressure, snapshot.rightPressure);
    this.dodgeSystem = new DodgeSystem();
    this.encounterSystem.reset(snapshot.waveKills, snapshot.waveTarget);
    this.bossSystem.activeBoss = null;
    this.enemyProjectiles = [];
    this.runSummary = null;
    this.upgradeSystem = new UpgradeSystem({
      equipmentLevels: snapshot.equipmentLevels,
      primaryWeaponIds: snapshot.primaryWeaponIds,
      bulletTypeIds: snapshot.bulletTypeIds,
      subweaponIds: snapshot.subweaponIds,
      armorTypeIds: snapshot.armorTypeIds,
      summonIds: snapshot.summonIds,
      soldierTypeId: snapshot.soldierTypeId,
      growthPoints: snapshot.growthPoints,
      totalGrowthPoints: snapshot.totalGrowthPoints,
      chestCount: snapshot.chestCount,
      activeSynergies: snapshot.activeSynergies,
      aceChips: snapshot.aceChips,
    });

    this.input.reset();
    this.input.syncPlayerX(this.playerX);
    this.pendingFloatingTexts = [];
    this.pendingImpactPillars = [];
    this.cameraShake = 0;
    this.screenFlash = null;
    this.shootRecoilTimer = 0;
    this.alertPriority = 0;
    this.gateStepCombo = 0;
    this.feverGauge = 0;
    this.feverTimer = 0;
    this.scoreOrbs = [];
    this.orbPickupStreak = 0;
    this.orbStreakTimer = 0;
    this.audio.setFeverMode(false);
    this.lastCaptainEvoTier = this.getCaptainEvolutionTier();
    this.gateSystem.spawnPair(this.tier, this.rng, -54, this.upgradeSystem.state.primaryWeaponIds);

    this.screenMode = 'playing';
    gameStore.setModal(null);
    this.audio.setBgmScene('battle');
    this.showAlert('戦闘記録から復帰!', 'info');
    this.emitHud();
  }

  pauseGame(): void {
    if (this.screenMode !== 'playing') return;
    this.screenMode = 'paused';
    this.audio.setPaused(true);
    this.audio.playClick();
    this.emitHud();
  }

  resumeGame(): void {
    if (this.screenMode !== 'paused') return;
    this.screenMode = 'playing';
    this.audio.setPaused(false);
    this.audio.playClick();
    this.emitHud();
  }

  returnToTitle(): void {
    this.screenMode = 'title';
    this.distance = 0;
    this.playerX = 0;
    this.prevPlayerX = 0;
    this.centerAlert = null;
    this.gateSystem.reset(0);
    this.combatSystem.reset(0);
    this.encounterSystem.reset(0, 30);
    this.dodgeSystem.hazards = [];
    this.bossSystem.activeBoss = null;
    this.enemyProjectiles = [];
    this.pendingFloatingTexts = [];
    this.pendingImpactPillars = [];
    this.cameraShake = 0;
    this.screenFlash = null;
    this.shootRecoilTimer = 0;
    this.alertPriority = 0;
    this.gateStepCombo = 0;
    this.feverGauge = 0;
    this.feverTimer = 0;
    this.scoreOrbs = [];
    this.orbPickupStreak = 0;
    this.orbStreakTimer = 0;
    this.audio.setFeverMode(false);
    this.runSummary = null;
    this.lastCaptainEvoTier = 0;
    this.audio.setPaused(false);
    this.audio.setBgmScene('title');
    this.audio.playClick();
    gameStore.setHud(createInitialHudState());
  }

  triggerManualSupport(): void {
    if (this.screenMode !== 'playing') return;
    if (this.supportCharge < 100 || this.supportCooldownRemaining > 0) return;

    this.supportCharge = 0;
    this.supportCooldownRemaining = this.supportCooldownMax;
    this.manualSupportVisualTimer = 1.1;
    this.audio.playSupportStrike();
    this.addCameraShake(0.9);
    this.triggerScreenFlash('gold', 0.28);

    const stats = this.getCurrentStats();
    const bombDamage = 240 * (stats.damagePct / 100);
    const res = this.combatSystem.triggerAreaBombardment(
      bombDamage,
      this.encounterSystem,
      this.bossSystem
    );
    this.pendingBursts.push(...res.bursts);
    for (const k of res.kills) {
      this.score += Math.round(k.score * this.bonusScoreMul);
      this.defenseSystem.recordEnemyKill(k.side, k.isElite);
    }
    this.showAlert('火力支援爆撃 発動!', 'gold');
    this.emitHud();
  }

  rerollChestCards(): void {
    if (this.screenMode !== 'chest') return;
    const cost = getCardRerollCost(this.chestRerollsUsed);
    const save = gameStore.getSnapshot().save;
    const spent = spendPoints(save, cost);
    if (!spent.success) return;

    this.audio.playClick();
    gameStore.setSave(spent.data);
    this.chestRerollsUsed += 1;
    this.chestChoices = this.upgradeSystem.drawChestChoices(this.rng, this.score);
    gameStore.setChestModal(this.chestChoices, this.chestRerollsUsed);
  }

  selectChestCard(cardId: string): void {
    if (this.screenMode !== 'chest') return;
    const card = this.chestChoices.find((c) => c.id === cardId);
    if (!card) return;

    this.audio.playGatePass(true);
    const eff = card.effect;
    if (eff.grantEquipmentId) {
      const res = this.upgradeSystem.grantEquipment(eff.grantEquipmentId);
      for (const syn of res.newlyActivatedSynergies) {
        this.showAlert(`自動連携発動: ${syn.name}`, 'gold', syn.description);
      }
      this.handleEquipmentAwakening(eff.grantEquipmentId, res.awakeningTier);
      this.syncUnlockedEquipment();
    }
    if (eff.damagePct) this.bonusDamagePct += eff.damagePct;
    if (eff.fireRatePct) this.bonusFireRatePct += eff.fireRatePct;
    if (eff.bulletsAdd) this.bonusBullets += eff.bulletsAdd;
    if (eff.maxHpAdd) {
      this.maxHp += eff.maxHpAdd;
      this.hp = Math.min(this.maxHp, this.hp + eff.maxHpAdd);
    }
    if (eff.healPct) {
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * eff.healPct));
    }
    if (eff.armorAdd) {
      this.armor = Math.min(this.maxArmor, this.armor + eff.armorAdd);
    }
    if (eff.supportCdReduceSec) {
      this.supportCooldownMax = Math.max(6, this.supportCooldownMax - eff.supportCdReduceSec);
      this.supportCooldownRemaining = Math.max(
        0,
        this.supportCooldownRemaining - eff.supportCdReduceSec
      );
    }
    if (eff.supportChargePct) {
      this.supportCharge = Math.min(100, this.supportCharge + eff.supportChargePct);
    }
    if (eff.pressureReduce) {
      this.defenseSystem.reducePressure(eff.pressureReduce);
    }
    if (eff.dodgeGraceAdd) {
      this.dodgeGraceBonus += eff.dodgeGraceAdd;
    }
    if (eff.overdriveDurationAdd) {
      this.overdriveDurationBonus += eff.overdriveDurationAdd;
    }
    if (eff.gateInvertSpeedMul) {
      this.gateInvertSpeedMul += eff.gateInvertSpeedMul;
    }
    if (eff.scoreMulAdd) {
      this.bonusScoreMul += eff.scoreMulAdd;
    }
    if (eff.airstrikeIntervalReduceSec) {
      this.airstrikeInterval = Math.max(3.5, this.airstrikeInterval - eff.airstrikeIntervalReduceSec);
    }
    if (eff.aceEffectTag && !this.upgradeSystem.state.aceChips.includes(eff.aceEffectTag)) {
      this.upgradeSystem.state.aceChips.push(eff.aceEffectTag);
    }

    this.upgradeSystem.state.chestCount += 1;
    this.gateSystem.queueBossRewardGates(3);
    this.saveRunSnapshot();

    this.chestChoices = [];
    this.screenMode = 'playing';
    this.audio.setBgmScene('battle');
    gameStore.setChestModal([], 0);
    this.showAlert('報酬区間: 装備ゲート連続展開!', 'gold', '副武器・召喚・装甲・特殊弾から選択せよ', 2);
    this.emitHud();
  }

  private getCaptainEvolutionTier(): 0 | 1 | 2 | 3 {
    const totalLv = Object.values(this.upgradeSystem.state.equipmentLevels).reduce(
      (sum, lv) => sum + lv,
      0
    );
    const gp = this.upgradeSystem.state.totalGrowthPoints;
    const armorCount = this.upgradeSystem.state.armorTypeIds.length;
    const primaryCount = this.upgradeSystem.state.primaryWeaponIds.length;

    if (totalLv >= 10 || gp >= 12) return 3;
    if (totalLv >= 6 || gp >= 7 || primaryCount >= 3) return 2;
    if (totalLv >= 3 || gp >= 3 || armorCount >= 1 || primaryCount >= 2) return 1;
    return 0;
  }

  private getCurrentStats() {
    return this.combatSystem.computeStats({
      baseDamagePct: this.baseDamagePct,
      bonusDamagePct: this.bonusDamagePct,
      bonusFireRatePct: this.bonusFireRatePct,
      baseBullets: this.baseBullets,
      bonusBullets: this.bonusBullets,
      bonusRange: this.bonusRange,
      overdriveActive: this.dodgeSystem.overdriveTimer > 0,
      feverActive: this.feverTimer > 0,
      upgrades: this.upgradeSystem,
    });
  }

  private step(dt: number): void {
    this.totalTime += dt;
    if (this.alertTimer > 0) {
      this.alertTimer = Math.max(0, this.alertTimer - dt);
      if (this.alertTimer <= 0) {
        this.centerAlert = null;
        this.alertPriority = 0;
      }
    }
    if (this.manualSupportVisualTimer > 0) {
      this.manualSupportVisualTimer = Math.max(0, this.manualSupportVisualTimer - dt);
    }
    if (this.airstrikeVisualTimer > 0) {
      this.airstrikeVisualTimer = Math.max(0, this.airstrikeVisualTimer - dt);
    }
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }
    if (this.shootRecoilTimer > 0) {
      this.shootRecoilTimer = Math.max(0, this.shootRecoilTimer - dt * 12);
    }
    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    }
    if (this.screenFlash) {
      this.screenFlash.ttl -= dt;
      if (this.screenFlash.ttl <= 0) this.screenFlash = null;
    }
    if (this.orbStreakTimer > 0) {
      this.orbStreakTimer = Math.max(0, this.orbStreakTimer - dt);
      if (this.orbStreakTimer <= 0) this.orbPickupStreak = 0;
    }
    if (this.statToasts.length > 0) {
      this.statToasts = this.statToasts
        .map((t) => ({ ...t, ttl: t.ttl - dt }))
        .filter((t) => t.ttl > 0);
    }

    if (this.screenMode === 'title') {
      this.scrollDistance += 4.5 * dt;
      return;
    }

    if (this.screenMode === 'transition') {
      this.transitionTimer += dt;
      this.scrollDistance += 10 * dt;
      if (this.transitionTimer >= this.transitionDuration) {
        this.screenMode = 'playing';
      }
      return;
    }

    if (this.screenMode !== 'playing') {
      return;
    }

    this.elapsedSec += dt;
    const feverWasActive = this.feverTimer > 0;
    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
      if (this.feverTimer <= 0 && feverWasActive) {
        this.audio.setFeverMode(false);
        this.emitHud();
      }
    }
    const feverActive = this.feverTimer > 0;
    const feverScoreMul = feverActive ? 2 : 1;
    const stats = this.getCurrentStats();
    const moveSpeed = 13.2 * stats.moveSpeedMul;

    this.prevPlayerX = this.playerX;
    this.playerX = this.input.computeNextX(this.playerX, dt, moveSpeed);

    const bossActive = this.bossSystem.activeBoss !== null;
    const scrollSpeed = bossActive ? 4.8 : 7.8;
    const distDelta = scrollSpeed * dt;
    this.scrollDistance += distDelta;
    if (!bossActive) {
      this.distance += distDelta;
      this.tier = 1 + Math.floor(this.distance / 250);
    }

    // 支援CD・自動空襲
    if (this.supportCooldownRemaining > 0) {
      this.supportCooldownRemaining = Math.max(0, this.supportCooldownRemaining - dt);
    }
    if (this.airstrikeLevel > 0) {
      this.airstrikeTimer += dt;
      if (this.airstrikeTimer >= this.airstrikeInterval) {
        this.airstrikeTimer = 0;
        this.airstrikeVisualTimer = 0.85;
        const autoBomb = (110 + this.airstrikeLevel * 45) * (stats.damagePct / 100);
        const autoRes = this.combatSystem.triggerAreaBombardment(
          autoBomb,
          this.encounterSystem,
          this.bossSystem
        );
        this.pendingBursts.push(...autoRes.bursts);
        for (const k of autoRes.kills) {
          this.score += Math.round(k.score * this.bonusScoreMul);
          this.defenseSystem.recordEnemyKill(k.side, k.isElite);
        }
      }
    }

    // ゲート生成・通過
    if (!bossActive) {
      this.gateSystem.updateSpawn(
        distDelta,
        this.tier,
        this.rng,
        this.upgradeSystem.state.primaryWeaponIds
      );
      for (const g of this.gateSystem.consumePendingGuards()) {
        this.encounterSystem.spawnEnemy({
          kind: g.isElite ? 'tank' : 'barricade',
          x: g.x,
          z: g.z,
          vz: g.isElite ? 7.4 : 7.8,
          maxHp: Math.round((g.isElite ? 175 : 95) * (1 + (this.tier - 1) * 0.42)),
          isElite: g.isElite,
          scoreValue: g.isElite ? 420 : 185,
          supportValue: g.isElite ? 9 : 3.5,
          contactDamage: 22 + this.tier * 3,
          scale: g.isElite ? 1.3 : 1.15,
        });
      }
    }
    const gateOutcomes = this.gateSystem.advanceAndCheckPass(scrollSpeed, dt, this.playerX, {
      isSolo: this.combatSystem.soldiersCount === 0,
      primaryMaxLevel: this.upgradeSystem.getPrimaryMaxLevel(),
    });
    for (const g of gateOutcomes) {
      this.applyGateOutcome(g);
    }

    // ボス出現判定
    if (!bossActive && this.distance >= this.nextBossDistance) {
      const boss = this.bossSystem.spawnBoss(this.bossKills, this.tier);
      this.audio.setBgmScene('boss');
      this.audio.playAlert();
      this.showAlert(`BOSS 接近: ${boss.def.name}`, 'warning', boss.def.title, 2);
    }

    // 敵・途中遭遇スポーン＆更新
    this.encounterSystem.updateSpawning(dt, this.tier, bossActive, this.rng, this.distance);
    const encOutcome = this.encounterSystem.update(dt, this.playerX, this.tier, scrollSpeed);

    for (const leak of encOutcome.leakedEnemies) {
      const crisisNow = this.defenseSystem.addLeakPressure(
        leak.side,
        leak.isElite,
        stats.pressureReliefMul
      );
      if (crisisNow) {
        this.audio.playAlert();
        this.showAlert(
          `${leak.side === 'left' ? '左レーン' : '右レーン'}防衛危機! 4.5秒以内に危機解除せよ`,
          'warning',
          undefined,
          3
        );
      }
    }

    for (const hit of encOutcome.contactHits) {
      this.applyIncomingDamage(hit.damage, hit.armorPiercing, false, stats.damageReduceRatio);
      if (this.screenMode !== 'playing') return;
    }

    for (const atk of encOutcome.enemyAttacks) {
      this.dodgeSystem.spawnCircleHazard({
        x: atk.targetX,
        z: atk.targetZ,
        radius: atk.radius,
        damage: atk.damage,
        countdown: atk.countdown,
        armorPiercing: atk.armorPiercing,
      });
      this.enemyProjectiles.push({
        fromX: atk.fromX,
        fromY: atk.fromY,
        fromZ: atk.fromZ,
        targetX: atk.targetX,
        targetZ: atk.targetZ,
        elapsed: 0,
        duration: atk.countdown,
      });
    }

    if (this.enemyProjectiles.length > 0) {
      this.enemyProjectiles = this.enemyProjectiles
        .map((p) => ({ ...p, elapsed: p.elapsed + dt }))
        .filter((p) => p.elapsed < p.duration);
    }

    if (encOutcome.supplyTicks > 0) {
      this.hp = Math.min(this.maxHp, this.hp + 12 * encOutcome.supplyTicks);
      this.supportCharge = Math.min(100, this.supportCharge + 18 * encOutcome.supplyTicks);
      this.audio.playGatePass(true);
    }
    if (encOutcome.challengeCompletedBonus > 0) {
      this.score += Math.round(encOutcome.challengeCompletedBonus * this.bonusScoreMul);
      this.showAlert('ミニチャレンジ達成!', 'gold', `+${encOutcome.challengeCompletedBonus} PTS`);
    }
    if (encOutcome.minibossShieldBroken) {
      this.audio.playBossBreak();
      this.showAlert('中ボス シールド破壊!', 'gold');
    }

    // ボス更新
    const bossOutcome = this.bossSystem.update(
      dt,
      this.playerX,
      this.dodgeSystem,
      this.encounterSystem,
      this.rng
    );
    if (bossOutcome.weakPointBroken) {
      this.audio.playBossBreak();
      this.showAlert('ゴールド弱点 破壊!', 'gold');
    }
    if (bossOutcome.deathStarted) {
      this.loop.triggerSlowMotion(0.32, 0.65);
      this.addCameraShake(0.95);
      this.triggerScreenFlash('gold', 0.45);
      this.audio.playBossBreak();
      this.showAlert('OVERKILL FINISH!!', 'gold', '連続爆破フィニッシュ!');
    }
    for (const ex of bossOutcome.deathExplosions) {
      this.audio.playExplosion(2);
      this.addCameraShake(0.8);
      this.pendingBursts.push({
        x: ex.x,
        y: ex.y,
        z: ex.z,
        color: '#facc15',
        count: 24,
        speed: 10,
      });
      this.pendingShockwaves.push({
        x: ex.x,
        z: ex.z,
        color: '#fb923c',
        maxRadius: 4.5,
      });
      this.spawnScoreOrbs(ex.x, ex.z, 7, 150, 0.8);
    }
    if (bossOutcome.defeated) {
      this.bossKills += 1;
      this.nextBossDistance += 750;
      this.score += Math.round(bossOutcome.scoreReward * this.bonusScoreMul * feverScoreMul);
      this.upgradeSystem.grantGrowthPoints(4);
      this.audio.playBossBreak();
      this.addCameraShake(0.95);
      this.loop.triggerHitStop(0.06, 0.08);
      this.triggerScreenFlash('gold', 0.35);
      this.audio.setBgmScene('battle');
      this.showAlert('ボス撃破! ゴールド宝箱を回収せよ', 'gold', '成長ポイント +4', 2);
    }

    // 戦闘・射撃更新
    const combatOutcome = this.combatSystem.update(
      dt,
      this.playerX,
      stats,
      this.upgradeSystem,
      this.gateSystem,
      this.encounterSystem,
      this.bossSystem,
      this.gateInvertSpeedMul,
      this.rng,
      feverActive
    );
    if (combatOutcome.mainWeaponFired) {
      this.shootRecoilTimer = 1.0;
      this.pendingBursts.push({
        x: this.playerX + 0.36,
        y: 0.88,
        z: -1.05,
        color: '#fef08a',
        count: 2,
        speed: 5.5,
      });
    }
    if (combatOutcome.shotsFired > 0) {
      this.muzzleFlashTimer = 0.08;
      this.audio.playShot(
        this.upgradeSystem.state.primaryWeaponIds[0] ?? 'primary_blue_falcon',
        this.combatSystem.soldiersCount
      );
    }
    if (combatOutcome.hits > 0) {
      this.audio.playHit();
    }
    if (combatOutcome.gateStepUps > 0) {
      this.gateStepCombo += 1;
      this.audio.playGateStep(this.gateStepCombo);
    }
    if (combatOutcome.gatesInverted > 0) {
      this.gateStepCombo = 0;
      this.audio.playGateInvert();
      this.addCameraShake(0.45);
      this.loop.triggerHitStop(0.05, 0.12);
      this.triggerScreenFlash('cyan', 0.26);
      this.addFeverGauge(5 * combatOutcome.gatesInverted);
      this.score += Math.round(350 * combatOutcome.gatesInverted * this.bonusScoreMul * feverScoreMul);
      this.showAlert('赤ゲート反転 成功!', 'safe', 'マイナスゲートがプラス強化へ変化!', 1);
      this.emitHud();
    }
    if (combatOutcome.barrelExplosions > 0) {
      this.audio.playExplosion(combatOutcome.barrelExplosions);
      this.addCameraShake(0.65);
      this.loop.triggerHitStop(0.04, 0.15);
      this.addFeverGauge(3 * combatOutcome.barrelExplosions);
    }
    if (combatOutcome.bossPartsBroken.length > 0) {
      this.audio.playBossBreak();
      this.addCameraShake(0.75);
      this.loop.triggerHitStop(0.06, 0.08);
      this.triggerScreenFlash('gold', 0.3);
      if (this.bossSystem.activeBoss) {
        this.pushFloatingText({
          x: this.bossSystem.activeBoss.x,
          y: 2.8,
          z: this.bossSystem.activeBoss.z,
          text: 'PART BREAK!',
          color: '#facc15',
          scale: 1.45,
        });
      }
      this.showAlert(`部位破壊: ${combatOutcome.bossPartsBroken[0]}`, 'gold', 'シールド崩壊・与ダメージ1.6倍', 2);
    }
    if (combatOutcome.healFromMedic > 0) {
      this.hp = Math.min(this.maxHp, this.hp + combatOutcome.healFromMedic);
    }
    if (combatOutcome.armorFromRegen > 0) {
      this.armor = Math.min(this.maxArmor, this.armor + combatOutcome.armorFromRegen);
    }

    for (const kp of combatOutcome.killedPositions) {
      const orbCount = kp.isElite ? 5 : kp.isBarrel ? 4 : 1;
      this.spawnScoreOrbs(kp.x, kp.z, orbCount, kp.isElite ? 60 : 35, kp.isElite ? 1.0 : 0.6);
    }

    for (const k of combatOutcome.kills) {
      this.score += Math.round(k.score * this.bonusScoreMul * feverScoreMul);
      this.supportCharge = Math.min(
        100,
        this.supportCharge + k.support * stats.supportChargeMul
      );
      this.addFeverGauge(k.isElite ? 4.0 : 1.1);
      this.audio.playKill(this.combatSystem.combo);
      if (k.isElite) {
        this.addCameraShake(0.28);
        this.loop.triggerHitStop(0.04, 0.18);
      }
      const relieved = this.defenseSystem.recordEnemyKill(k.side, k.isElite);
      if (relieved) {
        this.score += 320;
        this.showAlert('防衛ライン 危機解除!', 'safe', undefined, 2);
      }
    }

    // スコアオーブのマグネット吸引更新
    if (this.scoreOrbs.length > 0) {
      const survivingOrbs: typeof this.scoreOrbs = [];
      for (const orb of this.scoreOrbs) {
        orb.age += dt;
        if (orb.age < 0.25) {
          orb.vy -= 20 * dt;
          orb.x += orb.vx * dt;
          orb.y += orb.vy * dt;
          orb.z += orb.vz * dt;
          if (orb.y < 0.28) {
            orb.y = 0.28;
            orb.vy = Math.abs(orb.vy) * 0.45;
          }
        } else {
          const dx = this.playerX - orb.x;
          const dy = 0.9 - orb.y;
          const dz = 0 - orb.z;
          const dist = Math.hypot(dx, dy, dz);
          if (dist <= 1.15) {
            this.score += Math.round(orb.scoreValue * this.bonusScoreMul * feverScoreMul);
            this.addFeverGauge(orb.feverValue);
            this.audio.playOrbPickup(this.orbPickupStreak++);
            this.orbStreakTimer = 0.45;
            continue;
          }
          const pullSpeed = Math.min(48, 22 + (orb.age - 0.25) * 45);
          orb.x += (dx / dist) * pullSpeed * dt;
          orb.y += (dy / dist) * pullSpeed * dt;
          orb.z += (dz / dist) * pullSpeed * dt;
        }
        if (orb.age < 5.0) {
          survivingOrbs.push(orb);
        }
      }
      this.scoreOrbs = survivingOrbs;
    }
    if (combatOutcome.particleBursts.length > 0) {
      this.pendingBursts.push(...combatOutcome.particleBursts);
    }
    if (combatOutcome.shockwaves.length > 0) {
      this.pendingShockwaves.push(...combatOutcome.shockwaves);
    }
    if (combatOutcome.hitCrosses.length > 0) {
      this.pendingHitCrosses.push(...combatOutcome.hitCrosses);
    }
    if (combatOutcome.floatingTexts.length > 0) {
      for (const ft of combatOutcome.floatingTexts) {
        this.pushFloatingText(ft);
      }
    }

    // 左右レーン防衛ライン更新
    const laneRes = this.defenseSystem.update(dt, this.playerX);
    for (const side of laneRes.relievedSides) {
      this.score += 320;
      this.audio.playGatePass(true);
      this.showAlert(`${side === 'left' ? '左レーン' : '右レーン'} 危機解除!`, 'safe');
    }
    for (const side of laneRes.misstepTriggeredSides) {
      this.audio.playAlert();
      const safeDir = side === 'left' ? '→ 右レーンへ避難' : '← 左レーンへ避難';
      this.showAlert(`${side === 'left' ? '左レーン' : '右レーン'} 防衛突破! 1.8秒後に反撃`, 'warning', safeDir, 3);
      this.dodgeSystem.spawnRectHazard({
        x: side === 'left' ? -2.1 : 2.1,
        z: 0,
        width: 5.2,
        length: 14,
        damage: 32 + this.tier * 4,
        countdown: this.defenseSystem.misstepDelay,
        armorPiercing: true,
        side,
      });
    }

    // 危険エリア・ジャスト回避・オーバードライブ・着弾柱演出
    const dodgeOutcome = this.dodgeSystem.update(dt, this.playerX, {
      dodgeGraceBonus: stats.dodgeGraceBonus + this.dodgeGraceBonus,
      overdriveDurationBonus: this.overdriveDurationBonus,
      armor: this.armor,
      damageReduceRatio: stats.damageReduceRatio,
      isSolo: this.combatSystem.soldiersCount === 0,
      maxHp: this.maxHp,
      tier: this.tier,
    });
    for (const imp of dodgeOutcome.impacts) {
      const impactColor = imp.isUltimate ? '#dc2626' : '#ef4444';
      this.pendingImpactPillars.push({
        x: imp.x,
        z: imp.z,
        radius: imp.kind === 'red_circle' ? imp.width * 0.45 : Math.min(1.6, imp.width * 0.32),
        color: impactColor,
        height: imp.isUltimate ? 16 : 11,
      });
      this.pendingShockwaves.push({
        x: imp.x,
        z: imp.z,
        color: impactColor,
        maxRadius: Math.max(2.2, imp.width * 0.65),
      });
      this.pendingBursts.push({
        x: imp.x,
        y: 0.6,
        z: imp.z,
        color: '#fb923c',
        count: 10,
        speed: 7.5,
      });
      this.addCameraShake(imp.isUltimate ? 0.65 : 0.28);
    }
    if (dodgeOutcome.normalDodges > 0) {
      this.score += 80 * dodgeOutcome.normalDodges * feverScoreMul;
      this.pushFloatingText({
        x: this.playerX,
        y: 2.1,
        z: 0,
        text: 'DODGE!',
        color: '#34d399',
        scale: 0.95,
      });
    }
    if (dodgeOutcome.justDodges > 0) {
      this.score += 240 * dodgeOutcome.justDodges * feverScoreMul;
      this.addFeverGauge(6 * dodgeOutcome.justDodges);
      this.loop.triggerSlowMotion(0.34, 0.38);
      this.audio.playDodgeSlow();
      this.pushFloatingText({
        x: this.playerX,
        y: 2.35,
        z: 0,
        text: 'JUST DODGE!',
        color: '#22d3ee',
        scale: 1.35,
      });
      this.showAlert('JUST DODGE! +240', 'overdrive', 'スローモーション発動', 2);
    }
    if (dodgeOutcome.overdriveTriggered) {
      this.audio.playOverdrive();
      this.triggerScreenFlash('cyan', 0.3);
      this.showAlert('オーバードライブ発動! 連射UP', 'overdrive', 'ジャスト回避3連続達成!', 2);
    }
    if (dodgeOutcome.wasHit) {
      this.armor = Math.max(0, this.armor - dodgeOutcome.armorBroken);
      this.hp = Math.max(0, this.hp - dodgeOutcome.damageTaken);
      this.audio.playAlert();
      this.addCameraShake(0.6);
      this.triggerScreenFlash('damage', 0.25);
      this.checkGameOver();
      if (this.screenMode !== 'playing') return;
      this.emitHud();
    }

    // 宝箱回収 → 自動セーブ & 3択モーダル
    if (encOutcome.chestPicked && this.screenMode === 'playing') {
      this.openChestChoiceModal();
      return;
    }

    // 自キャラ段階進化判定（Mk-II / Mk-III / Mk-IV）
    const evoTier = this.getCaptainEvolutionTier();
    if (evoTier > this.lastCaptainEvoTier) {
      this.lastCaptainEvoTier = evoTier;
      this.audio.playGateInvert();
      this.addCameraShake(0.4);
      this.triggerScreenFlash('gold', 0.32);
      this.pushFloatingText({
        x: this.playerX,
        y: 2.6,
        z: 0,
        text: `EVOLUTION Mk-${evoTier + 1}!`,
        color: '#facc15',
        scale: 1.4,
      });
      this.pendingShockwaves.push({
        x: this.playerX,
        z: 0,
        color: '#facc15',
        maxRadius: 3.4,
      });
      this.pendingBursts.push({
        x: this.playerX,
        y: 1.1,
        z: 0,
        color: '#38bdf8',
        count: 18,
        speed: 8,
      });
      const evoLabel =
        evoTier === 1
          ? 'Mk-II 強化アーマー'
          : evoTier === 2
            ? 'Mk-III 重装エグゾスーツ'
            : 'Mk-IV 決戦メック';
      this.showAlert(`アーマー進化! ${evoLabel}`, 'gold', '自機シルエット＆出力が強化!');
    }

    // HUD を約20Hzで同期
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 1 / 20) {
      this.hudEmitAccum = 0;
      this.emitHud(dodgeOutcome.safeGuideText, bossOutcome.guideText, encOutcome.activePrompt);
    }
  }

  private applyGateOutcome(g: ReturnType<GateSystem['advanceAndCheckPass']>[number]): void {
    if (g.isJackpot) {
      this.audio.playJackpot();
      this.triggerScreenFlash('gold', 0.38);
      this.addCameraShake(0.55);
      this.addFeverGauge(6);
      this.pendingShockwaves.push({
        x: this.playerX,
        z: 0,
        color: '#facc15',
        maxRadius: 3.8,
      });
    } else {
      this.audio.playGatePass(g.positive);
      this.pendingShockwaves.push({
        x: this.playerX,
        z: 0,
        color: g.positive ? '#22d3ee' : '#ef4444',
        maxRadius: 2.8,
      });
    }
    if (g.label) {
      this.pushToast(
        `${g.positive ? '↑' : '↓'} ${g.label}`,
        g.isJackpot ? 'gold' : g.positive ? 'mint' : 'warn'
      );
      this.pushFloatingText({
        x: this.playerX,
        y: 2.35,
        z: -0.4,
        text: g.isJackpot ? `JACKPOT ${g.label}!` : `${g.label}!`,
        color: g.isJackpot ? '#facc15' : g.positive ? '#34d399' : '#fb7185',
        scale: g.isJackpot ? 1.45 : 1.3,
      });
    }
    if (g.soldiersMultiplier > 1) {
      const current = this.combatSystem.soldiersCount;
      this.combatSystem.addSoldiers(
        current === 0 ? g.soldiersMultiplier : current * (g.soldiersMultiplier - 1)
      );
    }
    if (g.soldiersDelta !== 0) this.combatSystem.addSoldiers(g.soldiersDelta);
    if (g.fireRatePctDelta !== 0) this.bonusFireRatePct += g.fireRatePctDelta;
    if (g.airstrikeAdd > 0) this.airstrikeLevel += g.airstrikeAdd;
    if (g.armorDelta > 0) {
      this.armor = Math.min(this.maxArmor, this.armor + g.armorDelta);
    }
    if (g.hpHealPct > 0) {
      this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * (g.hpHealPct / 100)));
    }
    if (g.supportChargeDelta > 0) {
      this.supportCharge = Math.min(100, this.supportCharge + g.supportChargeDelta);
    }
    if (g.bulletsMultiplier > 1) {
      const totalBullets = this.baseBullets + this.bonusBullets;
      const doubled = Math.min(12, totalBullets * g.bulletsMultiplier);
      this.bonusBullets = Math.max(this.bonusBullets, doubled - this.baseBullets);
    }
    if (g.bulletsDelta > 0) {
      this.bonusBullets += g.bulletsDelta;
    } else if (g.bulletsDelta < 0) {
      this.bonusBullets = Math.max(0, Math.floor((this.baseBullets + this.bonusBullets) / 2) - this.baseBullets);
    }
    if (g.maxHpDelta > 0) {
      this.maxHp += g.maxHpDelta;
      this.hp = Math.min(this.maxHp, this.hp + g.maxHpDelta);
    }
    if (g.damagePctDelta !== 0) this.bonusDamagePct += g.damagePctDelta;
    if (g.legionDamagePctDelta !== 0) this.bonusDamagePct += g.legionDamagePctDelta;
    if (g.rangeDelta !== 0) this.bonusRange += g.rangeDelta;
    if (g.growthPointEarned > 0) this.upgradeSystem.grantGrowthPoints(g.growthPointEarned);
    if (g.armorRecoveredFromSolo) {
      this.armor = Math.min(this.maxArmor, this.armor + 1);
      this.showAlert('ソロ作戦ボーナス: 装甲 +1', 'safe');
    }
    if (g.grantEquipmentId) {
      const res = this.upgradeSystem.grantEquipment(g.grantEquipmentId);
      this.syncUnlockedEquipment();
      this.handleEquipmentAwakening(g.grantEquipmentId, res.awakeningTier);
      for (const syn of res.newlyActivatedSynergies) {
        this.showAlert(`自動連携発動: ${syn.name}`, 'gold', syn.description);
      }
    }
  }

  private applyIncomingDamage(
    rawDamage: number,
    armorPiercing: boolean,
    isUltimate: boolean,
    damageReduceRatio: number
  ): void {
    const res = this.dodgeSystem.applyIncomingHit({
      rawDamage,
      armorPiercing,
      isUltimate,
      armor: this.armor,
      damageReduceRatio,
      isSolo: this.combatSystem.soldiersCount === 0,
      maxHp: this.maxHp,
      tier: this.tier,
    });
    this.armor = Math.max(0, this.armor - res.armorConsumed);
    this.hp = Math.max(0, this.hp - res.hpDamage);
    this.audio.playAlert();
    this.addCameraShake(0.6);
    this.triggerScreenFlash('damage', 0.25);
    this.checkGameOver();
    if (this.screenMode === 'playing') {
      this.emitHud();
    }
  }

  private checkGameOver(): void {
    if (this.hp > 0 || this.screenMode === 'gameover') return;
    this.screenMode = 'gameover';
    this.audio.setBgmScene('title');

    const usedIds = Object.keys(this.upgradeSystem.state.equipmentLevels);
    const save = gameStore.getSnapshot().save;
    const finalized = finalizeRunInSave(save, {
      score: this.score,
      distance: this.distance,
      bossKills: this.bossKills,
      durationSec: Math.max(1, Math.round(this.elapsedSec)),
      usedEquipmentIds: usedIds,
    });
    gameStore.setSave(finalized.data);
    this.runSummary = {
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      bossKills: this.bossKills,
      durationSec: Math.max(1, Math.round(this.elapsedSec)),
      earnedPoints: finalized.earnedPoints,
      isNewBest: finalized.isNewBest,
    };
    this.emitHud(null, null, null, this.runSummary);
  }

  private openChestChoiceModal(): void {
    this.screenMode = 'chest';
    this.saveRunSnapshot();
    this.chestRerollsUsed = 0;
    this.chestChoices = this.upgradeSystem.drawChestChoices(this.rng, this.score);
    gameStore.setChestModal(this.chestChoices, 0);
    this.audio.playGateInvert();
    this.emitHud();
  }

  private saveRunSnapshot(): void {
    const snapshot: ActiveRunSnapshot = {
      savedAt: new Date().toISOString(),
      rngSeed: this.rng.getSeed(),
      distance: Math.floor(this.distance),
      stageIndex: getStageForDistance(this.distance).index,
      tier: this.tier,
      bossKills: this.bossKills,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      armor: this.armor,
      maxArmor: this.maxArmor,
      score: Math.floor(this.score),
      combo: this.combatSystem.combo,
      elapsedSec: Math.round(this.elapsedSec),
      supportCharge: Math.round(this.supportCharge),
      supportCooldownRemaining: this.supportCooldownRemaining,
      supportCooldownMax: this.supportCooldownMax,
      airstrikeLevel: this.airstrikeLevel,
      airstrikeTimer: this.airstrikeTimer,
      playerX: this.playerX,
      soldiersCount: this.combatSystem.soldiersCount,
      soldierTypeId: this.upgradeSystem.state.soldierTypeId,
      equipmentLevels: { ...this.upgradeSystem.state.equipmentLevels },
      primaryWeaponIds: [...this.upgradeSystem.state.primaryWeaponIds],
      bulletTypeIds: [...this.upgradeSystem.state.bulletTypeIds],
      subweaponIds: [...this.upgradeSystem.state.subweaponIds],
      armorTypeIds: [...this.upgradeSystem.state.armorTypeIds],
      summonIds: [...this.upgradeSystem.state.summonIds],
      growthPoints: this.upgradeSystem.state.growthPoints,
      totalGrowthPoints: this.upgradeSystem.state.totalGrowthPoints,
      chestCount: this.upgradeSystem.state.chestCount,
      bonusDamagePct: this.bonusDamagePct,
      bonusFireRatePct: this.bonusFireRatePct,
      bonusBullets: this.bonusBullets,
      bonusRange: this.bonusRange,
      bonusScoreMul: this.bonusScoreMul,
      dodgeGraceBonus: this.dodgeGraceBonus,
      overdriveDurationBonus: this.overdriveDurationBonus,
      gateInvertSpeedMul: this.gateInvertSpeedMul,
      pressureReliefBonus: this.pressureReliefBonus,
      aceChips: [...this.upgradeSystem.state.aceChips],
      activeSynergies: [...this.upgradeSystem.state.activeSynergies],
      soloGatePassCount: this.gateSystem.soloGatePassCount,
      leftPressure: this.defenseSystem.left.pressure,
      rightPressure: this.defenseSystem.right.pressure,
      waveKills: this.encounterSystem.waveKills,
      waveTarget: this.encounterSystem.waveTarget,
      nextBossDistance: this.nextBossDistance,
    };

    const nextSave = saveActiveRunSnapshot(gameStore.getSnapshot().save, snapshot);
    gameStore.setSave(nextSave);
  }

  private syncUnlockedEquipment(): void {
    const ids = this.upgradeSystem.consumeNewlyUnlockedIds();
    if (ids.length === 0) return;
    const next = unlockEquipmentInSave(gameStore.getSnapshot().save, ids);
    gameStore.setSave(next);
  }

  private showAlert(
    text: string,
    tone: NonNullable<HudState['centerAlert']>['tone'],
    subText?: string,
    priority: number = 1
  ): void {
    if (this.alertTimer > 0 && priority < this.alertPriority) {
      return;
    }
    this.centerAlert = { text, tone, subText };
    this.alertPriority = priority;
    this.alertTimer = priority >= 3 ? 2.2 : priority === 2 ? 1.9 : 1.4;
  }

  private addFeverGauge(amount: number): void {
    if (this.feverTimer > 0 || amount <= 0) return;
    this.feverGauge = Math.min(100, this.feverGauge + amount);
    if (this.feverGauge >= 100) {
      this.feverGauge = 0;
      this.feverTimer = 8.0;
      this.audio.setFeverMode(true);
      this.audio.playOverdrive();
      this.addCameraShake(0.65);
      this.triggerScreenFlash('gold', 0.42);
      this.showAlert('FEVER TIME!!', 'gold', '射速1.8倍・全貫通・スコア2倍（8秒）');
      this.pushFloatingText({
        x: this.playerX,
        y: 2.8,
        z: 0,
        text: 'FEVER TIME!!',
        color: '#facc15',
        scale: 1.5,
      });
    }
  }

  private spawnScoreOrbs(
    x: number,
    z: number,
    count: number,
    scoreEach: number,
    feverEach: number
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.scoreOrbs.length >= 120) {
        this.scoreOrbs.shift();
      }
      this.scoreOrbs.push({
        x,
        y: 0.9,
        z,
        vx: (this.rng.next() - 0.5) * 7.5,
        vy: 4.5 + this.rng.next() * 3.5,
        vz: (this.rng.next() - 0.5) * 5.0,
        age: 0,
        scoreValue: scoreEach,
        feverValue: feverEach,
      });
    }
  }

  private handleEquipmentAwakening(equipmentId: string, awakeningTier: 0 | 1 | 2 | 3): void {
    if (awakeningTier <= 0) return;
    const eqName = EQUIPMENT_MAP[equipmentId]?.name ?? equipmentId;
    const lvLabel = awakeningTier === 3 ? 'Lv15 最終覚醒' : awakeningTier === 2 ? 'Lv10 黄金覚醒' : 'Lv5 蒼炎覚醒';
    this.audio.playOverdrive();
    this.addCameraShake(0.42);
    this.triggerScreenFlash('gold', 0.34);
    this.showAlert(`武器覚醒! ${eqName}`, 'gold', `${lvLabel} — 弾サイズ・貫通・威力が大幅強化!`);
    this.pushFloatingText({
      x: this.playerX,
      y: 2.65,
      z: 0,
      text: `AWAKENING Lv${awakeningTier * 5}!`,
      color: '#38bdf8',
      scale: 1.4,
    });
  }

  private addCameraShake(amount: number): void {
    this.cameraShake = Math.min(1.2, Math.max(this.cameraShake, amount));
  }

  private triggerScreenFlash(tone: 'damage' | 'cyan' | 'gold', durationSec: number): void {
    this.screenFlash = {
      tone,
      ttl: durationSec,
      maxTtl: durationSec,
    };
  }

  private pushFloatingText(ev: FloatingTextEvent): void {
    if (this.pendingFloatingTexts.length >= 30) {
      this.pendingFloatingTexts.shift();
    }
    this.pendingFloatingTexts.push(ev);
  }

  private pushToast(text: string, tone: 'mint' | 'gold' | 'warn'): void {
    this.statToasts = [
      ...this.statToasts.slice(-1),
      { id: this.nextToastId++, text, tone, ttl: 1.5 },
    ];
  }

  private emitHud(
    safeGuideText: string | null = null,
    bossGuideText: string | null = null,
    encounterPrompt: string | null = null,
    runSummary: HudState['runSummary'] = this.runSummary
  ): void {
    const stats = this.getCurrentStats();
    const stage = getStageForDistance(this.distance);
    const rank = this.combatSystem.getSoldierRank();
    const primaryId = this.upgradeSystem.state.primaryWeaponIds[0] ?? 'primary_blue_falcon';
    const primaryName = EQUIPMENT_MAP[primaryId]?.name ?? 'ブルーホークライフル';

    const bulletNames = this.upgradeSystem.state.bulletTypeIds
      .map((id) => EQUIPMENT_MAP[id]?.name)
      .filter(Boolean);

    const equippedSummary = Object.entries(this.upgradeSystem.state.equipmentLevels).map(
      ([id, level]) => ({
        id,
        name: EQUIPMENT_MAP[id]?.name ?? id,
        level,
        category: EQUIPMENT_MAP[id]?.category ?? 'primary',
      })
    );

    const overdriveActive = this.dodgeSystem.overdriveTimer > 0;
    let computedAlert = this.centerAlert;
    if (safeGuideText) {
      computedAlert = { text: safeGuideText, tone: 'warning' };
    } else if (overdriveActive && !computedAlert) {
      computedAlert = { text: 'オーバードライブ中 連射UP', tone: 'overdrive' };
    }

    const bossSnap = this.bossSystem.getSnapshot();
    const soldierProgressInRank =
      this.combatSystem.soldiersCount === 0
        ? 0
        : this.combatSystem.soldiersCount % 10;
    const gatePreview = this.gateSystem.getUpcomingGatePreview(this.playerX, {
      soldiersCount: this.combatSystem.soldiersCount,
      maxHp: this.maxHp,
      damagePct: stats.damagePct,
      fireRatePct: stats.fireRatePct,
      bulletsPerShot: stats.bulletsPerShot,
      rangeValue: stats.rangeValue,
    });

    let laneWarningText: string | null = null;
    if (this.defenseSystem.left.pressure >= 8 && this.defenseSystem.left.pressure >= this.defenseSystem.right.pressure) {
      laneWarningText = '左レーン漏れ多発・左側撃破で減圧';
    } else if (this.defenseSystem.right.pressure >= 8) {
      laneWarningText = '右レーン漏れ多発・右側撃破で減圧';
    }

    gameStore.setHud({
      screenMode: this.screenMode,
      distance: Math.floor(this.distance),
      stageName: stage.name,
      tier: this.tier,
      bossKills: this.bossKills,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      armor: this.armor,
      maxArmor: this.maxArmor,
      score: Math.floor(this.score),
      combo: this.combatSystem.combo,
      comboMultiplier: this.combatSystem.getComboMultiplier(),
      comboTimerRatio: this.combatSystem.comboTimer / this.combatSystem.comboMaxDuration,
      soldiersCount: this.combatSystem.soldiersCount,
      soldierRankName: rank.label,
      soldierProgressInRank,
      bulletsPerShot: stats.bulletsPerShot,
      damagePct: stats.damagePct,
      fireRatePct: stats.fireRatePct,
      rangeValue: stats.rangeValue,
      leftPressure: Math.floor(this.defenseSystem.left.pressure),
      rightPressure: Math.floor(this.defenseSystem.right.pressure),
      leftCrisisRemaining: this.defenseSystem.left.crisisActive
        ? this.defenseSystem.left.crisisTimer
        : null,
      rightCrisisRemaining: this.defenseSystem.right.crisisActive
        ? this.defenseSystem.right.crisisTimer
        : null,
      leftMisstepRemaining: this.defenseSystem.left.misstepTimer,
      rightMisstepRemaining: this.defenseSystem.right.misstepTimer,
      waveKills: this.encounterSystem.waveKills % this.encounterSystem.waveTarget,
      waveTarget: this.encounterSystem.waveTarget,
      supportCharge: Math.min(100, Math.floor(this.supportCharge)),
      supportCooldownRemaining: this.supportCooldownRemaining,
      supportCooldownMax: this.supportCooldownMax,
      overdriveActive,
      overdriveRemaining: this.dodgeSystem.overdriveTimer,
      feverGauge: Math.round(this.feverGauge),
      feverActive: this.feverTimer > 0,
      feverRemaining: this.feverTimer,
      dodgeStreak: this.dodgeSystem.dodgeStreak,
      primaryWeaponName: primaryName,
      primaryWeaponId: primaryId,
      bulletSummary: bulletNames.length > 0 ? bulletNames.join('+') : '標準弾',
      equippedSummary,
      activeSynergies: this.upgradeSystem.getActiveSynergyDefs().map((s) => ({
        id: s.id,
        name: s.name,
        tagLabel: s.tagLabel,
      })),
      aceChips: [...this.upgradeSystem.state.aceChips],
      growthPoints: this.upgradeSystem.state.growthPoints,
      bossHud: bossSnap
        ? {
            name: bossSnap.name,
            hpRatio: bossSnap.hpRatio,
            shieldsRemaining: bossSnap.shieldsRemaining,
            brokenState: bossSnap.brokenState,
            guideText: bossGuideText ?? '',
            parts: bossSnap.parts.map((p) => ({
              side: p.side,
              name: p.name,
              hpRatio: p.hpRatio,
              destroyed: p.destroyed,
            })),
          }
        : null,
      centerAlert: computedAlert,
      gatePreview,
      statToasts: this.statToasts.map((t) => ({ id: t.id, text: t.text, tone: t.tone })),
      laneWarningText,
      activeEncounterText: encounterPrompt,
      screenFlash: this.screenFlash
        ? {
            tone: this.screenFlash.tone,
            intensity: Math.max(
              0,
              Math.min(1, this.screenFlash.ttl / Math.max(0.05, this.screenFlash.maxTtl))
            ),
          }
        : null,
      runSummary,
    });
  }

  private render(): void {
    if (!this.renderer) return;

    const stage = getStageForDistance(this.distance);
    const nextStage = getStageForDistance(this.distance + 1000);
    const distInStage = this.distance % 1000;
    const stageBlend = distInStage > 880 ? (distInStage - 880) / 120 : 0;

    // 随伴兵士のビジュアル部隊算出（100体ごとミニメック・10体ごとゴールド精鋭・最大32体圧縮）
    const soldiers = this.combatSystem.getVisualSquad(
      this.playerX,
      this.upgradeSystem.state.soldierTypeId
    );
    const orbs = this.scoreOrbs.map((o) => ({
      x: o.x,
      y: o.y,
      z: o.z,
      scale: o.age >= 0.25 ? 1.15 : 0.9,
    }));

    const subweapons = this.upgradeSystem.state.subweaponIds.map((id, idx) => ({
      id,
      x: this.playerX + (idx % 2 === 0 ? -1.05 : 1.05),
      y: 1.45 + Math.floor(idx / 2) * 0.35,
      z: 0.1 + Math.sin(this.totalTime * 3 + idx) * 0.15,
    }));

    const summons = this.upgradeSystem.state.summonIds.map((id, idx) => ({
      id,
      x: this.playerX + (idx % 2 === 0 ? -1.4 : 1.4),
      y: id.includes('gunship') || id.includes('wyvern') || id.includes('nebula') ? 2.4 : 0.1,
      z: -1.6 - Math.floor(idx / 2) * 1.1,
    }));

    const bursts = this.pendingBursts.splice(0, this.pendingBursts.length);
    const shockwaves = this.pendingShockwaves.splice(0, this.pendingShockwaves.length);
    const hitCrosses = this.pendingHitCrosses.splice(0, this.pendingHitCrosses.length);
    const floatingTexts = this.pendingFloatingTexts.splice(0, 30);
    const impactPillars = this.pendingImpactPillars.splice(0, this.pendingImpactPillars.length);

    let inDanger = false;
    let escapeDir: -1 | 0 | 1 = 0;
    for (const h of this.dodgeSystem.hazards) {
      if (this.dodgeSystem.isPointInsideHazard(this.playerX, 0, h)) {
        inDanger = true;
        escapeDir = this.dodgeSystem.getEscapeDirection(this.playerX, h);
        break;
      }
    }

    const hasHeavyArmor =
      this.upgradeSystem.state.armorTypeIds.length > 0 || this.armor > 0;

    this.renderer.renderFrame({
      cameraMode:
        this.screenMode === 'title'
          ? 'title'
          : this.screenMode === 'transition'
            ? 'transition'
            : 'battle',
      transitionProgress:
        this.screenMode === 'transition'
          ? Math.min(1, this.transitionTimer / this.transitionDuration)
          : 1,
      stageIndex: stage.index,
      nextStageIndex: nextStage.index,
      stageBlend,
      scrollDistance: this.scrollDistance,
      time: this.totalTime,
      playerX: this.playerX,
      playerMoveTilt: (this.playerX - this.prevPlayerX) * 6,
      playerShootRecoil: this.shootRecoilTimer,
      aimYaw: this.combatSystem.lastAimYaw,
      captainEvolutionTier: this.getCaptainEvolutionTier(),
      hasHeavyArmor,
      muzzleFlash: this.muzzleFlashTimer > 0 ? this.muzzleFlashTimer / 0.08 : 0,
      dangerState: { inDanger, escapeDir },
      overdriveActive: this.dodgeSystem.overdriveTimer > 0,
      feverActive: this.feverTimer > 0,
      primaryWeaponId: this.upgradeSystem.state.primaryWeaponIds[0] ?? 'primary_blue_falcon',
      soldiers,
      orbs,
      subweapons,
      summons,
      gates: this.gateSystem.getSnapshots(),
      enemies: this.encounterSystem.getEnemySnapshots(),
      bullets: this.combatSystem.getBulletSnapshots(),
      hazards: this.dodgeSystem.getSnapshots(),
      encounters: this.encounterSystem.getNodeSnapshots(),
      boss: this.bossSystem.getSnapshot(),
      airstrikeActive: this.airstrikeVisualTimer / 0.85,
      manualSupportActive: this.manualSupportVisualTimer / 1.1,
      particleBursts: bursts,
      shockwaveEvents: shockwaves,
      hitCrossEvents: hitCrosses,
      floatingTextEvents: floatingTexts,
      impactPillars,
      shakeIntensity: this.cameraShake,
      enemyProjectiles: this.enemyProjectiles.map((p) => {
        const progress = Math.min(1, p.elapsed / Math.max(0.05, p.duration));
        const arcY = Math.sin(progress * Math.PI) * 2.1;
        return {
          x: p.fromX + (p.targetX - p.fromX) * progress,
          y: p.fromY + (0.2 - p.fromY) * progress + arcY,
          z: p.fromZ + (p.targetZ - p.fromZ) * progress,
          targetX: p.targetX,
          targetZ: p.targetZ,
          progress,
        };
      }),
    });
  }
}

export const gameEngine = new GameEngine();

if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as { __gatefrontEngine?: GameEngine }).__gatefrontEngine = gameEngine;
}
