import { CLASS_DEFINITIONS } from '../data/classes';
import { canEquipItem, getSetDefinition } from '../data/items';
import { SKILL_DEFINITIONS } from '../data/skills';
import type { ClassId, DerivedStats, Equipment, Item, SkillState, StatKey } from '../types';

export interface SetBonusState {
  setId: string;
  name: string;
  count: number;
  total: number;
  thresholds: { count: number; text: string; active: boolean }[];
}

const addOption = (stats: DerivedStats, stat: StatKey, value: number) => {
  if (stat === 'attackSpeed') {
    stats.attackSpeed = Math.max(0.18, stats.attackSpeed - value);
    return;
  }
  stats[stat] += value;
};

export const getSetBonusStates = (equipment: Equipment, classId?: ClassId): SetBonusState[] => {
  const counts = new Map<string, number>();
  Object.values(equipment).forEach((item) => {
    if (item?.setId && (!classId || canEquipItem(item, classId))) counts.set(item.setId, (counts.get(item.setId) ?? 0) + 1);
  });
  return Array.from(counts.entries()).map(([setId, count]) => {
    const definition = getSetDefinition(setId);
    if (!definition) return { setId, name: setId, count, total: 0, thresholds: [] };
    return {
      setId,
      name: definition.name,
      count,
      total: definition.slots.length,
      thresholds: definition.thresholds.map((threshold) => ({ ...threshold, active: count >= threshold.count })),
    };
  });
};

export const getDerivedStats = (classId: ClassId, equipment: Equipment, skills: SkillState[] = []): DerivedStats => {
  const stats = { ...CLASS_DEFINITIONS[classId].baseStats };
  const add = (stat: StatKey, value: number) => addOption(stats, stat, value);

  Object.values(equipment).forEach((item) => {
    if (!item) return;
    if (!canEquipItem(item, classId)) return;
    if (item.slot === 'weapon' || item.gearType === 'quiver') add('damage', item.basePower);
    if (item.slot !== 'weapon' && item.gearType !== 'quiver') add('defense', item.baseDefense);
    item.options.forEach((option) => add(option.stat, option.value));
    if (item.uniqueEffectId === 'stormstring') add('projectileCount', 1);
    if (item.uniqueEffectId === 'crown-of-echoes') add('cooldownReduction', 0.1);
  });

  const levelOf = (id: SkillState['id']) => skills.find((skill) => skill.id === id)?.level ?? 0;
  const magnetLevel = levelOf('magnet');
  if (magnetLevel > 0) stats.pickupRadius *= 1 + magnetLevel * 0.28;
  const rapidLevel = levelOf('rapidFire');
  if (rapidLevel > 0) stats.attackSpeed = Math.max(0.18, stats.attackSpeed * (1 - rapidLevel * 0.18));
  const piercingLevel = levelOf('piercingArrow');
  if (piercingLevel > 0) stats.pierce += piercingLevel;
  const multiLevel = levelOf('multiShot');
  if (multiLevel > 0) stats.projectileCount += multiLevel;
  const markLevel = levelOf('huntersMark');
  if (markLevel > 0) stats.critChance += markLevel * 0.08;
  const willLevel = levelOf('ironWill');
  if (willLevel > 0) stats.damageReduction += willLevel * 0.06;
  const fortressLevel = levelOf('fortress');
  if (fortressLevel > 0) {
    stats.maxHp *= 1 + fortressLevel * 0.12;
    stats.defense += fortressLevel * 5;
  }
  const surgeLevel = levelOf('arcaneSurge');
  if (surgeLevel > 0) {
    stats.skillDamage *= 1 + surgeLevel * 0.18;
    stats.cooldownReduction += surgeLevel * 0.07;
  }

  const setStates = getSetBonusStates(equipment, classId);
  for (const state of setStates) {
    if (state.setId === 'windrunner') {
      if (state.count >= 2) { add('attackSpeed', 0.15); add('moveSpeed', 20); }
      if (state.count >= 4) { add('projectileCount', 1); add('critChance', 0.12); }
      if (state.count >= 5) add('pierce', 2);
    }
    if (state.setId === 'iron-oath') {
      if (state.count >= 2) { add('defense', 12); add('damageReduction', 0.06); }
      if (state.count >= 4) { add('maxHp', stats.maxHp * 0.18); add('damageReduction', 0.05); }
    }
    if (state.setId === 'astral-conduit') {
      if (state.count >= 2) { stats.skillDamage *= 1.2; add('cooldownReduction', 0.08); }
      if (state.count >= 4) stats.skillDamage *= 1.3;
    }
  }

  stats.critChance = Math.min(0.85, stats.critChance);
  stats.cooldownReduction = Math.min(0.65, stats.cooldownReduction);
  stats.damageReduction = Math.min(0.65, stats.damageReduction);
  return stats;
};

export const getSkillCooldown = (skill: SkillState['id'], level: number, stats: DerivedStats) => {
  const definition = SKILL_DEFINITIONS[skill];
  if (!definition.cooldown) return 0;
  return Math.max(0.65, definition.cooldown * (1 - stats.cooldownReduction) * (1 - Math.max(0, level - 1) * 0.07));
};

export const getEquipmentPower = (equipment: Equipment) => Object.values(equipment).reduce((sum, item) => {
  if (!item) return sum;
  return sum + item.basePower + item.baseDefense + item.options.reduce((optionSum, option) => optionSum + (option.stat === 'maxHp' ? option.value / 5 : option.value), 0);
}, 0);
