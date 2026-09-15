import type { ClassId, DerivedStats, SkillId } from '../types';

export interface ClassDefinition {
  id: ClassId;
  name: string;
  title: string;
  short: string;
  color: string;
  accent: string;
  baseStats: DerivedStats;
  startingSkills: SkillId[];
  strengths: string[];
  weaponText: string;
}

export const CLASS_DEFINITIONS: Record<ClassId, ClassDefinition> = {
  archer: {
    id: 'archer',
    name: '궁수',
    title: '황혼의 추적자',
    short: '거리를 지배하는 치명적인 연사수',
    color: '#75d6ff',
    accent: '#1f8cae',
    baseStats: {
      damage: 12,
      defense: 2,
      maxHp: 95,
      moveSpeed: 175,
      attackSpeed: 0.72,
      critChance: 0.14,
      skillDamage: 1,
      cooldownReduction: 0,
      pickupRadius: 76,
      projectileCount: 1,
      pierce: 0,
      damageReduction: 0,
      attackRange: 330,
      projectileSpeed: 410,
    },
    startingSkills: ['dodge'],
    strengths: ['공격 속도', '투사체 수', '치명타'],
    weaponText: '자동 조준 화살',
  },
  knight: {
    id: 'knight',
    name: '기사',
    title: '잿빛 성벽',
    short: '포위될수록 강해지는 전장의 중심',
    color: '#f1c56b',
    accent: '#9f6729',
    baseStats: {
      damage: 20,
      defense: 9,
      maxHp: 155,
      moveSpeed: 137,
      attackSpeed: 0.95,
      critChance: 0.06,
      skillDamage: 1,
      cooldownReduction: 0,
      pickupRadius: 68,
      projectileCount: 1,
      pierce: 0,
      damageReduction: 0.05,
      attackRange: 98,
      projectileSpeed: 260,
    },
    startingSkills: ['dodge'],
    strengths: ['방어력', '피해 감소', '충격파'],
    weaponText: '근거리 검격',
  },
  mage: {
    id: 'mage',
    name: '마법사',
    title: '별빛 연성술사',
    short: '원소 폭발로 화면을 불태우는 유리 대포',
    color: '#d89bff',
    accent: '#7436ad',
    baseStats: {
      damage: 16,
      defense: 1,
      maxHp: 82,
      moveSpeed: 150,
      attackSpeed: 0.98,
      critChance: 0.08,
      skillDamage: 1.25,
      cooldownReduction: 0.04,
      pickupRadius: 84,
      projectileCount: 1,
      pierce: 0,
      damageReduction: 0,
      attackRange: 300,
      projectileSpeed: 310,
    },
    startingSkills: ['dodge'],
    strengths: ['스킬 피해', '범위 공격', '쿨타임 감소'],
    weaponText: '자동 유도 마탄',
  },
};

export const CLASS_ORDER: ClassId[] = ['archer', 'knight', 'mage'];

export const getClassDefinition = (id: ClassId) => CLASS_DEFINITIONS[id];
