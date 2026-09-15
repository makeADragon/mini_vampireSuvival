export type ClassId = 'archer' | 'knight' | 'mage';

export type Rarity = 'common' | 'rare' | 'unique' | 'set';

export type EquipmentSlot =
  | 'helmet'
  | 'weapon'
  | 'armor'
  | 'shield'
  | 'amulet'
  | 'ring1'
  | 'ring2'
  | 'gloves'
  | 'belt'
  | 'boots';

export type GearType = 'shield' | 'quiver';

export type StatKey =
  | 'damage'
  | 'defense'
  | 'maxHp'
  | 'moveSpeed'
  | 'attackSpeed'
  | 'critChance'
  | 'skillDamage'
  | 'cooldownReduction'
  | 'pickupRadius'
  | 'projectileCount'
  | 'pierce'
  | 'damageReduction';

export type SkillId =
  | 'dodge'
  | 'magnet'
  | 'rapidFire'
  | 'piercingArrow'
  | 'multiShot'
  | 'huntersMark'
  | 'venomVolley'
  | 'rainOfArrows'
  | 'shieldBash'
  | 'ironWill'
  | 'taunt'
  | 'whirlingBlades'
  | 'groundSlam'
  | 'fortress'
  | 'meteor'
  | 'chainLightning'
  | 'fireZone'
  | 'frostNova'
  | 'arcaneSurge'
  | 'blink';

export type EnemyKind = 'crawler' | 'skitter' | 'brute' | 'elite' | 'boss';

export interface ItemOption {
  stat: StatKey;
  value: number;
}

export interface Item {
  id: string;
  baseId: string;
  name: string;
  rarity: Rarity;
  slot: EquipmentSlot;
  gearType?: GearType;
  itemLevel: number;
  basePower: number;
  baseDefense: number;
  options: ItemOption[];
  uniqueEffectId?: string;
  uniqueEffectText?: string;
  setId?: string;
  setName?: string;
  classRestriction?: ClassId[];
  flavor: string;
}

export type Equipment = Partial<Record<EquipmentSlot, Item>>;

export interface SkillState {
  id: SkillId;
  level: number;
  cooldownRemaining: number;
}

export interface HudSkill {
  id: SkillId;
  level: number;
  cooldownRemaining: number;
  cooldown: number;
  label: string;
  color: string;
}

export interface RuntimeHud {
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  elapsed: number;
  wave: number;
  difficulty: number;
  kills: number;
  dodgeCharges: number;
  dodgeMaxCharges: number;
  skills: HudSkill[];
  bossActive: boolean;
  notice?: string;
}

export interface DerivedStats {
  damage: number;
  defense: number;
  maxHp: number;
  moveSpeed: number;
  attackSpeed: number;
  critChance: number;
  skillDamage: number;
  cooldownReduction: number;
  pickupRadius: number;
  projectileCount: number;
  pierce: number;
  damageReduction: number;
  attackRange: number;
  projectileSpeed: number;
}

export interface PersistentState {
  version: number;
  inventory: Item[];
  equipment: Equipment;
  unlockedDifficulty: number;
  completedDifficulties: number[];
}

export interface GameCallbacks {
  onHud: (hud: RuntimeHud) => void;
  onLevelUp: (choices: SkillChoice[]) => void;
  onItemPickup: (item: Item) => boolean;
  onEnd: (result: 'clear' | 'gameover', payload: { kills: number; elapsed: number; difficulty: number }) => void;
  onNotice?: (message: string) => void;
}

export interface SkillChoice {
  id: SkillId;
  name: string;
  description: string;
  level: number;
  isUpgrade: boolean;
  color: string;
}

export interface GameHandle {
  chooseSkill: (index: number) => void;
  setPaused: (paused: boolean) => void;
  updateEquipment: (equipment: Equipment) => void;
  getScene: () => unknown;
}
