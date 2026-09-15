import { useCallback, useEffect, useRef, useState } from 'react';
import GameCanvas from './components/GameCanvas';
import HudOverlay from './components/HudOverlay';
import InventoryPanel from './components/InventoryPanel';
import { CLASS_DEFINITIONS, CLASS_ORDER } from './data/classes';
import { DIFFICULTIES } from './data/difficulties';
import { canEquipItem } from './data/items';
import { cloneSave, loadSave, MAX_INVENTORY, savePersistentState } from './state/storage';
import type { ClassId, EquipmentSlot, GameHandle, Item, PersistentState, RuntimeHud, SkillChoice } from './types';

type Screen = 'menu' | 'class' | 'difficulty' | 'game' | 'clear' | 'gameover';

const EMPTY_HUD: RuntimeHud = {
  hp: 1, maxHp: 1, xp: 0, xpToNext: 40, level: 1, elapsed: 0, wave: 1, difficulty: 1, kills: 0,
  dodgeCharges: 2, dodgeMaxCharges: 2, skills: [], bossActive: false,
};

const formatTime = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [selectedClass, setSelectedClass] = useState<ClassId>('archer');
  const [selectedDifficulty, setSelectedDifficulty] = useState(1);
  const [save, setSave] = useState<PersistentState>(() => loadSave());
  const saveRef = useRef(save);
  const [hud, setHud] = useState<RuntimeHud>(EMPTY_HUD);
  const [levelChoices, setLevelChoices] = useState<SkillChoice[]>([]);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [pauseOverlay, setPauseOverlay] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [lastResult, setLastResult] = useState<{ kills: number; elapsed: number; difficulty: number }>({ kills: 0, elapsed: 0, difficulty: 1 });
  const gameHandleRef = useRef<GameHandle | null>(null);
  const [gameReady, setGameReady] = useState(false);

  const commitSave = useCallback((updater: (previous: PersistentState) => PersistentState) => {
    setSave((previous) => {
      const next = updater(previous);
      saveRef.current = next;
      savePersistentState(next);
      return next;
    });
  }, []);

  const onHud = useCallback((nextHud: RuntimeHud) => setHud(nextHud), []);

  const onItemPickup = useCallback((item: Item) => {
    if (saveRef.current.inventory.length >= MAX_INVENTORY) return false;
    const next = cloneSave(saveRef.current);
    next.inventory.push(item);
    saveRef.current = next;
    setSave(next);
    savePersistentState(next);
    return true;
  }, []);

  const onLevelUp = useCallback((choices: SkillChoice[]) => setLevelChoices(choices), []);

  const onEnd = useCallback((result: 'clear' | 'gameover', payload: { kills: number; elapsed: number; difficulty: number }) => {
    setLastResult(payload);
    setLevelChoices([]);
    setPauseOverlay(false);
    setInventoryOpen(false);
    if (result === 'clear') {
      commitSave((previous) => {
        const next = cloneSave(previous);
        next.unlockedDifficulty = Math.min(10, Math.max(next.unlockedDifficulty, payload.difficulty + 1));
        if (!next.completedDifficulties.includes(payload.difficulty)) next.completedDifficulties.push(payload.difficulty);
        return next;
      });
      setScreen('clear');
    } else setScreen('gameover');
  }, [commitSave]);

  const onNotice = useCallback((_message: string) => {
    // The Phaser HUD carries the visible notice. This hook keeps the bridge extensible for audio/logging.
  }, []);

  const onGameReady = useCallback((handle: GameHandle) => {
    gameHandleRef.current = handle;
    handle.updateEquipment(saveRef.current.equipment);
    handle.setPaused(pauseOverlay || inventoryOpen || levelChoices.length > 0);
    setGameReady(true);
  }, [inventoryOpen, levelChoices.length, pauseOverlay]);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    if (screen !== 'game') return undefined;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'i') {
        setInventoryOpen((open) => !open);
        return;
      }
      if (event.key === 'Escape') setPauseOverlay((paused) => !paused);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [screen]);

  useEffect(() => {
    if (screen !== 'game') return;
    gameHandleRef.current?.setPaused(pauseOverlay || inventoryOpen || levelChoices.length > 0);
  }, [screen, pauseOverlay, inventoryOpen, levelChoices.length]);

  const beginRun = () => {
    setHud(EMPTY_HUD);
    setLevelChoices([]);
    setPauseOverlay(false);
    setInventoryOpen(false);
    setGameReady(false);
    gameHandleRef.current = null;
    setRunKey((value) => value + 1);
    setScreen('game');
  };

  const chooseSkill = (index: number) => {
    gameHandleRef.current?.chooseSkill(index);
    setLevelChoices([]);
  };

  const toggleInventory = () => setInventoryOpen((open) => !open);

  const equipItem = (item: Item) => {
    if (!canEquipItem(item, selectedClass)) return;
    commitSave((previous) => {
      const next = cloneSave(previous);
      const itemIndex = next.inventory.findIndex((candidate) => candidate.id === item.id);
      if (itemIndex < 0) return previous;
      next.inventory.splice(itemIndex, 1);
      let slot = item.slot;
      if (slot === 'ring1' && next.equipment.ring1) slot = next.equipment.ring2 ? 'ring1' : 'ring2';
      if (slot === 'ring2' && next.equipment.ring2) slot = next.equipment.ring1 ? 'ring2' : 'ring1';
      const previousItem = next.equipment[slot];
      if (previousItem) next.inventory.push(previousItem);
      next.equipment[slot] = { ...item, slot };
      return next;
    });
  };

  const unequipItem = (slot: EquipmentSlot) => {
    commitSave((previous) => {
      if (previous.inventory.length >= MAX_INVENTORY || !previous.equipment[slot]) return previous;
      const next = cloneSave(previous);
      const item = next.equipment[slot];
      if (!item) return previous;
      delete next.equipment[slot];
      next.inventory.push(item);
      return next;
    });
  };

  const deleteItem = (item: Item) => {
    commitSave((previous) => {
      if (Object.values(previous.equipment).some((equipped) => equipped?.id === item.id)) return previous;
      if (!previous.inventory.some((candidate) => candidate.id === item.id)) return previous;
      const next = cloneSave(previous);
      next.inventory = next.inventory.filter((candidate) => candidate.id !== item.id);
      return next;
    });
  };

  const openArmory = () => setInventoryOpen(true);
  const closeArmory = () => setInventoryOpen(false);
  const restart = () => beginRun();

  return <div className="app-shell">
    {screen === 'menu' && <MainMenu save={save} onStart={() => setScreen('class')} onArmory={openArmory} onDifficulty={() => setScreen('difficulty')} />}
    {screen === 'class' && <ClassSelect selected={selectedClass} onSelect={setSelectedClass} onBack={() => setScreen('menu')} onNext={() => setScreen('difficulty')} />}
    {screen === 'difficulty' && <DifficultySelect save={save} selected={selectedDifficulty} onSelect={setSelectedDifficulty} onBack={() => setScreen('class')} onStart={beginRun} />}
      {screen === 'game' && <div className="game-screen">
      <GameCanvas classId={selectedClass} difficulty={selectedDifficulty} equipment={save.equipment} runKey={runKey} onReady={onGameReady} onHud={onHud} onLevelUp={onLevelUp} onItemPickup={onItemPickup} onEnd={onEnd} onNotice={onNotice} />
      <HudOverlay hud={hud} onPause={() => setPauseOverlay((paused) => !paused)} onInventory={toggleInventory} />
      {!gameReady && <div className="loading-overlay"><span className="loading-orb">✦</span><p>균열을 여는 중...</p></div>}
      {levelChoices.length > 0 && <LevelUpOverlay choices={levelChoices} level={hud.level} onChoose={chooseSkill} />}
      {pauseOverlay && levelChoices.length === 0 && <PauseOverlay onResume={() => setPauseOverlay(false)} onInventory={toggleInventory} onQuit={() => { gameHandleRef.current?.setPaused(true); setScreen('menu'); }} />}
    </div>}
    {screen === 'clear' && <ResultScreen kind="clear" result={lastResult} unlockedDifficulty={save.unlockedDifficulty} onContinue={() => { setSelectedDifficulty(Math.min(10, lastResult.difficulty + 1)); setScreen('difficulty'); }} onMenu={() => setScreen('menu')} onArmory={openArmory} />}
    {screen === 'gameover' && <ResultScreen kind="gameover" result={lastResult} unlockedDifficulty={save.unlockedDifficulty} onContinue={restart} onMenu={() => setScreen('menu')} onArmory={openArmory} />}
    {inventoryOpen && <InventoryPanel save={save} classId={selectedClass} onClose={closeArmory} onEquip={equipItem} onUnequip={unequipItem} onDelete={deleteItem} />}
  </div>;
}

function MainMenu({ save, onStart, onArmory, onDifficulty }: { save: PersistentState; onStart: () => void; onArmory: () => void; onDifficulty: () => void }) {
  return <main className="menu-screen">
    <div className="menu-noise" />
    <div className="menu-copy">
      <p className="eyebrow">PROTOTYPE 01 // SINGLE PLAYER SURVIVAL RPG</p>
      <h1><span>ASHEN</span><strong>EXPANSE</strong></h1>
      <p className="menu-lead">균열이 열리는 10분 동안 살아남아라.<br />죽은 별의 유물로 다음 사냥을 준비하라.</p>
      <div className="menu-actions"><button className="primary-button large" onClick={onStart}>새로운 사냥 시작 <span>→</span></button><button className="secondary-button" onClick={onArmory}>장비고 열기 <span>({save.inventory.length}/40)</span></button><button className="text-button menu-difficulty-button" onClick={onDifficulty}>난이도 {save.unlockedDifficulty}단계까지 해금됨</button></div>
    </div>
    <div className="menu-art" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-core">✦</div><div className="art-crosshair" /><span className="art-label label-top">THE RIFT / 01</span><span className="art-label label-bottom">NO SANCTUARY</span></div>
    <div className="menu-footer"><span>WASD / ARROW KEYS TO MOVE</span><span>SPACE TO DODGE</span><span>LOCAL SAVE ENABLED</span></div>
  </main>;
}

function ClassSelect({ selected, onSelect, onBack, onNext }: { selected: ClassId; onSelect: (id: ClassId) => void; onBack: () => void; onNext: () => void }) {
  return <main className="selection-screen"><HeaderKicker text="01 / SELECT YOUR VESSEL" onBack={onBack} /><div className="selection-heading"><p className="eyebrow">세 직업은 서로 다른 생존 방식을 가집니다</p><h2>누가 균열로 내려갈 것인가?</h2></div><div className="class-grid">{CLASS_ORDER.map((id) => { const definition = CLASS_DEFINITIONS[id]; return <button className={`class-card ${selected === id ? 'selected' : ''}`} key={id} onClick={() => onSelect(id)} style={{ '--class-color': definition.color, '--class-accent': definition.accent } as React.CSSProperties}><div className="class-card-glow" /><span className="class-symbol">{id === 'archer' ? '➶' : id === 'knight' ? '◈' : '✧'}</span><span className="class-index">0{CLASS_ORDER.indexOf(id) + 1}</span><h3>{definition.name}</h3><p className="class-title">{definition.title}</p><p>{definition.short}</p><div className="class-strengths">{definition.strengths.map((strength) => <span key={strength}>{strength}</span>)}</div><div className="class-base"><span>기본 무기</span><b>{definition.weaponText}</b></div></button>; })}</div><div className="selection-footer"><span>선택한 직업: <b style={{ color: CLASS_DEFINITIONS[selected].color }}>{CLASS_DEFINITIONS[selected].name}</b></span><button className="primary-button" onClick={onNext}>난이도 선택 <span>→</span></button></div></main>;
}

function DifficultySelect({ save, selected, onSelect, onBack, onStart }: { save: PersistentState; selected: number; onSelect: (level: number) => void; onBack: () => void; onStart: () => void }) {
  const selectedConfig = DIFFICULTIES[selected - 1];
  return <main className="selection-screen difficulty-screen"><HeaderKicker text="02 / ATTUNE THE RIFT" onBack={onBack} /><div className="selection-heading"><p className="eyebrow">클리어할 때마다 다음 균열이 열립니다</p><h2>어느 깊이까지 내려갈 것인가?</h2></div><div className="difficulty-list">{DIFFICULTIES.map((difficulty) => { const locked = difficulty.level > save.unlockedDifficulty; const completed = save.completedDifficulties.includes(difficulty.level); return <button className={`difficulty-card ${selected === difficulty.level ? 'selected' : ''} ${locked ? 'locked' : ''}`} key={difficulty.level} disabled={locked} onClick={() => onSelect(difficulty.level)}><span className="difficulty-number">{String(difficulty.level).padStart(2, '0')}</span><span className="difficulty-info"><b>{difficulty.name}</b><small>{difficulty.subtitle}</small></span><span className="difficulty-rating">위험도 <i>{'◆'.repeat(Math.min(5, Math.ceil(difficulty.level / 2)))}</i></span><span className="difficulty-reward">드랍 +{Math.round(difficulty.dropBonus * 100)}%</span>{locked ? <span className="lock-mark">잠김</span> : completed ? <span className="clear-mark">CLEAR</span> : null}</button>; })}</div><div className="difficulty-detail"><div><span className="eyebrow">선택한 균열</span><h3>{selectedConfig.name}</h3><p>{selectedConfig.subtitle} · 권장 장비 전투력 {selectedConfig.recommendedPower}</p></div><div className="difficulty-modifiers"><span>적 체력 <b>x{selectedConfig.enemyHealth.toFixed(2)}</b></span><span>적 공격력 <b>x{selectedConfig.enemyDamage.toFixed(2)}</b></span><span>등장 밀도 <b>x{selectedConfig.spawnRate.toFixed(2)}</b></span></div><button className="primary-button" onClick={onStart}>사냥 시작 <span>→</span></button></div></main>;
}

function HeaderKicker({ text, onBack }: { text: string; onBack: () => void }) {
  return <header className="selection-top"><button className="back-button" onClick={onBack}>← 뒤로</button><span>{text}</span><span className="top-brand">ASHEN EXPANSE</span></header>;
}

function LevelUpOverlay({ choices, level, onChoose }: { choices: SkillChoice[]; level: number; onChoose: (index: number) => void }) {
  return <div className="overlay-layer"><div className="levelup-panel"><p className="eyebrow">LEVEL {level} // CHOOSE AN AUGMENT</p><h2>새로운 공명을 선택하라</h2><p className="levelup-subtitle">이미 가진 스킬은 강화되고, 최대 5종까지 장착할 수 있습니다.</p><div className="skill-choice-grid">{choices.map((choice, index) => <button className="skill-choice" key={choice.id} onClick={() => onChoose(index)} style={{ '--skill-color': choice.color } as React.CSSProperties}><span className="choice-index">0{index + 1}</span><span className="choice-glyph">✦</span><span className="choice-type">{choice.isUpgrade ? `강화 · LV ${choice.level} → ${choice.level + 1}` : '새로운 스킬'}</span><h3>{choice.name}</h3><p>{choice.description}</p><span className="choice-cta">선택하기 →</span></button>)}</div></div></div>;
}

function PauseOverlay({ onResume, onInventory, onQuit }: { onResume: () => void; onInventory: () => void; onQuit: () => void }) {
  return <div className="overlay-layer pause-layer"><div className="pause-panel"><p className="eyebrow">RUN SUSPENDED</p><h2>잠시 숨을 고른다</h2><p>균열 안의 시간은 멈췄습니다.</p><div className="pause-actions"><button className="primary-button" onClick={onResume}>계속하기</button><button className="secondary-button" onClick={onInventory}>장비고</button><button className="text-button" onClick={onQuit}>메인 메뉴로</button></div></div></div>;
}

function ResultScreen({ kind, result, unlockedDifficulty, onContinue, onMenu, onArmory }: { kind: 'clear' | 'gameover'; result: { kills: number; elapsed: number; difficulty: number }; unlockedDifficulty: number; onContinue: () => void; onMenu: () => void; onArmory: () => void }) {
  const clear = kind === 'clear';
  return <main className={`result-screen ${clear ? 'clear-result' : 'gameover-result'}`}><div className="result-orbit" /><div className="result-content"><p className="eyebrow">{clear ? 'RIFT COLLAPSED // RUN COMPLETE' : 'SIGNAL LOST // RUN ENDED'}</p><div className="result-symbol">{clear ? '✦' : '×'}</div><h1>{clear ? '균열을 닫았다' : '어둠에 삼켜졌다'}</h1><p className="result-copy">{clear ? `난이도 ${result.difficulty}의 공허의 사냥꾼을 처치했습니다.` : '이번 사냥에서 얻은 유물은 장비고에 보관됩니다.'}</p><div className="result-metrics"><div><span>생존 시간</span><b>{formatTime(result.elapsed)}</b></div><div><span>처치 수</span><b>{result.kills}</b></div><div><span>해금 난이도</span><b>{unlockedDifficulty}</b></div></div><div className="result-actions"><button className="primary-button" onClick={onContinue}>{clear ? '다음 균열 도전' : '다시 도전'} <span>→</span></button><button className="secondary-button" onClick={onArmory}>획득 장비 확인</button><button className="text-button" onClick={onMenu}>메인 메뉴</button></div></div></main>;
}
