# Ashen Expanse

React + TypeScript + Phaser 기반의 탑다운 생존 RPG 프로토타입입니다.

## 실행

```bash
npm install
npm run dev
```

검증 명령:

```bash
npm run typecheck
npm run lint
npm run build
```

## 조작

- `WASD` 또는 방향키: 이동
- `SPACE`: 회피
- `I`: 장비고 열기
- `ESC`: 일시정지
- 레벨업 선택지와 아이템은 마우스로 조작

## 구조

- `src/data`: 직업, 스킬, 적, 난이도, 드랍, 아이템 콘텐츠 데이터
- `src/game/GameScene.ts`: Phaser 전투, 웨이브, 투사체, 드랍, 레벨업, 보스
- `src/game/stats.ts`: 장비와 세트 효과를 포함한 전투력 계산
- `src/components`: Phaser 브리지, HUD, 인벤토리/장비 UI
- `src/state/storage.ts`: 손상 데이터 방어를 포함한 localStorage 저장

게임은 600초 생존 런이며 510초에 보스가 등장합니다. 난이도 1 클리어 시 다음 난이도가 해금되고, 일반/레어/유니크/세트 드랍은 `src/data/drops.ts`에서 조정할 수 있습니다.
