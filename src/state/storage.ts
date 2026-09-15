import type { ClassId, Equipment, EquipmentSlot, GearType, Item, ItemOption, PersistentState, Rarity, StatKey } from '../types';

export const STORAGE_KEY = 'miniblo-ashen-expanse-save';
export const MAX_INVENTORY = 40;

export const createEmptySave = (): PersistentState => ({
  version: 1,
  inventory: [],
  equipment: {},
  unlockedDifficulty: 1,
  completedDifficulties: [],
});

const RARITIES: Rarity[] = ['common', 'rare', 'unique', 'set'];
const EQUIPMENT_SLOTS: EquipmentSlot[] = ['helmet', 'weapon', 'armor', 'shield', 'amulet', 'ring1', 'ring2', 'gloves', 'belt', 'boots'];
const GEAR_TYPES: GearType[] = ['shield', 'quiver'];
const STAT_KEYS: StatKey[] = ['damage', 'defense', 'maxHp', 'moveSpeed', 'attackSpeed', 'critChance', 'skillDamage', 'cooldownReduction', 'pickupRadius', 'projectileCount', 'pierce', 'damageReduction'];
const CLASS_IDS: ClassId[] = ['archer', 'knight', 'mage'];

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isEquipmentSlot = (value: string): value is EquipmentSlot => EQUIPMENT_SLOTS.includes(value as EquipmentSlot);

const isItemOption = (value: unknown): value is ItemOption => {
  if (!value || typeof value !== 'object') return false;
  const option = value as Partial<ItemOption>;
  return typeof option.stat === 'string' && STAT_KEYS.includes(option.stat as StatKey) && isFiniteNumber(option.value);
};

const isItem = (value: unknown): value is Item => {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<Item>;
  if (typeof item.id !== 'string' || typeof item.baseId !== 'string' || typeof item.name !== 'string') return false;
  if (typeof item.rarity !== 'string' || !RARITIES.includes(item.rarity as Rarity)) return false;
  if (typeof item.slot !== 'string' || !isEquipmentSlot(item.slot)) return false;
  if (!isFiniteNumber(item.itemLevel) || !isFiniteNumber(item.basePower) || !isFiniteNumber(item.baseDefense)) return false;
  if (!Array.isArray(item.options) || !item.options.every(isItemOption)) return false;
  if (item.gearType !== undefined && (typeof item.gearType !== 'string' || !GEAR_TYPES.includes(item.gearType as GearType))) return false;
  if (item.classRestriction !== undefined && (!Array.isArray(item.classRestriction) || !item.classRestriction.every((id) => typeof id === 'string' && CLASS_IDS.includes(id as ClassId)))) return false;
  if (item.uniqueEffectId !== undefined && typeof item.uniqueEffectId !== 'string') return false;
  if (item.uniqueEffectText !== undefined && typeof item.uniqueEffectText !== 'string') return false;
  if (item.setId !== undefined && typeof item.setId !== 'string') return false;
  if (item.setName !== undefined && typeof item.setName !== 'string') return false;
  return typeof item.flavor === 'string';
};

const sanitizeEquipment = (value: unknown): Equipment => {
  if (!value || typeof value !== 'object') return {};
  const result: Equipment = {};
  Object.entries(value as Record<string, unknown>).forEach(([slot, item]) => {
    if (isEquipmentSlot(slot) && isItem(item)) result[slot] = item;
  });
  return result;
};

export const loadSave = (): PersistentState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptySave();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptySave();
    const data = parsed as Partial<PersistentState>;
    return {
      version: 1,
      inventory: Array.isArray(data.inventory) ? data.inventory.filter(isItem).slice(0, MAX_INVENTORY) : [],
      equipment: sanitizeEquipment(data.equipment),
      unlockedDifficulty: typeof data.unlockedDifficulty === 'number' ? Math.max(1, Math.min(10, Math.floor(data.unlockedDifficulty))) : 1,
      completedDifficulties: Array.isArray(data.completedDifficulties)
        ? data.completedDifficulties.filter((value): value is number => typeof value === 'number' && value >= 1 && value <= 10)
        : [],
    };
  } catch {
    return createEmptySave();
  }
};

export const savePersistentState = (state: PersistentState) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be unavailable in private browsing; the active run still remains playable.
  }
};

export const cloneSave = (state: PersistentState): PersistentState => ({
  ...state,
  inventory: [...state.inventory],
  equipment: { ...state.equipment },
  completedDifficulties: [...state.completedDifficulties],
});
