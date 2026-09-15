import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { CLASS_DEFINITIONS } from '../data/classes';
import { RARITY_COLORS, RARITY_LABELS, SET_ITEMS, SLOT_LABELS, STAT_LABELS, canEquipItem } from '../data/items';
import { getSetBonusStates } from '../game/stats';
import { MAX_INVENTORY } from '../state/storage';
import type { ClassId, EquipmentSlot, Item, PersistentState, Rarity } from '../types';

interface InventoryPanelProps {
  save: PersistentState;
  classId?: ClassId;
  onClose: () => void;
  onEquip: (item: Item) => void;
  onUnequip: (slot: EquipmentSlot) => void;
  onDelete: (item: Item) => void;
}

const SLOT_ORDER: EquipmentSlot[] = ['helmet', 'weapon', 'armor', 'shield', 'amulet', 'ring1', 'ring2', 'gloves', 'belt', 'boots'];

const formatOption = (stat: keyof typeof STAT_LABELS, value: number) => {
  const percentStats = ['attackSpeed', 'critChance', 'skillDamage', 'cooldownReduction', 'damageReduction'];
  if (percentStats.includes(stat)) return `+${Math.round(value * 100)}%`;
  return `+${Number.isInteger(value) ? value : value.toFixed(2)}`;
};

const itemStyle = (item: Item): CSSProperties => ({ '--rarity-color': RARITY_COLORS[item.rarity] } as CSSProperties);

export default function InventoryPanel({ save, classId = 'archer', onClose, onEquip, onUnequip, onDelete }: InventoryPanelProps) {
  const [filter, setFilter] = useState<Rarity | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(save.inventory[0]?.id ?? Object.values(save.equipment)[0]?.id ?? null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const selected = useMemo(() => {
    const equipped = Object.values(save.equipment).find((item) => item?.id === selectedId);
    return save.inventory.find((item) => item.id === selectedId) ?? equipped;
  }, [save, selectedId]);
  const filteredInventory = filter === 'all' ? save.inventory : save.inventory.filter((item) => item.rarity === filter);
  const setStates = getSetBonusStates(save.equipment, classId);
  const setCounts = new Map(setStates.map((state) => [state.setId, state.count]));
  const selectedSlot = selected?.slot;
  const equippedComparison = selected && selectedSlot ? save.equipment[selectedSlot] : undefined;
  const selectedIsEquipped = Boolean(selected && Object.values(save.equipment).some((item) => item?.id === selected.id));
  const currentClass = CLASS_DEFINITIONS[classId];

  const displaySlotLabel = (slot: EquipmentSlot) => slot === 'shield' && classId === 'archer' ? '화살통' : SLOT_LABELS[slot];

  return (
    <div className="modal-backdrop inventory-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="inventory-panel" role="dialog" aria-modal="true" aria-label="장비 및 인벤토리">
        <header className="panel-header">
          <div><p className="eyebrow">ARMORY // PERSISTENT LOADOUT</p><h2>장비고</h2></div>
          <div className="panel-header-actions"><span className="inventory-count">{save.inventory.length} / {MAX_INVENTORY}</span><button className="icon-button" onClick={onClose} aria-label="닫기">×</button></div>
        </header>
        <div className="inventory-layout">
          <aside className="equipment-column">
            <div className="column-heading"><span>장착 장비</span><small>{currentClass.name} 세팅</small></div>
            <div className="equipment-grid">
              {SLOT_ORDER.map((slot) => {
                const item = save.equipment[slot];
                const allowed = item ? canEquipItem(item, classId) : true;
                return (
                  <div className={`equipment-slot ${item ? 'filled' : ''} ${allowed ? '' : 'invalid'}`} key={slot} onClick={() => item && setSelectedId(item.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
                    const id = event.dataTransfer.getData('item-id');
                    const dropped = save.inventory.find((candidate) => candidate.id === id);
                    if (dropped) onEquip(dropped);
                  }}>
                    <span className="slot-label">{displaySlotLabel(slot)}</span>
                    {item ? <><span className="equipment-gem" style={itemStyle(item)}>{item.name.slice(0, 1)}</span><b style={{ color: RARITY_COLORS[item.rarity] }}>{item.name}</b><small>{RARITY_LABELS[item.rarity]} · Lv.{item.itemLevel}</small></> : <span className="empty-slot">비어 있음</span>}
                  </div>
                );
              })}
            </div>
            <div className="set-summary">
              <div className="column-heading"><span>세트 공명</span><small>장착 중인 효과</small></div>
              {SET_ITEMS.map((set) => {
                const count = setCounts.get(set.id) ?? 0;
                return <div className="set-summary-row" key={set.id}><div><b style={{ color: '#72db9b' }}>{set.name}</b><span>{count} / {set.slots.length} 부위</span></div><div className="set-pips">{set.thresholds.map((threshold) => <i className={count >= threshold.count ? 'active' : ''} key={threshold.count}>{threshold.count}</i>)}</div></div>;
              })}
            </div>
          </aside>
          <main className="inventory-column">
            <div className="column-heading inventory-heading"><div><span>보관함</span><small>클릭하여 상세 정보 · 장착</small></div><div className="filter-row">{(['all', 'common', 'rare', 'unique', 'set'] as const).map((value) => <button className={filter === value ? 'active' : ''} key={value} onClick={() => setFilter(value)}>{value === 'all' ? '전체' : RARITY_LABELS[value]}</button>)}</div></div>
            <div className="inventory-grid">
              {Array.from({ length: MAX_INVENTORY }, (_, index) => {
                const item = filteredInventory[index];
                return <div className={`inventory-slot ${item ? 'has-item' : ''} ${selected?.id === item?.id ? 'selected' : ''}`} key={item?.id ?? `empty-${index}`} draggable={Boolean(item)} onDragStart={(event) => { if (item) { event.dataTransfer.setData('item-id', item.id); setSelectedId(item.id); } }} onClick={() => item && setSelectedId(item.id)}>
                  {item ? <span className="inventory-item" style={itemStyle(item)}><strong style={{ color: RARITY_COLORS[item.rarity] }}>{item.name.slice(0, 1)}</strong><small>{item.name}</small></span> : <span className="slot-index">{String(index + 1).padStart(2, '0')}</span>}
                </div>;
              })}
            </div>
          </main>
          <aside className="item-detail-column">
            {selected ? <ItemDetail item={selected} comparison={equippedComparison?.id === selected.id ? undefined : equippedComparison} classId={classId} selectedIsEquipped={selectedIsEquipped} setCount={selected.setId ? setCounts.get(selected.setId) ?? 0 : 0} deletePending={deleteConfirmId === selected.id} onEquip={onEquip} onUnequip={onUnequip} onRequestDelete={() => setDeleteConfirmId(selected.id)} onCancelDelete={() => setDeleteConfirmId(null)} onDelete={() => { onDelete(selected); setDeleteConfirmId(null); }} /> : <div className="empty-detail"><span className="detail-orb">◈</span><p>아이템을 선택하면<br />상세 정보가 표시됩니다.</p></div>}
          </aside>
        </div>
      </section>
    </div>
  );
}

function ItemDetail({ item, comparison, classId, selectedIsEquipped, setCount, deletePending, onEquip, onUnequip, onRequestDelete, onCancelDelete, onDelete }: { item: Item; comparison?: Item; classId: ClassId; selectedIsEquipped: boolean; setCount: number; deletePending: boolean; onEquip: (item: Item) => void; onUnequip: (slot: EquipmentSlot) => void; onRequestDelete: () => void; onCancelDelete: () => void; onDelete: () => void }) {
  const valid = canEquipItem(item, classId);
  return <div className="item-detail">
    <div className="detail-rarity" style={{ color: RARITY_COLORS[item.rarity] }}>{RARITY_LABELS[item.rarity]} · ITEM LEVEL {item.itemLevel}</div>
    <h3 style={{ color: RARITY_COLORS[item.rarity] }}>{item.name}</h3>
    <div className="detail-slot">{item.slot === 'shield' && classId === 'archer' ? '화살통' : SLOT_LABELS[item.slot]} <span>기본 전투력 {item.basePower}</span></div>
    <div className="detail-stat-block"><div><span>공격력</span><b>{item.basePower || '-'}</b></div><div><span>방어력</span><b>{item.baseDefense || '-'}</b></div></div>
    {item.options.length > 0 && <div className="detail-options">{item.options.map((option, index) => <p key={`${option.stat}-${index}`}><span>+</span> {STAT_LABELS[option.stat]} <b>{formatOption(option.stat, option.value)}</b></p>)}</div>}
    {item.uniqueEffectText && <div className="special-effect"><strong>◆ 고유 효과</strong><p>{item.uniqueEffectText}</p></div>}
    {item.setId && <div className="set-effect-detail"><strong>▣ {item.setName} 세트 · 현재 {setCount} / {SET_ITEMS.find((set) => set.id === item.setId)?.slots.length ?? 0}</strong><p>{item.flavor}</p><SetThresholds setId={item.setId} count={setCount} /></div>}
    <p className="item-flavor">“{item.flavor}”</p>
    <div className="detail-actions">
      {valid && !selectedIsEquipped ? <button className="primary-button compact" onClick={() => onEquip(item)}>장착하기</button> : !valid ? <span className="invalid-label">현재 직업은 사용할 수 없음</span> : <span className="equipped-label">현재 장착 중</span>}
      {comparison && <div className="comparison"><span>현재 장비</span><b style={{ color: RARITY_COLORS[comparison.rarity] }}>{comparison.name}</b><small>교체 시 기존 장비는 인벤토리로 이동</small></div>}
    </div>
    {selectedIsEquipped && <button className="text-button" onClick={() => onUnequip(item.slot)}>장착 해제</button>}
    {!selectedIsEquipped && (deletePending ? <div className="delete-confirm"><strong>이 아이템을 삭제할까요?</strong><span>삭제 후 복구할 수 없습니다.</span><div><button className="danger-button" onClick={onDelete}>삭제 확인</button><button className="text-button" onClick={onCancelDelete}>취소</button></div></div> : <button className="danger-text-button" onClick={onRequestDelete}>아이템 삭제</button>)}
  </div>;
}

function SetThresholds({ setId, count }: { setId: string; count: number }) {
  const set = SET_ITEMS.find((candidate) => candidate.id === setId);
  if (!set) return null;
  return <div className="set-thresholds">{set.thresholds.map((threshold) => <span className={count >= threshold.count ? 'active' : ''} key={threshold.count}><b>{threshold.count}세트</b> {threshold.text}</span>)}</div>;
}
