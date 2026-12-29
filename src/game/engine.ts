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
  WEAPON_TIERS,
} from './config';
import { buildDungeonRoom, createDungeonBoss, DUNGEON_META } from './dungeons';
import { applyStatusEffect, hasStatus, removeStatusEffect, tickStatusEffects } from './effects';
import { applyElementStack, ELEMENT_META } from './elements';
import { updateBossAI, updateEnemiesAI } from './enemies';
import { HERO_CLASSES } from './heroes';
import { generateLootItem, rollChestLoot, rollRarity } from './items';
import { buildLevel, createBoss, spawnEnemy, TOTAL_LEVELS } from './levels';
import {
  getBossIntroLore,
  getNpcDialogueScript,
  NPC_AMBIENT_LINES,
  SQUAD_MEMBERS,
  unlockLore,
} from './lore';
import { NPCS } from './npcs';
import {
  createInitialCompanions,
  createInitialCooldownsByHero,
  swapActiveHero,
  updateCompanionsAI,
} from './squad';
import {
  addItemToInventory,
  applyBuildPreset,
  buyNextArmorTier,
  buyNextWeaponTier,
  computeDerivedStats,
  createInitialProgression,
  equipItem,
  forgeArmor,
  forgeWeapon,
  reforgeItemElement,
  saveBuildPreset,
  sellInventoryItem,
  unequipItem,
  upgradeSkill,
} from './progression';
import { interactRuneLantern, rotateMirrorPillar, stepOnSealPlate } from './puzzles';
import { acceptQuest, claimQuestReward, trackQuestEvent } from './quests';
import { GameRenderer } from './renderer';
import { generateShopStock, getShopRerollCost } from './shop';
import { clearSave, defaultSettings, loadGame, saveGame } from './storage';
import type {
  BossEntity,
  CompanionEntity,
  ConsumableId,
  DialoguePayload,
  DifficultyMode,
  DungeonId,
  ElementKind,
  EnemyEntity,
  EquipmentSlot,
  FloatingText,
  GameMode,
  GameSettings,
  GroundDecal,
  HeroClassId,
  LevelDefinition,
  NpcId,
  Particle,
  PickupOrb,
  PlayerProgression,
  PlayerState,
  Projectile,
  QuestEventType,
  RunStats,
  ShockwaveRing,
  ShopStockEntry,
  SkillId,
  TelegraphZone,
  UISnapshot,
  WorldProgress,
  WorldZoneId,
} from './types';
import { buildOutpostLevel, createInitialWorldProgress, discoverNode } from './world';

export interface EngineCallbacks {
  onSnapshot: (snap: UISnapshot) => void;
  onToast: (text: string, tone?: 'normal' | 'good' | 'warn') => void;
  onDialog: (payload: DialoguePayload) => void;
}

let orbUid = 1;
const nextUid = (p: string) => `${p}-${orbUid++}`;

export class GameEngine {
  private ctx: CanvasRenderingContext2D;
  private renderer: GameRenderer;
  private audio = new ForestAudio();

  private mode: GameMode = 'title';
  private currentZone: WorldZoneId = 'outpost';
  private activeDungeon: DungeonId | null = null;
  private dungeonRoom = 1;
  private levelIndex = 0;
  private level: LevelDefinition;
  private progression: PlayerProgression;
  private world: WorldProgress;
  private settings: GameSettings;
  private player: PlayerState;
  private companions: CompanionEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private boss: BossEntity | null = null;
  private ambientBubbleTimer = 6.5;
  private bossIntroData: { name: string; subtitle: string; lore: string; color: string } | null = null;
  private bossIntroTimer = 0;
  private bloodMoonTimer = 38;
  private bloodMoonActive = false;
  private smokeTimer = 0;
  private telegraphs: TelegraphZone[] = [];
  private projectiles: Projectile[] = [];
  private pickups: PickupOrb[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private decals: GroundDecal[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private footprintTimer = 0;
  private footprintSide = 1;
  private shopStock: ShopStockEntry[] = [];
  private runStats: RunStats;

  private camX = 640;
  private camY = 500;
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
  private activeNpcId: NpcId | null = null;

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

    this.progression = createInitialProgression('fighter');
    this.world = createInitialWorldProgress();
    this.settings = defaultSettings();
    this.runStats = this.freshStats();
    this.level = buildOutpostLevel();
    this.player = this.createPlayerAt(this.level.spawn.x, this.level.spawn.y);
    this.companions = createInitialCompanions(this.progression.heroClass, { x: this.player.x, y: this.player.y });
    this.shopStock = generateShopStock(0, DIFFICULTY_META[this.settings.difficulty].rarityBonus);
    this.camX = this.level.campfirePos.x;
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
      dungeonsCleared: 0,
      chestsOpened: 0,
      parriesLanded: 0,
      triadsTriggered: 0,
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

  openHeroSelectForNewGame(): void {
    // Directly enter Desa Kiki with the full 4-Hero Squad — no forced hero picker!
    this.startNewGameWithHero('fighter');
  }

  startNewGameWithHero(heroClass: HeroClassId): void {
    this.audio.unlock();
    clearSave();
    this.progression = createInitialProgression(heroClass);
    this.world = createInitialWorldProgress();
    this.runStats = this.freshStats();
    const starterItem = generateLootItem(0, 'uncommon', 'relic', Math.random, HERO_CLASSES[heroClass].defaultElement);
    addItemToInventory(this.progression, starterItem);
    equipItem(this.progression, starterItem.id, 'relic1');
    this.travelToZone('outpost', false);
    this.saveProgress();
    this.mode = 'dialog';
    this.callbacks.onDialog({
      tag: 'KIKI FOREST v6.0 · DESA KIKI',
      title: 'Malam Retaknya Segel Empat Cahaya',
      speaker: 'fighter',
      speakerName: 'Nathaniel',
      speakerRole: 'Pewaris Lentera',
      mood: 'calm',
      body: this.level.introBody,
      lines: [
        {
          speaker: 'fighter',
          name: 'Nathaniel',
          role: 'Pewaris Lentera',
          mood: 'calm',
          text: 'Api unggun ini satu-satunya tempat aman... Kita harus mencari tahu siapa yang meretakkan segel Kiki Forest.',
        },
        {
          speaker: 'archer',
          name: 'Lyra',
          role: 'Pemanah Angin Beku',
          mood: 'urgent',
          text: 'Kuartet kita lengkap! Tekan F1–F4 kapan saja untuk bertukar pimpinan saat monster muncul, lalu lewati Gerbang Utara menuju Whispering Canopy.',
        },
        {
          speaker: 'mage',
          name: 'Sera',
          role: 'Sarjana Segel',
          mood: 'mystic',
          text: 'Jangan lupa coba menumpuk 3 elemen untuk memicu Triad di Boneka Latihan Sylas, dan buka Codex (L) untuk membaca arsip kuno.',
        },
      ],
    });
    this.emitSnapshot();
  }

  switchHero(targetHero: HeroClassId): void {
    if (this.mode !== 'playing') return;
    if (this.progression.heroClass === targetHero) return;
    if (this.player.switchCooldown > 0) {
      this.callbacks.onToast(`Switch siap dalam ${this.player.switchCooldown.toFixed(1)}s`, 'normal');
      return;
    }
    const { swapped, tagStrike } = swapActiveHero(
      this.progression.heroClass,
      targetHero,
      this.player,
      this.companions
    );
    if (!swapped) return;
    this.progression.heroClass = targetHero;
    const stats = computeDerivedStats(this.progression, this.player.effects);
    this.player.hp = Math.min(stats.maxHp, this.player.hp);
    this.audio.play('switchHero');
    this.saveProgress();

    if (tagStrike) {
      const m = SQUAD_MEMBERS[targetHero];
      this.spawnShockwave(this.player.x, this.player.y, 12, tagStrike.radius, tagStrike.color, 4.5, 0.34);
      this.spawnBurst(this.player.x, this.player.y, tagStrike.color, 20);
      const isEnhanced = this.player.enhancedTagTimer > 0;
      if (isEnhanced) {
        this.player.enhancedTagTimer = 0;
        this.hitstopTimer = 0.045;
        this.spawnShockwave(this.player.x, this.player.y, 16, tagStrike.radius * 1.45, '#ffd966', 6, 0.44);
      }
      this.player.resonance = Math.min(100, this.player.resonance + (isEnhanced ? 16 : 8));
      this.floatingTexts.push({
        x: this.player.x,
        y: this.player.y - 38,
        vx: 0,
        vy: -48,
        gravity: 34,
        text: isEnhanced ? `ENHANCED ${tagStrike.label}` : `${m.name}: ${tagStrike.label}`,
        color: isEnhanced ? '#ffd966' : tagStrike.color,
        life: 0.9,
        maxLife: 0.9,
        scale: isEnhanced ? 1.2 : 1.02,
        isBanner: true,
      });
      // Tag strike damages nearby enemies/boss and applies elemental stack!
      const dmg = Math.round(stats.damage * tagStrike.damageMult * (isEnhanced ? 1.75 : 1));
      const strikeR = tagStrike.radius * (isEnhanced ? 1.35 : 1);
      for (const e of [...this.enemies]) {
        if (dist(this.player.x, this.player.y, e.x, e.y) <= strikeR) {
          const ang = Math.atan2(e.y - this.player.y, e.x - this.player.x);
          this.hitEnemyWithElement(e, dmg, isEnhanced, tagStrike.element, Math.cos(ang), Math.sin(ang));
        }
      }
      if (this.boss && !this.boss.defeated && this.boss.state !== 'dormant') {
        if (dist(this.player.x, this.player.y, this.boss.x, this.boss.y) <= strikeR + this.boss.radius) {
          this.hitBossWithElement(this.boss, dmg, isEnhanced, tagStrike.element);
        }
      }
    }
    this.emitSnapshot();
  }

  toggleFormation(): void {
    const order = ['aggressive', 'defensive', 'focus_boss'] as const;
    const idx = order.indexOf(this.player.formation);
    this.player.formation = order[(idx + 1) % order.length];
    const label =
      this.player.formation === 'aggressive'
        ? 'Agresif (Assist cepat!)'
        : this.player.formation === 'defensive'
          ? 'Defensif (Aura Regen HP)'
          : 'Fokus Bos (Target Utama)';
    this.callbacks.onToast(`Formasi Squad: ${label}`, 'good');
    this.emitSnapshot();
  }

  triggerFourLightUltimate(): void {
    if (this.mode !== 'playing') return;
    if (this.player.resonance < 100) {
      this.callbacks.onToast(`Resonance belum penuh (${Math.round(this.player.resonance)}/100)!`, 'normal');
      return;
    }
    this.player.resonance = 0;
    const stats = computeDerivedStats(this.progression, this.player.effects);
    this.hitstopTimer = 0.07;
    this.triggerShake(16);
    this.audio.play('legendary');
    this.audio.play('bossRoar');
    this.spawnShockwave(this.player.x, this.player.y, 18, 280, '#ffd966', 9, 0.65);
    this.spawnShockwave(this.player.x, this.player.y, 12, 220, '#7ee6ff', 6, 0.55);
    this.spawnBurst(this.player.x, this.player.y, '#ff94e8', 48);
    this.floatingTexts.push({
      x: this.player.x,
      y: this.player.y - 54,
      vx: 0,
      vy: -36,
      gravity: 12,
      text: 'FOUR-LIGHT CATACLYSM!',
      color: '#ffd966',
      life: 1.45,
      maxLife: 1.45,
      scale: 1.38,
      isBanner: true,
    });
    const ultDmg = Math.round(stats.damage * 4.2);
    for (const c of this.companions) c.switchGlowTimer = 1.0;
    for (const e of [...this.enemies]) {
      if (dist(this.player.x, this.player.y, e.x, e.y) <= 320) {
        this.damageEnemy(e, ultDmg, true, 0, 0, true);
        e.stunTimer = 2.6;
      }
    }
    if (this.boss && !this.boss.defeated && this.boss.state !== 'dormant') {
      this.hitBossWithElement(this.boss, ultDmg, true, stats.primaryElement);
    }
    this.emitSnapshot();
  }

  selectHeroClass(heroClass: HeroClassId): void {
    if (this.mode === 'heroSelect') {
      this.startNewGameWithHero(heroClass);
      return;
    }
    swapActiveHero(this.progression.heroClass, heroClass, this.player, this.companions);
    this.progression.heroClass = heroClass;
    const stats = computeDerivedStats(this.progression, this.player.effects);
    this.player.hp = Math.min(stats.maxHp, this.player.hp);
    this.audio.play('switchHero');
    this.saveProgress();
    this.callbacks.onToast(`Pimpinan berganti ke ${SQUAD_MEMBERS[heroClass].name} (${HERO_CLASSES[heroClass].name})!`, 'good');
    this.setMode('playing');
  }

  continueGame(): void {
    this.audio.unlock();
    const save = loadGame();
    if (!save) {
      this.openHeroSelectForNewGame();
      return;
    }
    this.progression = save.progression;
    this.world = save.world;
    this.runStats = save.stats;
    this.settings = save.settings;
    this.travelToZone(save.currentZone, false);
    this.mode = 'playing';
    this.callbacks.onToast('Progres berhasil dimuat.', 'good');
    this.emitSnapshot();
  }

  travelToZone(zone: WorldZoneId, showIntro = true): void {
    this.activeDungeon = null;
    this.dungeonRoom = 1;
    this.currentZone = zone;
    discoverNode(this.world, zone);
    this.bossClearedThisLevel = false;
    this.bossHintText = '';
    this.bossHintTimer = 0;
    this.telegraphs = [];
    this.projectiles = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.decals = [];
    this.shockwaves = [];
    this.particles = [];

    if (zone === 'outpost') {
      this.level = buildOutpostLevel();
      this.levelIndex = 0;
      this.enemies = [];
      this.boss = null;
    } else {
      const idx = zone === 'zone_2' ? 2 : zone === 'zone_1' ? 1 : 0;
      this.levelIndex = idx;
      this.level = buildLevel(idx);
      this.enemies = this.level.enemySpawns.map((s, i) =>
        spawnEnemy(s.kind, s.x, s.y, `z${idx}-e${i}`, s.elite, this.settings.difficulty)
      );
      this.boss = createBoss(this.level.bossKind, this.level.bossArenaCenter, this.settings.difficulty);
    }

    const stats = computeDerivedStats(this.progression, this.player?.effects ?? []);
    this.player = this.createPlayerAt(this.level.spawn.x, this.level.spawn.y);
    this.player.hp = stats.maxHp;
    this.companions = createInitialCompanions(this.progression.heroClass, { x: this.player.x, y: this.player.y });
    this.bossIntroData = null;
    this.bossIntroTimer = 0;
    this.shopStock = generateShopStock(this.levelIndex, DIFFICULTY_META[this.settings.difficulty].rarityBonus);
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.seedAmbientFireflies();
    this.saveProgress();

    if (showIntro) {
      this.mode = 'dialog';
      this.callbacks.onDialog({
        tag: zone === 'outpost' ? 'HUB AMAN' : `WILAYAH ${this.levelIndex + 1} · ${this.level.name.toUpperCase()}`,
        title: this.level.introTitle,
        body: this.level.introBody,
      });
    } else {
      this.mode = 'playing';
    }
    this.emitSnapshot();
  }

  enterDungeon(dungeonId: DungeonId, room = 1): void {
    this.activeDungeon = dungeonId;
    this.dungeonRoom = room;
    discoverNode(this.world, dungeonId);
    this.bossClearedThisLevel = false;
    this.telegraphs = [];
    this.projectiles = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.decals = [];
    this.shockwaves = [];
    this.particles = [];

    this.level = buildDungeonRoom(dungeonId, room);
    this.levelIndex = DUNGEON_META[dungeonId].levelIndex;
    this.enemies = this.level.enemySpawns.map((s, i) =>
      spawnEnemy(s.kind, s.x, s.y, `dg-${dungeonId}-r${room}-e${i}`, s.elite, this.settings.difficulty)
    );
    const meta = DUNGEON_META[dungeonId];
    this.boss =
      room >= meta.totalRooms
        ? createDungeonBoss(meta.bossKind, this.level.bossArenaCenter, this.settings.difficulty)
        : null;

    const prevHp = this.player?.hp ?? computeDerivedStats(this.progression).maxHp;
    this.player = this.createPlayerAt(this.level.spawn.x, this.level.spawn.y);
    this.player.hp = Math.max(Math.round(computeDerivedStats(this.progression).maxHp * 0.55), prevHp);
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.seedAmbientFireflies();
    this.mode = 'playing';
    this.callbacks.onToast(`${meta.name} — Ruang ${room}/${meta.totalRooms}`, 'warn');
    this.emitSnapshot();
  }

  restartCurrentLevel(): void {
    if (this.activeDungeon) this.enterDungeon(this.activeDungeon, 1);
    else this.travelToZone(this.currentZone, false);
  }

  respawnAtCampfire(): void {
    this.travelToZone(this.activeDungeon ? 'outpost' : this.currentZone, false);
    this.callbacks.onToast('Bangkit kembali di Perkemahan.', 'good');
  }

  advanceToNextLevel(): void {
    if (this.currentZone === 'zone_0') this.travelToZone('zone_1', true);
    else if (this.currentZone === 'zone_1') this.travelToZone('zone_2', true);
  }

  setMode(mode: GameMode): void {
    if (this.mode !== mode) {
      this.keys.clear();
      this.mouseDown = false;
      if (mode === 'playing') this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.45);
      this.mode = mode;
      this.emitSnapshot();
    }
  }

  toggleOverlay(
    target: 'upgrade' | 'inventory' | 'shop' | 'forge' | 'map' | 'quests' | 'npc' | 'codex' | 'settings' | 'heroSelect',
    fromCampfire = false
  ): void {
    this.audio.unlock();
    if (this.mode === target) {
      this.setMode('playing');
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
    this.progression.consumables.potion = Math.max(this.progression.consumables.potion, this.progression.maxPotions);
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
      this.audio.play('upgrade');
      this.saveProgress();
      this.callbacks.onToast('Upgrade berhasil ditempa!', 'good');
    } else if (res.reason) {
      this.callbacks.onToast(res.reason, 'warn');
    }
    this.emitSnapshot();
  }

  reforgeElement(itemId: string, newElement: ElementKind): void {
    const res = reforgeItemElement(this.progression, itemId, newElement, 40);
    if (res.ok) {
      this.audio.play('upgrade');
      this.saveProgress();
      this.callbacks.onToast(`Elemen diubah menjadi ${ELEMENT_META[newElement].name}!`, 'good');
    } else if (res.reason) {
      this.callbacks.onToast(res.reason, 'warn');
    }
    this.emitSnapshot();
  }

  savePreset(presetId: 0 | 1 | 2): void {
    saveBuildPreset(this.progression, presetId);
    this.audio.play('pickup');
    this.saveProgress();
    this.callbacks.onToast(`Build tersimpan ke Preset ${presetId + 1}!`, 'good');
    this.emitSnapshot();
  }

  loadPreset(presetId: 0 | 1 | 2): void {
    const res = applyBuildPreset(this.progression, presetId);
    if (res.ok) {
      const stats = computeDerivedStats(this.progression, this.player.effects);
      this.player.hp = Math.min(stats.maxHp, this.player.hp);
      this.audio.play('upgrade');
      this.saveProgress();
      this.callbacks.onToast(`Preset ${presetId + 1} diterapkan (${HERO_CLASSES[this.progression.heroClass].name})!`, 'good');
    }
    this.emitSnapshot();
  }

  equipInventoryItem(itemId: string): void {
    const res = equipItem(this.progression, itemId);
    if (res.ok) {
      this.audio.play('upgrade');
      this.saveProgress();
      this.callbacks.onToast('Perlengkapan dipasang!', 'good');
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

  acceptQuestById(questId: string): void {
    if (acceptQuest(this.world.quests, questId)) {
      this.audio.play('runeLit');
      this.saveProgress();
      this.callbacks.onToast('Misi baru diterima! Cek Quest Log (J).', 'good');
    }
    this.emitSnapshot();
  }

  claimQuestById(questId: string): void {
    const q = claimQuestReward(this.world.quests, questId);
    if (!q) return;
    this.progression.gold += q.rewardGold;
    this.progression.shards += q.rewardShards;
    if (q.rewardKeys) this.progression.keys += q.rewardKeys;
    let extra = '';
    if (q.rewardItemRarity) {
      const rewardItem = generateLootItem(this.levelIndex, q.rewardItemRarity);
      if (addItemToInventory(this.progression, rewardItem)) {
        extra = ` & ${rewardItem.name} [${RARITY_META[rewardItem.rarity].label}]`;
      }
    }
    this.audio.play('legendary');
    this.saveProgress();
    this.callbacks.onToast(`Hadiah diklaim: +${q.rewardGold}g, +${q.rewardShards} Shards${extra}!`, 'good');
    this.emitSnapshot();
  }

  openNpcAction(npcId: NpcId): void {
    if (npcId === 'kaelen') this.toggleOverlay('shop', false);
    else if (npcId === 'eryna') this.toggleOverlay('forge', true);
    else this.toggleOverlay('quests', false);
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
        this.callbacks.onToast('Tas penuh!', 'warn');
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
      this.callbacks.onToast(`Gold kurang! Butuh ${cost}g.`, 'warn');
      return;
    }
    this.progression.gold -= cost;
    this.shopStock = generateShopStock(this.levelIndex, DIFFICULTY_META[this.settings.difficulty].rarityBonus);
    this.audio.play('buy');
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
      this.spawnFloatingText(this.player.x, this.player.y - 26, `+${stats.potionHeal} HP`, '#ff9999', 1);
    } else if (id === 'elixir_atk') {
      applyStatusEffect(this.player.effects, 'might', 18, 1);
      this.callbacks.onToast('Ramuan Murka aktif: +35% DMG & +15% Crit!', 'good');
    } else if (id === 'lantern_oil') {
      this.player.lanternOil = Math.min(100, this.player.lanternOil + 65);
      this.callbacks.onToast('Minyak Lentera diisi ulang!', 'good');
    } else if (id === 'antidote') {
      removeStatusEffect(this.player.effects, 'poison');
      removeStatusEffect(this.player.effects, 'bleed');
      applyStatusEffect(this.player.effects, 'antidote', 14, 1);
      this.callbacks.onToast('Kebal Racun aktif!', 'good');
    } else if (id === 'smoke_bomb') {
      applyStatusEffect(this.player.effects, 'stealth', 4.2, 1);
      for (const e of this.enemies) {
        if (dist(this.player.x, this.player.y, e.x, e.y) < 185) {
          e.stunTimer = 2.0;
          applyStatusEffect(e.effects, 'stun', 2.0, 1);
        }
      }
      this.callbacks.onToast('Bom Asap meledak!', 'good');
    }
    this.progression.consumables[id] = count - 1;
    this.progression.potions = this.progression.consumables.potion;
    this.audio.play('potion');
    this.emitSnapshot();
  }

  private emitQuestEvent(type: QuestEventType): void {
    const ready = trackQuestEvent(this.world.quests, type, 1);
    for (const q of ready) {
      this.audio.play('legendary');
      this.callbacks.onToast(`Misi selesai: "${q.title}"! Klaim di Quest Log (J).`, 'good');
    }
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
      hitCount: 0,
      comboResetTimer: 0,
      parryTimer: 0,
      parryCooldownTimer: 0,
      dashTimer: 0,
      dashCooldownTimer: 0,
      dashDirX: 0,
      dashDirY: -1,
      skillCooldowns: { slashWave: 0, lanternFlare: 0, ironWard: 0 },
      cooldownsByHero: createInitialCooldownsByHero(),
      switchCooldown: 0,
      resonance: 0,
      enhancedTagTimer: 0,
      formation: 'aggressive',
      ironWardTimer: 0,
      flareTimer: 0,
      hitFlashTimer: 0,
      stepTimer: 0,
      walkCycle: 0,
      effects: [],
    };
  }

  private saveProgress(): void {
    saveGame({
      version: 5,
      currentZone: this.currentZone,
      progression: this.progression,
      world: this.world,
      stats: this.runStats,
      settings: this.settings,
      savedAt: new Date().toISOString(),
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.handleResize());

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'F1', 'F2', 'F3', 'F4'].includes(code)) {
        e.preventDefault();
      }
      this.audio.unlock();

      if (code === 'KeyV') {
        this.toggleMute();
        return;
      }

      if (this.mode === 'dialog') {
        if (code === 'KeyF' || code === 'Enter' || code === 'Space') {
          window.dispatchEvent(new CustomEvent('kiki:advance-dialog'));
        }
        return;
      }

      if (this.mode === 'paused' || this.mode === 'heroSelect') return;

      if (['upgrade', 'inventory', 'shop', 'forge', 'map', 'quests', 'npc', 'codex', 'settings'].includes(this.mode)) {
        if (code === 'Tab' && this.mode === 'upgrade') this.setMode('playing');
        if (code === 'KeyI' && this.mode === 'inventory') this.setMode('playing');
        if (code === 'KeyM' && this.mode === 'map') this.setMode('playing');
        if (code === 'KeyJ' && this.mode === 'quests') this.setMode('playing');
        if (code === 'KeyL' && this.mode === 'codex') this.setMode('playing');
        return;
      }

      if (this.mode !== 'playing') return;

      if (code === 'Escape') { this.setMode('paused'); return; }
      if (code === 'F1') { this.switchHero('fighter'); return; }
      if (code === 'F2') { this.switchHero('archer'); return; }
      if (code === 'F3') { this.switchHero('assassin'); return; }
      if (code === 'F4') { this.switchHero('mage'); return; }
      if (code === 'Tab' || code === 'KeyB') {
        const nearCamp = dist(this.player.x, this.player.y, this.level.campfirePos.x, this.level.campfirePos.y) < 110;
        this.toggleOverlay('upgrade', nearCamp || Boolean(this.level.isHub));
        return;
      }
      if (code === 'KeyI') { this.toggleOverlay('inventory'); return; }
      if (code === 'KeyM') { this.toggleOverlay('map'); return; }
      if (code === 'KeyJ') { this.toggleOverlay('quests'); return; }
      if (code === 'KeyL') { this.toggleOverlay('codex'); return; }
      if (code === 'KeyT') { this.toggleFormation(); return; }
      if (code === 'KeyG') { this.triggerFourLightUltimate(); return; }
      if (code === 'ShiftLeft' || code === 'ShiftRight') { this.triggerDash(); return; }
      if (code === 'KeyC') { this.triggerParry(); return; }
      if (code === 'KeyQ') { this.castHeroSkill('q'); return; }
      if (code === 'KeyE') { this.castHeroSkill('e'); return; }
      if (code === 'KeyR') { this.castHeroSkill('r'); return; }
      if (code === 'KeyH' || code === 'Digit1') { this.useConsumable('potion'); return; }
      if (code === 'Digit2') { this.useConsumable('elixir_atk'); return; }
      if (code === 'Digit3') { this.useConsumable('lantern_oil'); return; }
      if (code === 'Digit4') { this.useConsumable('antidote'); return; }
      if (code === 'Digit5') { this.useConsumable('smoke_bomb'); return; }
      if (code === 'KeyF' && this.currentInteractAction) { this.currentInteractAction(); return; }
      if (code === 'Space') { this.performAttack(); }

      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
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
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });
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

    if (this.settings.weatherEnabled && !this.level.isHub && !this.level.isDungeon) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 14 + Math.random() * 14;
        this.lightningFlash = 0.78;
      }
      if (this.lightningFlash > 0) this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.2);
    } else {
      this.lightningFlash = 0;
    }

    if (this.mode === 'title' || this.mode === 'heroSelect') {
      this.camX = this.level.campfirePos.x + Math.sin(this.time * 0.25) * 65;
      this.camY = this.level.campfirePos.y - 30 + Math.cos(this.time * 0.18) * 35;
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

    if (this.bossIntroTimer > 0) {
      this.bossIntroTimer = Math.max(0, this.bossIntroTimer - dt);
      if (this.bossIntroTimer <= 0) this.bossIntroData = null;
    }

    if (this.level.isHub) {
      // Living village: rising chimney smoke from Eryna's stone forge!
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.24;
        const eryna = this.level.interactables.find((x) => x.kind === 'npc' && x.npcId === 'eryna');
        if (eryna && this.particles.length < 95) {
          this.particles.push({
            x: eryna.x + 34 + (Math.random() - 0.5) * 6,
            y: eryna.y - 102,
            vx: 8 + Math.random() * 10,
            vy: -24 - Math.random() * 12,
            size: 5 + Math.random() * 4,
            life: 2.2,
            maxLife: 2.2,
            color: 'rgba(205, 198, 190, 0.55)',
            alpha: 0.45,
          });
        }
      }
      this.ambientBubbleTimer -= dt;
      if (this.ambientBubbleTimer <= 0) {
        this.ambientBubbleTimer = 7.5;
        for (const it of this.level.interactables) {
          if (it.kind === 'npc' && it.npcId) {
            const lines = NPC_AMBIENT_LINES[it.npcId];
            it.ambientBubble = lines[Math.floor(Math.random() * lines.length)];
          }
        }
      }
    }

    if (!this.level.isHub && !this.level.isDungeon) {
      this.bloodMoonTimer -= dt;
      if (this.bloodMoonTimer <= 0) {
        this.bloodMoonActive = !this.bloodMoonActive;
        this.bloodMoonTimer = this.bloodMoonActive ? 20 : 48;
        this.callbacks.onToast(
          this.bloodMoonActive ? 'BLOOD MOON terbit! Drop rarity meningkat!' : 'Blood Moon mereda.',
          this.bloodMoonActive ? 'warn' : 'good'
        );
      }
    } else {
      this.bloodMoonActive = false;
    }

    if (this.player.formation === 'defensive' && !this.level.isHub) {
      this.player.hp = Math.min(stats.maxHp, this.player.hp + 1.8 * dt);
    }

    if (!this.level.isHub && !this.level.isDungeon && this.boss && !this.boss.defeated && this.boss.state === 'dormant' && this.level.gateOpen) {
      if (this.player.y < this.level.gateY - 55) {
        this.boss.state = 'chase';
        this.audio.play('bossRoar');
        this.triggerShake(10);
        const intro = getBossIntroLore(this.boss.kind);
        this.bossIntroData = {
          name: this.boss.name,
          subtitle: this.boss.subtitle,
          lore: intro.lore,
          color: intro.color,
        };
        this.bossIntroTimer = 4.2;
        if (this.boss.kind === 'vespera') {
          this.bossHintText = 'Nyalakan Lentera Arena (F) atau skill E bila Vespera menghilang.';
          this.bossHintTimer = 5;
        }
      }
    }

    // Update 3 AI squadmates + light elemental assist attacks
    const assists = updateCompanionsAI(
      dt,
      this.player,
      this.companions,
      this.enemies,
      this.boss,
      this.level.width,
      this.level.height,
      !this.level.isHub
    );
    for (const a of assists) {
      const ang = Math.atan2(a.targetY - a.companion.y, a.targetX - a.companion.x);
      this.projectiles.push({
        id: nextUid('cproj'),
        x: a.companion.x + Math.cos(ang) * 14,
        y: a.companion.y + Math.sin(ang) * 14,
        vx: Math.cos(ang) * 440,
        vy: Math.sin(ang) * 440,
        radius: 6,
        damage: Math.max(4, Math.round(stats.damage * a.damageMult)),
        life: 0.72,
        color: a.color,
        owner: 'player',
        element: a.element,
        hitIds: [],
      });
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
    this.updateDecalsAndRings(dt);
    // Smooth ghostHP trailing bars on enemies and boss
    for (const e of this.enemies) {
      if (e.ghostHp === undefined || e.ghostHp < e.hp) e.ghostHp = e.hp;
      else if (e.ghostHp > e.hp) e.ghostHp = Math.max(e.hp, e.ghostHp - e.maxHp * 0.52 * dt);
    }
    if (this.boss) {
      if (this.boss.ghostHp === undefined || this.boss.ghostHp < this.boss.hp) this.boss.ghostHp = this.boss.hp;
      else if (this.boss.ghostHp > this.boss.hp) this.boss.ghostHp = Math.max(this.boss.hp, this.boss.ghostHp - this.boss.maxHp * 0.42 * dt);
    }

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
    this.shakeMag = Math.max(this.shakeMag, mag * (this.settings.reducedShake ? 0.25 : 1));
  }

  private updateStatusEffects(dt: number, stats: ReturnType<typeof computeDerivedStats>): void {
    tickStatusEffects(this.player.effects, dt, (kind, amount) => {
      if (kind === 'regen') {
        this.player.hp = Math.min(stats.maxHp, this.player.hp + amount);
      } else if (kind === 'poison' && !hasStatus(this.player.effects, 'antidote')) {
        this.damagePlayer(Math.max(2, Math.round(amount * (1 - stats.poisonResist))), stats, true, undefined, undefined, '#82f58c');
      } else if (kind === 'bleed') {
        this.damagePlayer(Math.round(amount), stats, true, undefined, undefined, '#ff6464');
      }
    });
    for (const e of [...this.enemies]) {
      tickStatusEffects(e.effects, dt, (kind, amount) => {
        if (kind === 'burn' || kind === 'bleed') this.damageEnemy(e, amount, false, 0, 0, true);
      });
    }
    if (this.boss && !this.boss.defeated) {
      tickStatusEffects(this.boss.effects, dt, (kind, amount) => {
        if (kind === 'burn' || kind === 'bleed') this.damageBoss(this.boss!, amount, false);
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
    if (p.switchCooldown > 0) p.switchCooldown -= dt;
    if (p.enhancedTagTimer > 0) p.enhancedTagTimer -= dt;

    p.stamina = Math.min(p.maxStamina, p.stamina + (this.progression.heroClass === 'mage' ? 32 : 26) * dt);

    const nearCamp = this.level.isHub || dist(p.x, p.y, this.level.campfirePos.x, this.level.campfirePos.y) < 110;
    if (nearCamp) {
      p.lanternOil = Math.min(100, p.lanternOil + 25 * dt);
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
        // Persistent footprints (tapak kaki Nathaniel)
        this.footprintTimer -= dt;
        if (this.footprintTimer <= 0) {
          this.footprintTimer = 0.19;
          this.footprintSide *= -1;
          const moveAng = Math.atan2(iy, ix);
          const offX = -Math.sin(moveAng) * 5 * this.footprintSide;
          const offY = Math.cos(moveAng) * 5 * this.footprintSide;
          this.addDecal({ x: p.x + offX, y: p.y + 12 + offY, radius: 4, angle: moveAng, kind: 'footprint', color: '#090f0c', life: 5.2, maxLife: 5.2 });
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

  private constrainEntityToWorld(entity: { x: number; y: number; radius: number }, isPlayer: boolean): void {
    entity.x = clamp(entity.x, 58 + entity.radius, this.level.width - 58 - entity.radius);
    entity.y = clamp(entity.y, 58 + entity.radius, this.level.height - 58 - entity.radius);

    if (!this.level.isHub && !this.level.isDungeon) {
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
          const hit = this.damagePlayer(e.damage, stats, false, e);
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
        this.damagePlayer(Math.max(2, Math.round(9 * (1 - stats.poisonResist))), stats, true, undefined, undefined, '#82f58c');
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
    let bestDist = 88;

    for (const it of this.level.interactables) {
      if (it.kind === 'training_dummy' && it.dummyResetTimer !== undefined && it.dummyResetTimer > 0) {
        it.dummyResetTimer -= dt;
        if (it.dummyResetTimer <= 0) it.dummyTotalDmg = 0;
      }
      if (it.kind === 'arena_lantern' && it.active && it.timer !== undefined) {
        it.timer -= dt;
        if (it.timer <= 0) it.active = false;
      }
      if ((it.kind === 'chest' || it.kind === 'herb') && it.opened) continue;

      const d = dist(p.x, p.y, it.x, it.y);
      if (d < bestDist) {
        bestDist = d;
        this.currentInteractLabel = it.label;
        this.currentInteractAction = () => {
          if (it.kind === 'campfire') {
            this.healAtCampfire();
            this.toggleOverlay('upgrade', true);
          } else if (it.kind === 'merchant') {
            this.toggleOverlay('shop', false);
          } else if (it.kind === 'npc' && it.npcId) {
            this.activeNpcId = it.npcId;
            const lines = getNpcDialogueScript(it.npcId, this.world.quests);
            this.mode = 'dialog';
            this.callbacks.onDialog({
              tag: `${NPCS[it.npcId].role.toUpperCase()}`,
              title: NPCS[it.npcId].name,
              body: lines[0]?.text ?? NPCS[it.npcId].greeting,
              speaker: it.npcId,
              speakerName: NPCS[it.npcId].name,
              speakerRole: NPCS[it.npcId].role,
              mood: lines[0]?.mood ?? 'calm',
              lines,
              npcId: it.npcId,
              actionLabel: NPCS[it.npcId].actionLabel,
            });
            this.emitSnapshot();
          } else if (it.kind === 'village_gate') {
            this.audio.play('gateOpen');
            this.travelToZone('zone_0', true);
            this.callbacks.onToast('Keluar Desa Kiki menuju Whispering Canopy!', 'good');
          } else if (it.kind === 'return_village') {
            this.audio.play('pickup');
            this.travelToZone('outpost', false);
            this.callbacks.onToast('Kembali ke Suaka Desa Kiki.', 'good');
          } else if (it.kind === 'quest_board') {
            this.toggleOverlay('quests', false);
          } else if (it.kind === 'lore_tablet') {
            const newly = it.loreId ? unlockLore(this.world.unlockedLoreIds, it.loreId) : false;
            if (newly) {
              this.audio.play('loreUnlock');
              this.saveProgress();
              this.callbacks.onToast('Arsip baru terbuka di Codex (L)!', 'good');
            }
            this.mode = 'dialog';
            this.callbacks.onDialog({
              tag: newly ? 'CODEX TERBUKA · PRASASTI' : 'PRASASTI LORE',
              title: it.title ?? 'Prasasti Kuno',
              body: it.body ?? '',
              speaker: 'narrator',
              speakerName: 'Prasasti Kuno',
              speakerRole: 'Arsip Kiki Forest',
              mood: 'mystic',
            });
            this.emitSnapshot();
          } else if (it.kind === 'hero_shrine') {
            this.mode = 'heroSelect';
            this.emitSnapshot();
          } else if (it.kind === 'dungeon_portal' && it.dungeonId) {
            this.enterDungeon(it.dungeonId, 1);
          } else if (it.kind === 'exit_portal' && it.dungeonId) {
            const roomCleared = this.enemies.length === 0 && (!this.boss || this.boss.defeated);
            if (!roomCleared) {
              this.callbacks.onToast('Kalahkan semua monster di ruangan ini dulu!', 'warn');
              return;
            }
            const meta = DUNGEON_META[it.dungeonId];
            if (this.dungeonRoom < meta.totalRooms) {
              this.enterDungeon(it.dungeonId, this.dungeonRoom + 1);
            } else {
              if (!this.world.clearedDungeons.includes(it.dungeonId)) {
                this.world.clearedDungeons.push(it.dungeonId);
              }
              this.runStats.dungeonsCleared += 1;
              this.emitQuestEvent('clear_dungeon');
              this.travelToZone('outpost', false);
              this.callbacks.onToast(`Dungeon ${meta.name} selesai! Kembali ke Outpost.`, 'good');
            }
          } else if (it.kind === 'herb') {
            it.opened = true;
            this.audio.play('pickup');
            this.spawnBurst(it.x, it.y, '#c485ff', 14);
            this.emitQuestEvent('collect_herb');
            this.callbacks.onToast('Moonpetal berhasil dipetik!', 'good');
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
              this.callbacks.onToast('Urutan salah! Lentera padam.', 'warn');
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
        this.callbacks.onToast('Butuh 1 Kunci Berkarat!', 'warn');
        return;
      }
      this.progression.keys -= 1;
    }

    it.opened = true;
    const roll = rollChestLoot(variant, this.levelIndex, DIFFICULTY_META[this.settings.difficulty].rarityBonus);
    if (roll.triggerMimic) {
      this.audio.play('mimic');
      this.triggerShake(10);
      this.enemies.push(spawnEnemy('mimic', it.x, it.y, nextUid('mimic'), 'frenzied', this.settings.difficulty));
      this.callbacks.onToast('JEBAKAN! Itu MIMIC!', 'warn');
      this.emitSnapshot();
      return;
    }

    this.runStats.chestsOpened += 1;
    this.emitQuestEvent('open_chest');
    if (variant === 'cursed') this.emitQuestEvent('open_cursed');

    this.progression.gold += roll.gold;
    this.progression.shards += roll.shards;
    this.progression.keys += roll.keys;
    for (const [cid, qty] of Object.entries(roll.consumables) as [ConsumableId, number][]) {
      this.progression.consumables[cid] = (this.progression.consumables[cid] ?? 0) + qty;
    }
    this.progression.potions = this.progression.consumables.potion;

    for (const item of roll.items) {
      if (!addItemToInventory(this.progression, item)) {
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
    this.spawnFloatingText(it.x, it.y - 24, `${RARITY_META[roll.rarity].label.toUpperCase()}!`, rColor, 1.2);
    this.callbacks.onToast(`Peti (${RARITY_META[roll.rarity].label}): +${roll.gold}g, +${roll.shards} Shards${roll.items.length ? `, ${roll.items[0].name}` : ''}`, 'good');

    if (roll.triggerAmbush) {
      this.audio.play('bossRoar');
      this.triggerShake(9);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const kind = this.levelIndex === 2 ? 'shadowHusk' : this.levelIndex === 1 ? 'mireLeaper' : 'mossStalker';
        this.enemies.push(
          spawnEnemy(kind, clamp(it.x + Math.cos(a) * 90, 90, this.level.width - 90), clamp(it.y + Math.sin(a) * 90, 120, this.level.height - 90), nextUid('curse'), i === 0 ? 'frenzied' : undefined, this.settings.difficulty)
        );
      }
    }
    this.saveProgress();
    this.emitSnapshot();
  }

  private updateSealPlates(): void {
    if (this.level.puzzle.type !== 'element_plates' || !this.level.puzzle.plates || this.level.puzzle.solved) return;
    for (const pl of this.level.puzzle.plates) {
      if (pl.pressed) continue;
      if (dist(this.player.x, this.player.y, pl.x, pl.y) < pl.radius - 6) {
        const res = stepOnSealPlate(this.level.puzzle, pl.id);
        if (res.status === 'pressed') {
          this.audio.play('runeLit');
          this.spawnBurst(pl.x, pl.y, pl.color, 18);
          this.callbacks.onToast(`Segel ${RUNE_META[pl.symbol].name} aktif!`, 'good');
        } else if (res.status === 'solved') {
          this.openGate();
        } else if (res.status === 'wrong') {
          this.audio.play('puzzleWrong');
          this.triggerShake(7);
          this.callbacks.onToast('Urutan segel salah! Pelat mereset.', 'warn');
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
    const hero = HERO_CLASSES[this.progression.heroClass];
    const stats = computeDerivedStats(this.progression, p.effects);
    const isFinisher = p.comboStep === 2;
    p.attackTimer = stats.attackCooldown * (isFinisher ? 1.12 : 1);
    p.comboResetTimer = 0.85;
    p.hitCount += 1;
    removeStatusEffect(p.effects, 'stealth');
    this.audio.play('swing');

    const el = stats.primaryElement;
    const elMeta = ELEMENT_META[el];
    const mult = isFinisher ? 1.42 : p.comboStep === 1 ? 1.12 : 1;

    // Ranged Hero Classes (Archer / Mage)
    if (hero.attackType === 'arrow' || hero.attackType === 'orb') {
      const speed = hero.attackType === 'arrow' ? 620 : 410;
      this.projectiles.push({
        id: nextUid('hproj'),
        x: p.x + Math.cos(p.angle) * 20,
        y: p.y + Math.sin(p.angle) * 20,
        vx: Math.cos(p.angle) * speed,
        vy: Math.sin(p.angle) * speed,
        radius: hero.attackType === 'arrow' ? 7 : 10,
        damage: Math.round(stats.damage * mult),
        life: 0.95,
        color: elMeta.color,
        owner: 'player',
        element: el,
        homing: hero.attackType === 'orb',
        hitIds: [],
      });
    } else {
      // Melee / Dagger Arc
      p.attackSwingTimer = 0.16;
      p.attackSwingAngle = p.angle;
      const range = stats.range * (isFinisher ? 1.14 : 1);
      for (const e of [...this.enemies]) {
        if (isPointInSlashArc(p.x, p.y, p.angle, range, stats.arc, e.x, e.y, e.radius)) {
          const vulnMult = hasStatus(e.effects, 'vulnerable') ? 1.32 : 1;
          const hit = calculatePlayerHitDamage(stats.damage, stats.critChance, Math.random(), mult * vulnMult);
          this.hitEnemyWithElement(e, hit.damage, hit.isCrit, el, Math.cos(p.angle), Math.sin(p.angle));
        }
      }
      if (this.boss && !this.boss.defeated && this.boss.state !== 'dormant') {
        if (isPointInSlashArc(p.x, p.y, p.angle, range, stats.arc, this.boss.x, this.boss.y, this.boss.radius)) {
          const vulnMult = hasStatus(this.boss.effects, 'vulnerable') ? 1.25 : 1;
          const hit = calculatePlayerHitDamage(stats.damage, stats.critChance, Math.random(), mult * vulnMult);
          this.hitBossWithElement(this.boss, hit.damage, hit.isCrit, el);
        }
      }
      // Allow testing attacks & combos on the village Training Dummy!
      for (const it of this.level.interactables) {
        if (it.kind === 'training_dummy' && isPointInSlashArc(p.x, p.y, p.angle, range, stats.arc, it.x, it.y, it.radius + 6)) {
          const hit = calculatePlayerHitDamage(stats.damage, stats.critChance, Math.random(), mult);
          it.dummyTotalDmg = (it.dummyTotalDmg ?? 0) + hit.damage;
          it.dummyResetTimer = 4.2;
          this.spawnFloatingText(it.x, it.y - 34, hit.isCrit ? `${hit.damage}!` : `${hit.damage}`, elMeta.color, hit.isCrit ? 1.15 : 1, hit.isCrit);
          this.spawnBurst(it.x, it.y - 10, elMeta.color, 6);
          this.audio.play(hit.isCrit ? 'crit' : 'hit');
        }
      }
    }

    // 3x Volt Stormbringer passive chain lightning every 3rd hit
    if (p.hitCount % 3 === 0 && stats.synergy.activeTraits.some((t) => t.element === 'volt')) {
      const targets = this.enemies.slice(0, 3);
      for (const t of targets) {
        if (dist(p.x, p.y, t.x, t.y) < 280) {
          this.hitEnemyWithElement(t, Math.round(stats.damage * 0.65), false, 'volt', 0, 0);
        }
      }
    }

    p.comboStep = (p.comboStep + 1) % 3;
  }

  private hitEnemyWithElement(
    e: EnemyEntity,
    dmg: number,
    isCrit: boolean,
    el: ElementKind,
    kbX: number,
    kbY: number
  ): void {
    const stats = computeDerivedStats(this.progression, this.player.effects);
    this.damageEnemy(e, dmg, isCrit, kbX, kbY, false);
    if (stats.lifesteal > 0) this.player.hp = Math.min(stats.maxHp, this.player.hp + Math.max(1, Math.round(dmg * stats.lifesteal)));
    if (el === 'fire' || Math.random() < stats.burnChance) applyStatusEffect(e.effects, 'burn', 3.5, Math.max(4, Math.round(stats.damage * 0.25)));
    if (el === 'frost' || Math.random() < stats.frostChance) applyStatusEffect(e.effects, 'frost', 3.2, 1);
    if (el === 'nature') applyStatusEffect(e.effects, 'poison', 3.5, 5);
    if (Math.random() < stats.bleedChance) applyStatusEffect(e.effects, 'bleed', 4.0, Math.max(4, Math.round(stats.damage * 0.22)));

    const reaction = applyElementStack(e.elementStacks, el);
    if (reaction) {
      this.triggerTriadReaction(e.x, e.y, reaction, Math.round(stats.damage * reaction.bonusDamageMult));
    }
    // Weather / Water conductivity bonus for Volt
    if (el === 'volt' && (this.settings.weatherEnabled || this.level.hazards.some((h) => h.kind === 'water' && e.x >= h.x && e.x <= h.x + h.w && e.y >= h.y && e.y <= h.y + h.h))) {
      for (const other of this.enemies) {
        if (other.id !== e.id && dist(e.x, e.y, other.x, other.y) < 120) {
          this.damageEnemy(other, Math.max(4, Math.round(dmg * 0.35)), false, 0, 0, true);
        }
      }
    }
  }

  private hitBossWithElement(b: BossEntity, dmg: number, isCrit: boolean, el: ElementKind): void {
    const stats = computeDerivedStats(this.progression, this.player.effects);
    // Elemental Shield Break mechanic!
    if (b.shieldElement && b.shieldHits && b.shieldHits > 0) {
      const matches = b.weaknessElement === el || b.shieldElement === el;
      if (matches) {
        b.shieldHits -= 1;
        this.spawnBurst(b.x, b.y, ELEMENT_META[el].color, 16);
        if (b.shieldHits <= 0) {
          b.shieldElement = undefined;
          b.shielded = false;
          this.hitstopTimer = 0.055;
          this.audio.play('shieldBreak');
          this.triggerShake(11);
          applyStatusEffect(b.effects, 'vulnerable', 5.0, 1);
          this.spawnShockwave(b.x, b.y, 18, 160, '#ffd97a', 6, 0.45);
          this.floatingTexts.push({
            x: b.x,
            y: b.y - b.radius - 28,
            vx: 0,
            vy: -55,
            gravity: 30,
            text: 'SHIELD BREAK!',
            color: '#ffd97a',
            life: 1.15,
            maxLife: 1.15,
            scale: 1.24,
            isBanner: true,
          });
        }
      }
    }
    this.damageBoss(b, b.shieldElement ? Math.max(2, Math.round(dmg * 0.55)) : dmg, isCrit);
    if (el === 'fire') applyStatusEffect(b.effects, 'burn', 3.5, Math.max(5, Math.round(stats.damage * 0.22)));
    if (el === 'frost') applyStatusEffect(b.effects, 'frost', 2.8, 1);
    const reaction = applyElementStack(b.elementStacks, el);
    if (reaction) {
      this.triggerTriadReaction(b.x, b.y, reaction, Math.round(stats.damage * reaction.bonusDamageMult));
    }
  }

  private triggerTriadReaction(
    x: number,
    y: number,
    reaction: NonNullable<ReturnType<typeof applyElementStack>>,
    bonusDmg: number
  ): void {
    this.runStats.triadsTriggered += 1;
    this.player.resonance = Math.min(100, this.player.resonance + 22);
    this.player.enhancedTagTimer = 2.8;
    this.emitQuestEvent('trigger_triad');
    this.audio.play('legendary');
    this.hitstopTimer = 0.045;
    this.triggerShake(10);
    this.spawnBurst(x, y, reaction.color, 34);
    this.spawnShockwave(x, y, 16, 175, reaction.color, 7, 0.48);
    this.addDecal({
      x, y, radius: 52, angle: Math.random() * Math.PI,
      kind: reaction.effect === 'deep_freeze' ? 'frost' : 'scorch',
      color: reaction.color, life: 9, maxLife: 9,
    });
    this.floatingTexts.push({
      x, y: y - 34, vx: 0, vy: -52, gravity: 30, text: `${reaction.name}!`,
      color: reaction.color, life: 1.05, maxLife: 1.05, scale: 1.18, isBanner: true,
    });

    for (const e of [...this.enemies]) {
      if (dist(x, y, e.x, e.y) < 155) {
        this.damageEnemy(e, bonusDmg, true, 0, 0, true);
        if (reaction.effect === 'deep_freeze') {
          e.stunTimer = 2.8;
          applyStatusEffect(e.effects, 'vulnerable', 4.5, 1);
        } else if (reaction.effect === 'void_pull') {
          e.x += (x - e.x) * 0.45;
          e.y += (y - e.y) * 0.45;
          applyStatusEffect(e.effects, 'vulnerable', 4.0, 1);
        } else if (reaction.effect === 'aoe_burn') {
          applyStatusEffect(e.effects, 'burn', 4.5, Math.max(6, Math.round(bonusDmg * 0.25)));
        }
      }
    }
    if (this.boss && !this.boss.defeated && dist(x, y, this.boss.x, this.boss.y) < 165) {
      this.damageBoss(this.boss, bonusDmg, true);
    }
  }

  private castHeroSkill(slot: 'q' | 'e' | 'r'): void {
    const p = this.player;
    const hero = HERO_CLASSES[this.progression.heroClass];
    const meta = hero.skills[slot];
    const cdKey = slot === 'q' ? 'slashWave' : slot === 'e' ? 'lanternFlare' : 'ironWard';
    if (p.skillCooldowns[cdKey] > 0) return;
    p.skillCooldowns[cdKey] = meta.cooldown;

    const stats = computeDerivedStats(this.progression, p.effects);
    const elMeta = ELEMENT_META[meta.element];

    if (slot === 'q') {
      this.audio.play('slashWave');
      const count = hero.id === 'archer' ? 5 : hero.id === 'assassin' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.16;
        this.projectiles.push({
          id: nextUid('sq'),
          x: p.x + Math.cos(p.angle) * 24,
          y: p.y + Math.sin(p.angle) * 24,
          vx: Math.cos(p.angle + spread) * 510,
          vy: Math.sin(p.angle + spread) * 510,
          radius: hero.id === 'mage' ? 20 : 14,
          damage: Math.round(stats.damage * (count > 1 ? 0.9 : 1.55)),
          life: 0.85,
          color: elMeta.color,
          owner: 'player',
          piercing: hero.id === 'fighter',
          element: meta.element,
          hitIds: [],
        });
      }
    } else if (slot === 'e') {
      p.flareTimer = 0.6;
      this.audio.play('flare');
      this.triggerShake(7);
      this.spawnBurst(p.x, p.y, elMeta.color, 26);

      if (hero.id === 'assassin') {
        p.x = clamp(p.x + Math.cos(p.angle) * 145, 70, this.level.width - 70);
        p.y = clamp(p.y + Math.sin(p.angle) * 145, 70, this.level.height - 70);
      }

      for (const e of [...this.enemies]) {
        if (dist(p.x, p.y, e.x, e.y) <= 215) {
          e.stunTimer = hero.id === 'mage' ? 2.5 : 1.6;
          this.hitEnemyWithElement(e, Math.round(stats.damage * 0.95), false, meta.element, 0, 0);
        }
      }
      if (this.boss && !this.boss.defeated && dist(p.x, p.y, this.boss.x, this.boss.y) <= 245) {
        if (this.boss.kind === 'vespera') {
          this.boss.visible = true;
          this.boss.shielded = false;
          this.boss.revealTimer = 6.5;
        }
        this.hitBossWithElement(this.boss, Math.round(stats.damage * 1.1), false, meta.element);
      }
    } else {
      this.audio.play('ward');
      if (hero.id === 'assassin') {
        applyStatusEffect(p.effects, 'stealth', 4.0, 1);
        this.spawnBurst(p.x, p.y, '#c485ff', 22);
      } else if (hero.id === 'archer') {
        applyStatusEffect(p.effects, 'haste', 5.0, 1);
        p.x = clamp(p.x - Math.cos(p.angle) * 130, 70, this.level.width - 70);
        p.y = clamp(p.y - Math.sin(p.angle) * 130, 70, this.level.height - 70);
      } else if (hero.id === 'mage') {
        const targets = this.enemies.slice(0, 5);
        for (const t of targets) {
          this.hitEnemyWithElement(t, Math.round(stats.damage * 1.4), true, 'volt', 0, 0);
          this.spawnBurst(t.x, t.y, '#ffe169', 14);
        }
        if (this.boss && !this.boss.defeated) {
          this.hitBossWithElement(this.boss, Math.round(stats.damage * 1.6), true, 'volt');
        }
      } else {
        p.ironWardTimer = 4.0;
        applyStatusEffect(p.effects, 'ward', 4.0, 1);
        this.spawnBurst(p.x, p.y, '#58e296', 18);
      }
    }
    this.callbacks.onToast(`${meta.name}!`, 'good');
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
    if (stats.synergy.activeTraits.some((t) => t.element === 'shadow')) {
      applyStatusEffect(p.effects, 'stealth', 1.2, 1);
    }
    this.audio.play('dash');
  }

  private damageEnemy(e: EnemyEntity, dmg: number, isCrit: boolean, kbX: number, kbY: number, isDot: boolean): void {
    const finalDmg = e.elite === 'armored' && !isDot ? Math.max(2, Math.round(dmg * 0.72)) : dmg;
    e.hp -= finalDmg;
    e.hitFlashTimer = 0.12;
    if (!isDot) {
      e.x += kbX * 14;
      e.y += kbY * 14;
      this.audio.play(isCrit ? 'crit' : 'hit');
    }
    this.runStats.damageDealt += finalDmg;
    this.player.resonance = Math.min(100, this.player.resonance + (isDot ? 0.5 : 2.2));
    if (!isDot) {
      this.addDecal({
        x: e.x, y: e.y + 6, radius: 10 + Math.random() * 8, angle: Math.random() * Math.PI,
        kind: 'blood', color: e.kind === 'mossStalker' || e.kind === 'forestShaman' ? '#2c5c32' : e.kind === 'shadowHusk' ? '#3d1f54' : '#5e1a1a',
        life: 7.5, maxLife: 7.5,
      });
    }
    if (isCrit) {
      this.hitstopTimer = 0.03;
      this.triggerShake(5);
      this.spawnShockwave(e.x, e.y, 10, 48, '#ffd97a', 3, 0.24);
    }
    this.spawnFloatingText(e.x, e.y - e.radius - 8, isCrit ? `${finalDmg}!` : `${finalDmg}`, isDot ? '#ff9d57' : isCrit ? '#ffd97a' : '#f4f0e6', isCrit ? 1.15 : isDot ? 0.85 : 1, isCrit);

    if (e.hp <= 0) {
      this.enemies = this.enemies.filter((x) => x.id !== e.id);
      this.runStats.enemiesDefeated += 1;
      this.emitQuestEvent('kill_enemy');
      const stats = computeDerivedStats(this.progression, this.player.effects);

      if (stats.synergy.activeTraits.some((t) => t.element === 'nature')) {
        this.player.hp = Math.min(stats.maxHp, this.player.hp + 8);
      }

      this.pickups.push({
        id: nextUid('sh'), x: e.x - 6, y: e.y, vx: 0, vy: 0, kind: 'shard', value: Math.round(e.shardReward * stats.shardMultiplier), life: 35,
      });
      this.pickups.push({
        id: nextUid('gd'), x: e.x + 6, y: e.y, vx: 0, vy: 0, kind: 'gold', value: Math.round(e.goldReward * stats.goldMultiplier), life: 35,
      });

      if (e.elite || e.kind === 'mimic') {
        if (e.elite) {
          this.runStats.elitesDefeated += 1;
          this.emitQuestEvent('kill_elite');
        }
        const item = generateLootItem(this.levelIndex, rollRarity(0.5, e.kind === 'mimic' ? 'rare' : 'uncommon'));
        this.pickups.push({
          id: nextUid('it'), x: e.x, y: e.y + 8, vx: 0, vy: 0, kind: 'item', value: 1, life: 60, rarity: item.rarity, item,
        });
      }
      this.spawnBurst(e.x, e.y, '#6cf5ed', 14);
    }
  }

  private damageBoss(b: BossEntity, rawDmg: number, isCrit: boolean): void {
    const dmg = Math.max(1, Math.round(rawDmg * (b.shielded ? 0.3 : 1)));
    b.hp -= dmg;
    b.hitFlashTimer = 0.1;
    this.runStats.damageDealt += dmg;
    this.audio.play(isCrit ? 'crit' : 'hit');
    this.spawnFloatingText(b.x + (Math.random() - 0.5) * 24, b.y - b.radius - 10, b.shielded ? `${dmg} (Kabut)` : `${dmg}`, b.shielded ? '#9ec9d6' : isCrit ? '#ffd97a' : '#fff', isCrit ? 1.2 : 1);

    if (b.hp <= 0) {
      b.hp = 0;
      b.defeated = true;
      this.bossClearedThisLevel = true;
      this.telegraphs = [];
      this.projectiles = this.projectiles.filter((pr) => pr.owner === 'player');
      this.runStats.bossesDefeated += 1;
      this.emitQuestEvent('kill_boss');
      this.progression.shards += 65 + this.levelIndex * 35;
      this.progression.gold += 130 + this.levelIndex * 70;
      this.progression.essence += 1;
      if (!this.activeDungeon && !this.world.defeatedZoneBosses.includes(this.levelIndex)) {
        this.world.defeatedZoneBosses.push(this.levelIndex);
      }
      const bossItem = generateLootItem(this.levelIndex, rollRarity(0.95, 'rare'));
      addItemToInventory(this.progression, bossItem);
      this.audio.play('victory');
      this.triggerShake(16);
      this.spawnBurst(b.x, b.y, '#ffd97a', 45);
      this.saveProgress();

      if (!this.activeDungeon && this.levelIndex === TOTAL_LEVELS - 1) {
        setTimeout(() => { this.mode = 'victory'; this.emitSnapshot(); }, 1200);
      } else {
        this.callbacks.onToast(`${b.name} tumbang! +1 Essence, ${bossItem.name} [${RARITY_META[bossItem.rarity].label}]!`, 'good');
      }
      this.emitSnapshot();
    }
  }

  private damagePlayer(raw: number, stats: ReturnType<typeof computeDerivedStats>, ignoreInvuln = false, attacker?: EnemyEntity, appliesEffect?: Parameters<typeof applyStatusEffect>[1], customColor?: string): boolean {
    const p = this.player;
    if (!ignoreInvuln && p.invulnTimer > 0) return false;
    if (!ignoreInvuln && p.parryTimer > 0) {
      p.parryTimer = 0;
      p.invulnTimer = 0.5;
      p.stamina = Math.min(p.maxStamina, p.stamina + 30);
      this.runStats.parriesLanded += 1;
      this.player.resonance = Math.min(100, this.player.resonance + 18);
      this.player.enhancedTagTimer = 2.8;
      this.emitQuestEvent('land_parry');
      this.hitstopTimer = 0.06;
      this.audio.play('parry');
      this.triggerShake(7);
      this.spawnFloatingText(p.x, p.y - 30, 'PARRY!', '#ffd97a', 1.35);
      if (attacker) {
        attacker.stunTimer = 2.0;
        applyStatusEffect(attacker.effects, 'vulnerable', 4.5, 1);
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
      applyStatusEffect(p.effects, appliesEffect, 4.0, 5);
    }
    if (p.hp <= 0) {
      this.runStats.deaths += 1;
      this.progression.shards = Math.max(0, this.progression.shards - Math.round(this.progression.shards * DEATH_SHARD_PENALTY));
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
        if (t.kind === 'circle') {
          this.spawnBurst(t.x, t.y, t.color, 14);
          if (dist(p.x, p.y, t.x, t.y) <= t.radius + p.radius * 0.6) this.damagePlayer(t.damage, stats, false, undefined, t.appliesEffect);
        } else if (t.kind === 'line' && t.endX !== undefined && t.endY !== undefined) {
          if (pointToSegmentDistance(p.x, p.y, t.x, t.y, t.endX, t.endY) <= (t.width ?? 40) * 0.5 + p.radius * 0.5) {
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
      if (pr.homing && pr.owner === 'player') {
        const nearest = this.enemies[0] ?? (this.boss && !this.boss.defeated ? this.boss : null);
        if (nearest && dist(pr.x, pr.y, nearest.x, nearest.y) < 300) {
          const desired = Math.atan2(nearest.y - pr.y, nearest.x - pr.x);
          const spd = Math.hypot(pr.vx, pr.vy);
          pr.vx += (Math.cos(desired) * spd - pr.vx) * Math.min(1, dt * 6);
          pr.vy += (Math.sin(desired) * spd - pr.vy) * Math.min(1, dt * 6);
        }
      }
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
        const el = pr.element ?? stats.primaryElement;
        for (const e of [...this.enemies]) {
          if (pr.hitIds?.includes(e.id)) continue;
          if (circleIntersectsCircle(pr.x, pr.y, pr.radius, e.x, e.y, e.radius)) {
            pr.hitIds?.push(e.id);
            this.hitEnemyWithElement(e, pr.damage, false, el, 0, 0);
            if (!pr.piercing) {
              this.projectiles = this.projectiles.filter((x) => x.id !== pr.id);
              break;
            }
          }
        }
        if (this.boss && !this.boss.defeated && this.boss.state !== 'dormant' && !pr.hitIds?.includes(this.boss.id) && circleIntersectsCircle(pr.x, pr.y, pr.radius, this.boss.x, this.boss.y, this.boss.radius)) {
          pr.hitIds?.push(this.boss.id);
          this.hitBossWithElement(this.boss, pr.damage, false, el);
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    const p = this.player;
    for (const orb of [...this.pickups]) {
      orb.life -= dt;
      const d = dist(p.x, p.y, orb.x, orb.y);
      if (d < 130 && orb.kind !== 'item') {
        const a = Math.atan2(p.y - orb.y, p.x - orb.x);
        orb.x += Math.cos(a) * 240 * dt;
        orb.y += Math.sin(a) * 240 * dt;
      }
      if (d < 28) {
        if (orb.kind === 'shard') this.progression.shards += orb.value;
        else if (orb.kind === 'gold') this.progression.gold += orb.value;
        else if (orb.kind === 'key') this.progression.keys += 1;
        else if (orb.kind === 'item' && orb.item) {
          if (!addItemToInventory(this.progression, orb.item)) {
            this.callbacks.onToast('Tas penuh!', 'warn');
            continue;
          }
          this.callbacks.onToast(`Loot: ${orb.item.name} [${RARITY_META[orb.item.rarity].label}]`, 'good');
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
      ft.x += (ft.vx ?? 0) * dt;
      ft.y += ft.vy * dt;
      ft.vy += (ft.gravity ?? 210) * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateDecalsAndRings(dt: number): void {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].life -= dt;
      if (this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
    }
  }

  private addDecal(decal: GroundDecal): void {
    if (this.decals.length > 90) this.decals.shift();
    this.decals.push(decal);
  }

  private spawnShockwave(
    x: number,
    y: number,
    radius: number,
    maxRadius: number,
    color: string,
    lineWidth = 4,
    life = 0.34
  ): void {
    this.shockwaves.push({ x, y, radius, maxRadius, color, lineWidth, life, maxLife: life });
  }

  private seedAmbientFireflies(): void {
    for (let i = 0; i < 36; i++) this.spawnFirefly();
  }

  private spawnFirefly(): void {
    this.particles.push({
      x: this.camX + (Math.random() - 0.5) * this.viewW * 1.15,
      y: this.camY + (Math.random() - 0.5) * this.viewH * 1.15,
      vx: (Math.random() - 0.5) * 18,
      vy: -8 - Math.random() * 14,
      size: 1.8 + Math.random() * 2.2,
      life: 2.5 + Math.random() * 3,
      maxLife: 5.5,
      color: this.levelIndex === 2 ? '#c799ff' : this.levelIndex === 1 ? '#78f5ec' : '#ffd985',
      alpha: 0.72,
      glow: true,
    });
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 160;
      const life = 0.25 + Math.random() * 0.38;
      this.particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, size: 2.5 + Math.random() * 3, life, maxLife: life, color, alpha: 0.95, glow: true });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1, isCrit = false): void {
    this.floatingTexts.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 68,
      vy: isCrit ? -135 : -105,
      gravity: 240,
      text,
      color,
      life: 0.78,
      maxLife: 0.78,
      scale,
      isCrit,
    });
  }

  private render(): void {
    const shakeX = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const stats = computeDerivedStats(this.progression, this.player.effects);

    this.renderer.render(
      {
        level: this.level,
        player: this.player,
        companions: this.companions,
        progression: this.progression,
        quests: this.world.quests,
        lanternRadius: stats.lanternRadius,
        enemies: this.enemies,
        boss: this.boss,
        telegraphs: this.telegraphs,
        projectiles: this.projectiles,
        pickups: this.pickups,
        particles: this.particles,
        floatingTexts: this.floatingTexts,
        decals: this.decals,
        shockwaves: this.shockwaves,
        camX: this.camX,
        camY: this.camY,
        shakeX,
        shakeY,
        time: this.time,
        lightningFlash: this.lightningFlash,
        bloodMoonActive: this.bloodMoonActive,
        weatherEnabled: this.settings.weatherEnabled && !this.level.isHub && !this.level.isDungeon,
        showMinimap: this.mode === 'playing',
      },
      this.viewW,
      this.viewH
    );
  }

  private emitSnapshot(): void {
    const hero = HERO_CLASSES[this.progression.heroClass];
    const stats = computeDerivedStats(this.progression, this.player.effects);
    const bossActive = Boolean(this.boss && !this.boss.defeated && this.boss.state !== 'dormant');
    const dungeonLabel = this.activeDungeon
      ? `${DUNGEON_META[this.activeDungeon].name} (${this.dungeonRoom}/${DUNGEON_META[this.activeDungeon].totalRooms})`
      : '';

    const objective = this.level.isHub
      ? this.level.objectivePuzzle
      : this.bossClearedThisLevel
        ? this.activeDungeon
          ? 'Boss kalah! Masuk Portal utara untuk keluar'
          : 'Boss kalah! Tekan M untuk wilayah berikutnya'
        : this.level.gateOpen
          ? this.level.objectiveBoss
          : this.level.objectivePuzzle;

    this.callbacks.onSnapshot({
      mode: this.mode,
      currentZone: this.currentZone,
      inDungeon: Boolean(this.activeDungeon),
      dungeonLabel,
      levelIndex: this.levelIndex,
      levelName: this.level.name,
      heroClass: this.progression.heroClass,
      heroSkillNames: { q: hero.skills.q.name, e: hero.skills.e.name, r: hero.skills.r.name },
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
      weaponName: WEAPON_TIERS[this.progression.weaponTier].name,
      objective,
      bossActive,
      bossName: this.boss?.name ?? '',
      bossSubtitle: this.boss?.subtitle ?? '',
      bossHp: Math.round(this.boss?.hp ?? 0),
      bossMaxHp: this.boss?.maxHp ?? 1,
      bossHint: this.bossHintText,
      bossShield: this.boss?.shieldElement
        ? { element: this.boss.shieldElement, hits: this.boss.shieldHits ?? 0, maxHits: this.boss.shieldMaxHits ?? 3 }
        : null,
      bossWeakness: this.boss?.weaknessElement ?? null,
      bossIntro: this.bossIntroData,
      cooldowns: {
        q: Math.max(0, this.player.skillCooldowns.slashWave),
        qMax: hero.skills.q.cooldown,
        e: Math.max(0, this.player.skillCooldowns.lanternFlare),
        eMax: hero.skills.e.cooldown,
        r: Math.max(0, this.player.skillCooldowns.ironWard),
        rMax: hero.skills.r.cooldown,
        parry: Math.max(0, this.player.parryCooldownTimer),
        parryMax: PARRY_COOLDOWN,
      },
      cooldownsByHero: {
        fighter: { ...this.player.cooldownsByHero.fighter },
        archer: { ...this.player.cooldownsByHero.archer },
        assassin: { ...this.player.cooldownsByHero.assassin },
        mage: { ...this.player.cooldownsByHero.mage },
      },
      switchCooldown: Math.max(0, this.player.switchCooldown),
      resonance: Math.round(this.player.resonance),
      enhancedTagReady: this.player.enhancedTagTimer > 0,
      formation: this.player.formation,
      bloodMoonActive: this.bloodMoonActive,
      effects: this.player.effects.map((ef) => ({ ...ef })),
      interactPrompt: this.currentInteractLabel,
      activeNpcId: this.activeNpcId,
      muted: this.audio.isMuted(),
      lowHp: this.player.hp / stats.maxHp <= 0.3 && this.mode === 'playing',
      atCampfire: this.atCampfire,
      canAdvanceLevel: !this.activeDungeon && this.bossClearedThisLevel && this.levelIndex < TOTAL_LEVELS - 1,
      progression: {
        ...this.progression,
        skills: { ...this.progression.skills },
        consumables: { ...this.progression.consumables },
        inventory: [...this.progression.inventory],
        equipped: { ...this.progression.equipped },
        presets: this.progression.presets.map((pr) => ({ ...pr, equippedIds: { ...pr.equippedIds } })),
      },
      derivedStats: stats,
      shopStock: this.shopStock.map((s) => ({ ...s })),
      shopRerollCost: getShopRerollCost(this.levelIndex),
      world: {
        ...this.world,
        quests: this.world.quests.map((q) => ({ ...q })),
      },
      settings: { ...this.settings },
      runStats: { ...this.runStats },
    });
  }
}

export { NPCS };
