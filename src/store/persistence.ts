import {
  BASE_UPGRADES,
  computeTotalSpentKoban,
  getBaseUpgradeCost,
} from '../game/data/baseUpgrades';
import { EQUIPMENT_MAP } from '../game/data/equipment';
import { LEADERBOARD_SEED } from '../game/data/leaderboardSeed';
import { SENGOKU_WEAPON_MAP } from '../game/data/sengokuWeapons';
import type {
  ActiveRunSnapshot,
  BaseUpgradeLevels,
  GatefrontSaveData,
  SengokuWeaponId,
} from '../game/data/types';

export const SAVE_STORAGE_KEY = 'gatefront_save_v1';
export const SAVE_VERSION = 2;

export const DEFAULT_BASE_UPGRADES: BaseUpgradeLevels = {
  baseDamage: 0,
  captainHp: 0,
  startArmor: 0,
  fireRate: 0,
  moveSpeed: 0,
  critRate: 0,
  startSoldiers: 0,
  startBullets: 0,
  supportCharge: 0,
  kobanGain: 0,
  kobanMagnet: 0,
  chestLuck: 0,
  phoenixTalisman: 0,
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    try {
      return globalThis.localStorage;
    } catch {
      return null;
    }
  }
  return null;
}

export function createInitialSaveData(): GatefrontSaveData {
  return {
    version: SAVE_VERSION,
    profile: {
      nickname: '若武者-01',
      points: 60,
      totalPointsEarned: 60,
      settings: {
        muted: false,
        bgmEnabled: true,
        reducedFlash: true,
        quality: 'medium',
        language: 'ja',
        showKeyGuide: true,
      },
    },
    baseUpgrades: { ...DEFAULT_BASE_UPGRADES },
    unlockedWeapons: ['weapon_katana_soyo'],
    selectedStartWeapon: 'weapon_katana_soyo',
    records: {
      bestScore: 0,
      bestDistance: 0,
      bestBossKills: 0,
      totalRuns: 0,
      longestRunSec: 0,
      lastRunSec: 0,
    },
    codexUnlocked: ['primary_blue_falcon'],
    localLeaderboard: LEADERBOARD_SEED.map((entry) => ({ ...entry })),
    activeRunSnapshot: null,
  };
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

export function sanitizeSaveData(raw: unknown): GatefrontSaveData {
  const initial = createInitialSaveData();
  if (!raw || typeof raw !== 'object') return initial;

  const obj = raw as Partial<GatefrontSaveData>;
  const profile = obj.profile ?? initial.profile;
  const settings = profile.settings ?? initial.profile.settings;
  const rawBase = (obj.baseUpgrades ?? {}) as Partial<BaseUpgradeLevels>;
  const records = obj.records ?? initial.records;

  const unlocked = Array.isArray(obj.codexUnlocked)
    ? Array.from(
        new Set(
          obj.codexUnlocked.filter(
            (id): id is string => typeof id === 'string' && Boolean(EQUIPMENT_MAP[id])
          )
        )
      )
    : initial.codexUnlocked;
  if (!unlocked.includes('primary_blue_falcon')) {
    unlocked.unshift('primary_blue_falcon');
  }

  const unlockedWeapons: SengokuWeaponId[] = Array.isArray(obj.unlockedWeapons)
    ? Array.from(
        new Set(
          obj.unlockedWeapons.filter(
            (id): id is SengokuWeaponId =>
              typeof id === 'string' && Boolean(SENGOKU_WEAPON_MAP[id as SengokuWeaponId])
          )
        )
      )
    : ['weapon_katana_soyo'];
  if (!unlockedWeapons.includes('weapon_katana_soyo')) {
    unlockedWeapons.unshift('weapon_katana_soyo');
  }

  const selectedStartWeapon: SengokuWeaponId =
    typeof obj.selectedStartWeapon === 'string' &&
    unlockedWeapons.includes(obj.selectedStartWeapon as SengokuWeaponId)
      ? (obj.selectedStartWeapon as SengokuWeaponId)
      : 'weapon_katana_soyo';

  const sanitizedBase: BaseUpgradeLevels = { ...DEFAULT_BASE_UPGRADES };
  for (const def of BASE_UPGRADES) {
    sanitizedBase[def.id] = clampInt(rawBase[def.id], 0, def.maxLevel, 0);
  }

  const leaderboard = Array.isArray(obj.localLeaderboard)
    ? obj.localLeaderboard
        .filter(
          (item) =>
            item &&
            typeof item.nickname === 'string' &&
            typeof item.score === 'number' &&
            typeof item.distance === 'number'
        )
        .map((item) => ({
          nickname: item.nickname.slice(0, 16) || '若武者',
          score: Math.max(0, Math.floor(item.score)),
          distance: Math.max(0, Math.floor(item.distance)),
          bossKills: Math.max(0, Math.floor(item.bossKills ?? 0)),
          playedAt: typeof item.playedAt === 'string' ? item.playedAt : new Date().toISOString(),
          ...(item.isSeed ? { isSeed: true } : {}),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 20)
    : initial.localLeaderboard;

  return {
    version: SAVE_VERSION,
    profile: {
      nickname:
        typeof profile.nickname === 'string' && profile.nickname.trim().length > 0
          ? profile.nickname.trim().slice(0, 16)
          : initial.profile.nickname,
      points: clampInt(profile.points, 0, 99_999_999, initial.profile.points),
      totalPointsEarned: clampInt(
        profile.totalPointsEarned,
        0,
        99_999_999,
        initial.profile.totalPointsEarned
      ),
      settings: {
        muted: Boolean(settings.muted),
        bgmEnabled: settings.bgmEnabled !== undefined ? Boolean(settings.bgmEnabled) : true,
        reducedFlash:
          settings.reducedFlash !== undefined ? Boolean(settings.reducedFlash) : true,
        quality:
          settings.quality === 'low' ||
          settings.quality === 'medium' ||
          settings.quality === 'high'
            ? settings.quality
            : 'medium',
        language: 'ja',
        showKeyGuide:
          settings.showKeyGuide !== undefined ? Boolean(settings.showKeyGuide) : true,
      },
    },
    baseUpgrades: sanitizedBase,
    unlockedWeapons,
    selectedStartWeapon,
    records: {
      bestScore: clampInt(records.bestScore, 0, 999_999_999, 0),
      bestDistance: clampInt(records.bestDistance, 0, 9_999_999, 0),
      bestBossKills: clampInt(records.bestBossKills, 0, 99_999, 0),
      totalRuns: clampInt(records.totalRuns, 0, 999_999, 0),
      longestRunSec: clampInt(records.longestRunSec, 0, 999_999, 0),
      lastRunSec: clampInt(records.lastRunSec, 0, 999_999, 0),
    },
    codexUnlocked: unlocked,
    localLeaderboard: leaderboard,
    activeRunSnapshot:
      obj.activeRunSnapshot && typeof obj.activeRunSnapshot === 'object'
        ? (obj.activeRunSnapshot as ActiveRunSnapshot)
        : null,
  };
}

export function loadSaveData(storage: StorageLike | null = getDefaultStorage()): GatefrontSaveData {
  if (!storage) return createInitialSaveData();
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialSaveData();
      storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    return sanitizeSaveData(parsed);
  } catch {
    return createInitialSaveData();
  }
}

export function writeSaveData(
  data: GatefrontSaveData,
  storage: StorageLike | null = getDefaultStorage()
): GatefrontSaveData {
  const sanitized = sanitizeSaveData(data);
  if (storage) {
    try {
      storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // 容量超過時は静かに無視
    }
  }
  return sanitized;
}

export function purchaseBaseUpgrade(
  data: GatefrontSaveData,
  id: keyof BaseUpgradeLevels,
  storage: StorageLike | null = getDefaultStorage()
): { success: boolean; data: GatefrontSaveData; reason?: string } {
  const def = BASE_UPGRADES.find((item) => item.id === id);
  if (!def) return { success: false, data, reason: '不明な強化項目です' };

  const currentLevel = data.baseUpgrades[id] ?? 0;
  const cost = getBaseUpgradeCost(id, currentLevel);
  if (cost === null) {
    return { success: false, data, reason: '最大鍛錬に達しています' };
  }
  if (data.profile.points < cost) {
    return { success: false, data, reason: '小判が不足しています' };
  }

  const next: GatefrontSaveData = {
    ...data,
    profile: {
      ...data.profile,
      points: data.profile.points - cost,
    },
    baseUpgrades: {
      ...data.baseUpgrades,
      [id]: currentLevel + 1,
    },
  };
  return { success: true, data: writeSaveData(next, storage) };
}

export function unlockWeaponInSave(
  data: GatefrontSaveData,
  weaponId: SengokuWeaponId,
  storage: StorageLike | null = getDefaultStorage()
): { success: boolean; data: GatefrontSaveData; reason?: string } {
  const def = SENGOKU_WEAPON_MAP[weaponId];
  if (!def) return { success: false, data, reason: '不明な武器です' };
  if (data.unlockedWeapons.includes(weaponId)) {
    return { success: false, data, reason: '既に解放済みです' };
  }
  if (data.profile.points < def.unlockCost) {
    return { success: false, data, reason: '小判が不足しています' };
  }

  const next: GatefrontSaveData = {
    ...data,
    profile: {
      ...data.profile,
      points: data.profile.points - def.unlockCost,
    },
    unlockedWeapons: [...data.unlockedWeapons, weaponId],
    selectedStartWeapon: weaponId,
  };
  return { success: true, data: writeSaveData(next, storage) };
}

export function selectStartWeaponInSave(
  data: GatefrontSaveData,
  weaponId: SengokuWeaponId,
  storage: StorageLike | null = getDefaultStorage()
): GatefrontSaveData {
  if (!data.unlockedWeapons.includes(weaponId)) return data;
  return writeSaveData(
    {
      ...data,
      selectedStartWeapon: weaponId,
    },
    storage
  );
}

export function refundAllBaseUpgradesInSave(
  data: GatefrontSaveData,
  storage: StorageLike | null = getDefaultStorage()
): { refundedKoban: number; data: GatefrontSaveData } {
  const refundedKoban = computeTotalSpentKoban(data.baseUpgrades, data.unlockedWeapons);
  if (refundedKoban <= 0) {
    return { refundedKoban: 0, data };
  }
  const next: GatefrontSaveData = {
    ...data,
    profile: {
      ...data.profile,
      points: data.profile.points + refundedKoban,
    },
    baseUpgrades: { ...DEFAULT_BASE_UPGRADES },
    unlockedWeapons: ['weapon_katana_soyo'],
    selectedStartWeapon: 'weapon_katana_soyo',
  };
  return {
    refundedKoban,
    data: writeSaveData(next, storage),
  };
}

export function spendPoints(
  data: GatefrontSaveData,
  cost: number,
  storage: StorageLike | null = getDefaultStorage()
): { success: boolean; data: GatefrontSaveData } {
  if (cost < 0 || data.profile.points < cost) {
    return { success: false, data };
  }
  const next: GatefrontSaveData = {
    ...data,
    profile: {
      ...data.profile,
      points: data.profile.points - cost,
    },
  };
  return { success: true, data: writeSaveData(next, storage) };
}

export function unlockEquipmentInSave(
  data: GatefrontSaveData,
  equipmentIds: string[],
  storage: StorageLike | null = getDefaultStorage()
): GatefrontSaveData {
  const merged = new Set(data.codexUnlocked);
  let changed = false;
  for (const id of equipmentIds) {
    if (EQUIPMENT_MAP[id] && !merged.has(id)) {
      merged.add(id);
      changed = true;
    }
  }
  if (!changed) return data;

  return writeSaveData(
    {
      ...data,
      codexUnlocked: Array.from(merged),
    },
    storage
  );
}

export function saveActiveRunSnapshot(
  data: GatefrontSaveData,
  snapshot: ActiveRunSnapshot,
  storage: StorageLike | null = getDefaultStorage()
): GatefrontSaveData {
  return writeSaveData(
    {
      ...data,
      activeRunSnapshot: snapshot,
    },
    storage
  );
}

export function clearActiveRunSnapshot(
  data: GatefrontSaveData,
  storage: StorageLike | null = getDefaultStorage()
): GatefrontSaveData {
  if (!data.activeRunSnapshot) return data;
  return writeSaveData(
    {
      ...data,
      activeRunSnapshot: null,
    },
    storage
  );
}

export function calculateEarnedPoints(
  score: number,
  distance: number,
  bossKills: number
): number {
  const fromScore = Math.floor(score / 600);
  const fromDistance = Math.floor(distance / 22);
  const fromBoss = bossKills * 45;
  return Math.max(10, fromScore + fromDistance + fromBoss);
}

export function finalizeRunInSave(
  data: GatefrontSaveData,
  result: {
    score: number;
    distance: number;
    bossKills: number;
    durationSec: number;
    earnedKoban?: number;
    usedEquipmentIds?: string[];
  },
  storage: StorageLike | null = getDefaultStorage()
): { data: GatefrontSaveData; earnedPoints: number; isNewBest: boolean } {
  const score = Math.max(0, Math.floor(result.score));
  const distance = Math.max(0, Math.floor(result.distance));
  const bossKills = Math.max(0, Math.floor(result.bossKills));
  const durationSec = Math.max(1, Math.floor(result.durationSec));

  const baseReward = calculateEarnedPoints(score, distance, bossKills);
  const kobanPicked = Math.max(0, Math.floor(result.earnedKoban ?? 0));
  const earnedPoints = baseReward + kobanPicked;
  const isNewBest = score > data.records.bestScore;

  const unlocked = new Set(data.codexUnlocked);
  if (result.usedEquipmentIds) {
    for (const id of result.usedEquipmentIds) {
      if (EQUIPMENT_MAP[id]) unlocked.add(id);
    }
  }

  const nextLeaderboard = [
    ...data.localLeaderboard,
    {
      nickname: data.profile.nickname,
      score,
      distance,
      bossKills,
      playedAt: new Date().toISOString(),
      isSeed: false,
    },
  ]
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);

  const next: GatefrontSaveData = {
    ...data,
    profile: {
      ...data.profile,
      points: data.profile.points + earnedPoints,
      totalPointsEarned: data.profile.totalPointsEarned + earnedPoints,
    },
    records: {
      bestScore: Math.max(data.records.bestScore, score),
      bestDistance: Math.max(data.records.bestDistance, distance),
      bestBossKills: Math.max(data.records.bestBossKills, bossKills),
      totalRuns: data.records.totalRuns + 1,
      longestRunSec: Math.max(data.records.longestRunSec, durationSec),
      lastRunSec: durationSec,
    },
    codexUnlocked: Array.from(unlocked),
    localLeaderboard: nextLeaderboard,
    activeRunSnapshot: null,
  };

  return {
    data: writeSaveData(next, storage),
    earnedPoints,
    isNewBest,
  };
}

export function resetSaveData(
  storage: StorageLike | null = getDefaultStorage()
): GatefrontSaveData {
  const initial = createInitialSaveData();
  return writeSaveData(initial, storage);
}
