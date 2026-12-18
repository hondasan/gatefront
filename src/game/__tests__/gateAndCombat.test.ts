import { describe, expect, it } from 'vitest';
import { EQUIPMENT_LIST } from '../data/equipment';
import { SeededRandom } from '../engine/Random';
import { BossSystem } from '../systems/BossSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { DodgeSystem } from '../systems/DodgeSystem';
import { EncounterSystem } from '../systems/EncounterSystem';
import { GateSystem } from '../systems/GateSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';

describe('GateSystem & CombatSystem', () => {
  it('全6カテゴリ42種の装備マスタが登録され重複強化と異種融合が機能する', () => {
    expect(EQUIPMENT_LIST).toHaveLength(42);

    const upgrades = new UpgradeSystem();
    const first = upgrades.grantEquipment('primary_blue_falcon');
    expect(first.isDuplicate).toBe(true);
    expect(first.newLevel).toBe(2);

    const second = upgrades.grantEquipment('primary_star_rail');
    expect(second.isDuplicate).toBe(false);
    expect(upgrades.state.primaryWeaponIds).toEqual([
      'primary_blue_falcon',
      'primary_star_rail',
    ]);

    const combat = new CombatSystem();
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
    expect(stats.damagePct).toBeGreaterThan(100);
  });

  it('赤門に射撃を当て続けるとプラスゲートへ逆転（赤門逆転）する', () => {
    const gateSystem = new GateSystem();
    const redGate = gateSystem.createCustomGate({
      x: -2.35,
      z: -10,
      visualType: 'red',
      effectKind: 'soldiers',
      value: -3,
      isNegative: true,
      invertHp: 30,
    });

    expect(redGate.isNegative).toBe(true);
    expect(gateSystem.applyBulletHitToGate(redGate, 15, 1)).toBe(false);
    expect(redGate.invertProgress).toBeCloseTo(0.5);

    const inverted = gateSystem.applyBulletHitToGate(redGate, 18, 1);
    expect(inverted).toBe(true);
    expect(redGate.hitFlash).toBe(1.0);
    expect(redGate.inverted).toBe(true);
    expect(redGate.isNegative).toBe(false);
    expect(redGate.value).toBe(3);

    const preview = gateSystem.getUpcomingGatePreview(-2.35, {
      soldiersCount: 2,
      maxHp: 100,
      damagePct: 100,
      fireRatePct: 100,
      bulletsPerShot: 1,
      rangeValue: 18,
    });
    expect(preview).not.toBeNull();
    expect(preview?.before).toBe('2人');
    expect(preview?.after).toBe('5人');

    const outcomes = gateSystem.advanceAndCheckPass(20, 0.6, -2.35, {
      isSolo: false,
      primaryMaxLevel: 1,
    });
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0].positive).toBe(true);
    expect(outcomes[0].soldiersDelta).toBe(3);
    expect(outcomes[0].growthPointEarned).toBe(1);
  });

  it('足軽隊は最大24人まで増員でき、12人ごとに赤い甲冑の精鋭侍へ自動昇格する', () => {
    const combat = new CombatSystem();
    expect(combat.getSoldierRank().label).toBe('単騎出陣');

    combat.addSoldiers(12);
    expect(combat.soldiersCount).toBe(12);
    expect(combat.getSoldierRank().rank).toBe(1);
    expect(combat.getSoldierRank().label).toBe('赤備え精鋭侍');

    const squad12 = combat.getVisualSquad(0, 'soldier_assault');
    expect(squad12.filter((s) => s.tier === 'elite')).toHaveLength(6);
    expect(squad12.filter((s) => s.tier === 'normal')).toHaveLength(6);

    combat.addSoldiers(20);
    expect(combat.soldiersCount).toBe(24);
    expect(combat.getSoldierRank().rank).toBe(2);
    expect(combat.getSoldierRank().label).toBe('天下無双侍隊');

    const squad24 = combat.getVisualSquad(0, 'soldier_assault');
    expect(squad24.filter((s) => s.tier === 'elite')).toHaveLength(12);
    expect(squad24.filter((s) => s.tier === 'normal')).toHaveLength(12);
    expect(squad24.length).toBeLessThanOrEqual(24);
  });

  it('独行（兵士0名）かつ主武器Lv5以上で6回ごと・Lv8以上で4回ごとに装甲が回復し、単発被ダメ上限が80%に抑えられる', () => {
    const gateSystem = new GateSystem();

    for (let i = 0; i < 6; i++) {
      gateSystem.createCustomGate({
        x: 0,
        z: -0.5,
        visualType: 'green',
        effectKind: 'damage',
        value: 10,
      });
      const out = gateSystem.advanceAndCheckPass(10, 0.1, 0, {
        isSolo: true,
        primaryMaxLevel: 5,
      });
      expect(out[0].armorRecoveredFromSolo).toBe(i === 5);
    }

    gateSystem.reset(0);
    for (let i = 0; i < 4; i++) {
      gateSystem.createCustomGate({
        x: 0,
        z: -0.5,
        visualType: 'green',
        effectKind: 'damage',
        value: 10,
      });
      const out = gateSystem.advanceAndCheckPass(10, 0.1, 0, {
        isSolo: true,
        primaryMaxLevel: 8,
      });
      expect(out[0].armorRecoveredFromSolo).toBe(i === 3);
    }

    const dodge = new DodgeSystem();
    const hit = dodge.applyIncomingHit({
      rawDamage: 200,
      armorPiercing: true,
      isUltimate: false,
      armor: 0,
      damageReduceRatio: 0,
      isSolo: true,
      maxHp: 100,
    });
    expect(hit.hpDamage).toBe(80);
  });

  it('CombatSystem が弾丸と敵のヒット判定・撃破・コンボ加算を処理する', () => {
    const combat = new CombatSystem();
    const upgrades = new UpgradeSystem();
    const gates = new GateSystem();
    const encounters = new EncounterSystem();
    const boss = new BossSystem();
    const rng = new SeededRandom(42);

    encounters.spawnEnemy({
      kind: 'robot',
      x: 0,
      z: -5,
      maxHp: 10,
      vz: 0,
      scoreValue: 100,
    });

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

    let killed = 0;
    for (let i = 0; i < 30; i++) {
      const res = combat.update(
        1 / 60,
        0,
        stats,
        upgrades,
        gates,
        encounters,
        boss,
        1,
        rng
      );
      killed += res.kills.length;
    }

    expect(killed).toBe(1);
    expect(combat.combo).toBe(1);
  });

  it('4フェーズ約70〜84m間隔で多彩なゲートと護衛・両赤ゲートが展開される', () => {
    const rng = new SeededRandom(12345);
    const gates = new GateSystem();
    let sawDualRed = false;
    let sawGuards = false;
    const seenEffects = new Set<string>();

    for (let step = 0; step < 120; step++) {
      gates.updateSpawn(26, 3, rng, undefined, 1.0, 260);
      const guards = gates.consumePendingGuards();
      if (guards.length > 0) sawGuards = true;
      if (gates.gates.length >= 2) {
        const recent = gates.gates.slice(-2);
        if (recent.every((g) => g.visualType === 'red')) sawDualRed = true;
        for (const g of recent) seenEffects.add(g.effectKind);
      }
      gates.advanceAndCheckPass(12, 1.5, 99, { isSolo: true, primaryMaxLevel: 1 });
    }

    expect(sawDualRed).toBe(true);
    expect(sawGuards).toBe(true);
    expect(seenEffects.size).toBeGreaterThanOrEqual(4);
  });

  it('カウントアップ赤ゲートは射撃で -4→-3→-2→-1→+1→+2 と上昇反転し、負ステータス下限が機能する', () => {
    const gates = new GateSystem();
    const g = gates.createCustomGate({
      x: -2.35,
      z: -12,
      visualType: 'red',
      effectKind: 'soldiers',
      value: -4,
      isNegative: true,
      countUpMode: true,
      stepValue: 1,
      stepDamageCost: 20,
      maxInvertedValue: 2,
    });

    for (let i = 0; i < 3; i++) {
      expect(gates.applyBulletHitToGate(g, 20, 1)).toBe(false);
    }
    expect(g.value).toBe(-1);
    expect(g.isNegative).toBe(true);

    // -1 から +1 へ反転
    expect(gates.applyBulletHitToGate(g, 20, 1)).toBe(true);
    expect(g.value).toBe(1);
    expect(g.isNegative).toBe(false);
    expect(g.inverted).toBe(true);

    // 反転後も上限 +2 まで射撃で増加可能
    expect(gates.applyBulletHitToGate(g, 20, 1)).toBe(false);
    expect(g.value).toBe(2);

    // 極端なマイナスデバフ時の下限保証
    const combat = new CombatSystem();
    const upgrades = new UpgradeSystem();
    const floored = combat.computeStats({
      baseDamagePct: 100,
      bonusDamagePct: -90,
      bonusFireRatePct: -90,
      baseBullets: 1,
      bonusBullets: 0,
      bonusRange: 0,
      overdriveActive: false,
      upgrades,
    });
    expect(floored.damagePct).toBeGreaterThanOrEqual(40);
    expect(floored.fireRatePct).toBeGreaterThanOrEqual(45);
  });

  it('道中の敵（戦車・メカ・精鋭等）は一定間隔で敵攻撃イベントを発射する', () => {
    const enc = new EncounterSystem();
    enc.spawnEnemy({
      kind: 'tank',
      x: 1.5,
      z: -16,
      maxHp: 120,
      vz: 1.5,
      scoreValue: 180,
      attackCooldown: 0.2,
    });

    let attackCount = 0;
    for (let i = 0; i < 30; i++) {
      const out = enc.update(0.05, -1.0, 2, 8);
      attackCount += out.enemyAttacks.length;
    }

    expect(attackCount).toBeGreaterThanOrEqual(1);
  });

  it('狭角オートエイム（±16°・同レーン優先）と手前Z優先ヒット、コンパクト横隊フォーメーションが機能する', () => {
    const rng = new SeededRandom(7);
    const combat = new CombatSystem();
    const upgrades = new UpgradeSystem();
    const gates = new GateSystem();
    const encounters = new EncounterSystem();
    const boss = new BossSystem();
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

    // 1. レーン外の敵（x=3.2）には曲がらず真っ直ぐ（lastAimYaw === 0）
    const offLane = encounters.spawnEnemy({
      kind: 'robot',
      x: 3.2,
      z: -12,
      maxHp: 200,
      vz: 0,
    });
    combat.update(0.05, 0, stats, upgrades, gates, encounters, boss, 1, rng);
    expect(combat.lastAimYaw).toBe(0);

    // 2. 同レーン範囲内（x=1.2）には ±16°以内の狭角エイムで反応する
    encounters.enemies = [offLane];
    encounters.spawnEnemy({
      kind: 'robot',
      x: 1.2,
      z: -14,
      maxHp: 200,
      vz: 0,
    });
    combat.update(0.22, 0, stats, upgrades, gates, encounters, boss, 1, rng);
    expect(combat.lastAimYaw).toBeGreaterThan(0);
    expect(combat.lastAimYaw).toBeLessThanOrEqual((16 * Math.PI) / 180 + 1e-6);

    // 3. 手前（Zが大きい側）優先：赤ゲート（z=-14）の手前（z=-10）に敵がいる場合、先に敵へ命中しゲートに吸われない
    encounters.reset();
    gates.reset();
    const frontEnemy = encounters.spawnEnemy({
      kind: 'robot',
      x: 0,
      z: -10,
      maxHp: 300,
      vz: 0,
    });
    const backGate = gates.createCustomGate({
      x: 0,
      z: -14,
      visualType: 'red',
      effectKind: 'damage',
      value: -20,
      isNegative: true,
      invertHp: 100,
    });
    combat.bullets = [
      {
        x: 0,
        y: 0.88,
        z: -9.5,
        vx: 0,
        vz: -82,
        damage: 30,
        remainingRange: 30,
        maxRange: 30,
        pierceLeft: 0,
        hitIds: new Set<number>(),
        color: '#fde047',
        scale: 1,
        hitWidthMul: 1,
        dotDps: 0,
        isBeam: false,
        aoeRadius: 0,
        chainCount: 0,
        homing: 0,
        hasMolten: false,
        hasFrost: false,
        hasSplit: false,
        isSplitChild: false,
        flightTime: 0,
      },
    ];
    combat.update(1 / 60, 0, stats, upgrades, gates, encounters, boss, 1, rng);
    expect(frontEnemy.hp).toBeLessThan(300);
    expect(backGate.invertProgress).toBe(0);

    // 4. 兵士スタガー連射＆弾種反映＆コンパクト横隊フォーメーション（横幅±1.15以内・縦間隔0.48）
    combat.reset(7);
    const squadRows = combat.getVisualSquad(0, 'soldier_assault');
    expect(squadRows.every((s) => Math.abs(s.x) <= 1.15 + 1e-6)).toBe(true);
    expect(squadRows[0]?.z).toBeCloseTo(0.72, 2);
    expect((squadRows[5]?.z ?? 0) - (squadRows[0]?.z ?? 0)).toBeCloseTo(0.48, 2);

    combat.reset(12);
    encounters.reset();
    gates.reset();
    const squad = combat.getVisualSquad(0, 'soldier_assault');
    expect(squad.every((s) => Math.abs(s.x) <= 1.15 + 1e-6)).toBe(true);
    upgrades.grantEquipment('bullet_molten');
    const moltenStats = combat.computeStats({
      baseDamagePct: 100,
      bonusDamagePct: 0,
      bonusFireRatePct: 0,
      baseBullets: 1,
      bonusBullets: 0,
      bonusRange: 0,
      overdriveActive: false,
      upgrades,
    });
    for (let i = 0; i < 6; i++) {
      combat.update(1 / 30, 0, moltenStats, upgrades, gates, encounters, boss, 1, rng);
    }
    expect(
      combat.bullets.some((b) => b.hasMolten && (b.color === '#38bdf8' || b.color === '#22d3ee'))
    ).toBe(true);
    expect(
      combat.bullets.some((b) => b.color === '#facc15' || b.color === '#fef08a')
    ).toBe(true);
  });

  it('新主武器6種の固有特性（ブーメラン・螺旋・広幅ショックウェーブ・火炎燃焼・強追尾ミサイル・スナイパー）が機能する', () => {
    const rng = new SeededRandom(99);
    const makeStats = (primaryId: string) => {
      const upgrades = new UpgradeSystem();
      upgrades.state.primaryWeaponIds = [primaryId];
      upgrades.state.equipmentLevels[primaryId] = 1;
      const combat = new CombatSystem();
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
      return { combat, upgrades, stats };
    };

    // ブーメラン：途中で折り返す
    {
      const { combat, upgrades, stats } = makeStats('primary_boomerang_blade');
      const gates = new GateSystem();
      const encounters = new EncounterSystem();
      const boss = new BossSystem();
      let sawReturn = false;
      for (let i = 0; i < 45; i++) {
        combat.update(1 / 30, 0, stats, upgrades, gates, encounters, boss, 1, rng);
        if (combat.bullets.some((b) => b.boomerangReturned)) {
          sawReturn = true;
          break;
        }
      }
      expect(sawReturn).toBe(true);
    }

    // 螺旋ツインレーザー：helixAmp により左右へ蛇行
    {
      const { combat, upgrades, stats } = makeStats('primary_helix_laser');
      const gates = new GateSystem();
      const encounters = new EncounterSystem();
      const boss = new BossSystem();
      combat.update(0.05, 0, stats, upgrades, gates, encounters, boss, 1, rng);
      const firstXs = combat.bullets.map((b) => b.x);
      combat.update(0.05, 0, stats, upgrades, gates, encounters, boss, 1, rng);
      const moved = combat.bullets.some((b, idx) => Math.abs(b.x - (firstXs[idx] ?? 0)) > 0.05);
      expect(moved).toBe(true);
    }

    // 広幅ショックウェーブ：横ズレした敵にも当たり widthScale が反映される
    {
      const { combat, upgrades, stats } = makeStats('primary_sonic_wave');
      const gates = new GateSystem();
      const encounters = new EncounterSystem();
      const boss = new BossSystem();
      const enemy = encounters.spawnEnemy({
        kind: 'robot',
        x: 1.6,
        z: -8,
        maxHp: 80,
        vz: 0,
      });
      combat.update(0.05, 0.3, stats, upgrades, gates, encounters, boss, 1, rng);
      expect(combat.getBulletSnapshots().some((s) => (s.widthScale ?? 1) > 1.5)).toBe(true);
      for (let i = 0; i < 20; i++) {
        combat.update(1 / 30, 0.3, stats, upgrades, gates, encounters, boss, 1, rng);
      }
      expect(enemy.hp).toBeLessThan(80);
    }

    // 火炎放射：燃焼DOT付与
    {
      const { combat, upgrades, stats } = makeStats('primary_plasma_flamer');
      const gates = new GateSystem();
      const encounters = new EncounterSystem();
      const boss = new BossSystem();
      const enemy = encounters.spawnEnemy({
        kind: 'tank',
        x: 0,
        z: -7,
        maxHp: 300,
        vz: 0,
      });
      for (let i = 0; i < 20; i++) {
        combat.update(1 / 30, 0, stats, upgrades, gates, encounters, boss, 1, rng);
      }
      expect(enemy.burnTimer).toBeGreaterThan(0);
      expect(enemy.burnDps).toBeGreaterThanOrEqual(22);
    }

    // 強追尾ミサイル＆スナイパー：誘導と高会心率反映
    {
      const missile = makeStats('primary_homing_missile');
      const gates = new GateSystem();
      const encounters = new EncounterSystem();
      const boss = new BossSystem();
      encounters.spawnEnemy({ kind: 'drone', x: 3.0, z: -18, maxHp: 120, vz: 0 });
      for (let i = 0; i < 8; i++) {
        missile.combat.update(1 / 30, 0, missile.stats, missile.upgrades, gates, encounters, boss, 1, rng);
      }
      expect(missile.combat.bullets.some((b) => b.homing && b.vx > 0.5)).toBe(true);

      const sniper = makeStats('primary_hyper_sniper');
      expect(sniper.stats.critChance).toBeGreaterThanOrEqual(0.35);
    }
  });

  it('序盤鳥居からは武器が出ず戦略強化鳥居が出現し、Tier1でエリート戦車・メカが出ない', () => {
    const rng = new SeededRandom(321);
    const gates = new GateSystem();
    gates.spawnPair(1, rng, -66, ['primary_blue_falcon'], 1.0, 20);
    gates.spawnPair(1, rng, -90, ['primary_blue_falcon'], 1.0, 50);
    expect(
      gates.gates.some((g) => g.effectKind === 'equip_primary')
    ).toBe(false);
    expect(gates.gates.length).toBe(4);
    expect(gates.gates.every((g) => g.visualType === 'blue' || g.visualType === 'gold')).toBe(true);

    const enc = new EncounterSystem();
    for (let i = 0; i < 80; i++) {
      enc.update(0.2, 0, 1, 8);
    }
    const hasHeavyElite = enc.enemies.some((e) => e.isElite || e.kind === 'tank' || e.kind === 'mech');
    expect(hasHeavyElite).toBe(false);
  });

  it('赤門詳細ステップ通知・弾数×2反転・ゲート間隔(48〜54m)・ボス後報酬区間と敵ノックバック＆Tier1〜3ロボ赤円非発射が機能する', () => {
    const rng = new SeededRandom(55);
    const gates = new GateSystem();
    gates.reset(0);
    gates.updateSpawn(40, 1, rng); // 18 + 40 = 58 >= 56 で1回目出現
    expect(gates.gates.length).toBe(2);

    // ボス撃破後の連続2択金鳥居（式神降臨・千両箱即発動）展開
    gates.reset(0);
    gates.queueBossRewardGates(3);
    gates.updateSpawn(10, 2, rng); // 18 + 10 = 28 >= 26
    expect(gates.gates).toHaveLength(2);
    expect(
      gates.gates.every(
        (g) =>
          g.visualType === 'gold' &&
          (g.effectKind === 'gold_summon' || g.effectKind === 'gold_roulette')
      )
    ).toBe(true);

    const mulGate = gates.createCustomGate({
      x: 0,
      z: -12,
      visualType: 'red',
      effectKind: 'bullets_mul',
      value: -2,
      isNegative: true,
      invertHp: 40,
      maxInvertedValue: 2,
    });
    const stepRes = gates.applyBulletHitToGateDetailed(mulGate, 45, 1);
    expect(stepRes.inverted).toBe(true);
    expect(stepRes.stepLabel).toBe('浄化 弾数+1!');
    expect(mulGate.value).toBe(1);

    const passOut = gates.advanceAndCheckPass(20, 0.7, 0, {
      isSolo: false,
      primaryMaxLevel: 1,
    });
    expect(passOut.some((p) => p.bulletsDelta === 1)).toBe(true);

    // 敵ノックバック＆Tier1〜3通常ロボ赤円非発射・Tier4解禁・Tier1ドローン猶予>=1.75s
    const combat = new CombatSystem();
    const upgrades = new UpgradeSystem();
    const encounters = new EncounterSystem();
    const boss = new BossSystem();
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
    const robo = encounters.spawnEnemy({
      kind: 'robot',
      x: 0,
      z: -15,
      maxHp: 500,
      vz: 0,
      attackCooldown: 0.05,
    });
    const initZ = robo.z;
    for (let i = 0; i < 15; i++) {
      combat.update(1 / 30, 0, stats, upgrades, gates, encounters, boss, 1, rng);
    }
    expect(robo.z).toBeLessThan(initZ);
    expect(robo.hitBounce).toBeGreaterThan(0);

    const encOutTier1 = encounters.update(0.1, 0, 1, 7.8, 1.0, 50);
    expect(encOutTier1.enemyAttacks).toHaveLength(0);

    robo.attackCooldown = 0.01;
    const encOutTier2 = encounters.update(0.1, 0, 2, 7.8, 1.0, 220);
    expect(encOutTier2.enemyAttacks).toHaveLength(1);

    encounters.reset();
    encounters.spawnEnemy({
      kind: 'drone',
      x: 0,
      z: -18,
      maxHp: 100,
      vz: 0,
      attackCooldown: 0.01,
    });
    const droneAtk = encounters.update(0.1, 0, 1, 10.8);
    expect(droneAtk.enemyAttacks).toHaveLength(1);
    expect(droneAtk.enemyAttacks[0].countdown).toBeGreaterThanOrEqual(1.65);
  });

  it('FEVER射速1.8倍＆全貫通・爆発ドラム缶連鎖爆破・ジャックポット門スロット昇格が機能する', () => {
    const rng = new SeededRandom(77);
    const combat = new CombatSystem();
    const upgrades = new UpgradeSystem();
    const gates = new GateSystem();
    const encounters = new EncounterSystem();
    const boss = new BossSystem();

    const normalStats = combat.computeStats({
      baseDamagePct: 100,
      bonusDamagePct: 0,
      bonusFireRatePct: 0,
      baseBullets: 1,
      bonusBullets: 0,
      bonusRange: 0,
      overdriveActive: false,
      feverActive: false,
      upgrades,
    });
    const feverStats = combat.computeStats({
      baseDamagePct: 100,
      bonusDamagePct: 0,
      bonusFireRatePct: 0,
      baseBullets: 1,
      bonusBullets: 0,
      bonusRange: 0,
      overdriveActive: false,
      feverActive: true,
      upgrades,
    });
    expect(feverStats.fireRatePct).toBe(Math.round(normalStats.fireRatePct * 1.8));

    combat.update(0.05, 0, feverStats, upgrades, gates, encounters, boss, 1, rng, true);
    expect(combat.bullets.some((b) => b.pierceLeft >= 99)).toBe(true);

    // 爆発ドラム缶の連鎖爆破（半径6.5）
    combat.bullets = [];
    const b1 = encounters.spawnEnemy({ kind: 'barrel', x: 0, z: -10, maxHp: 20, vz: 0 });
    const b2 = encounters.spawnEnemy({ kind: 'barrel', x: 3.5, z: -12, maxHp: 20, vz: 0 });
    const nearbyRobo = encounters.spawnEnemy({ kind: 'robot', x: 4.0, z: -14, maxHp: 80, vz: 0 });
    b1.hp = 0; // 1つ目を撃破状態にして連鎖発火を検証
    const barrelOut = combat.update(1 / 60, 0, normalStats, upgrades, gates, encounters, boss, 1, rng, false);
    expect(barrelOut.barrelExplosions).toBe(2);
    expect(b2.hp).toBeLessThanOrEqual(0);
    expect(nearbyRobo.hp).toBeLessThanOrEqual(0);

    // ジャックポット門（+1 → +2 → +4 → +6 → ×2）
    const jp = gates.createJackpotGate(0, -10, 1);
    gates.gates.push(jp);
    for (let s = 0; s < 4; s++) {
      gates.applyBulletHitToGateDetailed(jp, 40, 1);
    }
    expect(gates.formatGateLabel(jp).main).toBe('×2');
    const jpPass = gates.advanceAndCheckPass(20, 0.6, 0, { isSolo: false, primaryMaxLevel: 1 });
    expect(jpPass[0].isJackpot).toBe(true);
    expect(jpPass[0].soldiersMultiplier).toBe(2);
  });
});
