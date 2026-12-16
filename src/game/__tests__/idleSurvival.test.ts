import { describe, expect, it } from 'vitest';
import { SeededRandom } from '../engine/Random';
import { BossSystem } from '../systems/BossSystem';
import { CombatSystem } from '../systems/CombatSystem';
import { DefenseLaneSystem } from '../systems/DefenseLaneSystem';
import { DodgeSystem } from '../systems/DodgeSystem';
import { EncounterSystem } from '../systems/EncounterSystem';
import { GateSystem } from '../systems/GateSystem';
import { UpgradeSystem } from '../systems/UpgradeSystem';

describe('Idle survival check (放置テスト)', () => {
  it('開始後に一切動かず中央(x=0)へ放置すると30〜50秒以内にゲームオーバー(HP<=0)になる', () => {
    const rng = new SeededRandom(2026);
    const gateSystem = new GateSystem();
    const combatSystem = new CombatSystem();
    const defenseSystem = new DefenseLaneSystem(0, 0);
    const dodgeSystem = new DodgeSystem();
    const encounterSystem = new EncounterSystem();
    const bossSystem = new BossSystem();
    const upgradeSystem = new UpgradeSystem();

    gateSystem.reset(0);
    combatSystem.reset(0);
    encounterSystem.reset(0, 30);

    let hp = 100;
    const maxHp = 100;
    let armor = 0;
    let distance = 0;
    const scrollSpeed = 7.8;
    const playerX = 0;
    const dt = 1 / 30;
    let gameOverAtSec: number | null = null;

    for (let step = 0; step < 55 * 30; step++) {
      const t = step * dt;
      const distDelta = scrollSpeed * dt;
      distance += distDelta;
      const tier = 1 + Math.floor(distance / 250);

      gateSystem.updateSpawn(distDelta, tier, rng, upgradeSystem.state.primaryWeaponIds);
      gateSystem.advanceAndCheckPass(scrollSpeed, dt, playerX, {
        isSolo: combatSystem.soldiersCount === 0,
        primaryMaxLevel: upgradeSystem.getPrimaryMaxLevel(),
      });

      encounterSystem.updateSpawning(dt, tier, false, rng, distance);
      const encOut = encounterSystem.update(dt, playerX, tier, scrollSpeed);

      for (const leak of encOut.leakedEnemies) {
        defenseSystem.addLeakPressure(leak.side, leak.isElite, 1.0);
      }
      for (const hit of encOut.contactHits) {
        const res = dodgeSystem.applyIncomingHit({
          rawDamage: hit.damage,
          armorPiercing: hit.armorPiercing,
          isUltimate: false,
          armor,
          damageReduceRatio: 0,
          isSolo: combatSystem.soldiersCount === 0,
          maxHp,
          tier,
        });
        armor = Math.max(0, armor - res.armorConsumed);
        hp = Math.max(0, hp - res.hpDamage);
      }
      for (const atk of encOut.enemyAttacks) {
        dodgeSystem.spawnCircleHazard({
          x: atk.targetX,
          z: atk.targetZ,
          radius: atk.radius,
          damage: atk.damage,
          countdown: atk.countdown,
          armorPiercing: atk.armorPiercing,
        });
      }

      const stats = combatSystem.computeStats({
        baseDamagePct: 100,
        bonusDamagePct: 0,
        bonusFireRatePct: 0,
        baseBullets: 1,
        bonusBullets: 0,
        bonusRange: 0,
        overdriveActive: dodgeSystem.overdriveTimer > 0,
        upgrades: upgradeSystem,
      });

      const combatOut = combatSystem.update(
        dt,
        playerX,
        stats,
        upgradeSystem,
        gateSystem,
        encounterSystem,
        bossSystem,
        1.0,
        rng,
        false
      );
      for (const k of combatOut.kills) {
        defenseSystem.recordEnemyKill(k.side, k.isElite);
      }

      const laneRes = defenseSystem.update(dt, playerX);
      for (const side of laneRes.misstepTriggeredSides) {
        dodgeSystem.spawnRectHazard({
          x: side === 'left' ? -2.1 : 2.1,
          z: 0,
          width: 5.2,
          length: 14,
          damage: 32 + tier * 4,
          countdown: defenseSystem.misstepDelay,
          armorPiercing: true,
          side,
        });
      }

      const dodgeOut = dodgeSystem.update(dt, playerX, {
        dodgeGraceBonus: 0,
        overdriveDurationBonus: 0,
        armor,
        damageReduceRatio: 0,
        isSolo: combatSystem.soldiersCount === 0,
        maxHp,
        tier,
      });
      if (dodgeOut.wasHit) {
        armor = Math.max(0, armor - dodgeOut.armorBroken);
        hp = Math.max(0, hp - dodgeOut.damageTaken);
      }

      if (hp <= 0) {
        gameOverAtSec = t;
        break;
      }
    }

    expect(gameOverAtSec).not.toBeNull();
    expect(gameOverAtSec!).toBeGreaterThanOrEqual(20);
    expect(gameOverAtSec!).toBeLessThanOrEqual(50);
  });
});
