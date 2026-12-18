import {
  getBaseUpgradeValue,
} from '../data/baseUpgrades';
import { getBossForEncounter } from '../data/bosses';
import { getCardRerollCost } from '../data/cards';
import { EQUIPMENT_MAP } from '../data/equipment';
import { MUTATOR_MAP, pickRandomMutator } from '../data/mutators';
import { MAX_EQUIPPED_RELICS, MAX_RELIC_LEVEL, RELICS, RELIC_MAP } from '../data/relics';
import { ROGUE_SKILL_LIST, ROGUE_SKILL_MAP } from '../data/rogueSkills';
import { SENGOKU_WEAPONS, SENGOKU_WEAPON_MAP } from '../data/sengokuWeapons';
import { getStageForDistance, STAGE_ROTATION_STEP } from '../data/stages';
import type {
  ActiveRunSnapshot,
  DemonContractId,
  FloatingTextEvent,
  FrameSnapshot,
  GameScreenMode,
  HitCrossEvent,
  HudState,
  ImpactPillarEvent,
  LightningArcEvent,
  ParticleBurstEvent,
  RelicId,
  RogueSkillId,
  RouletteRewardItem,
  RouletteSession,
  RouletteTier,
  SengokuWeaponId,
  ShockwaveEvent,
  StageMutatorDef,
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
import { EncounterSystem, FACTION_INFOS } from '../systems/EncounterSystem';
import { DEMON_CONTRACTS, GateSystem } from '../systems/GateSystem';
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
  private baseFireRateBonusPct = 0;
  private baseMoveSpeedMul = 1.0;
  private baseCritBonus = 0;
  private baseSupportChargeMul = 1.0;
  private baseKobanGainMul = 1.0;
  private baseKobanMagnetMul = 1.0;
  private baseChestLuckPct = 0;
  private phoenixRevivesLeft = 0;
  private phoenixInvulnTimer = 0;

  private bonusDamagePct = 0;
  private bonusFireRatePct = 0;
  private bonusBullets = 0;
  private bonusRange = 0;
  private bonusScoreMul = 1.0;
  private dodgeGraceBonus = 0;
  private overdriveDurationBonus = 0;
  private gateInvertSpeedMul = 1.0;
  private pressureReliefBonus = 0;

  private kobanRun = 0;
  private bloodFestivalTimer = 0;
  private goldenTemptationTimer = 0;
  private lastStandActive = false;
  private oneVsThousandActive = false;
  private factionBannerToast: {
    id: number;
    title: string;
    subtitle: string;
    accentColor: string;
    ttl: number;
  } | null = null;
  private synergyToast: { id: number; text: string; ttl: number } | null = null;
  private activeRouletteSession: RouletteSession | null = null;
  private pendingRouletteAfterTransition = false;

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
  private lastCaptainEvoTier = 0;

  private alertTimer = 0;
  private alertPriority = 0;
  private centerAlert: HudState['centerAlert'] = null;
  private muzzleFlashTimer = 0;
  private shootRecoilTimer = 0;
  private statToasts: Array<{ id: number; text: string; tone: 'mint' | 'gold' | 'warn'; ttl: number }> = [];
  private nextToastId = 1;
  private gateGrowthLog: { id: number; text: string; positive: boolean } | null = null;
  private gateGrowthLogTimer = 0;
  private nextGrowthLogId = 1;
  private pendingBursts: ParticleBurstEvent[] = [];
  private pendingShockwaves: ShockwaveEvent[] = [];
  private pendingHitCrosses: HitCrossEvent[] = [];
  private pendingFloatingTexts: FloatingTextEvent[] = [];
  private pendingImpactPillars: ImpactPillarEvent[] = [];
  private pendingLightningArcs: LightningArcEvent[] = [];
  private cameraShake = 0;
  private screenFlash: { tone: 'damage' | 'cyan' | 'gold'; ttl: number; maxTtl: number } | null = null;
  private screenFlashCooldown = 0;
  private chestDropCooldown = 0;
  private hitStopCooldown = 0;
  private iceSlowTimer = 0;
  private forcedQaRouletteTier: RouletteTier | null = null;
  private gateStepCombo = 0;
  private feverGauge = 0;
  private feverTimer = 0;
  private activeMutator: StageMutatorDef | null = null;
  private lastStageIndex = 0;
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
    kobanValue: number;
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
      isPlaying: () => this.screenMode === 'playing',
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

  private blurActiveElement(): void {
    if (typeof document !== 'undefined') {
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
  }

  startNewRun(): void {
    this.blurActiveElement();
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
    this.supportCharge = 15;
    this.baseFireRateBonusPct = getBaseUpgradeValue('fireRate', save.baseUpgrades.fireRate ?? 0);
    this.baseMoveSpeedMul =
      getBaseUpgradeValue('moveSpeed', save.baseUpgrades.moveSpeed ?? 0) / 100;
    this.baseCritBonus =
      (getBaseUpgradeValue('critRate', save.baseUpgrades.critRate ?? 0) - 5) / 100;
    const startSoldiers = getBaseUpgradeValue('startSoldiers', save.baseUpgrades.startSoldiers ?? 0);
    this.baseSupportChargeMul =
      getBaseUpgradeValue('supportCharge', save.baseUpgrades.supportCharge ?? 0) / 100;
    this.baseKobanGainMul =
      getBaseUpgradeValue('kobanGain', save.baseUpgrades.kobanGain ?? 0) / 100;
    this.baseKobanMagnetMul =
      getBaseUpgradeValue('kobanMagnet', save.baseUpgrades.kobanMagnet ?? 0) / 100;
    this.baseChestLuckPct = getBaseUpgradeValue('chestLuck', save.baseUpgrades.chestLuck ?? 0);
    this.phoenixRevivesLeft = getBaseUpgradeValue(
      'phoenixTalisman',
      save.baseUpgrades.phoenixTalisman ?? 0
    );
    this.phoenixInvulnTimer = 0;

    this.distance = 0;
    this.scrollDistance = 0;
    this.tier = 1;
    this.bossKills = 0;
    this.score = 0;
    this.kobanRun = 0;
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
    this.bloodFestivalTimer = 0;
    this.goldenTemptationTimer = 0;
    this.lastStandActive = false;
    this.oneVsThousandActive = false;
    this.activeRouletteSession = null;
    this.pendingRouletteAfterTransition = false;
    gameStore.setRouletteSession(null);

    this.supportCooldownRemaining = 0;
    this.supportCooldownMax = 16;
    this.airstrikeLevel = 0;
    this.airstrikeTimer = 0;
    this.airstrikeInterval = 9.5;
    this.nextBossDistance = 750;

    this.gateSystem.reset(0);
    const startWeapon = save.selectedStartWeapon ?? 'weapon_katana_soyo';
    this.combatSystem.reset(startSoldiers, startWeapon, save.unlockedWeapons);
    this.defenseSystem = new DefenseLaneSystem(0, 0);
    this.dodgeSystem = new DodgeSystem();
    this.encounterSystem.reset(0, 30, this.rng);
    this.bossSystem.activeBoss = null;
    this.enemyProjectiles = [];
    this.pendingFloatingTexts = [];
    this.pendingImpactPillars = [];
    this.pendingLightningArcs = [];
    this.cameraShake = 0;
    this.screenFlash = null;
    this.screenFlashCooldown = 0;
    this.chestDropCooldown = 14;
    this.hitStopCooldown = 0;
    this.iceSlowTimer = 0;
    this.forcedQaRouletteTier = null;
    this.shootRecoilTimer = 0;
    this.alertPriority = 0;
    this.gateStepCombo = 0;
    this.feverGauge = 0;
    this.feverTimer = 0;
    this.scoreOrbs = [];
    this.orbPickupStreak = 0;
    this.orbStreakTimer = 0;
    this.gateGrowthLog = null;
    this.gateGrowthLogTimer = 0;
    this.audio.setFeverMode(false);
    this.runSummary = null;
    this.lastCaptainEvoTier = 0;
    this.lastStageIndex = 0;
    this.activeMutator = pickRandomMutator(this.rng);
    this.upgradeSystem = new UpgradeSystem();
    this.input.reset();

    const f1 = FACTION_INFOS[this.encounterSystem.activeFactions[0]];
    const f2 = FACTION_INFOS[this.encounterSystem.activeFactions[1]];
    this.factionBannerToast = {
      id: this.nextToastId++,
      title: `${f1.name} × ${f2.name}`,
      subtitle: `${this.activeMutator.name} (${this.activeMutator.shortEffect})`,
      accentColor: this.activeMutator.accentColor,
      ttl: 2.0,
    };
    this.synergyToast = null;

    // 開始1m地点の視界に赤鬼3体・丸太障害物・兵糧箱・最初の青鳥居2択（足軽+2 vs 連射+20%）を助走ゼロで即配置
    this.gateSystem.gates.push(
      this.gateSystem.createBlueTacticalGate(-2.35, -36, 1, this.rng, 'soldiers'),
      this.gateSystem.createBlueTacticalGate(2.35, -36, 1, this.rng, 'fire_rate')
    );
    for (const [rx, rz] of [
      [-2.4, -23],
      [2.2, -24.5],
      [-0.8, -26.5],
    ] as const) {
      this.encounterSystem.spawnEnemy({
        kind: 'robot',
        x: rx,
        z: rz,
        vz: 7.4,
        maxHp: 21,
        scoreValue: 115,
        supportValue: 3.4,
        contactDamage: 14,
      });
    }
    this.encounterSystem.spawnEnemy({
      kind: 'barricade',
      x: 0,
      z: -30,
      vz: 7.6,
      maxHp: 46,
      scoreValue: 185,
      supportValue: 3.5,
      contactDamage: 15,
      scale: 1.15,
    });
    this.encounterSystem.spawnEnemy({
      kind: 'supply_box',
      x: -3.1,
      z: -28,
      vz: 7.6,
      maxHp: 20,
      scoreValue: 220,
      supportValue: 6.0,
      contactDamage: 0,
      scale: 1.05,
    });

    if (
      import.meta.env.DEV &&
      typeof window !== 'undefined'
    ) {
      const params = new URLSearchParams(window.location.search);
      const qaBossRaw = params.get('qaBoss');
      if (qaBossRaw) {
        const bossIdx = Math.max(1, Number(qaBossRaw) || 1) - 1;
        this.bossKills = bossIdx;
        this.distance = bossIdx * 750 + 746;
        this.nextBossDistance = (bossIdx + 1) * 750;
        this.tier = 1 + Math.floor(this.distance / 250);
        this.combatSystem.addSoldiers(12);
        this.bonusDamagePct += 180 + bossIdx * 60;
        this.supportCharge = 100;
      }
      const qaRouletteRaw = params.get('qaRoulette');
      if (qaRouletteRaw) {
        this.pendingRouletteAfterTransition = true;
        if (qaRouletteRaw === '3') this.forcedQaRouletteTier = 3;
        else if (qaRouletteRaw === '5') this.forcedQaRouletteTier = 5;
        else this.forcedQaRouletteTier = 1;
      }
      if (params.get('qaShowcase') === '1') {
        const evoParam = Number(params.get('qaEvo') ?? '3');
        if (evoParam >= 3) {
          this.upgradeSystem.grantGrowthPoints(10);
        } else if (evoParam === 2) {
          this.upgradeSystem.grantGrowthPoints(6);
        } else if (evoParam === 1) {
          this.upgradeSystem.grantGrowthPoints(3);
        }
        this.combatSystem.addSoldiers(14);
        this.bonusDamagePct += 140;
        this.supportCharge = 100;
        this.combatSystem.equipOrUpgradeSengokuWeapon('weapon_matchlock');
        this.combatSystem.equipOrUpgradeSengokuWeapon('weapon_fuma_shuriken');
        this.combatSystem.equipOrUpgradeSengokuWeapon('weapon_naginata');
        this.combatSystem.equipOrUpgradeSengokuWeapon('weapon_onibi_pool');
        this.gateSystem.gates = [
          this.gateSystem.createPurpleContractGate(-2.35, -34, 1, this.rng, 'blood_festival'),
          this.gateSystem.createGoldShrineGate(2.35, -34, 1, this.rng, 'gold_roulette'),
        ];
        this.encounterSystem.spawnGoldenDrone(1, this.rng);
        this.encounterSystem.spawnChest(-1.2, -16);
        for (const ox of [-3.4, -2.1, -0.8, 0.8, 2.1, 3.4]) {
          this.encounterSystem.spawnEnemy({
            kind: 'ninja',
            x: ox,
            z: -28,
            vz: 6.8,
            maxHp: 60,
          });
        }
      }
    }

    this.transitionTimer = 0;
    this.screenMode = 'transition';
    gameStore.setModal(null);
    this.audio.setBgmScene('battle');
    this.emitHud();
  }

  resumeFromSnapshot(snapshot: ActiveRunSnapshot): void {
    this.blurActiveElement();
    this.audio.unlock();
    this.audio.playClick();
    this.rng = new SeededRandom(snapshot.rngSeed);

    const save = gameStore.getSnapshot().save;
    this.baseBullets = getBaseUpgradeValue('startBullets', save.baseUpgrades.startBullets);
    this.baseDamagePct = getBaseUpgradeValue('baseDamage', save.baseUpgrades.baseDamage);
    this.baseFireRateBonusPct = getBaseUpgradeValue('fireRate', save.baseUpgrades.fireRate ?? 0);
    this.baseMoveSpeedMul =
      getBaseUpgradeValue('moveSpeed', save.baseUpgrades.moveSpeed ?? 0) / 100;
    this.baseCritBonus =
      (getBaseUpgradeValue('critRate', save.baseUpgrades.critRate ?? 0) - 5) / 100;
    this.baseSupportChargeMul =
      getBaseUpgradeValue('supportCharge', save.baseUpgrades.supportCharge ?? 0) / 100;
    this.baseKobanGainMul =
      getBaseUpgradeValue('kobanGain', save.baseUpgrades.kobanGain ?? 0) / 100;
    this.baseKobanMagnetMul =
      getBaseUpgradeValue('kobanMagnet', save.baseUpgrades.kobanMagnet ?? 0) / 100;
    this.baseChestLuckPct = getBaseUpgradeValue('chestLuck', save.baseUpgrades.chestLuck ?? 0);
    this.phoenixRevivesLeft = getBaseUpgradeValue(
      'phoenixTalisman',
      save.baseUpgrades.phoenixTalisman ?? 0
    );
    this.phoenixInvulnTimer = 0;

    this.distance = snapshot.distance;
    this.scrollDistance = snapshot.distance;
    this.tier = snapshot.tier;
    this.bossKills = snapshot.bossKills;
    this.hp = snapshot.hp;
    this.maxHp = snapshot.maxHp;
    this.armor = snapshot.armor;
    this.score = snapshot.score;
    this.kobanRun = snapshot.kobanRun ?? 0;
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
    this.combatSystem.reset(snapshot.soldiersCount, save.selectedStartWeapon ?? 'weapon_katana_soyo');
    if (snapshot.equippedWeapons && snapshot.equippedWeapons.length > 0) {
      this.combatSystem.equippedWeapons = snapshot.equippedWeapons.map((w) => ({ ...w }));
    }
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
      rogueSkills: snapshot.rogueSkills as Partial<Record<RogueSkillId, number>> | undefined,
    });

    this.input.reset();
    this.input.syncPlayerX(this.playerX);
    this.pendingFloatingTexts = [];
    this.pendingImpactPillars = [];
    this.pendingLightningArcs = [];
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
    this.lastStageIndex = snapshot.stageIndex;
    this.activeMutator =
      (snapshot.mutatorId ? MUTATOR_MAP[snapshot.mutatorId] : null) ??
      pickRandomMutator(this.rng);
    this.gateSystem.spawnPair(
      this.tier,
      this.rng,
      -54,
      this.upgradeSystem.state.primaryWeaponIds,
      this.activeMutator.mysteryRateMul ?? 1.0
    );

    this.screenMode = 'playing';
    gameStore.setModal(null);
    this.audio.setBgmScene('battle');
    this.showAlert('戦闘復帰', 'info');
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
    this.blurActiveElement();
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
    this.pendingLightningArcs = [];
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
    this.activeMutator = null;
    this.lastStageIndex = 0;
    this.gateGrowthLog = null;
    this.gateGrowthLogTimer = 0;
    this.factionBannerToast = null;
    this.synergyToast = null;
    this.activeRouletteSession = null;
    gameStore.setRouletteSession(null);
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
    this.showAlert('千本火矢の雨!!', 'gold', undefined, 2);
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
        this.showAlert(`連携: ${syn.name}`, 'gold');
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
    if (eff.grantRogueSkillId) {
      const skRes = this.upgradeSystem.grantRogueSkill(eff.grantRogueSkillId);
      this.showAlert(`${skRes.name} Lv.${skRes.newLevel}`, 'gold', undefined, 2);
    }

    this.upgradeSystem.state.chestCount += 1;
    this.gateSystem.queueBossRewardGates(3);
    this.saveRunSnapshot();

    this.chestChoices = [];
    this.screenMode = 'playing';
    this.blurActiveElement();
    this.audio.setBgmScene('battle');
    gameStore.setChestModal([], 0);
    this.showAlert('報酬装備ゲート出現!', 'gold', undefined, 2);
    this.emitHud();
  }

  private static readonly CAPTAIN_TITLES = [
    '若武者',
    '陣笠組頭',
    '番頭',
    '侍大将',
    '槍大将',
    '鬼武者',
    '豪傑大名',
    '剣聖',
    '鬼将軍',
    '雷神化身',
    '天下人',
    '蒼天武神',
  ] as const;

  private static readonly EVOLUTION_THRESHOLDS = [
    0, 4, 8, 12, 17, 22, 28, 35, 44, 54, 65, 76,
  ] as const;

  private getCaptainEvolutionInfo(): { tier: number; title: string; progress: number } {
    const equipLv = Object.values(this.upgradeSystem.state.equipmentLevels).reduce(
      (sum, lv) => sum + lv,
      0
    );
    const weaponsLv = this.combatSystem.equippedWeapons.reduce((sum, w) => sum + w.level, 0);
    const relicsLv = this.combatSystem.equippedRelics.reduce((sum, r) => sum + r.level, 0);
    const awakenedCount = this.combatSystem.equippedWeapons.filter((w) => w.awakened).length;
    const totalScore =
      this.distance / 120 +
      Math.max(equipLv, weaponsLv) +
      relicsLv +
      this.upgradeSystem.getTotalRogueSkillLevels() +
      this.upgradeSystem.state.totalGrowthPoints +
      awakenedCount * 4 +
      this.bossKills * 3;

    let tier = 0;
    const th = GameEngine.EVOLUTION_THRESHOLDS;
    for (let i = th.length - 1; i >= 0; i--) {
      if (totalScore >= th[i]) {
        tier = i;
        break;
      }
    }
    const title = GameEngine.CAPTAIN_TITLES[tier] ?? '若武者';
    if (tier >= th.length - 1) {
      return { tier, title, progress: 1 };
    }
    const curMin = th[tier];
    const nextMin = th[tier + 1];
    const progress = Math.max(0, Math.min(1, (totalScore - curMin) / Math.max(1, nextMin - curMin)));
    return { tier, title, progress };
  }

  private getCaptainEvolutionTier(): number {
    return this.getCaptainEvolutionInfo().tier;
  }

  private getCurrentStats() {
    return this.combatSystem.computeStats({
      baseDamagePct: this.baseDamagePct,
      bonusDamagePct: this.bonusDamagePct,
      bonusFireRatePct: this.bonusFireRatePct + this.baseFireRateBonusPct,
      baseBullets: this.baseBullets,
      bonusBullets: this.bonusBullets,
      bonusRange: this.bonusRange,
      overdriveActive: this.dodgeSystem.overdriveTimer > 0,
      feverActive: this.feverTimer > 0,
      mutatorDamagePct: this.activeMutator?.damagePct ?? 0,
      mutatorFireRatePct: this.activeMutator?.fireRatePct ?? 0,
      mutatorCritBonus: this.activeMutator?.critBonus ?? 0,
      baseCritBonus: this.baseCritBonus,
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
    if (this.gateGrowthLogTimer > 0) {
      this.gateGrowthLogTimer = Math.max(0, this.gateGrowthLogTimer - dt);
      if (this.gateGrowthLogTimer <= 0) {
        this.gateGrowthLog = null;
      }
    }
    if (this.factionBannerToast) {
      this.factionBannerToast.ttl -= dt;
      if (this.factionBannerToast.ttl <= 0) {
        this.factionBannerToast = null;
      }
    }
    if (this.synergyToast) {
      this.synergyToast.ttl -= dt;
      if (this.synergyToast.ttl <= 0) {
        this.synergyToast = null;
      }
    }
    if (this.phoenixInvulnTimer > 0) {
      this.phoenixInvulnTimer = Math.max(0, this.phoenixInvulnTimer - dt);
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
        if (this.pendingRouletteAfterTransition) {
          this.pendingRouletteAfterTransition = false;
          const forced = this.forcedQaRouletteTier ?? undefined;
          this.forcedQaRouletteTier = null;
          this.openSenryobakoRoulette(forced);
        }
      }
      return;
    }

    if (this.screenMode !== 'playing') {
      return;
    }

    this.elapsedSec += dt;
    if (this.chestDropCooldown > 0) this.chestDropCooldown = Math.max(0, this.chestDropCooldown - dt);
    if (this.hitStopCooldown > 0) this.hitStopCooldown = Math.max(0, this.hitStopCooldown - dt);
    if (this.screenFlashCooldown > 0) this.screenFlashCooldown = Math.max(0, this.screenFlashCooldown - dt);
    if (this.iceSlowTimer > 0) this.iceSlowTimer = Math.max(0, this.iceSlowTimer - dt);
    if (this.bloodFestivalTimer > 0) {
      this.bloodFestivalTimer = Math.max(0, this.bloodFestivalTimer - dt);
    }
    if (this.goldenTemptationTimer > 0) {
      this.goldenTemptationTimer = Math.max(0, this.goldenTemptationTimer - dt);
    }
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
    const mutScoreMul = this.activeMutator?.scoreMul ?? 1.0;
    const mutSupportMul = (this.activeMutator?.supportChargeMul ?? 1.0) * this.baseSupportChargeMul;
    const stats = this.getCurrentStats();
    const iceMul = this.iceSlowTimer > 0 ? 0.62 : 1.0;
    const moveSpeed = 13.2 * stats.moveSpeedMul * this.baseMoveSpeedMul * iceMul;

    this.prevPlayerX = this.playerX;
    this.playerX = this.input.computeNextX(this.playerX, dt, moveSpeed);

    const bossActive = this.bossSystem.activeBoss !== null;
    const scrollSpeed = bossActive ? 4.8 : 7.8;
    const distDelta = scrollSpeed * dt;
    this.scrollDistance += distDelta;
    if (!bossActive) {
      this.distance += distDelta;
      this.tier = 1 + Math.floor(this.distance / 250);
      const curStage = getStageForDistance(this.distance).stage.index;
      if (curStage !== this.lastStageIndex) {
        this.lastStageIndex = curStage;
        this.activeMutator = pickRandomMutator(this.rng, this.activeMutator?.id);
        this.encounterSystem.rollFactions(this.rng);
        const f1 = FACTION_INFOS[this.encounterSystem.activeFactions[0]];
        const f2 = FACTION_INFOS[this.encounterSystem.activeFactions[1]];
        this.factionBannerToast = {
          id: this.nextToastId++,
          title: `${f1.name} × ${f2.name}`,
          subtitle: `${this.activeMutator.name} (${this.activeMutator.shortEffect})`,
          accentColor: this.activeMutator.accentColor,
          ttl: 2.0,
        };
      }
    }

    // 千本火矢の雨チャージ（250m付近で100%に到達するよう進行＋撃破で充填）
    if (this.supportCooldownRemaining > 0) {
      this.supportCooldownRemaining = Math.max(0, this.supportCooldownRemaining - dt);
    }
    if (this.supportCharge < 100) {
      this.supportCharge = Math.min(
        100,
        this.supportCharge + 0.88 * stats.supportChargeMul * mutSupportMul * dt
      );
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
          this.score += Math.round(k.score * this.bonusScoreMul * mutScoreMul);
          this.defenseSystem.recordEnemyKill(k.side, k.isElite);
        }
      }
    }

    // 鳥居生成・通過
    if (!bossActive) {
      this.gateSystem.updateSpawn(
        distDelta,
        this.tier,
        this.rng,
        this.upgradeSystem.state.primaryWeaponIds,
        this.activeMutator?.mysteryRateMul ?? 1.0,
        this.distance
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
      this.audio.playBossAlert();
      this.showAlert(`大妖出現: ${boss.def.name}`, 'warning', undefined, 2);
    }

    // 敵・途中遭遇スポーン＆更新
    const contractEnemySpeedMul = this.goldenTemptationTimer > 0 ? 1.24 : 1.0;
    const contractSpawnMul = this.bloodFestivalTimer > 0 ? 1.75 : 1.0;
    this.encounterSystem.updateSpawning(dt, this.tier, bossActive, this.rng, this.distance, {
      enemySpeedMul: (this.activeMutator?.enemySpeedMul ?? 1.0) * contractEnemySpeedMul,
      enemyHpMul: this.activeMutator?.enemyHpMul ?? 1.0,
      eliteRateMul: this.activeMutator?.eliteRateMul ?? 1.0,
      goldenDroneRateMul: this.activeMutator?.goldenDroneRateMul ?? 1.0,
      spawnRateMul: contractSpawnMul,
    });
    const encOutcome = this.encounterSystem.update(
      dt,
      this.playerX,
      this.tier,
      scrollSpeed,
      (this.activeMutator?.enemySpeedMul ?? 1.0) * contractEnemySpeedMul,
      this.distance,
      this.baseKobanMagnetMul
    );

    for (const leak of encOutcome.leakedEnemies) {
      const crisisNow = this.defenseSystem.addLeakPressure(
        leak.side,
        leak.isElite,
        stats.pressureReliefMul
      );
      if (crisisNow) {
        this.audio.playAlert();
        this.showAlert(
          leak.side === 'left' ? '← 左陣危機!' : '右陣危機! →',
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
      const kind = atk.attackKind ?? 'circle';
      if (kind === 'bullet_fan') {
        const bKind = atk.bulletKind ?? 'firearrow';
        const dx = atk.targetX - atk.fromX;
        const dz = Math.max(4, -atk.fromZ);
        const speedZ = bKind === 'wind' ? 16.5 : bKind === 'ice' ? 14.5 : 13.5;
        const baseVx = (dx / dz) * speedZ;
        for (const spreadVx of [-2.4, 0, 2.4]) {
          this.dodgeSystem.spawnEnemyBullet({
            x: atk.fromX,
            y: atk.fromY,
            z: atk.fromZ,
            vx: baseVx + spreadVx,
            vz: speedZ,
            damage: Math.max(8, Math.round(atk.damage * 0.68)),
            armorPiercing: atk.armorPiercing,
            kind: bKind,
            homing: bKind === 'fireball' ? 1.4 : 0,
          });
        }
      } else if (kind === 'charge_lane') {
        this.dodgeSystem.spawnRectHazard({
          x: atk.fromX,
          z: 0,
          width: 1.5,
          length: 14,
          damage: atk.damage,
          countdown: atk.countdown,
          armorPiercing: atk.armorPiercing,
          withSafeLane: false,
          kind: 'charge_lane',
        });
      } else if (kind === 'slash_cross') {
        this.dodgeSystem.spawnRectHazard({
          x: atk.targetX,
          z: 0,
          width: 1.45,
          length: 14,
          damage: atk.damage,
          countdown: atk.countdown,
          armorPiercing: atk.armorPiercing,
          withSafeLane: false,
          kind: 'slash_cross',
          angle: atk.angle ?? 0.45,
        });
      } else if (kind === 'pool_zone') {
        this.dodgeSystem.spawnCircleHazard({
          x: atk.targetX,
          z: atk.targetZ,
          radius: atk.radius,
          damage: atk.damage,
          countdown: atk.countdown,
          armorPiercing: atk.armorPiercing,
          spawnPoolOnImpact: atk.poolKind ?? 'poison',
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
      } else {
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
      this.showAlert(`チャレンジ +${encOutcome.challengeCompletedBonus}`, 'gold');
    }
    if (encOutcome.minibossShieldBroken) {
      this.audio.playBossBreak();
      this.showAlert('シールド破壊!', 'gold');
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
      this.showAlert('弱点破壊!', 'gold');
    }
    if (bossOutcome.deathStarted) {
      this.loop.triggerSlowMotion(0.32, 0.65);
      this.addCameraShake(0.95);
      this.triggerScreenFlash('gold', 0.45);
      this.audio.playBossBreak();
      this.showAlert('OVERKILL!!', 'gold');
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
      this.nextBossDistance += STAGE_ROTATION_STEP;
      this.score += Math.round(bossOutcome.scoreReward * this.bonusScoreMul * feverScoreMul);
      this.upgradeSystem.grantGrowthPoints(4);
      this.audio.playBossBreak();
      this.addCameraShake(0.95);
      this.loop.triggerHitStop(0.06, 0.08);
      this.triggerScreenFlash('gold', 0.35);
      this.audio.setBgmScene('battle');
      this.showAlert('大妖怪討伐! 千両箱出現', 'gold', undefined, 2);
    }

    // 戦闘・射撃更新
    const curEvoTier = this.getCaptainEvolutionTier();
    const effectiveInvertSpeedMul =
      this.gateInvertSpeedMul + (this.activeMutator?.gateInvertSpeedMul ?? 0);
    const combatOutcome = this.combatSystem.update(
      dt,
      this.playerX,
      stats,
      this.upgradeSystem,
      this.gateSystem,
      this.encounterSystem,
      this.bossSystem,
      effectiveInvertSpeedMul,
      this.rng,
      feverActive,
      {
        captainEvolutionTier: curEvoTier,
        shogunWeaponMul: this.oneVsThousandActive ? 2.0 : 1.0,
      }
    );
    if (combatOutcome.mainWeaponFired) {
      const evoScale = 1 + Math.min(11, curEvoTier) * 0.077;
      this.shootRecoilTimer = 1.0;
      this.pendingBursts.push({
        x: this.playerX + 0.36 * evoScale,
        y: 0.88 * (0.72 + 0.28 * evoScale),
        z: -1.05 * evoScale,
        color: '#fef08a',
        count: 2,
        speed: 5.5,
      });
    }
    if (combatOutcome.lightningTriggered) {
      this.audio.playLightning();
    }
    if (combatOutcome.lightningArcs.length > 0) {
      for (const arc of combatOutcome.lightningArcs) {
        if (this.pendingLightningArcs.length >= 24) this.pendingLightningArcs.shift();
        this.pendingLightningArcs.push(arc);
      }
    }
    if (combatOutcome.missilesLaunched > 0) {
      this.audio.playMissileSalvo();
    }
    if (combatOutcome.orbitalLaserFired) {
      this.audio.playOrbitalLaser();
      this.addCameraShake(0.32);
    }
    if (combatOutcome.shotsFired > 0) {
      this.muzzleFlashTimer = 0.08;
      this.audio.playShot(
        this.upgradeSystem.state.primaryWeaponIds[0] ?? 'primary_blue_falcon',
        this.combatSystem.soldiersCount
      );
    }
    if (combatOutcome.hits > 0) {
      const hs = combatOutcome.hitSounds[combatOutcome.hitSounds.length - 1] ?? 'impact';
      this.audio.playHit(hs);
    }
    if (combatOutcome.heavyHitTriggered && this.hitStopCooldown <= 0) {
      this.loop.triggerHitStop(0.036, 0.14);
      this.hitStopCooldown = 0.28;
    }
    if (combatOutcome.icePoolSpawns.length > 0) {
      for (const ip of combatOutcome.icePoolSpawns) {
        this.dodgeSystem.spawnHazardPool({
          x: ip.x,
          z: Math.min(0, Math.max(-18, ip.z)),
          radius: 1.55,
          poolKind: 'ice',
          duration: 4.0,
          damagePerTick: 6,
        });
      }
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
      this.showAlert('赤鳥居 浄化!!', 'safe', undefined, 1);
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
      this.showAlert(`部位破壊: ${combatOutcome.bossPartsBroken[0]}`, 'gold', undefined, 2);
    }
    if (combatOutcome.healFromMedic > 0) {
      this.hp = Math.min(this.maxHp, this.hp + combatOutcome.healFromMedic);
    }
    if (combatOutcome.healFromKagura > 0) {
      this.hp = Math.min(this.maxHp, this.hp + combatOutcome.healFromKagura);
    }
    if (combatOutcome.armorFromRegen > 0) {
      this.armor = Math.min(this.maxArmor, this.armor + combatOutcome.armorFromRegen);
    }

    const kobanContractMul = this.goldenTemptationTimer > 0 ? 3 : 1;
    const chestDropMul =
      (this.bloodFestivalTimer > 0 ? 3 : 1) * (1 + this.baseChestLuckPct / 100);

    for (const kp of combatOutcome.killedPositions) {
      const orbCount = kp.isElite ? 4 : kp.isBarrel ? 3 : 1;
      const kobanPerOrb = Math.max(
        1,
        Math.round((kp.isElite ? 3 : 1) * this.baseKobanGainMul * kobanContractMul)
      );
      this.spawnScoreOrbs(
        kp.x,
        kp.z,
        orbCount,
        kp.isElite ? 60 : 35,
        kp.isElite ? 1.0 : 0.6,
        kobanPerOrb
      );

      // 千両箱ドロップ判定（45〜60秒に1回目安の希少イベント：確定敵以外は最小CD 42秒・エリート12%・雑魚0%）
      if (!kp.isBarrel) {
        if (kp.guaranteeChest) {
          this.encounterSystem.spawnChest(kp.x, kp.z);
          this.chestDropCooldown = 42;
        } else if (kp.isElite && this.chestDropCooldown <= 0) {
          const eliteChance = Math.min(0.28, 0.12 * chestDropMul);
          if (this.rng.next() < eliteChance) {
            this.encounterSystem.spawnChest(kp.x, kp.z);
            this.chestDropCooldown = 42;
          }
        }
      }
    }

    for (const lp of combatOutcome.lanternPlayerHits) {
      this.applyIncomingDamage(lp.damage, false, false, stats.damageReduceRatio);
      if (this.screenMode !== 'playing') return;
    }

    for (const k of combatOutcome.kills) {
      this.score += Math.round(k.score * this.bonusScoreMul * feverScoreMul * mutScoreMul);
      this.supportCharge = Math.min(
        100,
        this.supportCharge + k.support * stats.supportChargeMul * mutSupportMul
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
        this.showAlert('防衛危機解除!', 'safe', undefined, 2);
      }
    }

    for (const sb of combatOutcome.killedSupplyBoxes) {
      this.hp = Math.min(this.maxHp, this.hp + 18);
      this.armor = Math.min(this.maxArmor, this.armor + 1);
      this.audio.playGatePass(true);
      this.pushFloatingText({
        x: sb.x,
        y: 2.1,
        z: sb.z,
        text: '兵糧確保! 体力+18 鎧+1',
        color: '#38bdf8',
        scale: 1.25,
      });
    }

    for (const gd of combatOutcome.killedGoldenDrones) {
      this.audio.playJackpot();
      this.triggerScreenFlash('gold', 0.34);
      this.addCameraShake(0.45);
      this.supportCharge = Math.min(100, this.supportCharge + 45);
      this.addFeverGauge(18);
      this.spawnScoreOrbs(gd.x, gd.z, 10, 150, 1.2);
      const pickedSkill = this.rng.pick(ROGUE_SKILL_LIST).id;
      const skRes = this.upgradeSystem.grantRogueSkill(pickedSkill);
      this.pushFloatingText({
        x: gd.x,
        y: 2.6,
        z: gd.z,
        text: `黄金八咫烏撃破! ${skRes.name}`,
        color: '#facc15',
        scale: 1.45,
      });
      this.showAlert(`黄金八咫烏報酬: ${skRes.name} Lv.${skRes.newLevel}`, 'gold', undefined, 2);
    }

    for (const mr of combatOutcome.killedMysteryRewardElites) {
      this.supportCharge = Math.min(100, this.supportCharge + 22);
      const pickedSkill = this.rng.pick(ROGUE_SKILL_LIST).id;
      const skRes = this.upgradeSystem.grantRogueSkill(pickedSkill);
      this.pushFloatingText({
        x: mr.x,
        y: 2.2,
        z: mr.z,
        text: `報酬: ${skRes.name}!`,
        color: '#c084fc',
        scale: 1.3,
      });
    }

    // 小判＆スコアオーブのマグネット吸引更新
    if (this.scoreOrbs.length > 0) {
      const pickupRadius = 1.25 * Math.max(1, this.baseKobanMagnetMul);
      const magnetPullDist = 9.5 * Math.max(1, this.baseKobanMagnetMul);
      const survivingOrbs: typeof this.scoreOrbs = [];
      for (const orb of this.scoreOrbs) {
        orb.age += dt;
        if (orb.age < 0.22) {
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
          if (dist <= pickupRadius) {
            this.score += Math.round(orb.scoreValue * this.bonusScoreMul * feverScoreMul);
            this.kobanRun += orb.kobanValue;
            this.addFeverGauge(orb.feverValue);
            this.audio.playKobanChime(this.orbPickupStreak++);
            this.orbStreakTimer = 0.45;
            continue;
          }
          if (dist <= magnetPullDist || orb.z > -18) {
            const pullSpeed = Math.min(48, 22 + (orb.age - 0.22) * 48);
            orb.x += (dx / dist) * pullSpeed * dt;
            orb.y += (dy / dist) * pullSpeed * dt;
            orb.z += (dz / dist) * pullSpeed * dt;
          } else {
            orb.z += scrollSpeed * dt;
          }
        }
        if (orb.age < 6.0 && orb.z < 6) {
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

    // 左右陣防衛ライン更新
    const laneRes = this.defenseSystem.update(dt, this.playerX);
    for (const side of laneRes.relievedSides) {
      this.score += 320;
      this.audio.playGatePass(true);
      this.showAlert(`${side === 'left' ? '左' : '右'}陣危機解除!`, 'safe');
    }
    for (const side of laneRes.misstepTriggeredSides) {
      this.audio.playAlert();
      const safeDir = side === 'left' ? '右へ →' : '← 左へ';
      this.showAlert(`${side === 'left' ? '左' : '右'}陣崩壊! ${safeDir}`, 'warning', undefined, 3);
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
        text: '回避!',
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
        text: '見切り!!',
        color: '#22d3ee',
        scale: 1.35,
      });
      this.showAlert('見切り!!', 'overdrive', undefined, 2);
    }
    if (dodgeOutcome.overdriveTriggered) {
      this.audio.playOverdrive();
      this.triggerScreenFlash('cyan', 0.3);
      this.showAlert('無双発動!!', 'overdrive', undefined, 2);
    }
    if (dodgeOutcome.inIceSlow) {
      this.iceSlowTimer = Math.max(this.iceSlowTimer, 0.45);
    }
    if (dodgeOutcome.wasHit && this.phoenixInvulnTimer <= 0) {
      this.armor = Math.max(0, this.armor - dodgeOutcome.armorBroken);
      this.hp = Math.max(0, this.hp - dodgeOutcome.damageTaken);
      this.audio.playAlert();
      this.addCameraShake(0.6);
      this.triggerScreenFlash('damage', 0.25);
      this.checkGameOver();
      if (this.screenMode !== 'playing') return;
      this.emitHud();
    }

    // 千両箱回収 → ヴァンサバ式 千両箱ルーレット発動
    if (encOutcome.chestPicked && this.screenMode === 'playing') {
      this.openSenryobakoRoulette();
      return;
    }

    // 自キャラ段階進化判定（全12段階：Tier 0〜11）
    const evoInfo = this.getCaptainEvolutionInfo();
    const evoTier = evoInfo.tier;
    if (evoTier > this.lastCaptainEvoTier) {
      this.lastCaptainEvoTier = evoTier;
      this.audio.playEvolution(Math.min(3, Math.ceil(evoTier / 3)));
      this.loop.triggerSlowMotion(0.32, 0.18);
      this.addCameraShake(0.45);
      this.triggerScreenFlash(evoTier >= 8 ? 'gold' : 'cyan', 0.28);
      const evoColor = evoTier >= 8 ? '#facc15' : '#38bdf8';
      const evoLabel = `${evoInfo.title} (段${evoTier})`;
      // 天から降り注ぐ変身光の柱＋衝撃波
      this.pendingImpactPillars.push({
        x: this.playerX,
        z: 0,
        radius: 1.55,
        color: evoColor,
        height: 22,
      });
      this.pushFloatingText({
        x: this.playerX,
        y: 2.9,
        z: 0,
        text: `昇格 >> ${evoLabel}`,
        color: '#facc15',
        scale: 1.45,
      });
      this.pendingShockwaves.push(
        { x: this.playerX, z: 0, color: evoColor, maxRadius: 4.2 },
        { x: this.playerX, z: 0, color: '#ffffff', maxRadius: 6.0 }
      );
      this.pendingBursts.push({
        x: this.playerX,
        y: 1.2,
        z: 0,
        color: evoColor,
        count: 24,
        speed: 9.5,
      });
      this.showAlert(`昇格 >> ${evoLabel}`, 'gold', undefined, 3);
    }

    // HUD を約20Hzで同期
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 1 / 20) {
      this.hudEmitAccum = 0;
      this.emitHud(dodgeOutcome.safeGuideText, bossOutcome.guideText, encOutcome.activePrompt);
    }
  }

  private applyGateOutcome(g: ReturnType<GateSystem['advanceAndCheckPass']>[number]): void {
    if (g.demonContractId) {
      this.applyDemonContract(g.demonContractId);
      return;
    }
    if (g.triggerRoulette) {
      this.audio.playJackpot();
      this.triggerScreenFlash('gold', 0.4);
      this.openSenryobakoRoulette();
      return;
    }
    if (g.isOmikuji || g.isMystery) {
      this.resolveOmikujiOrMystery();
      return;
    }
    const beforeSoldiers = this.combatSystem.soldiersCount;
    const beforeStats = this.getCurrentStats();
    const beforeMaxHp = this.maxHp;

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
      this.showAlert('ソロ装甲 +1', 'safe');
    }
    if (g.grantEquipmentId) {
      const res = this.upgradeSystem.grantEquipment(g.grantEquipmentId);
      this.syncUnlockedEquipment();
      this.handleEquipmentAwakening(g.grantEquipmentId, res.awakeningTier);
      for (const syn of res.newlyActivatedSynergies) {
        this.synergyToast = {
          id: this.nextToastId++,
          text: `連携発動: ${syn.name}`,
          ttl: 2.0,
        };
      }
    }
    if (g.grantRogueSkillId) {
      const skRes = this.upgradeSystem.grantRogueSkill(g.grantRogueSkillId);
      this.upgradeSystem.grantGrowthPoints(1);
      this.triggerScreenFlash('cyan', 0.28);
      this.showAlert(`${skRes.name} Lv.${skRes.newLevel}`, 'gold', undefined, 2);
      this.pushFloatingText({
        x: this.playerX,
        y: 2.6,
        z: -0.3,
        text: `奥義: ${skRes.name} Lv.${skRes.newLevel}!`,
        color: ROGUE_SKILL_MAP[g.grantRogueSkillId].accentColor,
        scale: 1.38,
      });
    }

    // Before -> After 成長ログを画面下部中央へ1.6秒大きく表示
    const afterSoldiers = this.combatSystem.soldiersCount;
    const afterStats = this.getCurrentStats();
    const afterMaxHp = this.maxHp;
    let growthText: string | null = null;
    if (afterSoldiers !== beforeSoldiers) {
      growthText = `足軽 ${beforeSoldiers} → ${afterSoldiers}人`;
    } else if (afterStats.bulletsPerShot !== beforeStats.bulletsPerShot) {
      growthText = `弾数 ${beforeStats.bulletsPerShot} → ${afterStats.bulletsPerShot}発`;
    } else if (afterStats.fireRatePct !== beforeStats.fireRatePct) {
      growthText = `連射速度 ${beforeStats.fireRatePct}% → ${afterStats.fireRatePct}%`;
    } else if (afterStats.damagePct !== beforeStats.damagePct) {
      growthText = `攻撃力 ${beforeStats.damagePct}% → ${afterStats.damagePct}%`;
    } else if (afterMaxHp !== beforeMaxHp) {
      growthText = `最大体力 ${beforeMaxHp} → ${afterMaxHp}`;
    } else if (afterStats.rangeValue !== beforeStats.rangeValue) {
      growthText = `射程 ${beforeStats.rangeValue} → ${afterStats.rangeValue}`;
    } else if (g.label) {
      growthText = g.label;
    }
    if (growthText) {
      this.gateGrowthLog = {
        id: this.nextGrowthLogId++,
        text: growthText,
        positive: g.positive,
      };
      this.gateGrowthLogTimer = 1.6;
    }
  }

  private applyDemonContract(contractId: DemonContractId): void {
    const info = DEMON_CONTRACTS[contractId];
    this.upgradeSystem.grantGrowthPoints(1);
    this.audio.playEvolution(1);
    this.triggerScreenFlash('cyan', 0.3);
    this.addCameraShake(0.4);
    if (contractId === 'blood_festival') {
      this.bloodFestivalTimer = 20;
    } else if (contractId === 'golden_temptation') {
      this.goldenTemptationTimer = 20;
    } else if (contractId === 'last_stand') {
      this.hp = Math.max(1, Math.round(this.hp * 0.75));
      this.bonusDamagePct += 50;
      this.lastStandActive = true;
    } else if (contractId === 'one_vs_thousand') {
      const cut = Math.floor(this.combatSystem.soldiersCount / 2);
      if (cut > 0) this.combatSystem.addSoldiers(-cut);
      this.oneVsThousandActive = true;
    }
    this.gateGrowthLog = {
      id: this.nextGrowthLogId++,
      text: `妖魔契約: ${info.name}`,
      positive: true,
    };
    this.gateGrowthLogTimer = 1.6;
    this.showAlert(`${info.name}!`, 'overdrive', undefined, 2);
  }

  private resolveOmikujiOrMystery(): void {
    this.upgradeSystem.grantGrowthPoints(1);
    if (this.rng.next() < 0.52) {
      // 大吉：無双乱舞発動＋小判雨
      this.feverTimer = Math.max(this.feverTimer, 8.0);
      this.audio.setFeverMode(true);
      this.audio.playRouletteWin(3);
      this.triggerScreenFlash('gold', 0.42);
      this.spawnScoreOrbs(this.playerX, -4, 15, 100, 2, 2);
      this.gateGrowthLog = {
        id: this.nextGrowthLogId++,
        text: '神域大吉! 無双乱舞 & 小判の雨!!',
        positive: true,
      };
      this.gateGrowthLogTimer = 1.8;
      this.showAlert('大吉! 無双×小判雨!', 'gold', undefined, 2);
    } else {
      // 凶：大鬼出現だが撃破で千両箱確定
      this.encounterSystem.spawnOmikujiOni(this.tier, this.rng);
      this.audio.playAlert();
      this.addCameraShake(0.45);
      this.gateGrowthLog = {
        id: this.nextGrowthLogId++,
        text: '凶! 大鬼出現（討伐で千両箱確定）',
        positive: false,
      };
      this.gateGrowthLogTimer = 1.8;
      this.showAlert('凶! 大鬼討伐で千両箱!', 'warning', undefined, 2);
    }
  }

  openSenryobakoRoulette(forcedTier?: RouletteTier): void {
    const save = gameStore.getSnapshot().save;
    const luckLv = save.baseUpgrades.chestLuck ?? 0;
    const fiveRate = 0.07 + luckLv * 0.025;
    const threeRate = 0.23 + luckLv * 0.05;
    const roll = this.rng.next();
    const tier: RouletteTier =
      forcedTier ?? (roll < fiveRate ? 5 : roll < fiveRate + threeRate ? 3 : 1);
    const fullHeal = tier === 5;

    const rewards: RouletteRewardItem[] = [];
    // 未開放含む全16武器＋全8秘宝が最初から抽選対象になる
    const allWeaponIds: SengokuWeaponId[] = SENGOKU_WEAPONS.map((w) => w.id);
    const allRelicIds: RelicId[] = RELICS.map((r) => r.id);
    const simWeapons = this.combatSystem.equippedWeapons.map((w) => ({ ...w }));
    const simRelics = this.combatSystem.equippedRelics.map((r) => ({ ...r }));

    for (let i = 0; i < tier; i++) {
      // 最優先：Lv5武器 × 対応秘宝所持 → ヴァンサバ式「超奥義・合体進化!!」
      const awakenableSynergy = simWeapons.filter((w) => {
        if (w.level < 5 || w.awakened) return false;
        const reqRelic = SENGOKU_WEAPON_MAP[w.id]?.evolutionRelicId;
        return reqRelic ? simRelics.some((r) => r.id === reqRelic) : true;
      });
      if (awakenableSynergy.length > 0) {
        const target = this.rng.pick(awakenableSynergy);
        const def = SENGOKU_WEAPON_MAP[target.id];
        target.awakened = true;
        rewards.push({
          id: `rw_${i}_aw_${target.id}`,
          kind: 'weapon_awaken',
          weaponId: target.id,
          title: `超奥義開眼!! ${def.awakeningName}`,
          subtitle: `${def.name} × ${RELIC_MAP[def.evolutionRelicId]?.name ?? ''} 合体進化`,
          description: def.awakeningDesc,
          accentColor: '#fde047',
          levelAfter: 5,
          iconKey: target.id,
        });
        continue;
      }

      const ownedWeaponIds = simWeapons.map((w) => w.id);
      const canAddNewWeapon = simWeapons.length < 6;
      const unequippedWeapons = allWeaponIds.filter((id) => !ownedWeaponIds.includes(id));

      const ownedRelicIds = simRelics.map((r) => r.id);
      const canAddNewRelic = simRelics.length < MAX_EQUIPPED_RELICS;
      const unequippedRelics = allRelicIds.filter((id) => !ownedRelicIds.includes(id));

      // 新武器／新秘宝のバランス抽選
      const pickPool = this.rng.next();
      if (canAddNewWeapon && unequippedWeapons.length > 0 && pickPool < 0.36) {
        const wid = this.rng.pick(unequippedWeapons);
        const def = SENGOKU_WEAPON_MAP[wid];
        simWeapons.push({ id: wid, level: 1, awakened: false });
        rewards.push({
          id: `rw_${i}_${wid}`,
          kind: 'weapon_new',
          weaponId: wid,
          title: `${def.name} 獲得!`,
          subtitle: '新武器装備',
          description: def.description,
          accentColor: def.accentColor,
          levelAfter: 1,
          iconKey: wid,
        });
        continue;
      }

      if (canAddNewRelic && unequippedRelics.length > 0 && pickPool < 0.62) {
        const rid = this.rng.pick(unequippedRelics);
        const rdef = RELIC_MAP[rid];
        simRelics.push({ id: rid, level: 1 });
        rewards.push({
          id: `rw_${i}_rel_${rid}`,
          kind: 'relic_new',
          relicId: rid,
          title: `${rdef.name} 獲得!`,
          subtitle: '秘宝授与',
          description: `${rdef.shortEffect} ／ ${rdef.description}`,
          accentColor: rdef.accentColor,
          levelAfter: 1,
          iconKey: rid,
        });
        continue;
      }

      const upgradableWeapons = simWeapons.filter((w) => w.level < 5);
      const upgradableRelics = simRelics.filter((r) => r.level < MAX_RELIC_LEVEL);

      if (
        upgradableWeapons.length > 0 &&
        (upgradableRelics.length === 0 || this.rng.next() < 0.62)
      ) {
        const target = this.rng.pick(upgradableWeapons);
        const def = SENGOKU_WEAPON_MAP[target.id];
        target.level += 1;
        rewards.push({
          id: `rw_${i}_${target.id}_${target.level}`,
          kind: 'weapon_level',
          weaponId: target.id,
          title: `${def.name} Lv.${target.level}`,
          subtitle: '武器鍛錬昇格',
          description: `${def.shortTag}の威力・手数UP！`,
          accentColor: def.accentColor,
          levelAfter: target.level,
          iconKey: target.id,
        });
        continue;
      }

      if (upgradableRelics.length > 0) {
        const target = this.rng.pick(upgradableRelics);
        const rdef = RELIC_MAP[target.id];
        target.level += 1;
        rewards.push({
          id: `rw_${i}_${target.id}_${target.level}`,
          kind: 'relic_level',
          relicId: target.id,
          title: `${rdef.name} Lv.${target.level}`,
          subtitle: '秘宝昇格',
          description: `${rdef.shortEffect}がさらに強化！`,
          accentColor: rdef.accentColor,
          levelAfter: target.level,
          iconKey: target.id,
        });
        continue;
      }

      // 全6武器＆全6秘宝が極みに達した時のみ小判大量褒美
      const kobanBonus = 45 + this.tier * 12;
      rewards.push({
        id: `rw_${i}_koban`,
        kind: 'koban_bonus',
        title: `千両小判 +${kobanBonus}枚`,
        subtitle: '天下褒美',
        description: 'すべての武具・秘宝を極めた将軍への黄金褒美！',
        accentColor: '#facc15',
        kobanAmount: kobanBonus,
        iconKey: 'koban',
      });
    }

    this.activeRouletteSession = { tier, rewards, fullHeal };
    this.screenMode = 'chest';
    this.saveRunSnapshot();
    gameStore.setRouletteSession(this.activeRouletteSession);
    this.emitHud();
  }

  completeRouletteSession(): void {
    const session = this.activeRouletteSession ?? gameStore.getSnapshot().rouletteSession;
    if (!session) return;

    let awakenedAny = false;
    for (const item of session.rewards) {
      if (item.weaponId) {
        const res = this.combatSystem.equipOrUpgradeSengokuWeapon(item.weaponId);
        if (res.kind === 'weapon_awaken') {
          awakenedAny = true;
        }
      } else if (item.relicId) {
        this.combatSystem.equipOrUpgradeRelic(item.relicId);
      } else if (item.kind === 'koban_bonus' && item.kobanAmount) {
        this.kobanRun += item.kobanAmount;
      }
    }
    if (session.fullHeal) {
      this.hp = this.maxHp;
      this.armor = Math.min(this.maxArmor, this.armor + 2);
    }

    this.upgradeSystem.state.chestCount += 1;
    this.activeRouletteSession = null;
    gameStore.setRouletteSession(null);
    this.screenMode = 'playing';
    this.blurActiveElement();
    this.audio.setBgmScene('battle');
    if (awakenedAny) {
      this.audio.playAwakening();
      this.triggerScreenFlash('gold', 0.45);
      this.showAlert('奥義開眼!!', 'gold', undefined, 3);
    } else if (session.tier >= 3) {
      this.triggerScreenFlash('gold', 0.35);
      this.showAlert(
        session.tier === 5 ? '天下無双5連!!' : '大当たり3連!!',
        'gold',
        undefined,
        2
      );
    }
    this.saveRunSnapshot();
    this.emitHud();
  }

  private applyIncomingDamage(
    rawDamage: number,
    armorPiercing: boolean,
    isUltimate: boolean,
    damageReduceRatio: number
  ): void {
    if (this.phoenixInvulnTimer > 0 && !isUltimate) {
      return;
    }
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
    if (this.phoenixRevivesLeft > 0) {
      this.phoenixRevivesLeft -= 1;
      this.hp = Math.max(1, Math.round(this.maxHp * 0.5));
      this.phoenixInvulnTimer = 2.5;
      this.audio.playAwakening();
      this.triggerScreenFlash('gold', 0.5);
      this.addCameraShake(0.8);
      this.pendingShockwaves.push({
        x: this.playerX,
        z: 0,
        color: '#fde047',
        maxRadius: 6.5,
      });
      this.pushFloatingText({
        x: this.playerX,
        y: 2.8,
        z: 0,
        text: '不死鳥の護符 蘇生!!',
        color: '#fde047',
        scale: 1.5,
      });
      this.showAlert('不死鳥の護符 発動!!', 'gold', undefined, 3);
      return;
    }
    this.screenMode = 'gameover';
    this.audio.setBgmScene('title');

    const usedIds = Object.keys(this.upgradeSystem.state.equipmentLevels);
    const save = gameStore.getSnapshot().save;
    const finalized = finalizeRunInSave(save, {
      score: this.score,
      distance: this.distance,
      bossKills: this.bossKills,
      durationSec: Math.max(1, Math.round(this.elapsedSec)),
      earnedKoban: this.kobanRun,
      usedEquipmentIds: usedIds,
    });
    gameStore.setSave(finalized.data);
    const nextBossDef = getBossForEncounter(this.bossKills);
    this.runSummary = {
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      bossKills: this.bossKills,
      durationSec: Math.max(1, Math.round(this.elapsedSec)),
      earnedPoints: finalized.earnedPoints,
      earnedKoban: finalized.earnedPoints,
      nextBossDistance: this.nextBossDistance,
      nextBossName: nextBossDef.name,
      isNewBest: finalized.isNewBest,
    };
    this.emitHud(null, null, null, this.runSummary);
  }

  openChestChoiceModal(): void {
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
      stageIndex: getStageForDistance(this.distance).stage.index,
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
      rogueSkills: { ...this.upgradeSystem.state.rogueSkills },
      mutatorId: this.activeMutator?.id,
      equippedWeapons: this.combatSystem.equippedWeapons.map((w) => ({ ...w })),
      kobanRun: this.kobanRun,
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
      this.showAlert('FEVER ×2', 'gold');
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
    feverEach: number,
    kobanEach: number = 1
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
        kobanValue: kobanEach,
      });
    }
  }

  private handleEquipmentAwakening(equipmentId: string, awakeningTier: 0 | 1 | 2 | 3): void {
    if (awakeningTier <= 0) return;
    const eqName = EQUIPMENT_MAP[equipmentId]?.name ?? equipmentId;
    this.audio.playOverdrive();
    this.addCameraShake(0.42);
    this.triggerScreenFlash('gold', 0.34);
    this.showAlert(`覚醒: ${eqName}`, 'gold');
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
    if (tone !== 'damage' && this.screenFlashCooldown > 0) return;
    const reduced = gameStore.getSnapshot().save.profile.settings.reducedFlash ?? true;
    const effDur = reduced ? Math.min(0.18, durationSec * 0.65) : Math.min(0.28, durationSec);
    this.screenFlashCooldown = 0.35;
    this.screenFlash = {
      tone,
      ttl: effDur,
      maxTtl: effDur,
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
    const stageEvalDist = this.bossSystem.activeBoss ? Math.max(0, this.distance - 2) : this.distance;
    const { stage } = getStageForDistance(stageEvalDist);
    const rank = this.combatSystem.getSoldierRank();
    const firstSlot = this.combatSystem.equippedWeapons[0];
    const primaryWeaponName = firstSlot
      ? SENGOKU_WEAPON_MAP[firstSlot.id]?.name ?? '名刀・蒼鷹'
      : '名刀・蒼鷹';
    const primaryId = this.upgradeSystem.state.primaryWeaponIds[0] ?? 'primary_blue_falcon';
    const savePoints = gameStore.getSnapshot().save.profile.points;
    const nextBossDef = getBossForEncounter(this.bossKills);

    const activeContracts: HudState['activeContracts'] = [];
    if (this.bloodFestivalTimer > 0) {
      activeContracts.push({
        id: 'blood_festival',
        name: '血祭りの儀',
        remainingSec: this.bloodFestivalTimer,
        shortDesc: '湧き激増×宝箱3倍',
      });
    }
    if (this.goldenTemptationTimer > 0) {
      activeContracts.push({
        id: 'golden_temptation',
        name: '黄金の誘惑',
        remainingSec: this.goldenTemptationTimer,
        shortDesc: '敵速UP×小判3倍',
      });
    }
    if (this.lastStandActive) {
      activeContracts.push({
        id: 'last_stand',
        name: '背水の陣',
        remainingSec: null,
        shortDesc: '攻撃+50%',
      });
    }
    if (this.oneVsThousandActive) {
      activeContracts.push({
        id: 'one_vs_thousand',
        name: '一騎当千',
        remainingSec: null,
        shortDesc: '将軍火力2倍',
      });
    }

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
      computedAlert = { text: 'OVERDRIVE!', tone: 'overdrive' };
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
      laneWarningText = '← 左陣警戒';
    } else if (this.defenseSystem.right.pressure >= 8) {
      laneWarningText = '右陣警戒 →';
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
      primaryWeaponName,
      primaryWeaponId: primaryId,
      bulletSummary: bulletNames.length > 0 ? bulletNames.join('+') : '黄金霊弾',
      equippedSummary,
      activeSynergies: this.upgradeSystem.getActiveSynergyDefs().map((s) => ({
        id: s.id,
        name: s.name,
        tagLabel: s.tagLabel,
      })),
      aceChips: [...this.upgradeSystem.state.aceChips],
      growthPoints: this.upgradeSystem.state.growthPoints,
      captainEvolutionTier: this.getCaptainEvolutionInfo().tier,
      captainTitle: this.getCaptainEvolutionInfo().title,
      nextEvolutionProgress: this.getCaptainEvolutionInfo().progress,
      rogueSkills: ROGUE_SKILL_LIST.filter(
        (s) => (this.upgradeSystem.state.rogueSkills[s.id] ?? 0) > 0
      ).map((s) => ({
        id: s.id,
        name: s.name,
        level: this.upgradeSystem.state.rogueSkills[s.id],
        accentColor: s.accentColor,
      })),
      activeMutator: this.activeMutator
        ? {
            id: this.activeMutator.id,
            name: this.activeMutator.name,
            shortEffect: this.activeMutator.shortEffect,
            accentColor: this.activeMutator.accentColor,
          }
        : null,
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
      gateGrowthLog: this.gateGrowthLog,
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
      kobanRun: this.kobanRun,
      kobanTotal: savePoints + this.kobanRun,
      equippedWeapons: this.combatSystem.equippedWeapons.map((w) => ({
        id: w.id,
        name: SENGOKU_WEAPON_MAP[w.id]?.name ?? w.id,
        level: w.level,
        awakened: w.awakened,
        accentColor: SENGOKU_WEAPON_MAP[w.id]?.accentColor ?? '#facc15',
      })),
      equippedRelics: this.combatSystem.equippedRelics.map((r) => ({
        id: r.id,
        name: RELIC_MAP[r.id]?.name ?? r.id,
        level: r.level,
        accentColor: RELIC_MAP[r.id]?.accentColor ?? '#38bdf8',
      })),
      activeContracts,
      factionBannerToast: this.factionBannerToast
        ? {
            id: this.factionBannerToast.id,
            title: this.factionBannerToast.title,
            subtitle: this.factionBannerToast.subtitle,
            accentColor: this.factionBannerToast.accentColor,
          }
        : null,
      synergyToast: this.synergyToast
        ? { id: this.synergyToast.id, text: this.synergyToast.text }
        : null,
      phoenixRevivesLeft: this.phoenixRevivesLeft,
      critChancePct: Math.round(stats.critChance * 100),
      moveSpeedPct: Math.round(stats.moveSpeedMul * this.baseMoveSpeedMul * 100),
      nextBossDistance: this.nextBossDistance,
      nextBossName: nextBossDef.name,
      runSummary,
    });
  }

  private render(): void {
    if (!this.renderer) return;

    const stageEvalDist = this.bossSystem.activeBoss ? Math.max(0, this.distance - 2) : this.distance;
    const { stage, nextStage, blend: stageBlend } = getStageForDistance(stageEvalDist);

    // 随伴兵士のビジュアル部隊算出（進化Tierごとのクリアランス＋最大32体圧縮）
    const evoTier = this.getCaptainEvolutionTier();
    const soldiers = this.combatSystem.getVisualSquad(
      this.playerX,
      this.upgradeSystem.state.soldierTypeId,
      evoTier
    );
    const orbs = this.scoreOrbs.map((o) => ({
      x: o.x,
      y: o.y,
      z: o.z,
      scale: o.age >= 0.25 ? 1.15 : 0.9,
    }));

    const subweapons = this.upgradeSystem.state.subweaponIds.map((id, idx) => ({
      id,
      x: this.playerX + (idx % 2 === 0 ? -0.72 : 0.72),
      y: 1.15 + Math.floor(idx / 2) * 0.28,
      z: 0.08 + Math.sin(this.totalTime * 3 + idx) * 0.12,
    }));

    const summons = this.upgradeSystem.state.summonIds.map((id, idx) => ({
      id,
      x: this.playerX + (idx % 2 === 0 ? -0.95 : 0.95),
      y: id.includes('gunship') || id.includes('wyvern') || id.includes('nebula') ? 1.95 : 0.08,
      z: -1.25 - Math.floor(idx / 2) * 0.85,
    }));

    const bursts = this.pendingBursts.splice(0, this.pendingBursts.length);
    const shockwaves = this.pendingShockwaves.splice(0, this.pendingShockwaves.length);
    const hitCrosses = this.pendingHitCrosses.splice(0, this.pendingHitCrosses.length);
    const floatingTexts = this.pendingFloatingTexts.splice(0, 30);
    const impactPillars = this.pendingImpactPillars.splice(0, this.pendingImpactPillars.length);
    const lightningArcs = this.pendingLightningArcs.splice(0, this.pendingLightningArcs.length);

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
      primaryWeaponId:
        this.combatSystem.equippedWeapons[0]?.id ??
        this.upgradeSystem.state.primaryWeaponIds[0] ??
        'primary_blue_falcon',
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
      lightningArcs,
      homingMissiles: this.combatSystem.getHomingMissileSnapshots(),
      orbitalLasers: this.combatSystem.getOrbitalLaserSnapshots(),
      orbitBlades: this.combatSystem.getOrbitBladeSnapshots(),
      firePools: this.combatSystem.getFirePoolSnapshots(),
      lightningStrikes: this.combatSystem.getLightningStrikeSnapshots(),
      sakuraActive: stage.particleTheme === 'sakura',
      emberActive: stage.particleTheme === 'ember',
      snowActive: stage.particleTheme === 'snow',
      miasmaActive: stage.particleTheme === 'miasma',
      lightningStormActive: stage.particleTheme === 'lightning',
      reducedFlash: gameStore.getSnapshot().save.profile.settings.reducedFlash ?? true,
      enemyBullets: this.dodgeSystem.getEnemyBulletSnapshots(),
      hazardPools: this.dodgeSystem.getHazardPoolSnapshots(),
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
