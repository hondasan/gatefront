import { useSyncExternalStore } from 'react';
import type {
  ActiveModalType,
  BaseUpgradeLevels,
  GatefrontSaveData,
  HudState,
  QualityPreset,
  RouletteSession,
  SengokuWeaponId,
  UpgradeCardDef,
} from '../game/data/types';
import {
  loadSaveData,
  purchaseBaseUpgrade,
  refundAllBaseUpgradesInSave,
  resetSaveData,
  selectStartWeaponInSave,
  unlockWeaponInSave,
  writeSaveData,
} from './persistence';

export interface StoreState {
  save: GatefrontSaveData;
  hud: HudState;
  activeModal: ActiveModalType;
  chestChoices: UpgradeCardDef[];
  chestRerollsUsed: number;
  rouletteSession: RouletteSession | null;
  rendererBackend: 'worker' | 'main' | 'initializing';
}

export function createInitialHudState(): HudState {
  return {
    screenMode: 'title',
    distance: 0,
    stageName: '壱ノ陣：朱色の大橋',
    tier: 1,
    bossKills: 0,
    hp: 100,
    maxHp: 100,
    armor: 1,
    maxArmor: 7,
    score: 0,
    combo: 0,
    comboMultiplier: 1.0,
    comboTimerRatio: 0,
    soldiersCount: 0,
    soldierRankName: '単騎出陣',
    soldierProgressInRank: 0,
    bulletsPerShot: 1,
    damagePct: 100,
    fireRatePct: 100,
    rangeValue: 17,
    leftPressure: 0,
    rightPressure: 0,
    leftCrisisRemaining: null,
    rightCrisisRemaining: null,
    leftMisstepRemaining: null,
    rightMisstepRemaining: null,
    waveKills: 0,
    waveTarget: 30,
    supportCharge: 15,
    supportCooldownRemaining: 0,
    supportCooldownMax: 16,
    overdriveActive: false,
    overdriveRemaining: 0,
    feverGauge: 0,
    feverActive: false,
    feverRemaining: 0,
    dodgeStreak: 0,
    primaryWeaponName: '名刀・蒼鷹',
    primaryWeaponId: 'primary_blue_falcon',
    bulletSummary: '黄金斬撃',
    equippedSummary: [],
    activeSynergies: [],
    aceChips: [],
    growthPoints: 0,
    captainEvolutionTier: 0,
    captainTitle: '若武者',
    nextEvolutionProgress: 0,
    rogueSkills: [],
    activeMutator: null,
    bossHud: null,
    centerAlert: null,
    gateGrowthLog: null,
    gatePreview: null,
    statToasts: [],
    laneWarningText: null,
    activeEncounterText: null,
    screenFlash: null,
    kobanRun: 0,
    kobanTotal: 60,
    equippedWeapons: [
      {
        id: 'weapon_katana_soyo',
        name: '名刀・蒼鷹',
        level: 1,
        awakened: false,
        accentColor: '#facc15',
      },
    ],
    equippedRelics: [],
    activeContracts: [],
    factionBannerToast: null,
    synergyToast: null,
    phoenixRevivesLeft: 0,
    critChancePct: 5,
    moveSpeedPct: 100,
    nextBossDistance: 750,
    nextBossName: '大絡繰・土蜘蛛',
    runSummary: null,
  };
}

class GameStore {
  private state: StoreState;
  private listeners = new Set<() => void>();

  constructor() {
    this.state = {
      save: loadSaveData(),
      hud: createInitialHudState(),
      activeModal: null,
      chestChoices: [],
      chestRerollsUsed: 0,
      rouletteSession: null,
      rendererBackend: 'initializing',
    };
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): StoreState => this.state;

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  setSave(nextSave: GatefrontSaveData): void {
    this.state = { ...this.state, save: nextSave };
    this.emit();
  }

  setHud(nextHud: HudState): void {
    this.state = { ...this.state, hud: nextHud };
    this.emit();
  }

  setModal(modal: ActiveModalType): void {
    this.state = { ...this.state, activeModal: modal };
    if (modal === null && typeof document !== 'undefined') {
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
    this.emit();
  }

  setChestModal(choices: UpgradeCardDef[], rerollsUsed: number): void {
    this.state = {
      ...this.state,
      chestChoices: choices,
      chestRerollsUsed: rerollsUsed,
    };
    this.emit();
  }

  setRouletteSession(session: RouletteSession | null): void {
    this.state = {
      ...this.state,
      rouletteSession: session,
    };
    this.emit();
  }

  setRendererBackend(backend: 'worker' | 'main'): void {
    if (this.state.rendererBackend === backend) return;
    this.state = { ...this.state, rendererBackend: backend };
    this.emit();
  }

  updateNickname(nickname: string): void {
    const trimmed = nickname.trim().slice(0, 16) || '若武者-01';
    const updated = writeSaveData({
      ...this.state.save,
      profile: {
        ...this.state.save.profile,
        nickname: trimmed,
      },
    });
    this.setSave(updated);
  }

  updateSettings(patch: {
    muted?: boolean;
    bgmEnabled?: boolean;
    reducedFlash?: boolean;
    quality?: QualityPreset;
    showKeyGuide?: boolean;
  }): void {
    const updated = writeSaveData({
      ...this.state.save,
      profile: {
        ...this.state.save.profile,
        settings: {
          ...this.state.save.profile.settings,
          ...patch,
        },
      },
    });
    this.setSave(updated);
  }

  buyBaseUpgrade(id: keyof BaseUpgradeLevels): { success: boolean; reason?: string } {
    const res = purchaseBaseUpgrade(this.state.save, id);
    if (res.success) {
      this.setSave(res.data);
    }
    return { success: res.success, reason: res.reason };
  }

  unlockWeapon(weaponId: SengokuWeaponId): { success: boolean; reason?: string } {
    const res = unlockWeaponInSave(this.state.save, weaponId);
    if (res.success) {
      this.setSave(res.data);
    }
    return { success: res.success, reason: res.reason };
  }

  selectStartWeapon(weaponId: SengokuWeaponId): void {
    const next = selectStartWeaponInSave(this.state.save, weaponId);
    this.setSave(next);
  }

  refundAllBaseUpgrades(): number {
    const res = refundAllBaseUpgradesInSave(this.state.save);
    this.setSave(res.data);
    return res.refundedKoban;
  }

  resetAllSave(): void {
    const fresh = resetSaveData();
    this.setSave(fresh);
  }
}

export const gameStore = new GameStore();

export function useGameStore<T>(selector: (state: StoreState) => T): T {
  const snapshot = useSyncExternalStore(
    gameStore.subscribe,
    gameStore.getSnapshot,
    gameStore.getSnapshot
  );
  return selector(snapshot);
}
