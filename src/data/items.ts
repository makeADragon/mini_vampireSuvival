import { DROP_CONFIG, rollFromWeights } from './drops';
import type { ClassId, EquipmentSlot, GearType, Item, ItemOption, Rarity, StatKey } from '../types';

export interface UniqueDefinition {
  id: string;
  name: string;
  slot: EquipmentSlot;
  gearType?: GearType;
  classRestriction?: ClassId[];
  effectText: string;
  flavor: string;
  basePower: number;
  baseDefense: number;
  options: ItemOption[];
}

export interface SetDefinition {
  id: string;
  name: string;
  slots: EquipmentSlot[];
  classRestriction?: ClassId[];
  pieceText: string;
  thresholds: { count: number; text: string }[];
  basePower: number;
  baseDefense: number;
  option: ItemOption;
}

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  helmet: '투구',
  weapon: '무기',
  armor: '갑옷',
  shield: '방패',
  amulet: '목걸이',
  ring1: '반지 1',
  ring2: '반지 2',
  gloves: '장갑',
  belt: '벨트',
  boots: '신발',
};

export const RARITY_LABELS: Record<Rarity, string> = {
  common: '일반',
  rare: '레어',
  unique: '유니크',
  set: '세트',
};

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#b8c2d1',
  rare: '#64b8ff',
  unique: '#e9a445',
  set: '#72db9b',
};

export const STAT_LABELS: Record<StatKey, string> = {
  damage: '공격력',
  defense: '방어력',
  maxHp: '최대 체력',
  moveSpeed: '이동 속도',
  attackSpeed: '공격 속도',
  critChance: '치명타 확률',
  skillDamage: '스킬 피해',
  cooldownReduction: '쿨타임 감소',
  pickupRadius: '획득 범위',
  projectileCount: '투사체 수',
  pierce: '관통',
  damageReduction: '피해 감소',
};

export const UNIQUE_ITEMS: UniqueDefinition[] = [
  {
    id: 'stormstring', name: '폭풍현', slot: 'weapon', classRestriction: ['archer'],
    effectText: '다중 화살이 추가 투사체를 하나 더 만들고, 회피 직후 3초 동안 공격력 +35%.',
    flavor: '하늘의 실을 당기면 천둥이 화살촉에 모인다.', basePower: 25, baseDefense: 0,
    options: [{ stat: 'attackSpeed', value: 0.19 }, { stat: 'critChance', value: 0.12 }],
  },
  {
    id: 'bulwarks-heart', name: '성벽의 심장', slot: 'armor', classRestriction: ['knight'],
    effectText: '체력이 40% 미만이면 받는 피해가 25% 감소하고 방패 강타의 범위가 커진다.',
    flavor: '무너진 성문 안쪽에서 마지막으로 뛰던 심장.', basePower: 13, baseDefense: 30,
    options: [{ stat: 'maxHp', value: 34 }, { stat: 'damageReduction', value: 0.08 }],
  },
  {
    id: 'embercore', name: '엠버코어', slot: 'weapon', classRestriction: ['mage'],
    effectText: '화염 장판과 유성의 피해 범위가 25% 넓어지고 화염 피해가 40% 증가한다.',
    flavor: '꺼지지 않는 별의 핵을 깎아 만든 지팡이.', basePower: 29, baseDefense: 0,
    options: [{ stat: 'skillDamage', value: 0.28 }, { stat: 'cooldownReduction', value: 0.08 }],
  },
  {
    id: 'phantomstep', name: '유령 발걸음', slot: 'boots',
    effectText: '회피 충전이 하나 추가되고 회피 후 2초 동안 이동 속도 +45%.',
    flavor: '발자국을 남기지 않는 사냥꾼의 유일한 유품.', basePower: 18, baseDefense: 6,
    options: [{ stat: 'moveSpeed', value: 32 }, { stat: 'pickupRadius', value: 25 }],
  },
  {
    id: 'crown-of-echoes', name: '메아리 왕관', slot: 'helmet',
    effectText: '스킬 레벨업 때마다 다음 스킬의 재사용 대기시간이 20% 즉시 단축된다.',
    flavor: '왕관 속에서 아직도 오래된 주문이 되풀이된다.', basePower: 21, baseDefense: 12,
    options: [{ stat: 'skillDamage', value: 0.15 }, { stat: 'cooldownReduction', value: 0.1 }],
  },
];

export const SET_ITEMS: SetDefinition[] = [
  {
    id: 'windrunner', name: '폭풍질주자', slots: ['helmet', 'weapon', 'amulet', 'gloves', 'boots'], classRestriction: ['archer'],
    pieceText: '바람을 타는 궁수의 장비.', basePower: 14, baseDefense: 5, option: { stat: 'attackSpeed', value: 0.09 },
    thresholds: [
      { count: 2, text: '공격 속도 +15%, 이동 속도 +20' },
      { count: 4, text: '투사체 +1, 치명타 확률 +12%' },
      { count: 5, text: '화살비 재사용 대기시간 2초, 관통 +2' },
    ],
  },
  {
    id: 'iron-oath', name: '철의 맹세', slots: ['helmet', 'weapon', 'armor', 'shield', 'belt', 'boots'], classRestriction: ['knight'],
    pieceText: '끝까지 버티겠다는 기사단의 서약.', basePower: 12, baseDefense: 16, option: { stat: 'defense', value: 4 },
    thresholds: [
      { count: 2, text: '방어력 +12, 피해 감소 +6%' },
      { count: 4, text: '도발 중 받는 피해 -20%, 최대 체력 +18%' },
      { count: 6, text: '대지 분쇄가 2회 연속 발동하고 충격파 피해 +50%' },
    ],
  },
  {
    id: 'astral-conduit', name: '성좌의 도관', slots: ['helmet', 'weapon', 'armor', 'amulet', 'gloves', 'boots'], classRestriction: ['mage'],
    pieceText: '별의 궤도를 몸에 두르는 마법사의 예복.', basePower: 13, baseDefense: 7, option: { stat: 'skillDamage', value: 0.11 },
    thresholds: [
      { count: 2, text: '스킬 피해 +20%, 쿨타임 감소 +8%' },
      { count: 4, text: '원소 스킬 범위 +25%, 마나 폭발 피해 +30%' },
      { count: 6, text: '스킬 사용 시 20% 확률로 같은 스킬이 즉시 한 번 더 발동' },
    ],
  },
];

const SLOT_BASE_NAMES: Record<EquipmentSlot, string[]> = {
  helmet: ['낡은 두건', '가죽 투구', '철테 투구'],
  weapon: ['부러진 칼날', '균열의 무기', '빛바랜 지팡이'],
  armor: ['누더기 갑옷', '보강 흉갑', '망각의 판금'],
  shield: ['금 간 방패', '감시자의 방패', '가죽 화살통'],
  amulet: ['빛바랜 부적', '핏빛 목걸이', '별가루 펜던트'],
  ring1: ['구리 반지', '균열 반지', '서리 인장'],
  ring2: ['구리 반지', '균열 반지', '서리 인장'],
  gloves: ['천 장갑', '사냥꾼 장갑', '룬 장갑'],
  belt: ['낡은 허리띠', '가시 벨트', '전쟁 벨트'],
  boots: ['헤진 신발', '질주 장화', '마법 장화'],
};

const RARE_OPTION_POOL: StatKey[] = ['damage', 'defense', 'maxHp', 'moveSpeed', 'attackSpeed', 'critChance', 'skillDamage', 'cooldownReduction', 'pickupRadius', 'pierce'];

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

const optionValue = (stat: StatKey, itemLevel: number, highRoll: boolean) => {
  const multiplier = highRoll ? 1.55 : 1;
  const values: Partial<Record<StatKey, [number, number]>> = {
    damage: [3, 8], defense: [2, 7], maxHp: [8, 25], moveSpeed: [5, 17], attackSpeed: [0.04, 0.12],
    critChance: [0.025, 0.075], skillDamage: [0.06, 0.16], cooldownReduction: [0.025, 0.07], pickupRadius: [8, 24], pierce: [1, 1],
  };
  const [low, high] = values[stat] ?? [1, 3];
  const scaled = randomBetween(low, high) * (1 + itemLevel * 0.025) * multiplier;
  return stat === 'attackSpeed' || stat === 'critChance' || stat === 'skillDamage' || stat === 'cooldownReduction'
    ? Number(scaled.toFixed(3))
    : Math.max(1, Math.round(scaled));
};

const randomSlot = (): EquipmentSlot => {
  const slots: EquipmentSlot[] = ['helmet', 'weapon', 'armor', 'shield', 'amulet', 'ring1', 'ring2', 'gloves', 'belt', 'boots'];
  return slots[Math.floor(Math.random() * slots.length)];
};

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const createLoot = (classId: ClassId, difficulty: number, source: 'normal' | 'elite' | 'boss'): Item => {
  const itemLevel = Math.max(1, difficulty * DROP_CONFIG.itemLevelPerDifficulty + Math.floor(Math.random() * 8));
  const config = DROP_CONFIG;
  const difficultyBonus = config.difficultyRarityBonus;
  const baseWeights = config.rarityWeights[source];
  const adjusted = {
    common: Math.max(0.03, baseWeights.common - difficultyBonus.rare * difficulty - difficultyBonus.unique * difficulty - difficultyBonus.set * difficulty),
    rare: baseWeights.rare + difficultyBonus.rare * difficulty,
    unique: baseWeights.unique + difficultyBonus.unique * difficulty,
    set: baseWeights.set + difficultyBonus.set * difficulty,
  };
  const rarity = rollFromWeights(adjusted);

  if (rarity === 'unique') {
    const candidates = UNIQUE_ITEMS.filter((item) => !item.classRestriction || item.classRestriction.includes(classId));
    const definition = candidates[Math.floor(Math.random() * candidates.length)];
    return {
      id: createId(), baseId: definition.id, name: definition.name, rarity, slot: definition.slot, gearType: definition.gearType,
      itemLevel, basePower: definition.basePower + Math.round(itemLevel * 0.7), baseDefense: definition.baseDefense + Math.round(itemLevel * 0.35),
      options: definition.options, uniqueEffectId: definition.id, uniqueEffectText: definition.effectText, classRestriction: definition.classRestriction,
      flavor: definition.flavor,
    };
  }

  if (rarity === 'set') {
    const eligible = SET_ITEMS.filter((set) => (!set.classRestriction || set.classRestriction.includes(classId)));
    const set = eligible[Math.floor(Math.random() * eligible.length)];
    const slot = set.slots[Math.floor(Math.random() * set.slots.length)];
    const isQuiver = slot === 'shield' && classId === 'archer';
    return {
      id: createId(), baseId: `${set.id}-${slot}`, name: `${set.name} ${SLOT_LABELS[slot]}`, rarity, slot,
      gearType: isQuiver ? 'quiver' : slot === 'shield' ? 'shield' : undefined,
      itemLevel, basePower: set.basePower + Math.round(itemLevel * 0.58), baseDefense: set.baseDefense + Math.round(itemLevel * 0.3),
      options: [{ stat: set.option.stat, value: Number((set.option.value * (1 + itemLevel * 0.02)).toFixed(3)) }], setId: set.id, setName: set.name,
      classRestriction: set.classRestriction, flavor: set.pieceText,
    };
  }

  const slot = randomSlot();
  const highRoll = rarity === 'rare' && Math.random() < config.rareHighRollChance;
  const range = rarity === 'rare' ? config.rarePowerRange : config.commonPowerRange;
  const basePower = Math.round(randomBetween(range[0], range[1]) + itemLevel * 0.55);
  const baseDefense = Math.round(randomBetween(range[0] * 0.6, range[1] * 0.85) + itemLevel * 0.35);
  const options = rarity === 'rare'
    ? Array.from({ length: Math.min(config.maxRareOptions, config.baseRareOptions + (highRoll ? 2 : Math.floor(Math.random() * 2))) }, () => {
      const stat = RARE_OPTION_POOL[Math.floor(Math.random() * RARE_OPTION_POOL.length)];
      return { stat, value: optionValue(stat, itemLevel, highRoll) };
    })
    : [];
  const baseName = SLOT_BASE_NAMES[slot][Math.floor(Math.random() * SLOT_BASE_NAMES[slot].length)];
  const prefix = rarity === 'rare' ? (highRoll ? '찬란한 ' : '정교한 ') : '';
  const isQuiver = slot === 'shield' && classId === 'archer';
  return {
    id: createId(), baseId: `${rarity}-${slot}`, name: `${prefix}${isQuiver ? '깃털 화살통' : baseName}`, rarity, slot,
    gearType: slot === 'shield' ? (isQuiver ? 'quiver' : 'shield') : undefined, itemLevel,
    basePower: slot === 'weapon' || slot === 'shield' && isQuiver ? basePower : 0,
    baseDefense: slot === 'weapon' || slot === 'shield' && isQuiver ? 0 : baseDefense,
    options, flavor: rarity === 'rare' ? '균열의 잔광이 무작위 능력을 품고 있다.' : '오래 버티기 위해 만들어진 소박한 장비.',
  };
};

export const getSetDefinition = (setId: string) => SET_ITEMS.find((set) => set.id === setId);

export const getUniqueDefinition = (id: string) => UNIQUE_ITEMS.find((item) => item.id === id);

export const canEquipItem = (item: Item, classId: ClassId) => {
  if (item.classRestriction && !item.classRestriction.includes(classId)) return false;
  if (item.slot !== 'shield') return true;
  return classId === 'archer' ? item.gearType === 'quiver' : item.gearType === 'shield';
};

export const getItemPower = (item: Item) => item.basePower + item.baseDefense + item.options.reduce((sum, option) => sum + (option.stat === 'maxHp' ? option.value / 5 : option.value), 0);
