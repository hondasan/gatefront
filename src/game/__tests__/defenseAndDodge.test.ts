import { describe, expect, it } from 'vitest';
import { DefenseLaneSystem } from '../systems/DefenseLaneSystem';
import { DodgeSystem } from '../systems/DodgeSystem';

describe('DefenseLaneSystem & DodgeSystem', () => {
  it('通常敵+1・エリート+3で圧力が上昇し、10到達で4.5秒危機→1秒滞在で解囲できる', () => {
    const def = new DefenseLaneSystem(0, 0);
    for (let i = 0; i < 7; i++) {
      expect(def.addLeakPressure('left', false)).toBe(false);
    }
    expect(def.left.pressure).toBe(7);

    const triggered = def.addLeakPressure('left', true);
    expect(triggered).toBe(true);
    expect(def.left.crisisActive).toBe(true);
    expect(def.left.crisisTimer).toBeCloseTo(4.5);

    const res = def.update(1.05, -2.0);
    expect(res.relievedSides).toContain('left');
    expect(def.left.crisisActive).toBe(false);
    expect(def.left.pressure).toBe(0);
  });

  it('危機中に小兵3体またはエリート1体撃破でも解囲でき、放置すると失守→1.8秒後反撃になる', () => {
    const def = new DefenseLaneSystem(10, 10);
    expect(def.recordEnemyKill('left', false)).toBe(false);
    expect(def.recordEnemyKill('left', false)).toBe(false);
    expect(def.recordEnemyKill('left', false)).toBe(true);
    expect(def.left.crisisActive).toBe(false);

    // 右路を放置して失守させる
    const misstepRes = def.update(4.6, -2.0);
    expect(misstepRes.misstepTriggeredSides).toContain('right');
    expect(def.right.misstepTimer).toBeCloseTo(1.8);

    const impactRes = def.update(1.85, -2.0);
    expect(impactRes.counterAttackImpactSides).toContain('right');
  });

  it('残り0.48秒以内の赤エリア脱出で限界回避が成立し、3連続成功で超頻が発動する', () => {
    const dodge = new DodgeSystem();
    const baseOpts = {
      dodgeGraceBonus: 0,
      overdriveDurationBonus: 0,
      armor: 1,
      damageReduceRatio: 0,
      isSolo: false,
      maxHp: 100,
    };

    for (let i = 0; i < 3; i++) {
      dodge.spawnRectHazard({
        x: 0,
        z: 0,
        width: 3,
        length: 6,
        damage: 25,
        countdown: 0.7,
      });
      // エリア内に留まる
      dodge.update(0.35, 0, baseOpts);
      // 残り 0.35秒（<= 0.48秒）でエリア外へ脱出
      const out = dodge.update(0.05, 3.5, baseOpts);
      expect(out.justDodges).toBe(1);
      if (i === 2) {
        expect(out.overdriveTriggered).toBe(true);
        expect(dodge.overdriveTimer).toBeGreaterThan(5);
      }
      // 残り時間消化
      dodge.update(0.4, 3.5, baseOpts);
    }
  });

  it('破甲重撃は装甲で完全無効化できず軽減のみ、連続被弾ペナルティと第15段必殺技の即死貫通が機能する', () => {
    const dodge = new DodgeSystem();

    // 通常攻撃は装甲1で完全無効化
    const normal = dodge.applyIncomingHit({
      rawDamage: 30,
      armorPiercing: false,
      isUltimate: false,
      armor: 1,
      damageReduceRatio: 0,
      isSolo: false,
      maxHp: 100,
    });
    expect(normal.hpDamage).toBe(0);
    expect(normal.armorConsumed).toBe(1);

    // 破甲重撃は装甲があってもHPダメージを通す
    const piercing = dodge.applyIncomingHit({
      rawDamage: 30,
      armorPiercing: true,
      isUltimate: false,
      armor: 1,
      damageReduceRatio: 0,
      isSolo: false,
      maxHp: 100,
    });
    expect(piercing.hpDamage).toBeGreaterThan(0);
    expect(piercing.armorConsumed).toBe(1);

    // 連続被弾するとダメージが増加する
    const repeatHit = dodge.applyIncomingHit({
      rawDamage: 30,
      armorPiercing: true,
      isUltimate: false,
      armor: 1,
      damageReduceRatio: 0,
      isSolo: false,
      maxHp: 100,
    });
    expect(repeatHit.hpDamage).toBeGreaterThan(piercing.hpDamage);

    // 必殺技は装甲・独行上限いずれも無視して即死級ダメージ
    const ult = dodge.applyIncomingHit({
      rawDamage: 9999,
      armorPiercing: true,
      isUltimate: true,
      armor: 7,
      damageReduceRatio: 0.65,
      isSolo: true,
      maxHp: 120,
    });
    expect(ult.hpDamage).toBeGreaterThanOrEqual(240);
  });

  it('Tier1〜2では連続被弾ペナルティが0.10/stack（最大2スタック）に緩和される', () => {
    const dodgeEarly = new DodgeSystem();
    const dodgeLate = new DodgeSystem();

    for (let i = 0; i < 4; i++) {
      dodgeEarly.applyIncomingHit({
        rawDamage: 50,
        armorPiercing: true,
        isUltimate: false,
        armor: 0,
        damageReduceRatio: 0,
        isSolo: false,
        maxHp: 200,
        tier: 1,
      });
      dodgeLate.applyIncomingHit({
        rawDamage: 50,
        armorPiercing: true,
        isUltimate: false,
        armor: 0,
        damageReduceRatio: 0,
        isSolo: false,
        maxHp: 200,
        tier: 4,
      });
    }

    const earlyHit = dodgeEarly.applyIncomingHit({
      rawDamage: 50,
      armorPiercing: true,
      isUltimate: false,
      armor: 0,
      damageReduceRatio: 0,
      isSolo: false,
      maxHp: 200,
      tier: 1,
    });
    const lateHit = dodgeLate.applyIncomingHit({
      rawDamage: 50,
      armorPiercing: true,
      isUltimate: false,
      armor: 0,
      damageReduceRatio: 0,
      isSolo: false,
      maxHp: 200,
      tier: 4,
    });

    expect(earlyHit.hpDamage).toBe(60); // 50 * (1 + 2 * 0.10)
    expect(lateHit.hpDamage).toBe(94); // Math.round(50 * (1 + 4 * 0.22))
  });

  it('中央放置（playerX=0）では左右どちらの危機も自動解除されず、赤帯には緑安全レーンと着弾イベントが連動する', () => {
    const def = new DefenseLaneSystem(10, 10);
    // 中央放置で 4.6 秒経過 → 左も右も自動解除されず失守する
    const misstep = def.update(4.6, 0);
    expect(misstep.relievedSides).toHaveLength(0);
    expect(misstep.misstepTriggeredSides).toContain('left');
    expect(misstep.misstepTriggeredSides).toContain('right');

    const dodge = new DodgeSystem();
    dodge.spawnRectHazard({
      x: -2.35,
      z: 0,
      width: 4.4,
      length: 12,
      damage: 25,
      countdown: 1.5,
    });
    // 反対側に safe_lane が同時生成されている
    expect(dodge.hazards.some((h) => h.kind === 'safe_lane' && h.x > 0)).toBe(true);

    const opts = {
      dodgeGraceBonus: 0,
      overdriveDurationBonus: 0,
      armor: 0,
      damageReduceRatio: 0,
      isSolo: false,
      maxHp: 100,
    };
    // 一度危険エリアに入り、余裕を持ってすぐ右安全レーンへ回避
    dodge.update(0.2, -2.0, opts);
    dodge.update(0.2, 2.4, opts);
    const impactRes = dodge.update(1.2, 2.4, opts);
    expect(impactRes.wasHit).toBe(false);
    expect(impactRes.normalDodges).toBe(1);
    expect(impactRes.impacts.length).toBeGreaterThanOrEqual(1);

    // 右レーン赤帯の右端（playerX=3.2）にいても、安全レーン側（左=-1）を案内すること
    dodge.spawnRectHazard({
      x: 2.35,
      z: 0,
      width: 4.4,
      length: 12,
      damage: 25,
      countdown: 1.5,
    });
    const rightRect = dodge.hazards.find((h) => h.kind === 'red_rect' && h.x > 0)!;
    expect(dodge.getEscapeDirection(3.2, rightRect)).toBe(-1);

    // 6分割safe_laneが複数ある場合は最も近いsafe_laneの中心Xへ誘導する
    const multiDodge = new DodgeSystem();
    multiDodge.spawnSafeLane({ x: -2.325, width: 1.48, length: 14, countdown: 1.5 }); // lane 1
    multiDodge.spawnSafeLane({ x: 3.875, width: 1.48, length: 14, countdown: 1.5 }); // lane 5
    multiDodge.spawnRectHazard({
      x: 0.775,
      width: 1.48,
      length: 14,
      damage: 25,
      countdown: 1.5,
      withSafeLane: false,
    });
    const midRed = multiDodge.hazards.find((h) => h.kind === 'red_rect')!;
    expect(multiDodge.getEscapeDirection(-0.5, midRed)).toBe(-1); // lane1(-2.325)が近い
    expect(multiDodge.getEscapeDirection(1.2, midRed)).toBe(1); // lane5(3.875)が近い
  });
});
