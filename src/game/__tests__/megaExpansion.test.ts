import { describe, expect, it } from 'vitest';
import { BOSS_ORDER, getBossForEncounter } from '../data/bosses';
import { RELICS } from '../data/relics';
import { SENGOKU_WEAPONS } from '../data/sengokuWeapons';
import { getStageForDistance, STAGES } from '../data/stages';
import type { SengokuWeaponId } from '../data/types';
import { GameEngine } from '../engine/GameEngine';
import { SeededRandom } from '../engine/Random';
import { BossSystem } from '../systems/BossSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { DodgeSystem } from '../systems/DodgeSystem';
import { EncounterSystem } from '../systems/EncounterSystem';
import { GateSystem } from '../systems/GateSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';
import { createInitialSaveData, sanitizeSaveData } from '../../store/persistence';
import { gameStore } from '../../store/useGameStore';

describe('大型拡張：12段階進化・未開放宝箱・16武器＆秘宝合体・多彩敵攻撃・6ステージ＆ヒット感', () => {
  it('全12段階進化（Tier 0〜11）が序盤でカンストせず、距離・強化・ボス撃破で段階的に上昇する', () => {
    const engine = new GameEngine();
    engine.startNewRun();
    // 開始直後は Tier 0
    const startInfo = (engine as unknown as {
      getCaptainEvolutionInfo(): { tier: number; title: string; progress: number };
    }).getCaptainEvolutionInfo();
    expect(startInfo.tier).toBe(0);
    expect(startInfo.title).toBe('若武者');

    // 中盤相当
    const engPriv = engine as unknown as {
      distance: number;
      bossKills: number;
      combatSystem: CombatSystem;
      getCaptainEvolutionInfo(): { tier: number; title: string; progress: number };
    };
    engPriv.distance = 900;
    engPriv.bossKills = 1;
    engPriv.combatSystem.equipOrUpgradeSengokuWeapon('weapon_odachi');
    engPriv.combatSystem.equipOrUpgradeRelic('relic_magatama');
    const midInfo = engPriv.getCaptainEvolutionInfo();
    expect(midInfo.tier).toBeGreaterThanOrEqual(2);
    expect(midInfo.tier).toBeLessThan(11);

    // エンドレス終盤で最終 Tier 11 蒼天武神へ到達
    engPriv.distance = 4600;
    engPriv.bossKills = 8;
    for (let i = 0; i < 15; i++) {
      engPriv.combatSystem.equipOrUpgradeSengokuWeapon('weapon_odachi');
      engPriv.combatSystem.equipOrUpgradeRelic('relic_magatama');
    }
    const maxInfo = engPriv.getCaptainEvolutionInfo();
    expect(maxInfo.tier).toBe(11);
    expect(maxInfo.title).toBe('蒼天武神');
    engine.returnToTitle();
  });

  it('未開放武器しか本陣になくても宝箱から全16武器＋秘宝8種が出現し、Lv5×対応秘宝で超奥義合体進化する', () => {
    expect(RELICS).toHaveLength(8);
    expect(SENGOKU_WEAPONS).toHaveLength(16);

    const engine = new GameEngine();
    engine.startNewRun();
    const combatSys = (engine as unknown as { combatSystem: CombatSystem }).combatSystem;
    // 初期武器をLv5まで上げ、対応秘宝 relic_magatama を持たせた状態で宝箱を開くと超奥義進化が最優先抽選される
    for (let i = 0; i < 4; i++) {
      combatSys.equipOrUpgradeSengokuWeapon('weapon_katana_soyo');
    }
    combatSys.equipOrUpgradeRelic('relic_magatama');
    engine.openSenryobakoRoulette(5);

    const session = gameStore.getSnapshot().rouletteSession;
    expect(session).not.toBeNull();
    expect(session?.tier).toBe(5);
    expect(session?.fullHeal).toBe(true);
    // 超奥義合体進化と、未開放だった別武器または秘宝が含まれ、小判だけにはならない
    expect(session?.rewards.some((r) => r.kind === 'weapon_awaken')).toBe(true);
    expect(
      session?.rewards.some(
        (r) => r.kind === 'weapon_new' || r.kind === 'relic_new' || r.kind === 'relic_level'
      )
    ).toBe(true);
    expect(session?.rewards.every((r) => r.kind === 'koban_bonus')).toBe(false);

    engine.completeRouletteSession();
    expect(combatSys.equippedWeapons[0].awakened).toBe(true);
    engine.returnToTitle();
  });

  it('新武器6種（大太刀・焙烙玉・鉄扇・呪詛笛・火車輪・神楽鈴）＋秘宝パッシブ＋武器蔵+15%＋ヒット感(ヒット音/ダメージ数値/重撃フラグ)が機能する', () => {
    const combat = new CombatSystem();
    const upgrades = new UpgradeSystem();
    const gates = new GateSystem();
    const encounters = new EncounterSystem();
    const boss = new BossSystem();
    const rng = new SeededRandom(2026);

    combat.reset(0, 'weapon_odachi', ['weapon_odachi']);
    const newIds: SengokuWeaponId[] = [
      'weapon_horokudama',
      'weapon_tessen',
      'weapon_curse_flute',
      'weapon_kasha_wheel',
      'weapon_kagura_bell',
    ];
    for (const id of newIds) {
      combat.equipOrUpgradeSengokuWeapon(id);
    }
    combat.equipOrUpgradeRelic('relic_magatama');
    combat.equipOrUpgradeRelic('relic_gunpowder_scroll');

    expect(combat.equippedWeapons).toHaveLength(6);
    expect(combat.equippedRelics).toHaveLength(2);

    const tank = encounters.spawnEnemy({
      kind: 'boar_oni',
      x: 0,
      z: -12,
      maxHp: 6000,
      vz: 0,
      isElite: true,
    });
    encounters.spawnEnemy({
      kind: 'onmyoji_yokai',
      x: 2.2,
      z: -13,
      maxHp: 2000,
      vz: 0,
    });

    const stats = combat.computeStats({
      baseDamagePct: 100,
      bonusDamagePct: 0,
      bonusFireRatePct: 30,
      baseBullets: 1,
      bonusBullets: 0,
      bonusRange: 6,
      overdriveActive: false,
      upgrades,
    });
    // 蒼玉の勾玉(+10%)により攻撃力が100%超へ上昇
    expect(stats.damagePct).toBeGreaterThanOrEqual(110);

    let sawKaguraHeal = false;
    let sawHitSound = false;
    let sawDamageNumbers = false;
    let sawKashaBounce = false;

    for (let i = 0; i < 120; i++) {
      const out = combat.update(1 / 30, 0, stats, upgrades, gates, encounters, boss, 1, rng);
      if (out.healFromKagura > 0) sawKaguraHeal = true;
      if (out.hitSounds.length > 0) sawHitSound = true;
      if (out.floatingTexts.some((ft) => /\d+/.test(ft.text))) sawDamageNumbers = true;
      if (combat.bullets.some((b) => b.spriteKind === 'weapon_kasha' && (b.wallBounceLeft ?? 0) < 4)) {
        sawKashaBounce = true;
      }
    }

    expect(sawKaguraHeal).toBe(true);
    expect(sawHitSound).toBe(true);
    expect(sawDamageNumbers).toBe(true);
    expect(sawKashaBounce).toBe(true);
    expect(tank.hp).toBeLessThan(6000);
  });

  it('敵の多彩な攻撃（突進レーン・実体敵弾幕・十字斬撃・残留氷結/毒沼ゾーン）と6大妖怪ボス＆視覚軽減設定が機能する', () => {
    expect(STAGES).toHaveLength(7);
    expect(BOSS_ORDER).toHaveLength(6);
    expect(getStageForDistance(2300).stage.name).toContain('肆ノ陣');
    expect(getBossForEncounter(3).id).toBe('yukionna');
    expect(getBossForEncounter(4).id).toBe('shuten_doji');
    expect(getBossForEncounter(5).id).toBe('daitengu');

    const dodge = new DodgeSystem();
    dodge.spawnRectHazard({
      x: 0,
      z: 0,
      width: 1.5,
      length: 14,
      damage: 20,
      countdown: 0.2,
      kind: 'charge_lane',
      spawnPoolOnImpact: 'poison',
    });
    dodge.spawnRectHazard({
      x: 2.0,
      z: 0,
      width: 1.5,
      length: 14,
      damage: 20,
      countdown: 0.4,
      kind: 'slash_cross',
      angle: 0.5,
    });
    dodge.spawnEnemyBullet({
      x: 0,
      y: 0.9,
      z: -1.5,
      vx: 0,
      vz: 15,
      damage: 14,
      kind: 'ice',
    });

    const out = dodge.update(0.25, 0, {
      dodgeGraceBonus: 0,
      overdriveDurationBonus: 0,
      armor: 0,
      damageReduceRatio: 0,
      isSolo: false,
      maxHp: 100,
    });
    expect(out.wasHit).toBe(true);
    expect(dodge.hazardPools).toHaveLength(1);
    expect(dodge.hazardPools[0].poolKind).toBe('poison');

    // 雪女・酒呑童子・大天狗ボスの固有攻撃発動確認
    const enc = new EncounterSystem();
    const rng = new SeededRandom(99);
    const bossSys = new BossSystem();
    const b4 = bossSys.spawnBoss(3, 5);
    expect(b4.def.id).toBe('yukionna');
    b4.z = -20;
    b4.attackTimer = 0.01;
    bossSys.update(0.05, 0, dodge, enc, rng);
    expect(dodge.hazards.some((h) => h.kind === 'slash_cross')).toBe(true);
    expect(dodge.enemyBullets.some((eb) => eb.kind === 'ice')).toBe(true);

    // 視覚軽減設定の初期値・互換性確認
    const initSave = createInitialSaveData();
    expect(initSave.profile.settings.reducedFlash).toBe(true);
    const migrated = sanitizeSaveData({ version: 1, profile: { nickname: 'test', settings: { quality: 'low' } } });
    expect(migrated.profile.settings.reducedFlash).toBe(true);
  });
});
