import { describe, expect, it } from 'vitest';
import {
  BASE_UPGRADES,
  computeTotalSpentKoban,
  hasAnyAffordableUpgrade,
} from '../data/baseUpgrades';
import { SENGOKU_WEAPONS } from '../data/sengokuWeapons';
import { getStageForDistance } from '../data/stages';
import type { DemonContractId, SengokuWeaponId } from '../data/types';
import { SeededRandom } from '../engine/Random';
import { BossSystem } from '../systems/BossSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { EncounterSystem, FACTION_INFOS } from '../systems/EncounterSystem';
import { GateSystem } from '../systems/GateSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';
import {
  loadSaveData,
  purchaseBaseUpgrade,
  refundAllBaseUpgradesInSave,
  sanitizeSaveData,
  selectStartWeaponInSave,
  unlockWeaponInSave,
} from '../../store/persistence';

function createMemoryStorage(initial?: Record<string, string>) {
  const map = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    getItem(key: string): string | null {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      map.set(key, value);
    },
    removeItem(key: string): void {
      map.delete(key);
    },
  };
}

describe('戦国×妖怪 2.5D 完成版システム統合テスト', () => {
  it('4色戦略鳥居（青・深紅浄化・紫の妖魔契約4種・金の神域3種）が動作し、通常鳥居から武器が出ない', () => {
    const rng = new SeededRandom(12345);
    const gates = new GateSystem();
    gates.reset(0);

    for (let i = 0; i < 12; i++) {
      gates.updateSpawn(90, 2, rng, [], 1.0, 220);
    }
    expect(gates.gates.length).toBeGreaterThanOrEqual(4);
    expect(gates.gates.some((g) => g.effectKind === 'equip_primary')).toBe(false);

    // 紫の妖魔契約4種すべての生成確認
    const contracts: DemonContractId[] = [
      'blood_festival',
      'golden_temptation',
      'last_stand',
      'one_vs_thousand',
    ];
    for (const c of contracts) {
      const pg = gates.createPurpleContractGate(-2.35, -5, 2, rng, c);
      expect(pg.visualType).toBe('purple');
      expect(pg.demonContractId).toBe(c);
      const label = gates.formatGateLabel(pg);
      expect(label.top).toContain('妖魔');
    }

    // 金の神域鳥居3種確認
    const gSummon = gates.createGoldShrineGate(2.35, -5, 2, rng, 'gold_summon');
    const gRoulette = gates.createGoldShrineGate(2.35, -5, 2, rng, 'gold_roulette');
    const gOmikuji = gates.createGoldShrineGate(2.35, -5, 2, rng, 'gold_omikuji');
    gates.gates.push(gSummon, gRoulette, gOmikuji);
    expect(gSummon.visualType).toBe('gold');
    expect(gRoulette.effectKind).toBe('gold_roulette');
    expect(gOmikuji.effectKind).toBe('gold_omikuji');

    const passed = gates.advanceAndCheckPass(20, 0.5, 2.35, {
      isSolo: true,
      primaryMaxLevel: 1,
    });
    expect(passed.length).toBe(3);
    expect(passed.some((p) => p.triggerRoulette)).toBe(true);
    expect(passed.some((p) => p.isOmikuji)).toBe(true);
    expect(passed.some((p) => Boolean(p.grantEquipmentId))).toBe(true);
  });

  it('10種和風武器を最大6枠まで同時装備でき、独立クールダウン・固有挙動・Lv5奥義開眼が発動する', () => {
    const combat = new CombatSystem();
    const upgrades = new UpgradeSystem();
    const gates = new GateSystem();
    const encounters = new EncounterSystem();
    const boss = new BossSystem();
    const rng = new SeededRandom(777);

    expect(SENGOKU_WEAPONS).toHaveLength(16);

    // 初期装備を蒼鷹にセットし、6枠まで追加
    combat.equippedWeapons = [{ id: 'weapon_katana_soyo', level: 1, awakened: false }];
    const idsToAdd: SengokuWeaponId[] = [
      'weapon_naginata',
      'weapon_onibi_pool',
      'weapon_raijin_blade',
      'weapon_kusarigama',
      'weapon_fuma_shuriken',
    ];
    for (const id of idsToAdd) {
      const res = combat.equipOrUpgradeSengokuWeapon(id);
      expect(res.kind).toBe('weapon_new');
    }
    expect(combat.equippedWeapons).toHaveLength(6);

    // 7種目を追加しようとしても6枠上限が維持され、既存武器のLvが上がる
    const seventh = combat.equipOrUpgradeSengokuWeapon('weapon_ofuda');
    expect(combat.equippedWeapons).toHaveLength(6);
    expect(seventh.kind).toBe('weapon_level');

    // Lv5 → 奥義開眼到達
    for (let i = 0; i < 6; i++) {
      combat.equipOrUpgradeSengokuWeapon('weapon_katana_soyo');
    }
    const katana = combat.equippedWeapons.find((w) => w.id === 'weapon_katana_soyo');
    expect(katana?.level).toBe(5);
    expect(katana?.awakened).toBe(true);

    // 密集した敵に対して6武器すべてが一定時間内に各自のエフェクト/弾を生成する
    encounters.spawnEnemy({ kind: 'tank', x: 0, z: -10, maxHp: 5000, vz: 0 });
    encounters.spawnEnemy({ kind: 'robot', x: -1.5, z: -11, maxHp: 500, vz: 0 });
    encounters.spawnEnemy({ kind: 'spider', x: 1.5, z: -11, maxHp: 500, vz: 0 });

    const stats = combat.computeStats({
      baseDamagePct: 120,
      bonusDamagePct: 0,
      bonusFireRatePct: 20,
      baseBullets: 1,
      bonusBullets: 0,
      bonusRange: 4,
      overdriveActive: false,
      upgrades,
    });

    let sawNaginata = false;
    let sawFirepool = false;
    let sawLightning = false;
    let sawBoomerang = false;
    let sawShuriken = false;

    for (let f = 0; f < 160; f++) {
      const out = combat.update(1 / 30, 0, stats, upgrades, gates, encounters, boss, 1, rng);
      if (combat.activeOrbitBlades.length > 0) sawNaginata = true;
      if (combat.activeFirePools.length > 0) sawFirepool = true;
      if (out.lightningArcs.length > 0) sawLightning = true;
      if (combat.bullets.some((b) => b.boomerang)) sawBoomerang = true;
      if (combat.bullets.some((b) => b.spriteKind === 'weapon_shuriken')) sawShuriken = true;
    }

    expect(sawNaginata).toBe(true);
    expect(sawFirepool).toBe(true);
    expect(sawLightning).toBe(true);
    expect(sawBoomerang).toBe(true);
    expect(sawShuriken).toBe(true);
  });

  it('本陣強化13種能力＋武器蔵解放・初期装備選択・100%全額返金・旧v1セーブ互換が動作する', () => {
    expect(BASE_UPGRADES).toHaveLength(13);

    const legacyV1Raw = JSON.stringify({
      version: 1,
      profile: {
        nickname: '古参武者',
        points: 1000,
        highScore: 5000,
        bestDistance: 320,
        totalKills: 10,
        totalBossKills: 0,
        totalRuns: 2,
        totalPointsEarned: 1000,
        settings: { muted: false, volume: 0.7, quality: 'medium' },
      },
      baseUpgrades: {
        baseDamage: 1,
        captainHp: 1,
      },
      codexUnlocked: [],
      localLeaderboard: [],
      records: { bestKillsRun: 10, longestRunSec: 40, lastRunSec: 40, maxCombo: 5 },
      activeRunSnapshot: null,
    });
    const migrated = sanitizeSaveData(JSON.parse(legacyV1Raw));
    expect(migrated.profile.nickname).toBe('古参武者');
    expect(migrated.baseUpgrades.baseDamage).toBe(1);
    expect(migrated.baseUpgrades.phoenixTalisman).toBe(0);
    expect(migrated.unlockedWeapons).toContain('weapon_katana_soyo');
    expect(migrated.selectedStartWeapon).toBe('weapon_katana_soyo');

    const storage = createMemoryStorage();
    let save = loadSaveData(storage);
    save.profile.points = 1000;
    expect(hasAnyAffordableUpgrade(save)).toBe(true);

    // 能力強化購入 + 武器解放 + 初期装備切替
    const upgRes = purchaseBaseUpgrade(save, 'phoenixTalisman', storage);
    expect(upgRes.success).toBe(true);
    save = upgRes.data;

    const wepRes = unlockWeaponInSave(save, 'weapon_matchlock', storage);
    expect(wepRes.success).toBe(true);
    save = wepRes.data;

    save = selectStartWeaponInSave(save, 'weapon_matchlock', storage);
    expect(save.selectedStartWeapon).toBe('weapon_matchlock');

    const spent = computeTotalSpentKoban(save.baseUpgrades, save.unlockedWeapons);
    expect(spent).toBeGreaterThan(0);

    // 100%全額返金
    const refundRes = refundAllBaseUpgradesInSave(save, storage);
    expect(refundRes.refundedKoban).toBe(spent);
    expect(refundRes.data.profile.points).toBe(1000);
    expect(refundRes.data.baseUpgrades.phoenixTalisman).toBe(0);
    expect(refundRes.data.unlockedWeapons).toEqual(['weapon_katana_soyo']);
    expect(refundRes.data.selectedStartWeapon).toBe('weapon_katana_soyo');
  });

  it('4勢力妖怪軍団（土蜘蛛分裂・提灯自爆）・ステージ進行(750m刻み)・高難度カーブが機能する', () => {
    expect(Object.keys(FACTION_INFOS)).toHaveLength(4);
    expect(getStageForDistance(100).stage.name).toContain('壱ノ陣');
    expect(getStageForDistance(900).stage.name).toContain('弐ノ陣');
    expect(getStageForDistance(1700).stage.name).toContain('参ノ陣');
    expect(getStageForDistance(2600).stage.name).toContain('肆ノ陣');
    expect(getStageForDistance(3400).stage.name).toContain('伍ノ陣');
    expect(getStageForDistance(4100).stage.name).toContain('陸ノ陣');
    expect(getStageForDistance(4700).stage.name).toContain('終ノ陣');

    const encounters = new EncounterSystem();
    const combat = new CombatSystem();
    const upgrades = new UpgradeSystem();
    const gates = new GateSystem();
    const boss = new BossSystem();
    const rng = new SeededRandom(42);

    // 土蜘蛛撃破時の子蜘蛛2体分裂＆提灯撃破時の周囲自爆誘爆
    const spider = encounters.spawnEnemy({
      kind: 'spider',
      x: 0,
      z: -10,
      maxHp: 10,
      vz: 0,
      splitOnDeath: true,
    });
    const lantern = encounters.spawnEnemy({
      kind: 'lantern',
      x: 2.0,
      z: -10,
      maxHp: 10,
      vz: 0,
      explodeOnDeath: true,
    });
    const bystander = encounters.spawnEnemy({
      kind: 'robot',
      x: 2.6,
      z: -10.4,
      maxHp: 150,
      vz: 0,
    });

    spider.hp = 0;
    lantern.hp = 0;
    const stats = combat.computeStats({
      baseDamagePct: 100,
      bonusDamagePct: 0,
      bonusFireRatePct: 0,
      baseBullets: 1,
      bonusBullets: 0,
      bonusRange: 0,
      overdriveActive: false,
      upgrades,
    });
    combat.update(1 / 30, 0, stats, upgrades, gates, encounters, boss, 2, rng);

    // 土蜘蛛分裂で子蜘蛛が発生し、提灯自爆でそばの赤鬼に大ダメージが入る
    expect(encounters.enemies.filter((e) => e.kind === 'spider').length).toBeGreaterThanOrEqual(2);
    expect(bystander.hp).toBeLessThan(150);

    // 未強化での200〜300m高難度スケーリング（100m未満より明確に耐久が高い）
    const encEarly = new EncounterSystem();
    encEarly.updateSpawning(2.5, 1, false, new SeededRandom(11), 40);
    const encMid = new EncounterSystem();
    encMid.updateSpawning(2.5, 2, false, new SeededRandom(11), 260);
    const earlyHpAvg =
      encEarly.enemies.reduce((sum, e) => sum + e.maxHp, 0) / Math.max(1, encEarly.enemies.length);
    const midHpAvg =
      encMid.enemies.reduce((sum, e) => sum + e.maxHp, 0) / Math.max(1, encMid.enemies.length);
    expect(midHpAvg).toBeGreaterThan(earlyHpAvg * 1.35);
  });
});
