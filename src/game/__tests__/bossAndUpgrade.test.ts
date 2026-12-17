import { describe, expect, it } from 'vitest';
import { SYNERGY_LIST } from '../data/synergies';
import { SeededRandom } from '../engine/Random';
import { BossSystem } from '../systems/BossSystem';
import { DodgeSystem } from '../systems/DodgeSystem';
import { EncounterSystem } from '../systems/EncounterSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';

describe('BossSystem & UpgradeSystem', () => {
  it('第1ボス アイアンクロー要塞の左右コアを破壊するとシールド崩壊になり本体撃破で宝箱が出現する', () => {
    const bossSys = new BossSystem();
    const dodge = new DodgeSystem();
    const encounters = new EncounterSystem();
    const rng = new SeededRandom(123);

    const boss = bossSys.spawnBoss(0, 1);
    expect(boss.def.id).toBe('giant_claw');
    expect(boss.parts).toHaveLength(2);

    // 左コア破壊
    const partRes = bossSys.applyDamage(boss.x - 2.55, boss.parts[0].maxHp + 50, false);
    expect(partRes.partBroken).toBe('左結界盾コア');
    expect(partRes.shieldsRemaining).toBe(1);
    expect(boss.brokenTimer).toBeGreaterThan(0);

    // 右コアも破壊して本体を撃破 → 0.65秒オーバーキル連爆開始
    bossSys.applyDamage(boss.x + 2.55, boss.parts[1].maxHp + 50, false);
    bossSys.applyDamage(boss.x, boss.maxHp * 2, false);
    const startOut = bossSys.update(0.05, 0, dodge, encounters, rng);
    expect(startOut.deathStarted).toBe(true);
    expect(startOut.defeated).toBe(false);
    expect(startOut.deathExplosions.length).toBeGreaterThanOrEqual(1);

    let totalExplosions = startOut.deathExplosions.length;
    let finalOut = startOut;
    for (let i = 0; i < 10; i++) {
      finalOut = bossSys.update(0.08, 0, dodge, encounters, rng);
      totalExplosions += finalOut.deathExplosions.length;
      if (finalOut.defeated) break;
    }
    expect(totalExplosions).toBeGreaterThanOrEqual(4);
    expect(finalOut.defeated).toBe(true);
    expect(encounters.nodes.some((n) => n.kind === 'chest')).toBe(true);
  });

  it('ボス戦中にゴールド弱点・attackCharge・HP50%以下ファントム分身・コア85%カット＆崩壊後1.6倍が機能する', () => {
    const bossSys = new BossSystem();
    const dodge = new DodgeSystem();
    const encounters = new EncounterSystem();
    const rng = new SeededRandom(55);

    const boss = bossSys.spawnBoss(0, 1);
    expect(boss.maxHp).toBe(16500);
    expect(boss.parts[0].maxHp).toBe(3800);

    // コア生存中は本体ダメージ85%カット（0.15倍）
    const hpBefore = boss.hp;
    bossSys.applyDamage(boss.x, 1000, false);
    expect(hpBefore - boss.hp).toBeCloseTo(150);

    // 両コア破壊後は本体ダメージ1.6倍
    bossSys.applyDamage(boss.x - 2.55, boss.parts[0].maxHp + 50, false);
    bossSys.applyDamage(boss.x + 2.55, boss.parts[1].maxHp + 50, false);
    const hpAfterBreak = boss.hp;
    bossSys.applyDamage(boss.x, 1000, true);
    expect(hpAfterBreak - boss.hp).toBeCloseTo(1600);

    // ゴールド弱点・attackCharge・HP50%以下ファントム分身
    boss.z = -20;
    boss.attackTimer = 0.35;
    boss.weakPointCooldown = 0.05;
    bossSys.applyDamage(boss.x, boss.maxHp * 0.25, false);

    bossSys.update(0.1, 0, dodge, encounters, rng);
    const snap = bossSys.getSnapshot();
    expect(snap).not.toBeNull();
    expect(snap?.attackCharge).toBeGreaterThan(0.5);
    expect(snap?.weakPoint).not.toBeNull();
    expect(encounters.enemies.some((e) => e.kind === 'shadow')).toBe(true);
  });

  it('第15段以降のボス戦では3.35秒予告の必殺技が発生する', () => {
    const bossSys = new BossSystem();
    const dodge = new DodgeSystem();
    const encounters = new EncounterSystem();
    const rng = new SeededRandom(77);

    const boss = bossSys.spawnBoss(2, 15);
    boss.ultimateCooldown = 0.05;
    bossSys.update(0.1, 0, dodge, encounters, rng);

    const ult = dodge.hazards.find((h) => h.isUltimate);
    expect(ult).toBeDefined();
    expect(ult?.countdown).toBeCloseTo(3.35);
  });

  it('全15ペアの自動連携が2系統Lv2到達で発動し、自主進化・王牌チップのカード条件が機能する', () => {
    expect(SYNERGY_LIST).toHaveLength(15);

    const upgrades = new UpgradeSystem();
    upgrades.grantEquipment('primary_blue_falcon'); // primary Lv2
    const res = upgrades.grantEquipment('bullet_molten'); // bullet Lv1
    expect(res.newlyActivatedSynergies).toHaveLength(0);

    const res2 = upgrades.grantEquipment('bullet_molten'); // bullet Lv2 -> 連携発動
    expect(res2.newlyActivatedSynergies.some((s) => s.id === 'syn_primary_bullet')).toBe(true);

    // 成長点11点 + 第3宝箱 + 600万点でのカード抽選
    upgrades.grantGrowthPoints(11);
    upgrades.state.chestCount = 2;
    const rng = new SeededRandom(99);
    const cards = upgrades.drawChestChoices(rng, 6_500_000);
    expect(cards).toHaveLength(3);
    expect(cards.some((c) => c.category === 'evolution' || c.category === 'ace')).toBe(true);
  });

  it('ボス被弾フラッシュのクールダウン(0.18s)と武器Lv5/10/15覚醒が機能する', () => {
    const bossSys = new BossSystem();
    const dodge = new DodgeSystem();
    const encounters = new EncounterSystem();
    const rng = new SeededRandom(11);
    const boss = bossSys.spawnBoss(0, 1);

    bossSys.applyDamage(boss.x, 10, false);
    expect(boss.hitFlash).toBe(1.0);
    // 0.06秒後にはフラッシュが消え、クールダウン中の再被弾では光らない
    bossSys.update(0.06, 0, dodge, encounters, rng);
    expect(boss.hitFlash).toBe(0);
    bossSys.applyDamage(boss.x, 10, false);
    expect(boss.hitFlash).toBe(0);
    // 0.15秒経過後（合計0.21s > 0.18s）は再発光可能
    bossSys.update(0.15, 0, dodge, encounters, rng);
    bossSys.applyDamage(boss.x, 10, false);
    expect(boss.hitFlash).toBe(1.0);

    // 武器Lv5/10/15覚醒
    const upgrades = new UpgradeSystem();
    let awakeAt5 = 0;
    let awakeAt10 = 0;
    let awakeAt15 = 0;
    for (let lv = 2; lv <= 15; lv++) {
      const r = upgrades.grantEquipment('primary_blue_falcon');
      if (lv === 5) awakeAt5 = r.awakeningTier;
      if (lv === 10) awakeAt10 = r.awakeningTier;
      if (lv === 15) awakeAt15 = r.awakeningTier;
    }
    expect(awakeAt5).toBe(1);
    expect(awakeAt10).toBe(2);
    expect(awakeAt15).toBe(3);
    expect(upgrades.getWeaponAwakeningTier('primary_blue_falcon')).toBe(3);
  });

  it('ボス戦の6分割タクティカルレーン4パターン（絞り込み・2拍交互+黄破線・封鎖・HP50%以下ウェーブ）が動作する', () => {
    const bossSys = new BossSystem();
    const dodge = new DodgeSystem();
    const encounters = new EncounterSystem();
    const rng = new SeededRandom(101);

    const boss = bossSys.spawnBoss(0, 3);
    boss.z = -20;

    // パターン0: 安全スロット絞り込み（width=1.48の赤帯4〜5本 + safe_lane 1〜2本）
    boss.attackTimer = 0.02;
    bossSys.update(0.05, 0, dodge, encounters, rng);
    const p0Reds = dodge.hazards.filter((h) => h.kind === 'red_rect');
    const p0Safes = dodge.hazards.filter((h) => h.kind === 'safe_lane');
    expect(p0Reds.length).toBeGreaterThanOrEqual(4);
    expect(p0Reds[0].width).toBeCloseTo(1.48);
    expect(p0Safes.length).toBeGreaterThanOrEqual(1);

    // パターン1: 交互レーン2拍コンボ（1拍目: 偶数赤 + 奇数緑&黄破線 → 2拍目: 奇数赤）
    dodge.hazards = [];
    boss.attackTimer = 0.02;
    bossSys.update(0.05, 0, dodge, encounters, rng);
    expect(dodge.hazards.filter((h) => h.kind === 'red_rect')).toHaveLength(3);
    expect(dodge.hazards.filter((h) => h.kind === 'safe_lane')).toHaveLength(3);
    expect(dodge.hazards.filter((h) => h.kind === 'premonition_line')).toHaveLength(3);
    expect(boss.pendingSecondBeat).not.toBeNull();

    // 2拍目発火
    dodge.hazards = [];
    bossSys.update(1.55, 0, dodge, encounters, rng);
    expect(boss.pendingSecondBeat).toBeNull();
    const beat2Reds = dodge.hazards.filter((h) => h.kind === 'red_rect');
    expect(beat2Reds).toHaveLength(3);
    expect(beat2Reds[0].x).toBeGreaterThan(-3.0);

    // パターン2: 中央／両端封鎖
    dodge.hazards = [];
    boss.attackTimer = 0.02;
    bossSys.update(0.05, 0, dodge, encounters, rng);
    expect(dodge.hazards.filter((h) => h.kind === 'red_rect')).toHaveLength(4);
    expect(dodge.hazards.filter((h) => h.kind === 'safe_lane')).toHaveLength(2);

    // パターン3: HP50%以下で時間差ウェーブ掃射が解禁
    dodge.hazards = [];
    boss.hp = boss.maxHp * 0.4;
    boss.attackTimer = 0.02;
    bossSys.update(0.05, 0, dodge, encounters, rng);
    expect(dodge.hazards.filter((h) => h.kind === 'red_rect')).toHaveLength(1);
    expect(boss.pendingWaveStrikes).toHaveLength(4);
    bossSys.update(0.95, 0, dodge, encounters, rng);
    expect(boss.pendingWaveStrikes).toHaveLength(0);
    expect(dodge.hazards.filter((h) => h.kind === 'red_rect').length).toBeGreaterThanOrEqual(4);
  });
});
