export interface DifficultyDefinition {
  level: number;
  name: string;
  subtitle: string;
  enemyHealth: number;
  enemyDamage: number;
  spawnRate: number;
  eliteChance: number;
  bossHealth: number;
  dropBonus: number;
  recommendedPower: number;
}

export const DIFFICULTIES: DifficultyDefinition[] = [
  { level: 1, name: '재의 입구', subtitle: '첫 번째 균열', enemyHealth: 1, enemyDamage: 1, spawnRate: 1, eliteChance: 0.035, bossHealth: 1, dropBonus: 0, recommendedPower: 0 },
  { level: 2, name: '붉은 황무지', subtitle: '균열이 깊어진다', enemyHealth: 1.28, enemyDamage: 1.15, spawnRate: 1.12, eliteChance: 0.055, bossHealth: 1.25, dropBonus: 0.04, recommendedPower: 35 },
  { level: 3, name: '망각의 회랑', subtitle: '죽은 별의 통로', enemyHealth: 1.62, enemyDamage: 1.3, spawnRate: 1.24, eliteChance: 0.075, bossHealth: 1.55, dropBonus: 0.08, recommendedPower: 60 },
  { level: 4, name: '유리 숲', subtitle: '발밑도 적이다', enemyHealth: 2, enemyDamage: 1.48, spawnRate: 1.38, eliteChance: 0.095, bossHealth: 1.9, dropBonus: 0.12, recommendedPower: 90 },
  { level: 5, name: '폭풍 심장', subtitle: '끝없는 소용돌이', enemyHealth: 2.45, enemyDamage: 1.68, spawnRate: 1.52, eliteChance: 0.12, bossHealth: 2.3, dropBonus: 0.16, recommendedPower: 125 },
  { level: 6, name: '검은 성운', subtitle: '빛이 닿지 않는다', enemyHealth: 2.95, enemyDamage: 1.92, spawnRate: 1.68, eliteChance: 0.145, bossHealth: 2.75, dropBonus: 0.2, recommendedPower: 165 },
  { level: 7, name: '왕좌의 폐허', subtitle: '옛 신의 사냥터', enemyHealth: 3.55, enemyDamage: 2.2, spawnRate: 1.84, eliteChance: 0.17, bossHealth: 3.25, dropBonus: 0.25, recommendedPower: 210 },
  { level: 8, name: '공허의 균열', subtitle: '현실의 끝', enemyHealth: 4.25, enemyDamage: 2.5, spawnRate: 2, eliteChance: 0.2, bossHealth: 3.85, dropBonus: 0.3, recommendedPower: 260 },
  { level: 9, name: '종말의 관측소', subtitle: '하늘이 무너진다', enemyHealth: 5.05, enemyDamage: 2.85, spawnRate: 2.2, eliteChance: 0.23, bossHealth: 4.5, dropBonus: 0.35, recommendedPower: 320 },
  { level: 10, name: '재의 왕관', subtitle: '최후의 심연', enemyHealth: 6, enemyDamage: 3.25, spawnRate: 2.42, eliteChance: 0.27, bossHealth: 5.4, dropBonus: 0.42, recommendedPower: 390 },
];

export const getDifficulty = (level: number) => DIFFICULTIES[Math.max(0, Math.min(DIFFICULTIES.length - 1, level - 1))];
