import type { Rarity } from '../types';

export const DROP_CONFIG = {
  stageSeconds: 600,
  bossSpawnSeconds: 510,
  normalItemChance: 0.085,
  eliteItemChance: 0.22,
  bossItemChance: 1,
  rarityWeights: {
    normal: { common: 0.68, rare: 0.24, unique: 0.06, set: 0.02 },
    elite: { common: 0.38, rare: 0.38, unique: 0.16, set: 0.08 },
    boss: { common: 0.08, rare: 0.3, unique: 0.34, set: 0.28 },
  } satisfies Record<'normal' | 'elite' | 'boss', Record<Rarity, number>>,
  difficultyRarityBonus: {
    rare: 0.018,
    unique: 0.009,
    set: 0.006,
  },
  rareHighRollChance: 0.035,
  maxRareOptions: 4,
  baseRareOptions: 2,
  itemLevelPerDifficulty: 8,
  commonPowerRange: [4, 9] as const,
  rarePowerRange: [8, 17] as const,
  uniquePowerRange: [15, 25] as const,
  setPowerRange: [11, 19] as const,
};

export const rollFromWeights = (weights: Record<Rarity, number>, random = Math.random()): Rarity => {
  const entries = Object.entries(weights) as [Rarity, number][];
  let cursor = random;
  for (const [rarity, weight] of entries) {
    cursor -= weight;
    if (cursor <= 0) return rarity;
  }
  return 'common';
};
