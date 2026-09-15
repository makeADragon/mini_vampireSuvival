import type { EnemyKind } from '../types';

export interface EnemyDefinition {
  kind: EnemyKind;
  name: string;
  hp: number;
  damage: number;
  speed: number;
  radius: number;
  xp: number;
  color: number;
  contactCooldown: number;
}

export const ENEMY_DEFINITIONS: Record<EnemyKind, EnemyDefinition> = {
  crawler: { kind: 'crawler', name: '재의 벌레', hp: 32, damage: 8, speed: 42, radius: 12, xp: 10, color: 0x9e5861, contactCooldown: 850 },
  skitter: { kind: 'skitter', name: '균열 추적자', hp: 21, damage: 6, speed: 72, radius: 9, xp: 8, color: 0xc17861, contactCooldown: 650 },
  brute: { kind: 'brute', name: '검은 거구', hp: 105, damage: 17, speed: 30, radius: 19, xp: 26, color: 0x634b66, contactCooldown: 1100 },
  elite: { kind: 'elite', name: '타락한 감시자', hp: 260, damage: 28, speed: 55, radius: 23, xp: 72, color: 0xdda148, contactCooldown: 800 },
  boss: { kind: 'boss', name: '공허의 사냥꾼', hp: 4200, damage: 42, speed: 38, radius: 42, xp: 420, color: 0xd44d79, contactCooldown: 900 },
};

export const WAVE_NAMES = ['균열의 전조', '잿빛 무리', '붉은 사냥', '검은 폭풍', '왕좌의 수호자', '공허의 문'];
