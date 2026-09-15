import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { GameScene } from '../game/GameScene';
import type { ClassId, Equipment, GameCallbacks, GameHandle } from '../types';

interface GameCanvasProps extends GameCallbacks {
  classId: ClassId;
  difficulty: number;
  equipment: Equipment;
  runKey: number;
  onReady: (handle: GameHandle) => void;
}

export default function GameCanvas({ classId, difficulty, equipment, runKey, onReady, ...callbacks }: GameCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const handleRef = useRef<GameHandle | null>(null);
  const callbacksRef = useRef(callbacks);
  const onReadyRef = useRef(onReady);
  callbacksRef.current = callbacks;
  onReadyRef.current = onReady;

  useEffect(() => {
    if (!hostRef.current) return undefined;
    const sceneCallbacks: GameCallbacks = {
      onHud: (hud) => callbacksRef.current.onHud(hud),
      onLevelUp: (choices) => callbacksRef.current.onLevelUp(choices),
      onItemPickup: (item) => callbacksRef.current.onItemPickup(item),
      onEnd: (result, payload) => callbacksRef.current.onEnd(result, payload),
      onNotice: (message) => callbacksRef.current.onNotice?.(message),
    };
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      width: 960,
      height: 540,
      parent: hostRef.current,
      backgroundColor: '#0a111d',
      render: { antialias: true, pixelArt: false },
      physics: { default: 'arcade', arcade: { debug: false } },
      scene: [],
      scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
    });
    gameRef.current = game;
    game.scene.add('GameScene', GameScene, false);
    game.scene.start('GameScene', { classId, difficulty, equipment, callbacks: sceneCallbacks });

    const readyTimer = window.setInterval(() => {
      const scene = game.scene.getScene('GameScene') as GameScene | undefined;
      if (!scene || !scene.sys.isActive()) return;
      const handle: GameHandle = {
        chooseSkill: (index) => scene.chooseSkill(index),
        setPaused: (paused) => scene.setPaused(paused),
        updateEquipment: (nextEquipment) => scene.updateEquipment(nextEquipment),
        getScene: () => scene,
      };
      handleRef.current = handle;
      onReadyRef.current(handle);
      window.clearInterval(readyTimer);
    }, 50);

    return () => {
      window.clearInterval(readyTimer);
      handleRef.current = null;
      gameRef.current?.destroy(true);
      gameRef.current = null;
    };
  }, [classId, difficulty, runKey]);

  useEffect(() => {
    handleRef.current?.updateEquipment(equipment);
  }, [equipment]);

  return <div ref={hostRef} className="phaser-host" aria-label="Ashen Expanse game canvas" />;
}
