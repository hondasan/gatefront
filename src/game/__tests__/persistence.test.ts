import { describe, expect, it } from 'vitest';
import {
  clearActiveRunSnapshot,
  createInitialSaveData,
  finalizeRunInSave,
  loadSaveData,
  purchaseBaseUpgrade,
  SAVE_STORAGE_KEY,
  saveActiveRunSnapshot,
  type StorageLike,
  unlockEquipmentInSave,
} from '../../store/persistence';
import type { ActiveRunSnapshot } from '../data/types';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('persistence (localStorage)', () => {
  it('初期データ作成・読み書き・本陣強化のコスト消費と上限チェックが正しく動作する', () => {
    const storage = createMemoryStorage();
    let save = loadSaveData(storage);
    expect(save.profile.points).toBe(60);
    expect(storage.getItem(SAVE_STORAGE_KEY)).not.toBeNull();

    // 初期弾数(コスト175)は残高不足で購入不可
    const failRes = purchaseBaseUpgrade(save, 'startBullets', storage);
    expect(failRes.success).toBe(false);

    // 生命 Lv1(コスト35)は購入可能で小判残高25になる
    const okRes = purchaseBaseUpgrade(save, 'captainHp', storage);
    expect(okRes.success).toBe(true);
    expect(okRes.data.baseUpgrades.captainHp).toBe(1);
    expect(okRes.data.profile.points).toBe(25);
    save = loadSaveData(storage);
    expect(save.baseUpgrades.captainHp).toBe(1);
  });

  it('図鑑解放・自動セーブ・途中再開・ラン終了時精算＆ランキング登録が正しく動く', () => {
    const storage = createMemoryStorage();
    let save = createInitialSaveData();

    save = unlockEquipmentInSave(save, ['bullet_molten', 'summon_mech_dog'], storage);
    expect(save.codexUnlocked).toContain('bullet_molten');
    expect(save.codexUnlocked).toContain('summon_mech_dog');

    const snap: ActiveRunSnapshot = {
      savedAt: '2026-12-16T10:00:00Z',
      rngSeed: 12345,
      distance: 760,
      stageIndex: 0,
      tier: 4,
      bossKills: 1,
      hp: 85,
      maxHp: 112,
      armor: 2,
      maxArmor: 7,
      score: 18500,
      combo: 14,
      elapsedSec: 92,
      supportCharge: 40,
      supportCooldownRemaining: 0,
      supportCooldownMax: 16,
      airstrikeLevel: 1,
      airstrikeTimer: 2,
      playerX: 1.2,
      soldiersCount: 6,
      soldierTypeId: 'soldier_assault',
      equipmentLevels: { primary_blue_falcon: 2 },
      primaryWeaponIds: ['primary_blue_falcon'],
      bulletTypeIds: [],
      subweaponIds: [],
      armorTypeIds: [],
      summonIds: [],
      growthPoints: 8,
      totalGrowthPoints: 8,
      chestCount: 1,
      bonusDamagePct: 20,
      bonusFireRatePct: 10,
      bonusBullets: 1,
      bonusRange: 0,
      bonusScoreMul: 1,
      dodgeGraceBonus: 0,
      overdriveDurationBonus: 0,
      gateInvertSpeedMul: 1,
      pressureReliefBonus: 0,
      aceChips: [],
      activeSynergies: [],
      soloGatePassCount: 0,
      leftPressure: 2,
      rightPressure: 1,
      waveKills: 15,
      waveTarget: 30,
      nextBossDistance: 1500,
    };

    save = saveActiveRunSnapshot(save, snap, storage);
    expect(loadSaveData(storage).activeRunSnapshot?.distance).toBe(760);

    const finalized = finalizeRunInSave(
      save,
      {
        score: 95000,
        distance: 1400,
        bossKills: 2,
        durationSec: 180,
        usedEquipmentIds: ['primary_star_rail'],
      },
      storage
    );
    expect(finalized.isNewBest).toBe(true);
    expect(finalized.earnedPoints).toBeGreaterThan(0);
    expect(finalized.data.activeRunSnapshot).toBeNull();
    expect(finalized.data.codexUnlocked).toContain('primary_star_rail');
    expect(finalized.data.localLeaderboard.some((e) => e.score === 95000 && !e.isSeed)).toBe(
      true
    );

    save = clearActiveRunSnapshot(finalized.data, storage);
    expect(save.activeRunSnapshot).toBeNull();
  });
});
