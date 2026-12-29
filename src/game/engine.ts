import { ForestAudio } from './audio';
import {
  calculateIncomingDamage,
  calculatePlayerHitDamage,
  circleIntersectsCircle,
  clamp,
  dist,
  isPointInSlashArc,
  pointToSegmentDistance,
  resolveCircleCircle,
  resolveCircleRect,
} from './combat';
import {
  CONSUMABLE_META,
  DASH_DURATION,
  DASH_SPEED,
  DEATH_SHARD_PENALTY,
  DIFFICULTY_META,
  LANTERN_OIL_DRAIN_PER_SEC,
  PARRY_COOLDOWN,
  PARRY_DURATION,
  RARITY_META,
  RUNE_META,
  SKILL_CONFIGS,
  WEAPON_TIERS,
} from './config';
import { applyStatusEffect, hasStatus, removeStatusEffect, tickStatusEffects } from './effects';
import { updateBossAI, updateEnemiesAI } from './enemies';
import { generateLootItem, rollChestLoot, rollRarity } from './items';
import { buildLevel, createBoss, spawnEnemy, TOTAL_LEVELS } from './levels';
import {
  addItemToInventory,
  buyNextArmorTier,
  buyNextWeaponTier,
  computeDerivedStats,
  createInitialProgression,
  equipItem,
  forgeArmor,
  forgeWeapon,
  sellInventoryItem,
  unequipItem,
  upgradeSkill,
} from './progression';
import { interactRuneLantern, rotateMirrorPillar, stepOnSealPlate } from './puzzles';
import { GameRenderer } from './renderer';
import { generateShopStock, getShopRerollCost } from './shop';
import { clearSave, defaultSettings, loadGame, saveGame } from './storage';
import type {
  BossEntity,
  ConsumableId,
  DialogPayload,
  DifficultyMode,
  EnemyEntity,
  EquipmentSlot,
  FloatingText,
  GameMode,
  GameSettings,
  LevelDefinition,
  Particle,
  PickupOrb,
  PlayerProgression,
  PlayerState,
  Projectile,
  RunStats,
  ShopStockEntry,
  SkillId,
  TelegraphZone,
  UISnapshot,
} from './types';

export interface EngineCallbacks {
  onSnapshot: (snap: UISnapshot) => void;
  onToast: (text: string, tone?: 'normal' | 'good' | 'warn') => void;
  onDialog: (payload: DialogPayload) => void;
}

let orbUid = 1;
const nextUid = (p: string) => `${p}-${orbUid++}`;

export class GameEngine {
  private ctx: CanvasRenderingContext2D;
  private renderer: GameRenderer;
  private audio = new ForestAudio();

  private mode: GameMode = 'title';
  private levelIndex = 0;
  private level: LevelDefinition;
  private progression: PlayerProgression;
  private settings: GameSettings;
  private player: PlayerState;
  private enemies: EnemyEntity[] = [];
  private boss: BossEntity | null = null;
  private telegraphs: TelegraphZone[] = [];
  private projectiles: Projectile[] = [];
  private pickups: PickupOrb[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private shopStock: ShopStockEntry[] = [];
  private runStats: RunStats;

  private camX = 800;
  private camY = 1600;
  private shakeMag = 0;
  private hitstopTimer = 0;
  private time = 0;
  private viewW = 1280;
  private viewH = 720;
  private rafId = 0;
  private lastTs = 0;
  private uiAccum = 0;
  private poisonTick = 0;
  private lightningTimer = 11;
  private lightningFlash = 0;
  private bossHintText = '';
  private bossHintTimer = 0;
  private bossClearedThisLevel = false;
  private atCampfire = false;

  private keys = new Set<string>();
  private mouseScreenX = 640;
  private mouseScreenY = 360;
  private mouseDown = false;
  private currentInteractAction: (() => void) | null = null;
  private currentInteractLabel: string | null = null;

  constructor(private canvas: HTMLCanvasElement, private callbacks: EngineCallbacks) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context tidak tersedia.');
    this.ctx = context;
    this.renderer = new GameRenderer(canvas, this.ctx);

    this.progression = createInitialProgression();
    this.settings = defaultSettings();
    this.runStats = this.freshStats();
    this.level = buildLevel(0);
    this.player = this.createPlayerAt(this.level.spawn.x, this.level.spawn.y);
    this.loadEntitiesForLevel();
    this.shopStock = generateShopStock(0, DIFFICULTY_META[this.settings.difficulty].rarityBonus);
    this.camX = this.level.campfirePos.x + 40;
    this.camY = this.level.campfirePos.y - 20;

    this.bindEvents();
    this.handleResize();
    this.seedAmbientFireflies();
  }

  private freshStats(): RunStats {
    return {
      enemiesDefeated: 0,
      elitesDefeated: 0,
      bossesDefeated: 0,
      chestsOpened: 0,
      parriesLanded: 0,
      damageDealt: 0,
      elapsedSeconds: 0,
      deaths: 0,
    };
  }

  start(): void {
    this.lastTs = performance.now();
    this.emitSnapshot();
    const loop = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.tick(dt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  destroy(): void {
    cancelAnimationFrame(this.rafId);
  }

  hasSavedGame(): boolean {
    return loadGame() !== null;
  }

  startNewGame(): void {
    this.audio.unlock();
    clearSave();
    this.progression = createInitialProgression();
    this.runStats = this.freshStats();
    this.loadLevel(0, false);
    this.mode = 'dialog';
    this.callbacks.onDialog({
      tag: 'KIKI FOREST · v2.0',
      title: this.level.introTitle,
      body: this.level.introBody,
    });
    this.emitSnapshot();
  }

  continueGame(): void {
    this.audio.unlock();
    const save = loadGame();
    if (!save) {
      this.startNewGame();
      return;
    }
    this.progression = save.progression;
    this.runStats = save.stats;
    this.settings = save.settings;
    this.loadLevel(clamp(save.levelIndex, 0, TOTAL_LEVELS - 1), false);
    this.mode = 'playing';
    this.callbacks.onToast('Progres berhasil dimuat.', 'good');
    this.emitSnapshot();
  }

  restartCurrentLevel(): void {
    this.audio.unlock();
    this.loadLevel(this.levelIndex, false);
    this.mode = 'playing';
    this.callbacks.onToast('Level dimulai ulang dari Api Unggun.', 'normal');
    this.emitSnapshot();
  }

  respawnAtCampfire(): void {
    this.audio.unlock();
    this.loadLevel(this.levelIndex, false);
    this.mode = 'playing';
    this.callbacks.onToast('Bangkit kembali di Api Unggun.', 'good');
    this.emitSnapshot();
  }

  advanceToNextLevel(): void {
    this.audio.unlock();
    if (this.levelIndex + 1 >= TOTAL_LEVELS) return;
    this.progression.consumables.potion = Math.max(
      this.progression.consumables.potion,
      this.progression.maxPotions
    );
    this.progression.potions = this.progression.consumables.potion;
    this.loadLevel(this.levelIndex + 1, true);
    this.saveProgress();
    this.mode = 'dialog';
    this.callbacks.onDialog({
      tag: `WILAYAH ${this.levelIndex + 1} · ${this.level.name.toUpperCase()}`,
      title: this.level.introTitle,
      body: this.level.introBody,
    });
    this.emitSnapshot();
  }

  setMode(mode: GameMode): void {
    if (this.mode !== mode) {
      this.keys.clear();
      this.mouseDown = false;
      if (mode === 'playing') {
        this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.45);
      }
      this.mode = mode;
      this.emitSnapshot();
    }
  }

  toggleOverlay(target: 'upgrade' | 'inventory' | 'shop' | 'settings', fromCampfire = false): void {
    this.audio.unlock();
    if (this.mode === target) {
      this.setMode('playing');
      return;
    }
    if (this.mode !== 'playing' && !['upgrade', 'inventory', 'shop', 'settings'].includes(this.mode)) {
      return;
    }
    this.atCampfire = fromCampfire;
    this.mode = target;
    this.keys.clear();
    this.mouseDown = false;
    this.emitSnapshot();
  }

  toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitSnapshot();
  }

  closeDialog(): void {
    if (this.mode === 'dialog') {
      this.mode = 'playing';
      this.emitSnapshot();
    }
  }

  updateSetting<K extends keyof GameSettings>(key: K, value: GameSettings[K]): void {
    this.settings[key] = value;
    this.saveProgress();
    if (key === 'difficulty') {
      this.callbacks.onToast(`Tingkat kesulitan: ${DIFFICULTY_META[value as DifficultyMode].label}`, 'good');
    }
    this.emitSnapshot();
  }

  healAtCampfire(): void {
    const stats = computeDerivedStats(this.progression, this.player.effects);
    this.player.hp = stats.maxHp;
    this.player.lanternOil = 100;
    this.progression.consumables.potion = Math.max(
      this.progression.consumables.potion,
      this.progression.maxPotions
    );
    this.progression.potions = this.progression.consumables.potion;
    removeStatusEffect(this.player.effects, 'poison');
    removeStatusEffect(this.player.effects, 'bleed');
    this.audio.play('potion');
    this.saveProgress();
    this.callbacks.onToast('Darah, minyak lentera & ramuan terisi penuh!', 'good');
    this.emitSnapshot();
  }

  performUpgradeAction(
    action: 'weaponTier' | 'weaponForge' | 'armorTier' | 'armorForge' | 'skill',
    skillId?: SkillId
  ): void {
    const oldMax = computeDerivedStats(this.progression, this.player.effects).maxHp;
    let res: { ok: boolean; reason?: string } = { ok: false };
    if (action === 'weaponTier') res = buyNextWeaponTier(this.progression);
    else if (action === 'weaponForge') res = forgeWeapon(this.progression);
    else if (action === 'armorTier') res = buyNextArmorTier(this.progression);
    else if (action === 'armorForge') res = forgeArmor(this.progression);
    else if (action === 'skill' && skillId) res = upgradeSkill(this.progression, skillId);

    if (res.ok) {
      const newMax = computeDerivedStats(this.progression, this.player.effects).maxHp;
      if (newMax > oldMax) this.player.hp = Math.min(newMax, this.player.hp + (newMax - oldMax));
      this.progression.potions = this.progression.consumables.potion;
      this.audio.play('upgrade');
      this.saveProgress();
      this.callbacks.onToast('Upgrade berhasil ditempa!', 'good');
    } else if (res.reason) {
      this.callbacks.onToast(res.reason, 'warn');
    }
    this.emitSnapshot();
  }

  equipInventoryItem(itemId: string): void {
    const res = equipItem(this.progression, itemId);
    if (res.ok) {
      this.audio.play('upgrade');
      this.saveProgress();
      this.callbacks.onToast('Perlengkapan dipasang!', 'good');
    } else if (res.reason) {
      this.callbacks.onToast(res.reason, 'warn');
    }
    this.emitSnapshot();
  }

  unequipSlot(slot: EquipmentSlot): void {
    if (unequipItem(this.progression, slot)) {
      this.saveProgress();
      this.callbacks.onToast('Item dilepas ke tas.', 'normal');
    } else {
      this.callbacks.onToast('Tas penuh!', 'warn');
    }
    this.emitSnapshot();
  }

  sellItem(itemId: string): void {
    const res = sellInventoryItem(this.progression, itemId);
    if (res.ok) {
      this.audio.play('buy');
      this.saveProgress();
      this.callbacks.onToast(`Terjual +${res.gold} Gold!`, 'good');
    }
    this.emitSnapshot();
  }

  buyShopEntry(entryId: string): void {
    const entry = this.shopStock.find((s) => s.id === entryId);
    if (!entry || entry.sold) return;
    if (this.progression.gold < entry.priceGold) {
      this.callbacks.onToast('Gold tidak cukup!', 'warn');
      return;
    }
    if (entry.kind === 'item' && entry.item) {
      if (!addItemToInventory(this.progression, entry.item)) {
        this.callbacks.onToast('Tas penuh! Jual beberapa item dulu.', 'warn');
        return;
      }
      this.progression.gold -= entry.priceGold;
      entry.sold = true;
    } else if (entry.kind === 'consumable' && entry.consumableId) {
      this.progression.gold -= entry.priceGold;
      this.progression.consumables[entry.consumableId] =
        (this.progression.consumables[entry.consumableId] ?? 0) + (entry.qty ?? 1);
      this.progression.potions = this.progression.consumables.potion;
      entry.sold = true;
    } else if (entry.kind === 'key') {
      this.progression.gold -= entry.priceGold;
      this.progression.keys += 1;
      entry.sold = true;
    } else if (entry.kind === 'blessing' && entry.blessingKind) {
      this.progression.gold -= entry.priceGold;
      applyStatusEffect(this.player.effects, entry.blessingKind, entry.blessingDuration ?? 40, 4);
      entry.sold = true;
    }
    this.audio.play('buy');
    this.saveProgress();
    this.callbacks.onToast(`Berhasil membeli ${entry.name}!`, 'good');
    this.emitSnapshot();
  }

  rerollShop(): void {
    const cost = getShopRerollCost(this.levelIndex);
    if (this.progression.gold < cost) {
      this.callbacks.onToast(`Gold kurang! Butuh ${cost} Gold untuk reroll.`, 'warn');
      return;
    }
    this.progression.gold -= cost;
    this.shopStock = generateShopStock(
      this.levelIndex,
      DIFFICULTY_META[this.settings.difficulty].rarityBonus
    );
    this.audio.play('buy');
    this.callbacks.onToast('Stok Toko Kaelen diperbarui!', 'good');
    this.emitSnapshot();
  }

  useConsumable(id: ConsumableId): void {
    const count = this.progression.consumables[id] ?? 0;
    if (count <= 0) {
      this.callbacks.onToast(`${CONSUMABLE_META[id].name} habis!`, 'warn');
      return;
    }
    const stats = computeDerivedStats(this.progression, this.player.effects);

    if (id === 'potion') {
      if (this.player.hp >= stats.maxHp) {
        this.callbacks.onToast('Darah sudah penuh.', 'normal');
        return;
      }
      this.player.hp = Math.min(stats.maxHp, this.player.hp + stats.potionHeal);
      this.spawnBurst(this.player.x, this.player.y, '#ff7b7b', 14);
      this.spawnFloatingText(this.player.x, this.player.y - 26, `+${stats.potionHeal} HP`, '#ff9999', 1);
    } else if (id === 'elixir_atk') {
      applyStatusEffect(this.player.effects, 'might', 18, 1);
      this.spawnBurst(this.player.x, this.player.y, '#ff9d47', 16);
      this.callbacks.onToast('Ramuan Murka aktif: +35% DMG & +15% Crit!', 'good');
    } else if (id === 'lantern_oil') {
      this.player.lanternOil = Math.min(100, this.player.lanternOil + 65);
      this.spawnBurst(this.player.x, this.player.y, '#ffd97a', 14);
      this.callbacks.onToast('Minyak Lentera diisi ulang!', 'good');
    } else if (id === 'antidote') {
      removeStatusEffect(this.player.effects, 'poison');
      removeStatusEffect(this.player.effects, 'bleed');
      applyStatusEffect(this.player.effects, 'antidote', 14, 1);
      this.spawnBurst(this.player.x, this.player.y, '#63e89a', 14);
      this.callbacks.onToast('Kebal Racun aktif selama 14 detik!', 'good');
    } else if (id === 'smoke_bomb') {
      applyStatusEffect(this.player.effects, 'stealth', 4.2, 1);
      this.spawnBurst(this.player.x, this.player.y, '#a8b8c8', 24);
      for (const e of this.enemies) {
        if (dist(this.player.x, this.player.y, e.x, e.y) < 185) {
          e.stunTimer = 2.0;
          applyStatusEffect(e.effects, 'stun', 2.0, 1);
        }
      }
      this.callbacks.onToast('Bom Asap meledak! Kamu menghilang sejenak.', 'good');
    }

    this.progression.consumables[id] = count - 1;
    this.progression.potions = this.progression.consumables.potion;
    this.audio.play('potion');
    this.emitSnapshot();
  }

  private loadLevel(index: number, keepHpRatio: boolean): void {
    const prevStats = computeDerivedStats(this.progression, this.player.effects);
    const ratio = prevStats.maxHp > 0 ? this.player.hp / prevStats.maxHp : 1;

    this.levelIndex = index;
    this.level = buildLevel(index);
    this.bossClearedThisLevel = false;
    this.bossHintText = '';
    this.bossHintTimer = 0;
    this.telegraphs = [];
    this.projectiles = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.particles = [];

    this.player = this.createPlayerAt(this.level.spawn.x, this.level.spawn.y);
    const stats = computeDerivedStats(this.progression, this.player.effects);
    this.player.hp = keepHpRatio
      ? Math.max(Math.round(stats.maxHp * 0.65), Math.round(stats.maxHp * ratio))
      : stats.maxHp;

    this.loadEntitiesForLevel();
    this.shopStock = generateShopStock(
      index,
      DIFFICULTY_META[this.settings.difficulty].rarityBonus
    );
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.seedAmbientFireflies();
  }

  private createPlayerAt(x: number, y: number): PlayerState {
    const stats = computeDerivedStats(this.progression);
    return {
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 15,
      angle: -Math.PI / 2,
      hp: stats.maxHp,
      stamina: 100,
      maxStamina: 100,
      lanternOil: 100,
      invulnTimer: 0,
      attackTimer: 0,
      attackSwingTimer: 0,
      attackSwingAngle: -Math.PI / 2,
      comboStep: 0,
      comboResetTimer: 0,
      parryTimer: 0,
      parryCooldownTimer: 0,
      dashTimer: 0,
      dashCooldownTimer: 0,
      dashDirX: 0,
      dashDirY: -1,
      skillCooldowns: { slashWave: 0, lanternFlare: 0, ironWard: 0 },
      ironWardTimer: 0,
      flareTimer: 0,
      hitFlashTimer: 0,
      stepTimer: 0,
      walkCycle: 0,
      effects: [],
    };
  }

  private loadEntitiesForLevel(): void {
    this.enemies = this.level.enemySpawns.map((s, idx) =>
      spawnEnemy(s.kind, s.x, s.y, `lv${this.levelIndex}-e${idx}`, s.elite, this.settings.difficulty)
    );
    this.boss = createBoss(this.level.bossKind, this.level.bossArenaCenter, this.settings.difficulty);
  }

  private saveProgress(): void {
    saveGame({
      version: 2,
      levelIndex: this.levelIndex,
      progression: this.progression,
      stats: this.runStats,
      settings: this.settings,
      savedAt: new Date().toISOString(),
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.handleResize());

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
        e.preventDefault();
      }
      this.audio.unlock();

      if (code === 'KeyM') {
        this.toggleMute();
        return;
      }

      if (this.mode === 'dialog') {
        if (code === 'KeyF' || code === 'Enter' || code === 'Space') this.closeDialog();
        return;
      }

      if (this.mode === 'paused') return;
      if (['upgrade', 'inventory', 'shop', 'settings'].includes(this.mode)) {
        if (code === 'Tab' && this.mode === 'upgrade') this.setMode('playing');
        if (code === 'KeyI' && this.mode === 'inventory') this.setMode('playing');
        return;
      }

      if (this.mode !== 'playing') return;

      if (code === 'Escape') {
        this.setMode('paused');
        return;
      }
      if (code === 'Tab' || code === 'KeyB') {
        const nearCamp = dist(this.player.x, this.player.y, this.level.campfirePos.x, this.level.campfirePos.y) < 98;
        this.toggleOverlay('upgrade', nearCamp);
        return;
      }
      if (code === 'KeyI') {
        this.toggleOverlay('inventory', false);
        return;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.triggerDash();
        return;
      }
      if (code === 'KeyC') {
        this.triggerParry();
        return;
      }
      if (code === 'KeyQ') {
        this.castSlashWave();
        return;
      }
      if (code === 'KeyE') {
        this.castLanternFlare();
        return;
      }
      if (code === 'KeyR') {
        this.castIronWard();
        return;
      }
      if (code === 'KeyH' || code === 'Digit1') {
        this.useConsumable('potion');
        return;
      }
      if (code === 'Digit2') {
        this.useConsumable('elixir_atk');
        return;
      }
      if (code === 'Digit3') {
        this.useConsumable('lantern_oil');
        return;
      }
      if (code === 'Digit4') {
        this.useConsumable('antidote');
        return;
      }
      if (code === 'Digit5') {
        this.useConsumable('smoke_bomb');
        return;
      }
      if (code === 'KeyF' && this.currentInteractAction) {
        this.currentInteractAction();
        return;
      }
      if (code === 'Space') {
        this.performAttack();
      }

      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreenX = e.clientX - rect.left;
      this.mouseScreenY = e.clientY - rect.top;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      this.audio.unlock();
      if (this.mode !== 'playing') return;
      if (e.button === 0) {
        this.mouseDown = true;
        this.performAttack();
      } else if (e.button === 2) {
        this.triggerParry();
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });
  }

  private handleResize(): void {
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.renderer.resize(this.viewW, this.viewH);
  }

  private tick(dt: number): void {
    this.time += dt;
    this.updateParticles(dt);
    if (this.particles.length < 52 && Math.random() < 0.35) this.spawnFirefly();

    // Occasional gentle lightning flash during rain
    if (this.settings.weatherEnabled) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 14 + Math.random() * 14;
        this.lightningFlash = 0.8;
      }
      if (this.lightningFlash > 0) this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.2);
    } else {
      this.lightningFlash = 0;
    }

    if (this.mode === 'title') {
      this.camX = this.level.campfirePos.x + Math.sin(this.time * 0.25) * 90 + 40;
      this.camY = this.level.campfirePos.y - 40 + Math.cos(this.time * 0.18) * 55;
      return;
    }
    if (this.mode !== 'playing') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.runStats.elapsedSeconds += dt;
    if (this.shakeMag > 0) this.shakeMag = Math.max(0, this.shakeMag - dt * 36);
    if (this.bossHintTimer > 0) {
      this.bossHintTimer -= dt;
      if (this.bossHintTimer <= 0) this.bossHintText = '';
    }
    if ((this.level.puzzle.resetFlash ?? 0) > 0) {
      this.level.puzzle.resetFlash = Math.max(0, (this.level.puzzle.resetFlash ?? 0) - dt);
    }

    const stats = computeDerivedStats(this.progression, this.player.effects);
    this.updateStatusEffects(dt, stats);
    this.updatePlayer(dt, stats);
    this.updateHazards(dt, stats);
    this.updateInteractables(dt);
    this.updateSealPlates();

    if (this.boss && !this.boss.defeated && this.boss.state === 'dormant' && this.level.gateOpen) {
      if (this.player.y < this.level.gateY - 55) {
        this.boss.state = 'chase';
        this.audio.play('bossRoar');
        this.triggerShake(10);
        this.callbacks.onToast(`${this.boss.name} terbangun!`, 'warn');
        if (this.boss.kind === 'vespera') {
          this.bossHintText = 'Nyalakan Lentera Arena (F) atau skill Suar (E) bila Vespera menghilang.';
          this.bossHintTimer = 5;
        }
      }
    }

    const aiCtx = {
      player: this.player,
      enemies: this.enemies,
      boss: this.boss,
      telegraphs: this.telegraphs,
      projectiles: this.projectiles,
      arenaCenter: this.level.bossArenaCenter,
      arenaRadius: this.level.bossArenaRadius,
      difficulty: this.settings.difficulty,
      dt,
      onSound: (name: string) => this.audio.play(name),
      onBossHint: (text: string) => {
        this.bossHintText = text;
        this.bossHintTimer = 4.2;
      },
      onSpawnAdd: (e: EnemyEntity) => {
        if (this.enemies.length < 18) this.enemies.push(e);
      },
      onHealVfx: (x: number, y: number) => {
        this.spawnBurst(x, y, '#67e89c', 8);
        this.spawnFloatingText(x, y - 20, '+HEAL', '#67e89c', 0.85);
      },
    };

    updateEnemiesAI(aiCtx);
    updateBossAI(aiCtx);
    this.moveEntitiesWithCollisions(dt);
    this.updateTelegraphs(dt, stats);
    this.updateProjectiles(dt, stats);
    this.updatePickups(dt);
    this.updateFloatingTexts(dt);

    const worldMouseX = this.camX - this.viewW / 2 + this.mouseScreenX;
    const worldMouseY = this.camY - this.viewH / 2 + this.mouseScreenY;
    const lookX = clamp((worldMouseX - this.player.x) * 0.14, -75, 75);
    const lookY = clamp((worldMouseY - this.player.y) * 0.14, -55, 55);
    this.camX += (this.player.x + lookX - this.camX) * Math.min(1, dt * 8);
    this.camY += (this.player.y + lookY - this.camY) * Math.min(1, dt * 8);

    this.audio.updateHeartbeat(dt, this.player.hp / stats.maxHp <= 0.3);

    this.uiAccum += dt;
    if (this.uiAccum >= 0.08) {
      this.uiAccum = 0;
      this.emitSnapshot();
    }
  }

  private triggerShake(mag: number): void {
    const scale = this.settings.reducedShake ? 0.25 : 1;
    this.shakeMag = Math.max(this.shakeMag, mag * scale);
  }

  private updateStatusEffects(dt: number, stats: ReturnType<typeof computeDerivedStats>): void {
    tickStatusEffects(this.player.effects, dt, (kind, amount) => {
      if (kind === 'regen') {
        this.player.hp = Math.min(stats.maxHp, this.player.hp + amount);
        this.spawnFloatingText(this.player.x, this.player.y - 26, `+${amount}`, '#67e89c', 0.85);
      } else if (kind === 'poison' && !hasStatus(this.player.effects, 'antidote')) {
        const d = Math.max(2, Math.round(amount * (1 - stats.poisonResist)));
        this.damagePlayer(d, stats, true, undefined, undefined, '#82f58c');
      } else if (kind === 'bleed') {
        this.damagePlayer(Math.round(amount), stats, true, undefined, undefined, '#ff6464');
      }
    });

    for (const e of [...this.enemies]) {
      tickStatusEffects(e.effects, dt, (kind, amount) => {
        if (kind === 'burn' || kind === 'bleed') {
          this.damageEnemy(e, amount, false, 0, 0, true);
        }
      });
    }
    if (this.boss && !this.boss.defeated) {
      tickStatusEffects(this.boss.effects, dt, (kind, amount) => {
        if (kind === 'burn' || kind === 'bleed') {
          this.damageBoss(this.boss!, amount, false);
        }
      });
    }
  }

  private updatePlayer(dt: number, stats: ReturnType<typeof computeDerivedStats>): void {
    const p = this.player;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.attackTimer > 0) p.attackTimer -= dt;
    if (p.attackSwingTimer > 0) p.attackSwingTimer -= dt;
    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }
    if (p.parryTimer > 0) p.parryTimer -= dt;
    if (p.parryCooldownTimer > 0) p.parryCooldownTimer -= dt;
    if (p.dashCooldownTimer > 0) p.dashCooldownTimer -= dt;
    if (p.ironWardTimer > 0) p.ironWardTimer -= dt;
    if (p.flareTimer > 0) p.flareTimer -= dt;
    if (p.hitFlashTimer > 0) p.hitFlashTimer -= dt;
    if (p.skillCooldowns.slashWave > 0) p.skillCooldowns.slashWave -= dt;
    if (p.skillCooldowns.lanternFlare > 0) p.skillCooldowns.lanternFlare -= dt;
    if (p.skillCooldowns.ironWard > 0) p.skillCooldowns.ironWard -= dt;

    p.stamina = Math.min(p.maxStamina, p.stamina + 26 * dt);

    // Lantern Oil drain (pauses near campfire!)
    const nearCamp = dist(p.x, p.y, this.level.campfirePos.x, this.level.campfirePos.y) < 110;
    if (nearCamp) {
      p.lanternOil = Math.min(100, p.lanternOil + 22 * dt);
    } else if (this.settings.lanternOilEnabled) {
      p.lanternOil = Math.max(0, p.lanternOil - LANTERN_OIL_DRAIN_PER_SEC * stats.oilDrainMultiplier * dt);
    }

    const worldMouseX = this.camX - this.viewW / 2 + this.mouseScreenX;
    const worldMouseY = this.camY - this.viewH / 2 + this.mouseScreenY;
    p.angle = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDirX * DASH_SPEED;
      p.vy = p.dashDirY * DASH_SPEED;
    } else {
      let ix = 0;
      let iy = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
      const len = Math.hypot(ix, iy);
      if (len > 0) {
        ix /= len;
        iy /= len;
        p.walkCycle += dt;
        p.stepTimer -= dt;
        if (p.stepTimer <= 0) {
          p.stepTimer = 0.28;
          this.audio.play('step');
        }
      }
      p.vx = ix * stats.moveSpeed;
      p.vy = iy * stats.moveSpeed;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    this.constrainEntityToWorld(p, true);

    if (this.mouseDown && p.attackTimer <= 0) this.performAttack();
  }

  private constrainEntityToWorld(
    entity: { x: number; y: number; radius: number },
    isPlayer: boolean
  ): void {
    entity.x = clamp(entity.x, 58 + entity.radius, this.level.width - 58 - entity.radius);
    entity.y = clamp(entity.y, 58 + entity.radius, this.level.height - 58 - entity.radius);

    const gateBlocked =
      !this.level.gateOpen ||
      (isPlayer && this.boss && !this.boss.defeated && this.boss.state !== 'dormant');
    if (gateBlocked) {
      const resolved = resolveCircleRect(entity.x, entity.y, entity.radius, {
        x: 0,
        y: this.level.gateY - 18,
        w: this.level.width,
        h: 36,
      });
      entity.x = resolved.x;
      entity.y = resolved.y;
    }

    for (const t of this.level.trees) {
      const resolved = resolveCircleCircle(entity.x, entity.y, entity.radius, t.x, t.y, t.radius);
      entity.x = resolved.x;
      entity.y = resolved.y;
    }
  }

  private moveEntitiesWithCollisions(dt: number): void {
    const p = this.player;
    const stats = computeDerivedStats(this.progression, this.player.effects);

    for (const e of this.enemies) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      this.constrainEntityToWorld(e, false);

      if (circleIntersectsCircle(p.x, p.y, p.radius, e.x, e.y, e.radius)) {
        const pushed = resolveCircleCircle(p.x, p.y, p.radius, e.x, e.y, e.radius);
        p.x = pushed.x;
        p.y = pushed.y;
        if (e.state !== 'stunned') {
          const hit = this.damagePlayer(e.damage, stats, false, e, undefined);
          if (hit && e.elite === 'venomous' && !hasStatus(p.effects, 'antidote')) {
            applyStatusEffect(p.effects, 'poison', 4.5, 5);
          }
          if (hit && e.elite === 'vampiric') {
            e.hp = Math.min(e.maxHp, e.hp + Math.round(e.damage * 0.6));
          }
        }
      }
    }

    if (this.boss && !this.boss.defeated && this.boss.state !== 'dormant') {
      const b = this.boss;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const ac = this.level.bossArenaCenter;
      const d = dist(b.x, b.y, ac.x, ac.y);
      if (d > this.level.bossArenaRadius - b.radius - 10) {
        const a = Math.atan2(b.y - ac.y, b.x - ac.x);
        b.x = ac.x + Math.cos(a) * (this.level.bossArenaRadius - b.radius - 10);
        b.y = ac.y + Math.sin(a) * (this.level.bossArenaRadius - b.radius - 10);
      }
      if (b.visible && circleIntersectsCircle(p.x, p.y, p.radius, b.x, b.y, b.radius)) {
        this.damagePlayer(Math.round(b.damage * 0.7), stats);
      }
    }
  }

  private updateHazards(dt: number, stats: ReturnType<typeof computeDerivedStats>): void {
    const p = this.player;
    let inPoison = false;
    for (const h of this.level.hazards) {
      if (h.kind === 'poison' && p.x > h.x && p.x < h.x + h.w && p.y > h.y && p.y < h.y + h.h) {
        inPoison = true;
        break;
      }
    }
    if (inPoison && !hasStatus(p.effects, 'antidote')) {
      this.poisonTick += dt;
      if (this.poisonTick >= 0.75) {
        this.poisonTick = 0;
        const dmg = Math.max(2, Math.round(9 * (1 - stats.poisonResist)));
        this.damagePlayer(dmg, stats, true, undefined, undefined, '#82f58c');
        applyStatusEffect(p.effects, 'poison', 2.8, 4);
      }
    } else {
      this.poisonTick = 0;
    }
  }

  private updateInteractables(dt: number): void {
    const p = this.player;
    this.currentInteractAction = null;
    this.currentInteractLabel = null;
    let bestDist = 84;

    for (const it of this.level.interactables) {
      if (it.kind === 'arena_lantern' && it.active && it.timer !== undefined) {
        it.timer -= dt;
        if (it.timer <= 0) it.active = false;
      }
      const d = dist(p.x, p.y, it.x, it.y);
      if (d < bestDist && !(it.kind === 'chest' && it.opened)) {
        bestDist = d;
        this.currentInteractLabel = it.label;
        this.currentInteractAction = () => {
          if (it.kind === 'campfire') {
            this.saveProgress();
            this.toggleOverlay('upgrade', true);
          } else if (it.kind === 'merchant') {
            this.toggleOverlay('shop', false);
          } else if (it.kind === 'monolith') {
            this.mode = 'dialog';
            this.callbacks.onDialog({
              tag: 'PRASASTI KUNO',
              title: it.title ?? 'Prasasti',
              body: it.body ?? '',
              symbols: it.symbols,
            });
            this.emitSnapshot();
          } else if (it.kind === 'chest') {
            this.openChest(it);
          } else if (it.kind === 'arena_lantern') {
            it.active = true;
            it.timer = 9;
            this.audio.play('flare');
            this.spawnBurst(it.x, it.y - 10, '#ffd97a', 16);
            if (this.boss && this.boss.kind === 'vespera') {
              this.boss.visible = true;
              this.boss.shielded = false;
              this.boss.revealTimer = 6.5;
              this.bossHintText = 'Wujud Vespera tersingkap! Serang sekarang!';
              this.bossHintTimer = 4;
            }
            this.callbacks.onToast('Lentera arena menyala!', 'good');
          }
        };
      }
    }

    if (this.level.puzzle.type === 'rune_order' && this.level.puzzle.runeNodes && !this.level.puzzle.solved) {
      for (const n of this.level.puzzle.runeNodes) {
        if (n.lit) continue;
        const d = dist(p.x, p.y, n.x, n.y);
        if (d < bestDist) {
          bestDist = d;
          this.currentInteractLabel = `Nyalakan ${n.label} (${RUNE_META[n.symbol].glyph})`;
          this.currentInteractAction = () => {
            const res = interactRuneLantern(this.level.puzzle, n.id);
            if (res.status === 'lit') {
              this.audio.play('runeLit');
              this.spawnBurst(n.x, n.y - 12, RUNE_META[n.symbol].color, 18);
              this.callbacks.onToast(`${n.label} menyala! Urutan benar.`, 'good');
            } else if (res.status === 'solved') {
              this.openGate();
            } else if (res.status === 'wrong') {
              this.audio.play('puzzleWrong');
              this.triggerShake(7);
              this.callbacks.onToast('Urutan salah! Lentera padam — baca kembali prasasti.', 'warn');
              if (this.enemies.length < 15) {
                this.enemies.push(spawnEnemy('mossStalker', n.x + 80, n.y + 40, nextUid('ambush'), undefined, this.settings.difficulty));
              }
            }
          };
        }
      }
    }

    if (this.level.puzzle.type === 'mirror_beams' && this.level.puzzle.mirrors && !this.level.puzzle.solved) {
      for (const m of this.level.puzzle.mirrors) {
        const d = dist(p.x, p.y, m.x, m.y);
        if (d < bestDist) {
          bestDist = d;
          this.currentInteractLabel = 'Putar Pilar Cermin';
          this.currentInteractAction = () => {
            const res = rotateMirrorPillar(this.level.puzzle, m.id);
            this.audio.play('runeLit');
            this.spawnBurst(m.x, m.y, '#8ef0ea', 8);
            if (res.status === 'solved') this.openGate();
          };
        }
      }
    }
  }

  private openChest(it: LevelDefinition['interactables'][number]): void {
    const variant = it.chestVariant ?? 'normal';
    if (variant === 'locked') {
      if (this.progression.keys <= 0) {
        this.callbacks.onToast('Butuh 1 Kunci Berkarat! Beli di Toko Kaelen atau kalahkan Monster Elit.', 'warn');
        return;
      }
      this.progression.keys -= 1;
    }

    it.opened = true;
    const roll = rollChestLoot(
      variant,
      this.levelIndex,
      DIFFICULTY_META[this.settings.difficulty].rarityBonus
    );

    if (roll.triggerMimic) {
      this.audio.play('mimic');
      this.triggerShake(10);
      this.enemies.push(spawnEnemy('mimic', it.x, it.y, nextUid('mimic'), 'frenzied', this.settings.difficulty));
      this.callbacks.onToast('JEBAKAN! Itu MIMIC yang menyamar jadi peti!', 'warn');
      this.emitSnapshot();
      return;
    }

    this.runStats.chestsOpened += 1;
    this.progression.gold += roll.gold;
    this.progression.shards += roll.shards;
    this.progression.keys += roll.keys;

    const gainedParts: string[] = [];
    if (roll.gold > 0) gainedParts.push(`+${roll.gold} Gold`);
    if (roll.shards > 0) gainedParts.push(`+${roll.shards} Shards`);
    if (roll.keys > 0) gainedParts.push(`+${roll.keys} Kunci`);

    for (const [cid, qty] of Object.entries(roll.consumables) as [ConsumableId, number][]) {
      this.progression.consumables[cid] = (this.progression.consumables[cid] ?? 0) + qty;
      gainedParts.push(`+${qty} ${CONSUMABLE_META[cid].name}`);
    }
    this.progression.potions = this.progression.consumables.potion;

    for (const item of roll.items) {
      if (addItemToInventory(this.progression, item)) {
        gainedParts.push(`${item.name} [${RARITY_META[item.rarity].label}]`);
      } else {
        this.pickups.push({
          id: nextUid('loot'),
          x: it.x + (Math.random() - 0.5) * 40,
          y: it.y + 20,
          vx: 0,
          vy: 0,
          kind: 'item',
          value: 1,
          life: 60,
          rarity: item.rarity,
          item,
        });
      }
    }

    const rColor = RARITY_META[roll.rarity].color;
    this.audio.play(roll.rarity === 'legendary' || roll.rarity === 'epic' ? 'legendary' : 'chestOpen');
    this.spawnBurst(it.x, it.y, rColor, 26);
    this.spawnFloatingText(
      it.x,
      it.y - 24,
      `${RARITY_META[roll.rarity].label.toUpperCase()}!`,
      rColor,
      1.2
    );
    this.callbacks.onToast(`Peti (${RARITY_META[roll.rarity].label}): ${gainedParts.join(', ')}`, 'good');

    if (roll.triggerAmbush) {
      this.audio.play('bossRoar');
      this.triggerShake(9);
      this.callbacks.onToast('Kutukan peti membangunkan monster penyergap!', 'warn');
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const kind = this.levelIndex === 2 ? 'shadowHusk' : this.levelIndex === 1 ? 'mireLeaper' : 'mossStalker';
        this.enemies.push(
          spawnEnemy(
            kind,
            clamp(it.x + Math.cos(a) * 95, 90, this.level.width - 90),
            clamp(it.y + Math.sin(a) * 95, this.level.gateY + 60, this.level.height - 90),
            nextUid('curse'),
            i === 0 ? 'frenzied' : undefined,
            this.settings.difficulty
          )
        );
      }
    }

    this.saveProgress();
    this.emitSnapshot();
  }

  private updateSealPlates(): void {
    if (this.level.puzzle.type !== 'element_plates' || !this.level.puzzle.plates || this.level.puzzle.solved) {
      return;
    }
    for (const pl of this.level.puzzle.plates) {
      if (pl.pressed) continue;
      if (dist(this.player.x, this.player.y, pl.x, pl.y) < pl.radius - 6) {
        const res = stepOnSealPlate(this.level.puzzle, pl.id);
        if (res.status === 'pressed') {
          this.audio.play('runeLit');
          this.spawnBurst(pl.x, pl.y, pl.color, 18);
          this.callbacks.onToast(`Segel ${RUNE_META[pl.symbol].name} aktif!`, 'good');
        } else if (res.status === 'solved') {
          this.spawnBurst(pl.x, pl.y, pl.color, 26);
          this.openGate();
        } else if (res.status === 'wrong') {
          this.audio.play('puzzleWrong');
          this.triggerShake(7);
          this.callbacks.onToast('Urutan segel salah! Pelat mereset — periksa prasasti.', 'warn');
        }
      }
    }
  }

  private openGate(): void {
    this.level.gateOpen = true;
    this.audio.play('gateOpen');
    this.triggerShake(11);
    this.spawnBurst(this.level.gatePos.x, this.level.gateY, '#ffd97a', 34);
    this.callbacks.onToast('Teka-teki terpecahkan! Gerbang Boss terbuka!', 'good');
    this.emitSnapshot();
  }

  private performAttack(): void {
    const p = this.player;
    if (p.attackTimer > 0) return;
    const stats = computeDerivedStats(this.progression, p.effects);
    const isFinisher = p.comboStep === 2;
    p.attackTimer = stats.attackCooldown * (isFinisher ? 1.12 : 1);
    p.attackSwingTimer = 0.16;
    p.attackSwingAngle = p.angle;
    p.comboResetTimer = 0.85;
    removeStatusEffect(p.effects, 'stealth');
    this.audio.play('swing');

    const mult = isFinisher ? 1.42 : p.comboStep === 1 ? 1.12 : 1;
    const range = stats.range * (isFinisher ? 1.14 : 1);
    const weaponColor = isFinisher ? '#ffd257' : WEAPON_TIERS[this.progression.weaponTier].color;

    for (let i = 0; i < 4; i++) {
      const a = p.angle + (i - 1.5) * 0.35;
      this.particles.push({
        x: p.x + Math.cos(a) * range * 0.72,
        y: p.y + Math.sin(a) * range * 0.72,
        vx: Math.cos(a) * 60,
        vy: Math.sin(a) * 60,
        size: isFinisher ? 4 : 3,
        life: 0.18,
        maxLife: 0.18,
        color: weaponColor,
        alpha: 0.9,
        glow: true,
      });
    }

    for (const e of [...this.enemies]) {
      if (isPointInSlashArc(p.x, p.y, p.angle, range, stats.arc, e.x, e.y, e.radius)) {
        const vulnMult = hasStatus(e.effects, 'vulnerable') ? 1.32 : 1;
        const hit = calculatePlayerHitDamage(stats.damage, stats.critChance, Math.random(), mult * vulnMult);
        this.damageEnemy(e, hit.damage, hit.isCrit, Math.cos(p.angle), Math.sin(p.angle), false);
        if (stats.lifesteal > 0) p.hp = Math.min(stats.maxHp, p.hp + Math.max(1, Math.round(hit.damage * stats.lifesteal)));
        if (Math.random() < stats.burnChance) applyStatusEffect(e.effects, 'burn', 3.5, Math.max(4, Math.round(stats.damage * 0.25)));
        if (Math.random() < stats.frostChance) applyStatusEffect(e.effects, 'frost', 3.2, 1);
        if (Math.random() < stats.bleedChance) applyStatusEffect(e.effects, 'bleed', 4.0, Math.max(4, Math.round(stats.damage * 0.22)));
      }
    }

    if (this.boss && !this.boss.defeated && this.boss.state !== 'dormant') {
      const b = this.boss;
      if (isPointInSlashArc(p.x, p.y, p.angle, range, stats.arc, b.x, b.y, b.radius)) {
        const vulnMult = hasStatus(b.effects, 'vulnerable') ? 1.25 : 1;
        const hit = calculatePlayerHitDamage(stats.damage, stats.critChance, Math.random(), mult * vulnMult);
        this.damageBoss(b, hit.damage, hit.isCrit);
        if (stats.lifesteal > 0) p.hp = Math.min(stats.maxHp, p.hp + Math.max(1, Math.round(hit.damage * stats.lifesteal)));
        if (Math.random() < stats.burnChance) applyStatusEffect(b.effects, 'burn', 3.5, Math.max(5, Math.round(stats.damage * 0.22)));
        if (Math.random() < stats.frostChance) applyStatusEffect(b.effects, 'frost', 2.8, 1);
      }
    }

    p.comboStep = (p.comboStep + 1) % 3;
  }

  private triggerParry(): void {
    const p = this.player;
    if (p.parryCooldownTimer > 0 || p.stamina < 18) return;
    p.stamina -= 18;
    p.parryTimer = PARRY_DURATION;
    p.parryCooldownTimer = PARRY_COOLDOWN;
    this.audio.play('swing');
  }

  private triggerDash(): void {
    const p = this.player;
    if (p.dashCooldownTimer > 0 || p.dashTimer > 0 || p.stamina < 22) return;
    const stats = computeDerivedStats(this.progression, p.effects);
    p.stamina -= 22;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    const len = Math.hypot(dx, dy);
    if (len > 0) {
      p.dashDirX = dx / len;
      p.dashDirY = dy / len;
    } else {
      p.dashDirX = Math.cos(p.angle);
      p.dashDirY = Math.sin(p.angle);
    }
    p.dashTimer = DASH_DURATION;
    p.invulnTimer = DASH_DURATION + 0.1;
    p.dashCooldownTimer = stats.dashCooldown;
    this.audio.play('dash');
    this.spawnBurst(p.x, p.y, '#7be6e3', 8);
  }

  private castSlashWave(): void {
    const p = this.player;
    if (p.skillCooldowns.slashWave > 0) return;
    const lv = this.progression.skills.slashWave;
    const stats = computeDerivedStats(this.progression, p.effects);
    p.skillCooldowns.slashWave = Math.max(2.4, (SKILL_CONFIGS[0].baseCooldown ?? 4.5) - (lv - 1) * 0.4);
    this.audio.play('slashWave');

    this.projectiles.push({
      id: nextUid('wave'),
      x: p.x + Math.cos(p.angle) * 24,
      y: p.y + Math.sin(p.angle) * 24,
      vx: Math.cos(p.angle) * 470,
      vy: Math.sin(p.angle) * 470,
      radius: 18 + lv * 2,
      damage: Math.round(stats.damage * (1.15 + lv * 0.25)),
      life: 0.72 + lv * 0.08,
      color: '#6ef2f2',
      owner: 'player',
      piercing: true,
      hitIds: [],
    });
    this.triggerShake(4);
  }

  private castLanternFlare(): void {
    const p = this.player;
    if (p.skillCooldowns.lanternFlare > 0) return;
    const lv = this.progression.skills.lanternFlare;
    const stats = computeDerivedStats(this.progression, p.effects);
    p.skillCooldowns.lanternFlare = Math.max(4.5, (SKILL_CONFIGS[1].baseCooldown ?? 8) - (lv - 1) * 0.65);
    p.flareTimer = 0.6;
    this.audio.play('flare');
    this.triggerShake(7);

    const flareRadius = 215 + lv * 24;
    const stunDuration = 1.6 + lv * 0.32;
    this.spawnBurst(p.x, p.y, '#ffd97a', 26);

    for (const e of [...this.enemies]) {
      if (dist(p.x, p.y, e.x, e.y) <= flareRadius) {
        e.stunTimer = stunDuration;
        applyStatusEffect(e.effects, 'burn', 3.0, Math.round(stats.damage * 0.2));
        this.damageEnemy(e, Math.round(stats.damage * 0.65), false, 0, 0, true);
      }
    }

    if (this.boss && !this.boss.defeated && dist(p.x, p.y, this.boss.x, this.boss.y) <= flareRadius + 40) {
      if (this.boss.kind === 'vespera') {
        this.boss.visible = true;
        this.boss.shielded = false;
        this.boss.revealTimer = 6.5;
        this.bossHintText = 'Suar Lentera menyingkap Vespera!';
        this.bossHintTimer = 3.5;
      }
      this.damageBoss(this.boss, Math.round(stats.damage * 0.8), false);
    }
  }

  private castIronWard(): void {
    const p = this.player;
    if (p.skillCooldowns.ironWard > 0) return;
    const lv = this.progression.skills.ironWard;
    p.skillCooldowns.ironWard = Math.max(6.5, (SKILL_CONFIGS[2].baseCooldown ?? 11) - (lv - 1) * 0.85);
    p.ironWardTimer = 3.2 + lv * 0.6;
    applyStatusEffect(p.effects, 'ward', p.ironWardTimer, 1);
    this.audio.play('ward');
    this.spawnBurst(p.x, p.y, '#58e296', 18);

    for (const e of this.enemies) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < 150 && d > 0) {
        const a = Math.atan2(e.y - p.y, e.x - p.x);
        e.x += Math.cos(a) * 65;
        e.y += Math.sin(a) * 65;
        e.stunTimer = 0.7;
      }
    }
    this.callbacks.onToast('Perisai Akar aktif — 60% damage diredam!', 'good');
  }

  private damageEnemy(
    e: EnemyEntity,
    dmg: number,
    isCrit: boolean,
    kbX: number,
    kbY: number,
    isDot: boolean
  ): void {
    const finalDmg = e.elite === 'armored' && !isDot ? Math.max(2, Math.round(dmg * 0.72)) : dmg;
    e.hp -= finalDmg;
    e.hitFlashTimer = 0.12;
    if (!isDot) {
      e.x += kbX * 14;
      e.y += kbY * 14;
      this.audio.play(isCrit ? 'crit' : 'hit');
    }
    this.runStats.damageDealt += finalDmg;
    if (isCrit) {
      this.hitstopTimer = 0.032;
      this.triggerShake(5);
    }
    this.spawnFloatingText(
      e.x,
      e.y - e.radius - 8,
      isCrit ? `${finalDmg}!` : `${finalDmg}`,
      isDot ? '#ff9d57' : isCrit ? '#ffd97a' : '#f4f0e6',
      isCrit ? 1.25 : isDot ? 0.85 : 1
    );

    if (e.hp <= 0) {
      this.enemies = this.enemies.filter((x) => x.id !== e.id);
      this.runStats.enemiesDefeated += 1;
      const stats = computeDerivedStats(this.progression, this.player.effects);
      const shardReward = Math.round(e.shardReward * stats.shardMultiplier);
      const goldReward = Math.round(e.goldReward * stats.goldMultiplier);

      this.pickups.push({
        id: nextUid('sh'),
        x: e.x - 6,
        y: e.y,
        vx: (Math.random() - 0.5) * 60,
        vy: (Math.random() - 0.5) * 60,
        kind: 'shard',
        value: shardReward,
        life: 35,
      });
      this.pickups.push({
        id: nextUid('gd'),
        x: e.x + 6,
        y: e.y,
        vx: (Math.random() - 0.5) * 60,
        vy: (Math.random() - 0.5) * 60,
        kind: 'gold',
        value: goldReward,
        life: 35,
      });

      if (e.elite || e.kind === 'mimic') {
        if (e.elite) this.runStats.elitesDefeated += 1;
        const dropRarity = rollRarity(
          0.5 + DIFFICULTY_META[this.settings.difficulty].rarityBonus,
          e.kind === 'mimic' ? 'rare' : 'uncommon'
        );
        const item = generateLootItem(this.levelIndex, dropRarity);
        this.pickups.push({
          id: nextUid('it'),
          x: e.x,
          y: e.y + 8,
          vx: (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 40,
          kind: 'item',
          value: 1,
          life: 60,
          rarity: item.rarity,
          item,
        });
        if (Math.random() < 0.55) {
          this.pickups.push({
            id: nextUid('ky'),
            x: e.x,
            y: e.y - 8,
            vx: (Math.random() - 0.5) * 50,
            vy: (Math.random() - 0.5) * 50,
            kind: 'key',
            value: 1,
            life: 45,
          });
        }
      } else if (Math.random() < 0.2) {
        this.pickups.push({
          id: nextUid('pot'),
          x: e.x + 12,
          y: e.y,
          vx: (Math.random() - 0.5) * 50,
          vy: (Math.random() - 0.5) * 50,
          kind: 'potion',
          value: 1,
          life: 30,
        });
      }
      this.spawnBurst(e.x, e.y, '#6cf5ed', 14);
    }
  }

  private damageBoss(b: BossEntity, rawDmg: number, isCrit: boolean): void {
    const mult = b.shielded ? 0.3 : 1;
    const dmg = Math.max(1, Math.round(rawDmg * mult));
    b.hp -= dmg;
    b.hitFlashTimer = 0.1;
    this.runStats.damageDealt += dmg;
    this.audio.play(isCrit ? 'crit' : 'hit');
    if (isCrit) {
      this.hitstopTimer = 0.036;
      this.triggerShake(6);
    }
    this.spawnFloatingText(
      b.x + (Math.random() - 0.5) * 24,
      b.y - b.radius - 10,
      b.shielded ? `${dmg} (Kabut)` : isCrit ? `${dmg}!` : `${dmg}`,
      b.shielded ? '#9ec9d6' : isCrit ? '#ffd97a' : '#fff',
      isCrit ? 1.25 : 1
    );

    if (b.hp <= 0) {
      b.hp = 0;
      b.defeated = true;
      this.bossClearedThisLevel = true;
      this.telegraphs = [];
      this.projectiles = this.projectiles.filter((pr) => pr.owner === 'player');
      this.runStats.bossesDefeated += 1;
      const bonusShards = 60 + this.levelIndex * 35;
      const bonusGold = 120 + this.levelIndex * 70;
      this.progression.shards += bonusShards;
      this.progression.gold += bonusGold;
      this.progression.essence += 1;

      const bossItem = generateLootItem(this.levelIndex, rollRarity(0.95, 'rare'));
      if (!addItemToInventory(this.progression, bossItem)) {
        this.pickups.push({
          id: nextUid('bi'),
          x: b.x,
          y: b.y,
          vx: 0,
          vy: 0,
          kind: 'item',
          value: 1,
          life: 90,
          rarity: bossItem.rarity,
          item: bossItem,
        });
      }

      this.audio.play('victory');
      this.triggerShake(16);
      this.spawnBurst(b.x, b.y, '#ffd97a', 45);
      this.spawnBurst(b.x, b.y, '#c28aff', 30);
      this.saveProgress();

      if (this.levelIndex === TOTAL_LEVELS - 1) {
        setTimeout(() => {
          this.mode = 'victory';
          clearSave();
          this.emitSnapshot();
        }, 1200);
      } else {
        this.callbacks.onToast(
          `${b.name} tumbang! +1 Essence, +${bonusGold} Gold & ${bossItem.name} [${RARITY_META[bossItem.rarity].label}]!`,
          'good'
        );
      }
      this.emitSnapshot();
    }
  }

  private damagePlayer(
    raw: number,
    stats: ReturnType<typeof computeDerivedStats>,
    ignoreInvuln = false,
    attacker?: EnemyEntity,
    appliesEffect?: Parameters<typeof applyStatusEffect>[1],
    customColor?: string
  ): boolean {
    const p = this.player;
    if (!ignoreInvuln && p.invulnTimer > 0) return false;

    // Active Parry Check!
    if (!ignoreInvuln && p.parryTimer > 0) {
      p.parryTimer = 0;
      p.invulnTimer = 0.5;
      p.stamina = Math.min(p.maxStamina, p.stamina + 30);
      this.runStats.parriesLanded += 1;
      this.hitstopTimer = 0.06;
      this.audio.play('parry');
      this.triggerShake(7);
      this.spawnBurst(p.x, p.y, '#ffd97a', 18);
      this.spawnFloatingText(p.x, p.y - 30, 'PARRY!', '#ffd97a', 1.35);
      if (attacker) {
        attacker.stunTimer = 2.0;
        applyStatusEffect(attacker.effects, 'vulnerable', 4.5, 1);
      } else if (this.boss && !this.boss.defeated && dist(p.x, p.y, this.boss.x, this.boss.y) < 160) {
        applyStatusEffect(this.boss.effects, 'vulnerable', 4.0, 1);
      }
      return false;
    }

    const dmg = calculateIncomingDamage(raw, stats.defense, p.ironWardTimer > 0);
    p.hp = Math.max(0, p.hp - dmg);
    if (!ignoreInvuln) p.invulnTimer = 0.55;
    p.hitFlashTimer = 0.16;
    this.triggerShake(8);
    if (!customColor) this.audio.play('playerHurt');
    this.spawnFloatingText(p.x, p.y - 22, `-${dmg}`, customColor ?? '#ff6b6b', 1.05);

    if (appliesEffect && !(appliesEffect === 'poison' && hasStatus(p.effects, 'antidote'))) {
      applyStatusEffect(p.effects, appliesEffect, 4.0, appliesEffect === 'poison' ? 5 : 6);
    }
    if (attacker && stats.thorns > 0 && !ignoreInvuln) {
      this.damageEnemy(attacker, stats.thorns, false, 0, 0, true);
    }

    if (p.hp <= 0) {
      this.runStats.deaths += 1;
      const lost = Math.round(this.progression.shards * DEATH_SHARD_PENALTY);
      this.progression.shards = Math.max(0, this.progression.shards - lost);
      this.saveProgress();
      this.mode = 'gameover';
      this.emitSnapshot();
    }
    return true;
  }

  private updateTelegraphs(dt: number, stats: ReturnType<typeof computeDerivedStats>): void {
    const p = this.player;
    for (const t of [...this.telegraphs]) {
      t.timer += dt;
      if (!t.triggered && t.timer >= t.duration) {
        t.triggered = true;
        this.triggerShake(t.source === 'boss' ? 8 : 4);
        if (t.kind === 'circle') {
          this.spawnBurst(t.x, t.y, t.color, 14);
          if (dist(p.x, p.y, t.x, t.y) <= t.radius + p.radius * 0.6) {
            this.damagePlayer(t.damage, stats, false, undefined, t.appliesEffect);
          }
        } else if (t.kind === 'line' && t.endX !== undefined && t.endY !== undefined) {
          const d = pointToSegmentDistance(p.x, p.y, t.x, t.y, t.endX, t.endY);
          if (d <= (t.width ?? 40) * 0.5 + p.radius * 0.5) {
            this.damagePlayer(t.damage, stats, false, undefined, t.appliesEffect);
          }
        }
      } else if (t.triggered) {
        t.detonateLife -= dt;
        if (t.detonateLife <= 0) this.telegraphs = this.telegraphs.filter((x) => x.id !== t.id);
      }
    }
  }

  private updateProjectiles(dt: number, stats: ReturnType<typeof computeDerivedStats>): void {
    const p = this.player;
    for (const pr of [...this.projectiles]) {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles = this.projectiles.filter((x) => x.id !== pr.id);
        continue;
      }

      if (pr.owner === 'enemy') {
        if (circleIntersectsCircle(pr.x, pr.y, pr.radius, p.x, p.y, p.radius)) {
          this.damagePlayer(pr.damage, stats, false, undefined, pr.appliesEffect);
          this.projectiles = this.projectiles.filter((x) => x.id !== pr.id);
        }
      } else {
        for (const e of [...this.enemies]) {
          if (pr.hitIds?.includes(e.id)) continue;
          if (circleIntersectsCircle(pr.x, pr.y, pr.radius, e.x, e.y, e.radius)) {
            pr.hitIds?.push(e.id);
            this.damageEnemy(e, pr.damage, false, 0, 0, false);
            if (!pr.piercing) {
              this.projectiles = this.projectiles.filter((x) => x.id !== pr.id);
              break;
            }
          }
        }
        if (
          this.boss &&
          !this.boss.defeated &&
          this.boss.state !== 'dormant' &&
          !pr.hitIds?.includes(this.boss.id) &&
          circleIntersectsCircle(pr.x, pr.y, pr.radius, this.boss.x, this.boss.y, this.boss.radius)
        ) {
          pr.hitIds?.push(this.boss.id);
          this.damageBoss(this.boss, pr.damage, false);
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (const orb of [...this.pickups]) {
      orb.life -= dt;
      orb.vx *= 0.92;
      orb.vy *= 0.92;
      const d = dist(p.x, p.y, orb.x, orb.y);
      if (d < 130 && orb.kind !== 'item') {
        const a = Math.atan2(p.y - orb.y, p.x - orb.x);
        orb.vx += Math.cos(a) * 480 * dt;
        orb.vy += Math.sin(a) * 480 * dt;
      }
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;

      if (d < 28) {
        if (orb.kind === 'shard') {
          this.progression.shards += orb.value;
          this.spawnFloatingText(orb.x, orb.y - 12, `+${orb.value} Shards`, '#7ef7f0', 0.85);
        } else if (orb.kind === 'gold') {
          this.progression.gold += orb.value;
          this.spawnFloatingText(orb.x, orb.y - 12, `+${orb.value}g`, '#ffd257', 0.9);
        } else if (orb.kind === 'key') {
          this.progression.keys += 1;
          this.spawnFloatingText(orb.x, orb.y - 12, '+1 Kunci!', '#7fd3ff', 1);
        } else if (orb.kind === 'essence') {
          this.progression.essence += orb.value;
        } else if (orb.kind === 'potion') {
          this.progression.consumables.potion = (this.progression.consumables.potion ?? 0) + 1;
          this.progression.potions = this.progression.consumables.potion;
          this.spawnFloatingText(orb.x, orb.y - 12, '+1 Ramuan', '#ff8c8c', 0.9);
        } else if (orb.kind === 'item' && orb.item) {
          if (!addItemToInventory(this.progression, orb.item)) {
            this.callbacks.onToast('Tas penuh! Jual item di Kaelen.', 'warn');
            continue;
          }
          this.callbacks.onToast(
            `Loot didapat: ${orb.item.name} [${RARITY_META[orb.item.rarity].label}]!`,
            'good'
          );
          if (orb.item.rarity === 'legendary' || orb.item.rarity === 'epic') {
            this.audio.play('legendary');
          }
        }
        this.audio.play('pickup');
        this.pickups = this.pickups.filter((x) => x.id !== orb.id);
      } else if (orb.life <= 0) {
        this.pickups = this.pickups.filter((x) => x.id !== orb.id);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private seedAmbientFireflies(): void {
    for (let i = 0; i < 36; i++) this.spawnFirefly();
  }

  private spawnFirefly(): void {
    const color =
      this.levelIndex === 2 ? '#c799ff' : this.levelIndex === 1 ? '#78f5ec' : '#ffd985';
    this.particles.push({
      x: this.camX + (Math.random() - 0.5) * this.viewW * 1.15,
      y: this.camY + (Math.random() - 0.5) * this.viewH * 1.15,
      vx: (Math.random() - 0.5) * 18,
      vy: -8 - Math.random() * 14,
      size: 1.8 + Math.random() * 2.2,
      life: 2.5 + Math.random() * 3,
      maxLife: 5.5,
      color,
      alpha: 0.72,
      glow: true,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 160;
      const life = 0.25 + Math.random() * 0.38;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3,
        life,
        maxLife: life,
        color,
        alpha: 0.95,
        glow: true,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({ x, y, vy: -38, text, color, life: 0.78, maxLife: 0.78, scale });
  }

  private render(): void {
    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const stats = computeDerivedStats(this.progression, this.player.effects);

    this.renderer.render(
      {
        level: this.level,
        player: this.player,
        progression: this.progression,
        lanternRadius: stats.lanternRadius,
        enemies: this.enemies,
        boss: this.boss,
        telegraphs: this.telegraphs,
        projectiles: this.projectiles,
        pickups: this.pickups,
        particles: this.particles,
        floatingTexts: this.floatingTexts,
        camX: this.camX,
        camY: this.camY,
        shakeX,
        shakeY,
        time: this.time,
        lightningFlash: this.lightningFlash,
        weatherEnabled: this.settings.weatherEnabled,
        showMinimap: this.mode === 'playing',
      },
      this.viewW,
      this.viewH
    );
  }

  private emitSnapshot(): void {
    const stats = computeDerivedStats(this.progression, this.player.effects);
    const weapon = WEAPON_TIERS[this.progression.weaponTier];
    const qMax = Math.max(2.4, (SKILL_CONFIGS[0].baseCooldown ?? 4.5) - (this.progression.skills.slashWave - 1) * 0.4);
    const eMax = Math.max(4.5, (SKILL_CONFIGS[1].baseCooldown ?? 8) - (this.progression.skills.lanternFlare - 1) * 0.65);
    const rMax = Math.max(6.5, (SKILL_CONFIGS[2].baseCooldown ?? 11) - (this.progression.skills.ironWard - 1) * 0.85);

    const bossActive = Boolean(this.boss && !this.boss.defeated && this.boss.state !== 'dormant');
    const objective = this.bossClearedThisLevel
      ? this.levelIndex < TOTAL_LEVELS - 1
        ? 'Bos kalah! Tekan Tab → Masuk ke Wilayah Berikutnya'
        : 'Kiki terbebas!'
      : this.level.gateOpen
        ? this.level.objectiveBoss
        : this.level.objectivePuzzle;

    this.callbacks.onSnapshot({
      mode: this.mode,
      levelIndex: this.levelIndex,
      levelName: this.level.name,
      hp: Math.round(this.player.hp),
      maxHp: stats.maxHp,
      stamina: Math.round(this.player.stamina),
      maxStamina: this.player.maxStamina,
      lanternOil: Math.round(this.player.lanternOil),
      comboStep: this.player.comboStep,
      parryActive: this.player.parryTimer > 0,
      dashReadyRatio: clamp(1 - this.player.dashCooldownTimer / stats.dashCooldown, 0, 1),
      potions: this.progression.consumables.potion ?? 0,
      shards: this.progression.shards,
      gold: this.progression.gold,
      essence: this.progression.essence,
      keys: this.progression.keys,
      consumables: { ...this.progression.consumables },
      weaponName: weapon.name,
      objective,
      bossActive,
      bossName: this.boss?.name ?? '',
      bossSubtitle: this.boss?.subtitle ?? '',
      bossHp: Math.round(this.boss?.hp ?? 0),
      bossMaxHp: this.boss?.maxHp ?? 1,
      bossHint: this.bossHintText,
      cooldowns: {
        q: Math.max(0, this.player.skillCooldowns.slashWave),
        qMax,
        e: Math.max(0, this.player.skillCooldowns.lanternFlare),
        eMax,
        r: Math.max(0, this.player.skillCooldowns.ironWard),
        rMax,
        parry: Math.max(0, this.player.parryCooldownTimer),
        parryMax: PARRY_COOLDOWN,
      },
      effects: this.player.effects.map((ef) => ({ ...ef })),
      interactPrompt: this.currentInteractLabel,
      muted: this.audio.isMuted(),
      lowHp: this.player.hp / stats.maxHp <= 0.3 && this.mode === 'playing',
      atCampfire: this.atCampfire,
      canAdvanceLevel: this.bossClearedThisLevel && this.levelIndex < TOTAL_LEVELS - 1,
      progression: {
        ...this.progression,
        skills: { ...this.progression.skills },
        consumables: { ...this.progression.consumables },
        inventory: [...this.progression.inventory],
        equipped: { ...this.progression.equipped },
      },
      derivedStats: stats,
      shopStock: this.shopStock.map((s) => ({ ...s })),
      shopRerollCost: getShopRerollCost(this.levelIndex),
      settings: { ...this.settings },
      runStats: { ...this.runStats },
    });
  }
}
