import Phaser from 'phaser';
import { getClassDefinition } from '../data/classes';
import { ENEMY_DEFINITIONS } from '../data/enemies';
import { createLoot, RARITY_COLORS } from '../data/items';
import { DROP_CONFIG } from '../data/drops';
import { CLASS_SKILLS, SKILL_DEFINITIONS } from '../data/skills';
import { getDifficulty } from '../data/difficulties';
import { getDerivedStats, getSkillCooldown } from './stats';
import type {
  ClassId, Equipment, EnemyKind, GameCallbacks, HudSkill, Item, RuntimeHud, SkillChoice, SkillId, SkillState,
} from '../types';

const WORLD_WIDTH = 2600;
const WORLD_HEIGHT = 1800;
const PLAYER_TEXTURE_SIZE = 72;

interface SceneInitData {
  classId: ClassId;
  difficulty: number;
  equipment: Equipment;
  callbacks: GameCallbacks;
}

interface Hazard {
  circle: Phaser.GameObjects.Arc;
  x: number;
  y: number;
  radius: number;
  damagePerTick: number;
  remaining: number;
  tick: number;
  color: number;
}

export class GameScene extends Phaser.Scene {
  private classId!: ClassId;
  private difficultyLevel = 1;
  private difficultyConfig = getDifficulty(1);
  private equipment: Equipment = {};
  private callbacks!: GameCallbacks;
  private player!: Phaser.Physics.Arcade.Sprite;
  private playerAura!: Phaser.GameObjects.Arc;
  private enemies!: Phaser.Physics.Arcade.Group;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private stats = getDerivedStats('archer', {});
  private skills: SkillState[] = [];
  private pendingChoices: SkillChoice[] = [];
  private hazards: Hazard[] = [];
  private hp = 1;
  private level = 1;
  private xp = 0;
  private xpToNext = 40;
  private elapsed = 0;
  private kills = 0;
  private attackTimer = 0;
  private spawnTimer = 0;
  private hudTimer = 0;
  private noticeTimer = 0;
  private dodgeCharges = 2;
  private dodgeRechargeTimer = 0;
  private invulnerableUntil = 0;
  private powerBoostUntil = 0;
  private blockedPickupNoticeTimer = 0;
  private bossSpawned = false;
  private clearAtElapsed: number | null = null;
  private ended = false;
  private paused = false;
  private facing = new Phaser.Math.Vector2(1, 0);
  private notice = '';
  private nextObjectId = 0;

  constructor() {
    super('GameScene');
  }

  init(data: SceneInitData) {
    this.classId = data.classId;
    this.difficultyLevel = data.difficulty;
    this.difficultyConfig = getDifficulty(data.difficulty);
    this.equipment = data.equipment;
    this.callbacks = data.callbacks;
    this.stats = getDerivedStats(this.classId, this.equipment, []);
    this.skills = [{ id: 'dodge', level: 1, cooldownRemaining: 0 }];
    this.hp = this.stats.maxHp;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 40;
    this.elapsed = 0;
    this.kills = 0;
    this.attackTimer = 0.4;
    this.spawnTimer = 0;
    this.hudTimer = 0;
    this.noticeTimer = 0;
    this.dodgeCharges = this.getMaxDodgeCharges();
    this.dodgeRechargeTimer = 0;
    this.invulnerableUntil = 0;
    this.powerBoostUntil = 0;
    this.blockedPickupNoticeTimer = 0;
    this.bossSpawned = false;
    this.clearAtElapsed = null;
    this.ended = false;
    this.paused = false;
    this.facing = new Phaser.Math.Vector2(1, 0);
    this.notice = '';
    this.hazards = [];
  }

  create() {
    this.createTextures();
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.createArena();
    this.enemies = this.physics.add.group({ maxSize: 220, runChildUpdate: false });
    this.projectiles = this.physics.add.group({ maxSize: 120, runChildUpdate: false });
    this.pickups = this.physics.add.group({ maxSize: 500, runChildUpdate: false });

    const centerX = WORLD_WIDTH / 2;
    const centerY = WORLD_HEIGHT / 2;
    this.player = this.physics.add.sprite(centerX, centerY, `player-${this.classId}`);
    this.player.setDepth(10).setCollideWorldBounds(true);
    (this.player.body as Phaser.Physics.Arcade.Body).setCircle(18, 18, 18);
    const classColor = Phaser.Display.Color.HexStringToColor(getClassDefinition(this.classId).color).color;
    this.playerAura = this.add.circle(centerX, centerY, 31, classColor, 0.12).setDepth(9).setStrokeStyle(2, classColor, 0.35);
    this.tweens.add({ targets: this.playerAura, scale: 1.14, alpha: 0.22, duration: 1050, yoyo: true, repeat: -1 });
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);

    this.keys = this.input.keyboard!.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      upArrow: Phaser.Input.Keyboard.KeyCodes.UP,
      downArrow: Phaser.Input.Keyboard.KeyCodes.DOWN,
      leftArrow: Phaser.Input.Keyboard.KeyCodes.LEFT,
      rightArrow: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      dodge: Phaser.Input.Keyboard.KeyCodes.SPACE,
    }) as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.keyboard!.on('keydown-SPACE', () => this.tryDodge());

    this.physics.add.overlap(this.projectiles, this.enemies, (projectile, enemy) => {
      this.handleProjectileHit(projectile as Phaser.Physics.Arcade.Sprite, enemy as Phaser.Physics.Arcade.Sprite);
    });

    this.emitHud();
    this.setNotice(`${getClassDefinition(this.classId).name}의 생존 기록을 시작합니다`);
  }

  update(_time: number, delta: number) {
    if (this.ended || this.paused) return;
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;
    this.hudTimer -= dt;
    this.noticeTimer -= dt;
    this.blockedPickupNoticeTimer -= dt;
    this.spawnTimer -= dt;
    this.attackTimer -= dt;
    this.dodgeRechargeTimer += dt;

    this.updatePlayerMovement();
    this.playerAura?.setPosition(this.player.x, this.player.y);
    if (this.attackTimer <= 0) {
      this.performAttack();
      this.attackTimer = this.stats.attackSpeed;
    }
    this.updateEnemies(dt);
    this.updateProjectiles();
    this.updatePickups(dt);
    this.updateHazards(dt);
    this.updateSkills(dt);
    this.updateDodgeRecharge();

    if (this.spawnTimer <= 0) {
      this.spawnEnemy();
      const pressure = Math.min(0.55, this.elapsed / 1100);
      this.spawnTimer = Math.max(0.18, (0.72 - pressure) / this.difficultyConfig.spawnRate);
      if (this.elapsed > 90 && Math.random() < this.difficultyConfig.spawnRate * 0.18) this.spawnEnemy();
    }

    if (!this.bossSpawned && this.elapsed >= DROP_CONFIG.bossSpawnSeconds) this.spawnBoss();
    if (this.clearAtElapsed !== null && this.elapsed >= this.clearAtElapsed) {
      this.finish('clear');
      return;
    }
    if (this.bossSpawned && this.elapsed >= DROP_CONFIG.stageSeconds && this.enemies.getChildren().some((child) => (child as Phaser.Physics.Arcade.Sprite).active && (child as Phaser.Physics.Arcade.Sprite).getData('kind') === 'boss')) {
      this.setNotice('균열의 시간이 다했습니다');
      this.finish('gameover');
      return;
    }
    if (this.hudTimer <= 0) this.emitHud();
  }

  chooseSkill(index: number) {
    if (!this.paused || !this.pendingChoices[index]) return;
    const choice = this.pendingChoices[index];
    const owned = this.skills.find((skill) => skill.id === choice.id);
    if (owned) owned.level = Math.min(SKILL_DEFINITIONS[choice.id].maxLevel, owned.level + 1);
    else if (this.skills.length < 5) this.skills.push({ id: choice.id, level: 1, cooldownRemaining: 0 });
    this.pendingChoices = [];
    this.refreshStats();
    if (this.hasUnique('crown-of-echoes')) this.skills.forEach((skill) => { skill.cooldownRemaining *= 0.8; });
    this.paused = false;
    this.physics.world.isPaused = false;
    this.scene.resume();
    this.setNotice(`${SKILL_DEFINITIONS[choice.id].name} ${owned ? '강화' : '습득'}`);
    this.checkForQueuedLevelUp();
    this.emitHud();
  }

  setPaused(paused: boolean) {
    if (this.ended || this.pendingChoices.length > 0) return;
    this.paused = paused;
    this.physics.world.isPaused = paused;
    if (paused) this.player?.setVelocity(0, 0);
    if (paused) this.scene.pause();
    else this.scene.resume();
  }

  updateEquipment(equipment: Equipment) {
    this.equipment = equipment;
    const oldMax = this.stats.maxHp;
    this.refreshStats();
    this.hp = Math.min(this.stats.maxHp, this.hp + Math.max(0, this.stats.maxHp - oldMax));
    this.emitHud();
  }

  getScene() {
    return this;
  }

  private createTextures() {
    this.createPlayerTexture(`player-${this.classId}`, this.classId);
    this.createCircleTexture('projectile-arrow', 14, 0x9ae9ff);
    this.createCircleTexture('projectile-magic', 18, 0xe7b9ff);
    this.createCircleTexture('projectile-blade', 18, 0xffd47d);
    this.createCircleTexture('pickup-xp', 13, 0x78d5a0);
    this.createCircleTexture('pickup-item', 18, 0xe3af5b);
    (Object.keys(ENEMY_DEFINITIONS) as EnemyKind[]).forEach((kind) => {
      const size = kind === 'boss' ? 86 : kind === 'elite' ? 52 : 40;
      this.createCircleTexture(`enemy-${kind}`, size, ENEMY_DEFINITIONS[kind].color);
    });
  }

  private createPlayerTexture(key: string, classId: ClassId) {
    if (this.textures.exists(key)) return;
    const definition = getClassDefinition(classId);
    const color = Phaser.Display.Color.HexStringToColor(definition.color).color;
    const graphics = this.make.graphics({ x: 0, y: 0 });
    graphics.fillStyle(0x050b13, 0.55);
    graphics.fillCircle(36, 39, 27);

    if (classId === 'archer') {
      graphics.fillStyle(0x14536c, 1);
      graphics.fillTriangle(36, 29, 11, 68, 61, 68);
      graphics.fillStyle(0x278eaa, 1);
      graphics.fillTriangle(36, 35, 21, 66, 51, 66);
      graphics.fillStyle(color, 1);
      graphics.fillCircle(36, 28, 14);
      graphics.fillStyle(0x092432, 1);
      graphics.fillTriangle(16, 24, 56, 24, 36, 5);
      graphics.fillRect(18, 21, 36, 6);
      graphics.lineStyle(3, 0xd9f7ff, 0.95);
      graphics.strokeCircle(54, 37, 17);
      graphics.lineStyle(2, 0x91e9ff, 0.9);
      graphics.lineBetween(54, 20, 54, 54);
      graphics.lineBetween(40, 37, 67, 37);
    } else if (classId === 'knight') {
      graphics.fillStyle(0x7a4d27, 1);
      graphics.fillTriangle(36, 3, 53, 15, 47, 27);
      graphics.fillStyle(0x536b7c, 1);
      graphics.fillTriangle(36, 28, 14, 68, 58, 68);
      graphics.fillStyle(0xc28b42, 1);
      graphics.fillCircle(36, 27, 17);
      graphics.fillStyle(0x1b2937, 1);
      graphics.fillRect(18, 21, 36, 13);
      graphics.fillStyle(0xd8e4e7, 1);
      graphics.fillRect(34, 23, 4, 14);
      graphics.fillStyle(0xa96e31, 1);
      graphics.fillTriangle(15, 36, 4, 51, 21, 61);
      graphics.fillStyle(0xe4bd61, 1);
      graphics.fillTriangle(13, 40, 8, 50, 18, 55);
      graphics.lineStyle(2, 0xf4d891, 0.85);
      graphics.strokeCircle(36, 50, 14);
    } else {
      graphics.fillStyle(0x5d2b8c, 1);
      graphics.fillTriangle(36, 27, 10, 68, 62, 68);
      graphics.fillStyle(0x8b4fba, 1);
      graphics.fillTriangle(36, 34, 23, 67, 49, 67);
      graphics.fillStyle(color, 1);
      graphics.fillCircle(36, 27, 14);
      graphics.fillStyle(0x261538, 1);
      graphics.fillTriangle(16, 26, 56, 26, 36, 4);
      graphics.lineStyle(3, 0xc795ff, 0.9);
      graphics.lineBetween(57, 25, 63, 66);
      graphics.fillStyle(0xf2c8ff, 1);
      graphics.fillCircle(57, 23, 7);
      graphics.fillStyle(0xffffff, 0.95);
      graphics.fillCircle(57, 23, 2);
    }

    graphics.lineStyle(2, 0xffffff, 0.32);
    graphics.strokeCircle(36, 36, 31);
    graphics.generateTexture(key, PLAYER_TEXTURE_SIZE, PLAYER_TEXTURE_SIZE);
    graphics.destroy();
  }

  private createCircleTexture(key: string, size: number, color: number) {
    if (this.textures.exists(key)) return;
    const graphics = this.make.graphics({ x: 0, y: 0 });
    graphics.fillStyle(color, 1);
    graphics.fillCircle(size / 2, size / 2, size / 2 - 1);
    graphics.lineStyle(2, 0xffffff, 0.3);
    graphics.strokeCircle(size / 2, size / 2, size / 2 - 2);
    graphics.generateTexture(key, size, size);
    graphics.destroy();
  }

  private createArena() {
    this.add.rectangle(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, WORLD_WIDTH, WORLD_HEIGHT, 0x0a111d).setDepth(-20);
    const grid = this.add.graphics().setDepth(-19);
    grid.lineStyle(1, 0x20344a, 0.35);
    for (let x = 0; x <= WORLD_WIDTH; x += 80) grid.lineBetween(x, 0, x, WORLD_HEIGHT);
    for (let y = 0; y <= WORLD_HEIGHT; y += 80) grid.lineBetween(0, y, WORLD_WIDTH, y);
    grid.lineStyle(3, 0x3a5367, 0.5);
    grid.strokeRect(14, 14, WORLD_WIDTH - 28, WORLD_HEIGHT - 28);
    const sigil = this.add.circle(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 210, 0x172b3a, 0.38).setDepth(-18);
    this.tweens.add({ targets: sigil, scale: 1.15, alpha: 0.2, duration: 2800, yoyo: true, repeat: -1 });
  }

  private updatePlayerMovement() {
    const horizontal = Number(this.keys.right.isDown || this.keys.rightArrow.isDown) - Number(this.keys.left.isDown || this.keys.leftArrow.isDown);
    const vertical = Number(this.keys.down.isDown || this.keys.downArrow.isDown) - Number(this.keys.up.isDown || this.keys.upArrow.isDown);
    const direction = new Phaser.Math.Vector2(horizontal, vertical);
    if (direction.lengthSq() > 0) {
      direction.normalize();
      this.facing.copy(direction);
      this.player.setVelocity(direction.x * this.stats.moveSpeed, direction.y * this.stats.moveSpeed);
    } else {
      this.player.setVelocity(0, 0);
    }
  }

  private updateEnemies(dt: number) {
    this.enemies.children.each((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) return true;
      const kind = enemy.getData('kind') as EnemyKind;
      const definition = ENEMY_DEFINITIONS[kind];
      const stunUntil = Number(enemy.getData('stunUntil') ?? 0);
      const slowUntil = Number(enemy.getData('slowUntil') ?? 0);
      const now = this.time.now;
      if (stunUntil > now) {
        enemy.setVelocity(0, 0);
      } else {
        const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
        const slow = slowUntil > now ? 0.45 : 1;
        enemy.setVelocity(Math.cos(angle) * definition.speed * slow, Math.sin(angle) * definition.speed * slow);
      }
      const contactTimer = Number(enemy.getData('contactTimer') ?? 0) - dt * 1000;
      enemy.setData('contactTimer', contactTimer);
      if (Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y) < definition.radius + 18 && contactTimer <= 0) {
        this.takePlayerDamage(definition.damage * this.difficultyConfig.enemyDamage);
        enemy.setData('contactTimer', definition.contactCooldown);
        this.createHitFlash(this.player.x, this.player.y, 0xff5368, 24);
      }
      return true;
    });
  }

  private updateProjectiles() {
    this.projectiles.children.each((child) => {
      const projectile = child as Phaser.Physics.Arcade.Sprite;
      if (!projectile.active) return true;
      const age = Number(projectile.getData('age') ?? 0) + 1;
      projectile.setData('age', age);
      if (age > 180 || projectile.x < -40 || projectile.y < -40 || projectile.x > WORLD_WIDTH + 40 || projectile.y > WORLD_HEIGHT + 40) projectile.destroy();
      return true;
    });
  }

  private updatePickups(dt: number) {
    this.pickups.children.each((child) => {
      const pickup = child as Phaser.Physics.Arcade.Sprite;
      if (!pickup.active) return true;
      const distance = Phaser.Math.Distance.Between(pickup.x, pickup.y, this.player.x, this.player.y);
      const radius = this.stats.pickupRadius + (pickup.getData('type') === 'item' ? 6 : 0);
      if (distance < radius && distance > 5) {
        const angle = Phaser.Math.Angle.Between(pickup.x, pickup.y, this.player.x, this.player.y);
        const speed = Math.min(420, 90 + (radius - distance) * 2);
        pickup.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
      } else pickup.setVelocity(0, 0);
      if (distance < 24) this.collectPickup(pickup);
      return true;
    });
    void dt;
  }

  private updateHazards(dt: number) {
    for (let index = this.hazards.length - 1; index >= 0; index -= 1) {
      const hazard = this.hazards[index];
      hazard.remaining -= dt;
      hazard.tick -= dt;
      hazard.circle.setAlpha(Math.max(0.12, Math.min(0.5, hazard.remaining / 5)));
      if (hazard.tick <= 0) {
        hazard.tick = 0.45;
        this.enemies.children.each((child) => {
          const enemy = child as Phaser.Physics.Arcade.Sprite;
          if (enemy.active && Phaser.Math.Distance.Between(enemy.x, enemy.y, hazard.x, hazard.y) < hazard.radius) this.damageEnemy(enemy, hazard.damagePerTick, 'hazard');
          return true;
        });
      }
      if (hazard.remaining <= 0) {
        hazard.circle.destroy();
        this.hazards.splice(index, 1);
      }
    }
  }

  private updateSkills(dt: number) {
    for (const skill of this.skills) {
      if (skill.id === 'dodge' || skill.id === 'magnet') continue;
      if (SKILL_DEFINITIONS[skill.id].cooldown <= 0) continue;
      skill.cooldownRemaining = Math.max(0, skill.cooldownRemaining - dt);
      if (skill.cooldownRemaining <= 0) {
        this.castSkill(skill);
        skill.cooldownRemaining = getSkillCooldown(skill.id, skill.level, this.stats);
      }
    }
  }

  private updateDodgeRecharge() {
    const maxCharges = this.getMaxDodgeCharges();
    if (this.dodgeCharges >= maxCharges) {
      this.dodgeRechargeTimer = 0;
      return;
    }
    if (this.dodgeRechargeTimer >= 5) {
      this.dodgeCharges += 1;
      this.dodgeRechargeTimer = 0;
      this.setNotice('회피 충전이 회복되었습니다');
    }
  }

  private tryDodge() {
    if (this.ended || this.paused || this.dodgeCharges <= 0 || !this.player) return;
    this.dodgeCharges -= 1;
    this.dodgeRechargeTimer = 0;
    this.powerBoostUntil = this.time.now + 3000;
    const direction = this.facing.clone().normalize();
    const dodgeLevel = this.skills.find((skill) => skill.id === 'dodge')?.level ?? 1;
    this.invulnerableUntil = this.time.now + 550 + dodgeLevel * 35;
    this.player.setVelocity(direction.x * (510 + dodgeLevel * 25), direction.y * (510 + dodgeLevel * 25));
    this.player.setTint(0xffffff);
    this.time.delayedCall(550 + dodgeLevel * 35, () => this.player?.clearTint());
    this.createRing(this.player.x, this.player.y, 25, 0x9beaff, 115);
    this.emitHud();
  }

  private castSkill(skill: SkillState) {
    const level = skill.level;
    const multiplier = this.stats.skillDamage * (1 + level * 0.12) * (this.powerBoostUntil > this.time.now ? 1.35 : 1);
    if (skill.id === 'rainOfArrows') {
      const target = this.findCrowdedTarget();
      this.damageInRadius(target.x, target.y, 112 + level * 10, this.stats.damage * 2.8 * multiplier, 0x7ccaff);
      return;
    }
    if (skill.id === 'venomVolley') {
      this.damageInRadius(this.player.x, this.player.y, 75 + level * 8, this.stats.damage * 1.35 * multiplier, 0x73dc89);
      this.createHazard(this.player.x, this.player.y, 72 + level * 5, this.stats.damage * 0.18 * multiplier, 3.2, 0x4dcf76);
      return;
    }
    if (skill.id === 'shieldBash') {
      const rangeBoost = this.hasUnique('bulwarks-heart') ? 1.25 : 1;
      this.damageInRadius(this.player.x + this.facing.x * 42, this.player.y + this.facing.y * 42, (88 + level * 8) * rangeBoost, this.stats.damage * 2 * multiplier, 0xf5c766, 850);
      return;
    }
    if (skill.id === 'taunt') {
      this.createRing(this.player.x, this.player.y, 35, 0xf09b67, 170);
      this.enemies.children.each((child) => {
        const enemy = child as Phaser.Physics.Arcade.Sprite;
        if (!enemy.active) return true;
        if (Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y) < 230 + level * 20) {
          enemy.setData('stunUntil', this.time.now + 400);
          enemy.setData('tauntedUntil', this.time.now + 2200);
        }
        return true;
      });
      return;
    }
    if (skill.id === 'whirlingBlades') {
      this.damageInRadius(this.player.x, this.player.y, 125 + level * 12, (this.stats.damage + this.stats.defense * 0.8) * 2.3 * multiplier, 0xffd27e);
      return;
    }
    if (skill.id === 'groundSlam') {
      this.damageInRadius(this.player.x, this.player.y, 160 + level * 14, this.stats.damage * 3.2 * multiplier, 0xd89b62, 1500);
      return;
    }
    if (skill.id === 'meteor') {
      const target = this.findCrowdedTarget();
      const areaBoost = this.hasUnique('embercore') ? 1.25 : 1;
      this.createMeteor(target.x, target.y, (120 + level * 12) * areaBoost);
      this.damageInRadius(target.x, target.y, (120 + level * 12) * areaBoost, this.stats.damage * 3.5 * multiplier * (this.hasUnique('embercore') ? 1.4 : 1), 0xff875f);
      return;
    }
    if (skill.id === 'chainLightning') {
      const targets = this.getClosestEnemies(4 + level);
      let previous = { x: this.player.x, y: this.player.y };
      targets.forEach((enemy) => {
        this.drawBeam(previous.x, previous.y, enemy.x, enemy.y, 0xb9ddff);
        this.damageEnemy(enemy, this.stats.damage * 1.65 * multiplier, 'chain');
        previous = enemy;
      });
      return;
    }
    if (skill.id === 'fireZone') {
      const areaBoost = this.hasUnique('embercore') ? 1.25 : 1;
      this.createHazard(this.player.x, this.player.y, (132 + level * 12) * areaBoost, this.stats.damage * 0.3 * multiplier * (this.hasUnique('embercore') ? 1.4 : 1), 4.2, 0xff704f);
      return;
    }
    if (skill.id === 'frostNova') {
      this.createRing(this.player.x, this.player.y, 34, 0x85e9ff, 180);
      this.enemies.children.each((child) => {
        const enemy = child as Phaser.Physics.Arcade.Sprite;
        if (!enemy.active) return true;
        if (Phaser.Math.Distance.Between(enemy.x, enemy.y, this.player.x, this.player.y) < 185 + level * 12) {
          enemy.setData('slowUntil', this.time.now + 2800 + level * 250);
          this.damageEnemy(enemy, this.stats.damage * 1.1 * multiplier, 'frost');
        }
        return true;
      });
      return;
    }
  }

  private performAttack() {
    const target = this.findNearestEnemy(this.stats.attackRange);
    if (!target) return;
    const definition = getClassDefinition(this.classId);
    const baseDamage = this.stats.damage * (this.powerBoostUntil > this.time.now ? 1.35 : 1);
    if (this.classId === 'knight') {
      this.damageEnemy(target, this.rollDamage(baseDamage), 'basic');
      this.createBeam(this.player.x, this.player.y, target.x, target.y, definition.color);
      return;
    }
    const projectileCount = Math.max(1, Math.floor(this.stats.projectileCount));
    const spread = projectileCount === 1 ? 0 : 0.16;
    const targetAngle = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    for (let index = 0; index < projectileCount; index += 1) {
      const offset = (index - (projectileCount - 1) / 2) * spread;
      const angle = targetAngle + offset;
      const texture = this.classId === 'archer' ? 'projectile-arrow' : 'projectile-magic';
      const projectileObject = this.projectiles.create(this.player.x + Math.cos(angle) * 18, this.player.y + Math.sin(angle) * 18, texture);
      if (!projectileObject) continue;
      const projectile = projectileObject as Phaser.Physics.Arcade.Sprite;
      projectile.setDepth(8).setRotation(angle);
      projectile.setScale(this.classId === 'archer' ? 0.72 : 0.9);
      projectile.setVelocity(Math.cos(angle) * this.stats.projectileSpeed, Math.sin(angle) * this.stats.projectileSpeed);
      projectile.setData('damage', this.rollDamage(baseDamage));
      projectile.setData('pierce', Math.max(0, Math.floor(this.stats.pierce)));
      projectile.setData('hitIds', [] as string[]);
      projectile.setData('age', 0);
      projectile.setData('venom', this.hasSkill('venomVolley'));
    }
  }

  private handleProjectileHit(projectile: Phaser.Physics.Arcade.Sprite, enemy: Phaser.Physics.Arcade.Sprite) {
    if (!projectile.active || !enemy.active) return;
    const hitIds = (projectile.getData('hitIds') as string[]) ?? [];
    const enemyId = String(enemy.getData('id'));
    if (hitIds.includes(enemyId)) return;
    hitIds.push(enemyId);
    projectile.setData('hitIds', hitIds);
    this.damageEnemy(enemy, Number(projectile.getData('damage') ?? this.stats.damage), 'projectile');
    if (projectile.getData('venom') && Math.random() < 0.28) this.createHazard(enemy.x, enemy.y, 38, this.stats.damage * 0.16, 2.4, 0x4ecf79);
    const pierce = Number(projectile.getData('pierce') ?? 0);
    if (pierce > 0) projectile.setData('pierce', pierce - 1);
    else projectile.destroy();
  }

  private spawnEnemy(kindOverride?: EnemyKind) {
    if (this.enemies.countActive(true) >= 190 && kindOverride !== 'boss') return;
    const kind = kindOverride ?? this.rollEnemyKind();
    const definition = ENEMY_DEFINITIONS[kind];
    const angle = Math.random() * Math.PI * 2;
    const distance = 520 + Math.random() * 180;
    const x = Phaser.Math.Clamp(this.player.x + Math.cos(angle) * distance, 45, WORLD_WIDTH - 45);
    const y = Phaser.Math.Clamp(this.player.y + Math.sin(angle) * distance, 45, WORLD_HEIGHT - 45);
    const enemyObject = this.enemies.create(x, y, `enemy-${kind}`);
    if (!enemyObject) return;
    const enemy = enemyObject as Phaser.Physics.Arcade.Sprite;
    const scale = kind === 'boss' ? 1 : kind === 'elite' ? 0.82 : 0.65;
    enemy.setScale(scale).setDepth(5);
    enemy.setData('id', `${kind}-${this.nextObjectId += 1}`);
    enemy.setData('kind', kind);
    enemy.setData('hp', definition.hp * this.difficultyConfig.enemyHealth * (kind === 'boss' ? this.difficultyConfig.bossHealth : kind === 'elite' ? 1.65 : 1));
    enemy.setData('maxHp', enemy.getData('hp'));
    enemy.setData('contactTimer', 0);
    enemy.setData('stunUntil', 0);
    enemy.setData('slowUntil', 0);
    const body = enemy.body as Phaser.Physics.Arcade.Body;
    body.setCircle(definition.radius * scale, (enemy.width - definition.radius * 2 * scale) / 2, (enemy.height - definition.radius * 2 * scale) / 2);
    if (kind === 'elite') enemy.setTint(0xffd36e);
    if (kind === 'boss') enemy.setTint(0xff6b9e);
  }

  private spawnBoss() {
    this.bossSpawned = true;
    this.spawnEnemy('boss');
    this.setNotice('공허의 사냥꾼이 균열을 찢고 나타났습니다');
    this.createRing(this.player.x, this.player.y, 80, 0xff588e, 260);
    this.emitHud();
  }

  private rollEnemyKind(): EnemyKind {
    const roll = Math.random();
    if (roll < this.difficultyConfig.eliteChance) return 'elite';
    if (roll < 0.18 + this.difficultyLevel * 0.015) return 'brute';
    if (roll < 0.5) return 'skitter';
    return 'crawler';
  }

  private damageEnemy(enemy: Phaser.Physics.Arcade.Sprite, amount: number, source: string) {
    if (!enemy.active) return;
    let damage = amount;
    if (source !== 'hazard' && this.hasSkill('huntersMark') && Math.random() < this.stats.critChance) damage *= 1.8;
    const hp = Number(enemy.getData('hp')) - damage;
    enemy.setData('hp', hp);
    this.createDamageText(enemy.x, enemy.y, damage);
    enemy.setTint(0xffffff);
    this.time.delayedCall(55, () => {
      if (!enemy.active) return;
      const kind = enemy.getData('kind') as EnemyKind;
      enemy.setTint(kind === 'elite' ? 0xffd36e : kind === 'boss' ? 0xff6b9e : ENEMY_DEFINITIONS[kind].color);
    });
    if (hp <= 0) this.killEnemy(enemy);
  }

  private killEnemy(enemy: Phaser.Physics.Arcade.Sprite) {
    if (!enemy.active || enemy.getData('dead')) return;
    enemy.setData('dead', true);
    const kind = enemy.getData('kind') as EnemyKind;
    const definition = ENEMY_DEFINITIONS[kind];
    this.kills += 1;
    this.createBurst(enemy.x, enemy.y, kind === 'boss' ? 95 : kind === 'elite' ? 50 : 26, kind === 'boss' ? 0xff71a5 : definition.color);
    this.spawnXp(enemy.x, enemy.y, Math.round(definition.xp * (kind === 'boss' ? this.difficultyConfig.bossHealth : 1)));
    if (kind === 'boss') {
      const bossLoot = createLoot(this.classId, this.difficultyLevel, 'boss');
      if (this.callbacks.onItemPickup(bossLoot)) this.setNotice(`보스 전리품 ${bossLoot.name} 획득`);
      else this.spawnItemDrop(this.player.x, this.player.y, 'boss', bossLoot);
    } else {
      const itemChance = kind === 'elite' ? DROP_CONFIG.eliteItemChance : DROP_CONFIG.normalItemChance;
      if (Math.random() < itemChance) this.spawnItemDrop(enemy.x, enemy.y, kind === 'elite' ? 'elite' : 'normal');
    }
    enemy.destroy();
    if (kind === 'boss') this.clearAtElapsed = this.elapsed + 2.2;
  }

  private spawnXp(x: number, y: number, value: number) {
    const pickupObject = this.pickups.create(x, y, 'pickup-xp');
    if (!pickupObject) return;
    const pickup = pickupObject as Phaser.Physics.Arcade.Sprite;
    pickup.setDepth(3).setData('type', 'xp').setData('value', value);
    pickup.setScale(value > 100 ? 1.65 : value > 40 ? 1.2 : 0.75);
  }

  private spawnItemDrop(x: number, y: number, source: 'normal' | 'elite' | 'boss', itemOverride?: Item) {
    const item = itemOverride ?? createLoot(this.classId, this.difficultyLevel, source);
    const pickupObject = this.pickups.create(x + Phaser.Math.Between(-16, 16), y + Phaser.Math.Between(-16, 16), 'pickup-item');
    if (!pickupObject) return;
    const pickup = pickupObject as Phaser.Physics.Arcade.Sprite;
    pickup.setDepth(4).setData('type', 'item').setData('item', item).setTint(Phaser.Display.Color.HexStringToColor(RARITY_COLORS[item.rarity]).color);
    pickup.setScale(item.rarity === 'common' ? 0.8 : item.rarity === 'rare' ? 0.95 : 1.2);
  }

  private collectPickup(pickup: Phaser.Physics.Arcade.Sprite) {
    if (!pickup.active) return;
    const type = pickup.getData('type');
    if (type === 'xp') {
      this.gainXp(Number(pickup.getData('value') ?? 1));
      pickup.destroy();
      return;
    }
    const item = pickup.getData('item') as Item;
    if (this.callbacks.onItemPickup(item)) {
      this.setNotice(`${item.name} 획득`);
      pickup.destroy();
    } else if (this.blockedPickupNoticeTimer <= 0) {
      this.blockedPickupNoticeTimer = 3;
      this.setNotice('인벤토리가 가득 찼습니다. 아이템이 바닥에 남아 있습니다');
      pickup.setData('blocked', true);
    }
  }

  private gainXp(value: number) {
    this.xp += value;
    if (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(40 + this.level * 25 + this.level * this.level * 2.5);
      this.pendingChoices = this.createSkillChoices();
      this.paused = true;
      this.physics.world.isPaused = true;
      this.scene.pause();
      this.callbacks.onLevelUp(this.pendingChoices);
      this.emitHud();
    }
  }

  private checkForQueuedLevelUp() {
    if (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(40 + this.level * 25 + this.level * this.level * 2.5);
      this.pendingChoices = this.createSkillChoices();
      this.paused = true;
      this.physics.world.isPaused = true;
      this.scene.pause();
      this.callbacks.onLevelUp(this.pendingChoices);
    }
  }

  private createSkillChoices(): SkillChoice[] {
    const classSkillIds = CLASS_SKILLS[this.classId];
    const owned = this.skills.map((skill) => skill.id);
    const upgradeChoices = this.skills.filter((skill) => skill.level < SKILL_DEFINITIONS[skill.id].maxLevel).map((skill) => skill.id);
    const newChoices = classSkillIds.filter((id) => !owned.includes(id) && this.skills.length < 5);
    const pool = [...this.shuffle(upgradeChoices), ...this.shuffle(newChoices)];
    const selected: SkillId[] = [];
    for (const id of pool) {
      if (!selected.includes(id)) selected.push(id);
      if (selected.length >= 3) break;
    }
    if (selected.length < 3) {
      for (const id of classSkillIds) {
        if (!selected.includes(id)) selected.push(id);
        if (selected.length >= 3) break;
      }
    }
    return selected.map((id) => {
      const definition = SKILL_DEFINITIONS[id];
      const current = this.skills.find((skill) => skill.id === id);
      return { id, name: definition.name, description: definition.description, level: current?.level ?? 0, isUpgrade: Boolean(current), color: definition.color };
    });
  }

  private refreshStats() {
    this.stats = getDerivedStats(this.classId, this.equipment, this.skills);
  }

  private getMaxDodgeCharges() {
    return Object.values(this.equipment).some((item) => item?.uniqueEffectId === 'phantomstep') ? 3 : 2;
  }

  private hasSkill(id: SkillId) {
    return this.skills.some((skill) => skill.id === id);
  }

  private hasUnique(id: string) {
    return Object.values(this.equipment).some((item) => item?.uniqueEffectId === id);
  }

  private rollDamage(base: number) {
    const critical = Math.random() < this.stats.critChance;
    return Math.round(base * (critical ? 1.85 : 0.92 + Math.random() * 0.16));
  }

  private findNearestEnemy(range: number) {
    let nearest: Phaser.Physics.Arcade.Sprite | undefined;
    let nearestDistance = range;
    this.enemies.children.each((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) return true;
      const distance = Phaser.Math.Distance.Between(this.player.x, this.player.y, enemy.x, enemy.y);
      if (distance < nearestDistance) {
        nearest = enemy;
        nearestDistance = distance;
      }
      return true;
    });
    return nearest;
  }

  private getClosestEnemies(limit: number) {
    return this.enemies.getChildren().filter((child) => (child as Phaser.Physics.Arcade.Sprite).active)
      .map((child) => child as Phaser.Physics.Arcade.Sprite)
      .sort((a, b) => Phaser.Math.Distance.Between(this.player.x, this.player.y, a.x, a.y) - Phaser.Math.Distance.Between(this.player.x, this.player.y, b.x, b.y))
      .slice(0, limit);
  }

  private findCrowdedTarget() {
    const enemies = this.enemies.getChildren().filter((child) => (child as Phaser.Physics.Arcade.Sprite).active) as Phaser.Physics.Arcade.Sprite[];
    if (enemies.length === 0) return { x: this.player.x + this.facing.x * 120, y: this.player.y + this.facing.y * 120 };
    return enemies[Math.floor(Math.random() * enemies.length)];
  }

  private takePlayerDamage(amount: number) {
    if (this.invulnerableUntil > this.time.now || this.ended) return;
    let reduction = this.stats.damageReduction;
    if (this.hasSkill('ironWill') && this.hp / this.stats.maxHp < 0.35) reduction += 0.12;
    if (Object.values(this.equipment).some((item) => item?.uniqueEffectId === 'bulwarks-heart') && this.hp / this.stats.maxHp < 0.4) reduction += 0.25;
    const damage = Math.max(1, amount * (1 - Math.min(0.8, reduction)) * (100 / (100 + this.stats.defense * 3.5)));
    this.hp -= damage;
    this.invulnerableUntil = this.time.now + 180;
    if (this.hp <= 0) {
      this.hp = 0;
      this.finish('gameover');
    }
  }

  private finish(result: 'clear' | 'gameover') {
    if (this.ended) return;
    this.ended = true;
    this.paused = true;
    this.physics.world.isPaused = true;
    this.scene.pause();
    this.player?.setVelocity(0, 0);
    this.emitHud();
    this.callbacks.onEnd(result, { kills: this.kills, elapsed: this.elapsed, difficulty: this.difficultyLevel });
  }

  private emitHud() {
    if (!this.callbacks || !this.player) return;
    const hudSkills: HudSkill[] = this.skills.map((skill) => {
      const definition = SKILL_DEFINITIONS[skill.id];
      const cooldownRemaining = skill.id === 'dodge'
        ? this.dodgeCharges > 0 ? 0 : Math.max(0, 5 - this.dodgeRechargeTimer)
        : skill.cooldownRemaining;
      return { id: skill.id, level: skill.level, cooldownRemaining, cooldown: definition.cooldown, label: definition.shortName, color: definition.color };
    });
    const hud: RuntimeHud = {
      hp: Math.max(0, this.hp), maxHp: this.stats.maxHp, xp: this.xp, xpToNext: this.xpToNext, level: this.level,
      elapsed: this.elapsed, wave: Math.floor(this.elapsed / 90) + 1, difficulty: this.difficultyLevel, kills: this.kills,
      dodgeCharges: this.dodgeCharges, dodgeMaxCharges: this.getMaxDodgeCharges(), skills: hudSkills,
      bossActive: this.bossSpawned && this.enemies.getChildren().some((child) => (child as Phaser.Physics.Arcade.Sprite).active && (child as Phaser.Physics.Arcade.Sprite).getData('kind') === 'boss'),
      notice: this.noticeTimer > 0 ? this.notice : undefined,
    };
    this.callbacks.onHud(hud);
    this.hudTimer = 0.18;
  }

  private setNotice(message: string) {
    this.notice = message;
    this.noticeTimer = 3.4;
    this.callbacks?.onNotice?.(message);
    this.emitHud();
  }

  private createRing(x: number, y: number, startRadius: number, color: number, endRadius: number) {
    const ring = this.add.circle(x, y, startRadius, color, 0.18).setStrokeStyle(3, color, 0.9).setDepth(7);
    this.tweens.add({ targets: ring, radius: endRadius, scale: endRadius / startRadius, alpha: 0, duration: 420, onComplete: () => ring.destroy() });
  }

  private createBurst(x: number, y: number, radius: number, color: number) {
    const burst = this.add.circle(x, y, 8, color, 0.85).setDepth(9);
    this.tweens.add({ targets: burst, scale: radius / 8, alpha: 0, duration: 350, onComplete: () => burst.destroy() });
  }

  private createHitFlash(x: number, y: number, color: number, radius: number) {
    const flash = this.add.circle(x, y, radius, color, 0.25).setDepth(8);
    this.tweens.add({ targets: flash, alpha: 0, scale: 1.5, duration: 180, onComplete: () => flash.destroy() });
  }

  private createBeam(x1: number, y1: number, x2: number, y2: number, color: string) {
    const graphics = this.add.graphics().setDepth(7);
    graphics.lineStyle(3, Phaser.Display.Color.HexStringToColor(color).color, 0.8);
    graphics.lineBetween(x1, y1, x2, y2);
    this.tweens.add({ targets: graphics, alpha: 0, duration: 120, onComplete: () => graphics.destroy() });
  }

  private drawBeam(x1: number, y1: number, x2: number, y2: number, color: number) {
    const graphics = this.add.graphics().setDepth(8);
    graphics.lineStyle(4, color, 0.9);
    graphics.lineBetween(x1, y1, x2, y2);
    this.tweens.add({ targets: graphics, alpha: 0, duration: 220, onComplete: () => graphics.destroy() });
  }

  private createMeteor(x: number, y: number, radius: number) {
    const meteor = this.add.circle(x, y - 210, 12, 0xff9a68, 0.95).setDepth(9);
    this.tweens.add({ targets: meteor, y, scale: 2.1, duration: 380, ease: 'Quad.In', onComplete: () => {
      meteor.destroy();
      this.createBurst(x, y, radius, 0xff805d);
    } });
  }

  private createHazard(x: number, y: number, radius: number, damagePerTick: number, duration: number, color: number) {
    const circle = this.add.circle(x, y, radius, color, 0.25).setStrokeStyle(2, color, 0.7).setDepth(2);
    this.hazards.push({ circle, x, y, radius, damagePerTick, remaining: duration, tick: 0, color });
    this.tweens.add({ targets: circle, scale: 1.08, alpha: 0.16, duration: 500, yoyo: true, repeat: Math.max(1, Math.floor(duration * 2)) });
  }

  private damageInRadius(x: number, y: number, radius: number, damage: number, color: number, stunMs = 0) {
    this.createBurst(x, y, radius, color);
    this.enemies.children.each((child) => {
      const enemy = child as Phaser.Physics.Arcade.Sprite;
      if (!enemy.active) return true;
      if (Phaser.Math.Distance.Between(x, y, enemy.x, enemy.y) <= radius) {
        this.damageEnemy(enemy, this.rollDamage(damage), 'skill');
        if (stunMs > 0) enemy.setData('stunUntil', this.time.now + stunMs);
      }
      return true;
    });
  }

  private createDamageText(x: number, y: number, amount: number) {
    if (Math.random() > 0.22) return;
    const text = this.add.text(x, y - 18, String(Math.round(amount)), { color: '#fff1c6', fontFamily: 'monospace', fontSize: '12px', stroke: '#101722', strokeThickness: 3 }).setDepth(12);
    this.tweens.add({ targets: text, y: y - 44, alpha: 0, duration: 420, onComplete: () => text.destroy() });
  }

  private shuffle<T>(values: T[]) {
    return [...values].sort(() => Math.random() - 0.5);
  }
}
