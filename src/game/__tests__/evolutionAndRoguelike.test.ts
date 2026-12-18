import { describe, expect, it } from 'vitest';
import { pickRandomMutator, STAGE_MUTATORS } from '../data/mutators';
import { SeededRandom } from '../engine/Random';
import { BossSystem } from '../systems/BossSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { EncounterSystem } from '../systems/EncounterSystem';
import { GateSystem } from '../systems/GateSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';

describe('Captain Evolution, Rogue Skills & Random Events', () => {
  it('進化Tierに応じた兵士クリアランスが広がり、横幅±1.15以内を維持する', () => {
    const combat = new CombatSystem();
    combat.reset(5);

    const t0 = combat.getVisualSquad(0, 'soldier_assault', 0);
    const t3 = combat.getVisualSquad(0, 'soldier_assault', 3);
    const t6 = combat.getVisualSquad(0, 'soldier_assault', 6);
    const t11 = combat.getVisualSquad(0, 'soldier_assault', 11);

    expect(t0[0].z).toBeCloseTo(0.72, 2);
    expect(t3[0].z - t0[0].z).toBeCloseTo(0.285, 2);
    expect(t6[0].z - t0[0].z).toBeCloseTo(0.57, 2);
    expect(t11[0].z - t0[0].z).toBeCloseTo(1.045, 2);
    expect(t11.every((s) => Math.abs(s.x) <= 1.15 + 1e-6)).toBe(true);
  });

  it('4種ローグライトスキル（連鎖電撃・8連ミサイル・オービタルレーザー・分裂跳弾）が機能する', () => {
    const rng = new SeededRandom(123);
    const combat = new CombatSystem();
    const upgrades = new UpgradeSystem();
    const gates = new GateSystem();
    const encounters = new EncounterSystem();
    const boss = new BossSystem();

    upgrades.grantRogueSkill('chain_lightning');
    upgrades.grantRogueSkill('homing_missiles');
    upgrades.grantRogueSkill('orbital_laser');
    upgrades.grantRogueSkill('split_ricochet');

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

    // ターゲット密集配置
    encounters.spawnEnemy({ kind: 'tank', x: 0, z: -12, maxHp: 600, vz: 0 });
    encounters.spawnEnemy({ kind: 'robot', x: -1.8, z: -13, maxHp: 300, vz: 0 });
    encounters.spawnEnemy({ kind: 'robot', x: 1.8, z: -13, maxHp: 300, vz: 0 });
    encounters.spawnEnemy({ kind: 'robot', x: 0.9, z: -15, maxHp: 300, vz: 0 });

    let sawLightning = false;
    let sawMissiles = false;
    let sawOrbital = false;
    let sawRicochet = false;

    for (let i = 0; i < 65; i++) {
      const out = combat.update(1 / 30, 0, stats, upgrades, gates, encounters, boss, 1, rng);
      if (out.lightningArcs.length > 0) sawLightning = true;
      if (out.missilesLaunched >= 8) sawMissiles = true;
      if (out.orbitalLaserFired) sawOrbital = true;
      if (combat.bullets.some((b) => b.isSplitChild)) sawRicochet = true;
    }

    expect(sawLightning).toBe(true);
    expect(sawMissiles).toBe(true);
    expect(sawOrbital).toBe(true);
    expect(sawRicochet).toBe(true);
  });

  it('ミステリーゲート・特殊スキルゲート・黄金輸送ドローン・ステージミューテーターが機能する', () => {
    const rng = new SeededRandom(999);
    const gates = new GateSystem();
    const mys = gates.createMysteryGate(-2.35, -5, 1);
    const sk = gates.createRogueSkillGate(2.35, -5, 1, rng, 'orbital_laser');
    gates.gates.push(mys, sk);

    expect(gates.formatGateLabel(mys).main).toBe('？');
    expect(gates.formatGateLabel(sk).top).toBe('奥義鳥居');

    const mysPass = gates.advanceAndCheckPass(20, 0.5, -2.35, {
      isSolo: true,
      primaryMaxLevel: 1,
    });
    expect(mysPass).toHaveLength(1);
    expect(mysPass[0].isMystery).toBe(true);

    // 黄金ドローン：左右ジグザグしながら、撃破すると golden_drone として扱える
    const enc = new EncounterSystem();
    const gd = enc.spawnGoldenDrone(1, rng);
    expect(gd.kind).toBe('golden_drone');
    const initX = gd.x;
    for (let i = 0; i < 40; i++) {
      enc.update(0.05, 0, 1, 7.8);
    }
    expect(gd.x).not.toBe(initX);
    expect(gd.z).toBeGreaterThan(-25);

    // 序盤100m未満（tier 1）では赤鳥居が出現しない
    const earlyGates = new GateSystem();
    earlyGates.reset(0);
    for (let i = 0; i < 6; i++) {
      earlyGates.updateSpawn(80, 1, rng, undefined, 1.0, 40);
    }
    expect(earlyGates.gates.some((g) => g.visualType === 'red')).toBe(false);

    // 兵糧箱（supply_box）は接触しても安全に通過・破壊できる
    const box = enc.spawnEnemy({ kind: 'supply_box', x: 0, z: -8, maxHp: 24, vz: 8 });
    expect(box.contactDamage).toBe(0);
    expect(box.kind).toBe('supply_box');

    // ステージミューテーター：除外指定で別の変異が選ばれる
    expect(STAGE_MUTATORS.length).toBeGreaterThanOrEqual(6);
    const first = pickRandomMutator(rng);
    const second = pickRandomMutator(rng, first.id);
    expect(second.id).not.toBe(first.id);
  });
});
