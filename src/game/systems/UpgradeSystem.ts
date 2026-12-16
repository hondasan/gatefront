import { UPGRADE_CARD_POOL } from '../data/cards';
import { EQUIPMENT_MAP } from '../data/equipment';
import { ROGUE_SKILL_MAP } from '../data/rogueSkills';
import { evaluateActiveSynergies, SYNERGY_MAP } from '../data/synergies';
import type {
  EquipmentCategory,
  RogueSkillId,
  SynergyDef,
  UpgradeCardDef,
} from '../data/types';
import { SeededRandom } from '../engine/Random';

export interface UpgradeState {
  equipmentLevels: Record<string, number>;
  primaryWeaponIds: string[];
  bulletTypeIds: string[];
  subweaponIds: string[];
  armorTypeIds: string[];
  summonIds: string[];
  soldierTypeId: string;
  growthPoints: number;
  totalGrowthPoints: number;
  chestCount: number;
  activeSynergies: string[];
  aceChips: string[];
  rogueSkills: Record<RogueSkillId, number>;
}

const DEFAULT_ROGUE_SKILLS: Record<RogueSkillId, number> = {
  chain_lightning: 0,
  homing_missiles: 0,
  orbital_laser: 0,
  split_ricochet: 0,
};

export class UpgradeSystem {
  state: UpgradeState;
  private newlyUnlockedIds: string[] = [];

  constructor(
    initial?: Partial<Omit<UpgradeState, 'rogueSkills'>> & {
      rogueSkills?: Partial<Record<RogueSkillId, number>>;
    }
  ) {
    this.state = {
      equipmentLevels: { primary_blue_falcon: 1, ...(initial?.equipmentLevels ?? {}) },
      primaryWeaponIds: initial?.primaryWeaponIds
        ? [...initial.primaryWeaponIds]
        : ['primary_blue_falcon'],
      bulletTypeIds: initial?.bulletTypeIds ? [...initial.bulletTypeIds] : [],
      subweaponIds: initial?.subweaponIds ? [...initial.subweaponIds] : [],
      armorTypeIds: initial?.armorTypeIds ? [...initial.armorTypeIds] : [],
      summonIds: initial?.summonIds ? [...initial.summonIds] : [],
      soldierTypeId: initial?.soldierTypeId ?? 'soldier_assault',
      growthPoints: initial?.growthPoints ?? 0,
      totalGrowthPoints: initial?.totalGrowthPoints ?? 0,
      chestCount: initial?.chestCount ?? 0,
      activeSynergies: initial?.activeSynergies ? [...initial.activeSynergies] : [],
      aceChips: initial?.aceChips ? [...initial.aceChips] : [],
      rogueSkills: {
        ...DEFAULT_ROGUE_SKILLS,
        ...(initial?.rogueSkills ?? {}),
      },
    };
    this.recomputeSynergies();
  }

  grantRogueSkill(skillId: RogueSkillId): { newLevel: number; isNew: boolean; name: string } {
    const prev = this.state.rogueSkills[skillId] ?? 0;
    const next = Math.min(5, prev + 1);
    this.state.rogueSkills[skillId] = next;
    return {
      newLevel: next,
      isNew: prev === 0,
      name: ROGUE_SKILL_MAP[skillId]?.name ?? skillId,
    };
  }

  getTotalRogueSkillLevels(): number {
    return Object.values(this.state.rogueSkills).reduce((sum, lv) => sum + lv, 0);
  }

  grantGrowthPoints(amount: number): void {
    if (amount <= 0) return;
    this.state.growthPoints += amount;
    this.state.totalGrowthPoints += amount;
  }

  getWeaponAwakeningTier(equipmentId: string): 0 | 1 | 2 | 3 {
    const lv = this.state.equipmentLevels[equipmentId] ?? 0;
    if (lv >= 15) return 3;
    if (lv >= 10) return 2;
    if (lv >= 5) return 1;
    return 0;
  }

  grantEquipment(equipmentId: string): {
    newLevel: number;
    isDuplicate: boolean;
    newlyActivatedSynergies: SynergyDef[];
    awakeningTier: 0 | 1 | 2 | 3;
  } {
    const def = EQUIPMENT_MAP[equipmentId];
    if (!def) {
      return { newLevel: 1, isDuplicate: false, newlyActivatedSynergies: [], awakeningTier: 0 };
    }

    const prevLevel = this.state.equipmentLevels[equipmentId] ?? 0;
    const nextLevel = prevLevel + 1;
    this.state.equipmentLevels[equipmentId] = nextLevel;
    this.newlyUnlockedIds.push(equipmentId);

    if (def.category === 'primary' && !this.state.primaryWeaponIds.includes(equipmentId)) {
      this.state.primaryWeaponIds.push(equipmentId);
    } else if (def.category === 'bullet' && !this.state.bulletTypeIds.includes(equipmentId)) {
      this.state.bulletTypeIds.push(equipmentId);
    } else if (def.category === 'subweapon' && !this.state.subweaponIds.includes(equipmentId)) {
      this.state.subweaponIds.push(equipmentId);
    } else if (def.category === 'armor' && !this.state.armorTypeIds.includes(equipmentId)) {
      this.state.armorTypeIds.push(equipmentId);
    } else if (def.category === 'summon' && !this.state.summonIds.includes(equipmentId)) {
      this.state.summonIds.push(equipmentId);
    } else if (def.category === 'soldier') {
      this.state.soldierTypeId = equipmentId;
    }

    let awakeningTier: 0 | 1 | 2 | 3 = 0;
    if (
      def.category === 'primary' ||
      def.category === 'subweapon' ||
      def.category === 'summon'
    ) {
      if (nextLevel === 5) awakeningTier = 1;
      else if (nextLevel === 10) awakeningTier = 2;
      else if (nextLevel === 15) awakeningTier = 3;
    }

    const newlyActivatedSynergies = this.recomputeSynergies();
    return {
      newLevel: nextLevel,
      isDuplicate: prevLevel > 0,
      newlyActivatedSynergies,
      awakeningTier,
    };
  }

  getCategoryLevels(): Record<EquipmentCategory, number> {
    const totals: Record<EquipmentCategory, number> = {
      primary: 0,
      soldier: 0,
      bullet: 0,
      subweapon: 0,
      armor: 0,
      summon: 0,
    };
    for (const [id, lv] of Object.entries(this.state.equipmentLevels)) {
      const def = EQUIPMENT_MAP[id];
      if (def) {
        totals[def.category] += lv;
      }
    }
    return totals;
  }

  getPrimaryMaxLevel(): number {
    let max = 1;
    for (const id of this.state.primaryWeaponIds) {
      max = Math.max(max, this.state.equipmentLevels[id] ?? 1);
    }
    return max;
  }

  recomputeSynergies(): SynergyDef[] {
    const catLevels = this.getCategoryLevels();
    const matched = evaluateActiveSynergies(catLevels);
    const newly: SynergyDef[] = [];
    for (const syn of matched) {
      if (!this.state.activeSynergies.includes(syn.id)) {
        this.state.activeSynergies.push(syn.id);
        newly.push(syn);
      }
    }
    return newly;
  }

  getActiveSynergyDefs(): SynergyDef[] {
    return this.state.activeSynergies
      .map((id) => SYNERGY_MAP[id])
      .filter((s): s is SynergyDef => Boolean(s));
  }

  consumeNewlyUnlockedIds(): string[] {
    const items = [...this.newlyUnlockedIds];
    this.newlyUnlockedIds = [];
    return items;
  }

  drawChestChoices(rng: SeededRandom, currentScore: number): UpgradeCardDef[] {
    const nextChestNumber = this.state.chestCount + 1;
    const eligible = UPGRADE_CARD_POOL.filter((card) => {
      if (
        card.minGrowthPoints !== undefined &&
        this.state.totalGrowthPoints < card.minGrowthPoints
      ) {
        return false;
      }
      if (card.minChestCount !== undefined && nextChestNumber < card.minChestCount) {
        return false;
      }
      if (card.minScore !== undefined && currentScore < card.minScore) {
        return false;
      }
      if (
        card.effect.aceEffectTag &&
        this.state.aceChips.includes(card.effect.aceEffectTag)
      ) {
        return false;
      }
      return true;
    });

    const pool = [...eligible];
    const picked: UpgradeCardDef[] = [];
    // 自主進化や王牌チップが解禁されている場合は1枚目に優先出現しやすくする
    const special = pool.filter((c) => c.category === 'evolution' || c.category === 'ace');
    if (special.length > 0 && rng.next() < 0.72) {
      const choice = rng.pick(special);
      picked.push(choice);
      const idx = pool.findIndex((c) => c.id === choice.id);
      if (idx >= 0) pool.splice(idx, 1);
    }

    while (picked.length < 3 && pool.length > 0) {
      const idx = Math.floor(rng.next() * pool.length);
      picked.push(pool[idx]);
      pool.splice(idx, 1);
    }
    return picked;
  }
}
