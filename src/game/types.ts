export type GameMode =
  | 'title'
  | 'heroSelect'
  | 'playing'
  | 'paused'
  | 'upgrade'
  | 'inventory'
  | 'shop'
  | 'forge'
  | 'map'
  | 'quests'
  | 'npc'
  | 'codex'
  | 'settings'
  | 'dialog'
  | 'gameover'
  | 'victory';

export type Vec2 = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type RuneSymbol = 'moon' | 'root' | 'fire';
export type DifficultyMode = 'normal' | 'veteran' | 'nightmare';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type HeroClassId = 'fighter' | 'archer' | 'assassin' | 'mage';

export type ElementKind = 'fire' | 'frost' | 'volt' | 'nature' | 'shadow';

export type EquipmentSlot = 'weapon' | 'helm' | 'armor' | 'boots' | 'relic1' | 'relic2';

export type ConsumableId =
  | 'potion'
  | 'elixir_atk'
  | 'lantern_oil'
  | 'antidote'
  | 'smoke_bomb';

export type AffixKind =
  | 'damage'
  | 'critChance'
  | 'maxHp'
  | 'defense'
  | 'poisonResist'
  | 'moveSpeed'
  | 'lifesteal'
  | 'burn'
  | 'frost'
  | 'bleed'
  | 'thorns'
  | 'goldBonus'
  | 'lanternOilSave';

export interface ItemAffix {
  kind: AffixKind;
  value: number;
  label: string;
}

export interface LootItem {
  id: string;
  name: string;
  slot: 'weapon' | 'helm' | 'armor' | 'boots' | 'relic';
  rarity: Rarity;
  element?: ElementKind;
  level: number;
  sellValue: number;
  icon: string;
  desc: string;
  affixes: ItemAffix[];
}

export interface BuildPreset {
  id: 0 | 1 | 2;
  name: string;
  heroClass: HeroClassId;
  equippedIds: Record<EquipmentSlot, string | null>;
}

export interface SynergyTrait {
  element: ElementKind;
  name: string;
  desc: string;
  count: number;
}

export interface SynergyResult {
  elementCounts: Record<ElementKind, number>;
  activeTraits: SynergyTrait[];
}

export interface TriadReaction {
  id: string;
  name: string;
  color: string;
  bonusDamageMult: number;
  effect: 'aoe_burn' | 'deep_freeze' | 'chain_volt' | 'plague_cloud' | 'void_pull' | 'true_burst';
  desc: string;
}

export type BuffKind =
  | 'might'
  | 'haste'
  | 'regen'
  | 'ward'
  | 'antidote'
  | 'stealth'
  | 'poison'
  | 'bleed'
  | 'slow'
  | 'burn'
  | 'frost'
  | 'stun'
  | 'vulnerable';

export interface StatusEffect {
  kind: BuffKind;
  duration: number;
  maxDuration: number;
  magnitude: number;
  tickTimer?: number;
  isDebuff: boolean;
}

export type ChestVariant = 'normal' | 'locked' | 'cursed' | 'mimic';

export interface ChestRollResult {
  rarity: Rarity;
  gold: number;
  shards: number;
  keys: number;
  consumables: Partial<Record<ConsumableId, number>>;
  items: LootItem[];
  triggerAmbush?: boolean;
  triggerMimic?: boolean;
}

export interface ShopStockEntry {
  id: string;
  kind: 'item' | 'consumable' | 'key' | 'blessing';
  name: string;
  desc: string;
  rarity: Rarity;
  priceGold: number;
  sold: boolean;
  item?: LootItem;
  consumableId?: ConsumableId;
  qty?: number;
  blessingKind?: BuffKind;
  blessingDuration?: number;
  icon: string;
}

export type SkillId =
  | 'slashWave'
  | 'lanternFlare'
  | 'ironWard'
  | 'quickStep'
  | 'huntersInstinct'
  | 'hearthWarmth';

export interface WeaponTierConfig {
  tier: number;
  name: string;
  desc: string;
  damage: number;
  range: number;
  arc: number;
  cooldown: number;
  critChance: number;
  shardCost: number;
  essenceCost: number;
  color: string;
}

export interface ArmorTierConfig {
  tier: number;
  name: string;
  desc: string;
  maxHpBonus: number;
  defense: number;
  poisonResist: number;
  shardCost: number;
  essenceCost: number;
  color: string;
}

export interface SkillConfig {
  id: SkillId;
  name: string;
  kind: 'active' | 'passive';
  hotkey?: 'Q' | 'E' | 'R';
  desc: string;
  maxLevel: number;
  baseCooldown?: number;
  baseCost: number;
  costStep: number;
}

export interface PlayerProgression {
  heroClass: HeroClassId;
  weaponTier: number;
  weaponForge: number;
  armorTier: number;
  armorForge: number;
  skills: Record<SkillId, number>;
  shards: number;
  gold: number;
  essence: number;
  keys: number;
  potions: number;
  maxPotions: number;
  consumables: Record<ConsumableId, number>;
  inventory: LootItem[];
  equipped: Record<EquipmentSlot, LootItem | null>;
  presets: BuildPreset[];
}

export interface DerivedPlayerStats {
  maxHp: number;
  damage: number;
  range: number;
  arc: number;
  attackCooldown: number;
  critChance: number;
  critDamageMult: number;
  defense: number;
  poisonResist: number;
  moveSpeed: number;
  dashCooldown: number;
  shardMultiplier: number;
  goldMultiplier: number;
  potionHeal: number;
  lanternRadius: number;
  lifesteal: number;
  burnChance: number;
  frostChance: number;
  bleedChance: number;
  thorns: number;
  oilDrainMultiplier: number;
  synergy: SynergyResult;
  primaryElement: ElementKind;
}

export interface GameSettings {
  difficulty: DifficultyMode;
  lanternOilEnabled: boolean;
  weatherEnabled: boolean;
  reducedShake: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  hp: number;
  stamina: number;
  maxStamina: number;
  lanternOil: number;
  invulnTimer: number;
  attackTimer: number;
  attackSwingTimer: number;
  attackSwingAngle: number;
  comboStep: number;
  hitCount: number;
  comboResetTimer: number;
  parryTimer: number;
  parryCooldownTimer: number;
  dashTimer: number;
  dashCooldownTimer: number;
  dashDirX: number;
  dashDirY: number;
  skillCooldowns: {
    slashWave: number;
    lanternFlare: number;
    ironWard: number;
  };
  cooldownsByHero: Record<HeroClassId, { q: number; e: number; r: number }>;
  switchCooldown: number;
  resonance: number;
  enhancedTagTimer: number;
  formation: SquadFormation;
  ironWardTimer: number;
  flareTimer: number;
  hitFlashTimer: number;
  stepTimer: number;
  walkCycle: number;
  effects: StatusEffect[];
}

export type EnemyKind =
  | 'mossStalker'
  | 'sporeBeetle'
  | 'mireLeaper'
  | 'lanternWisp'
  | 'barkSentinel'
  | 'shadowHusk'
  | 'thornArcher'
  | 'forestShaman'
  | 'blightBrute'
  | 'mimic';

export type EliteModifier = 'frenzied' | 'venomous' | 'armored' | 'vampiric';
export type BossKind = 'gnarlroot' | 'vespera' | 'kiki' | 'rotfang' | 'mistHerald' | 'hollowArchon';

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  elite?: EliteModifier;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  ghostHp?: number;
  maxHp: number;
  damage: number;
  speed: number;
  shardReward: number;
  goldReward: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'stunned';
  stateTimer: number;
  healCooldown?: number;
  hitFlashTimer: number;
  stunTimer: number;
  facing: number;
  attackTarget?: Vec2;
  spawnX: number;
  spawnY: number;
  aggroRange: number;
  patrolPhase: number;
  effects: StatusEffect[];
  elementStacks: ElementKind[];
  shieldElement?: ElementKind;
  shieldHits?: number;
  shieldMaxHits?: number;
  weaknessElement?: ElementKind;
}

export interface BossEntity {
  id: string;
  kind: BossKind;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  ghostHp?: number;
  maxHp: number;
  damage: number;
  speed: number;
  phase: 1 | 2;
  state: 'dormant' | 'chase' | 'windup' | 'attack' | 'recover' | 'teleport';
  attackPattern: number;
  stateTimer: number;
  patternCooldown: number;
  hitFlashTimer: number;
  visible: boolean;
  revealTimer: number;
  shielded: boolean;
  enraged: boolean;
  facing: number;
  defeated: boolean;
  effects: StatusEffect[];
  elementStacks: ElementKind[];
  shieldElement?: ElementKind;
  shieldHits?: number;
  shieldMaxHits?: number;
  weaknessElement?: ElementKind;
}

export interface TelegraphZone {
  id: string;
  kind: 'circle' | 'ring' | 'line';
  x: number;
  y: number;
  radius: number;
  endX?: number;
  endY?: number;
  width?: number;
  timer: number;
  duration: number;
  damage: number;
  color: string;
  source: 'enemy' | 'boss';
  triggered: boolean;
  detonateLife: number;
  appliesEffect?: BuffKind;
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  color: string;
  owner: 'player' | 'enemy';
  piercing?: boolean;
  hitIds?: string[];
  appliesEffect?: BuffKind;
  element?: ElementKind;
  homing?: boolean;
}

export interface PickupOrb {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'shard' | 'gold' | 'essence' | 'potion' | 'key' | 'item' | 'herb';
  value: number;
  life: number;
  rarity?: Rarity;
  item?: LootItem;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  glow?: boolean;
}

export interface FloatingText {
  x: number;
  y: number;
  vx?: number;
  vy: number;
  gravity?: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
  isCrit?: boolean;
  isBanner?: boolean;
}

export interface GroundDecal {
  x: number;
  y: number;
  radius: number;
  angle: number;
  kind: 'footprint' | 'blood' | 'scorch' | 'frost' | 'slash';
  color: string;
  life: number;
  maxLife: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface TreeObstacle {
  x: number;
  y: number;
  radius: number;
  canopyRadius: number;
  hueShift: number;
  variant: 'pine' | 'ancient' | 'dead' | 'pillar' | 'statue';
}

export type NpcId = 'kaelen' | 'eryna' | 'sylas' | 'mora';

export interface NpcDefinition {
  id: NpcId;
  name: string;
  role: string;
  color: string;
  accent: string;
  greeting: string;
  actionLabel: string;
}

export interface Interactable {
  id: string;
  kind:
    | 'campfire'
    | 'merchant'
    | 'npc'
    | 'hero_shrine'
    | 'dungeon_portal'
    | 'exit_portal'
    | 'village_gate'
    | 'return_village'
    | 'quest_board'
    | 'lore_tablet'
    | 'training_dummy'
    | 'herb'
    | 'monolith'
    | 'chest'
    | 'arena_lantern';
  x: number;
  y: number;
  radius: number;
  label: string;
  opened?: boolean;
  chestVariant?: ChestVariant;
  npcId?: NpcId;
  dungeonId?: DungeonId;
  loreId?: string;
  active?: boolean;
  timer?: number;
  title?: string;
  body?: string;
  symbols?: RuneSymbol[];
  ambientBubble?: string;
  dummyResetTimer?: number;
  dummyTotalDmg?: number;
}

export interface RuneLanternNode {
  id: string;
  symbol: RuneSymbol;
  x: number;
  y: number;
  lit: boolean;
  label: string;
}

export interface MirrorPillarNode {
  id: string;
  x: number;
  y: number;
  angleIndex: number;
  targetAngleIndex: number;
  hitByBeam: boolean;
}

export interface SealPlateNode {
  id: string;
  symbol: RuneSymbol;
  x: number;
  y: number;
  radius: number;
  pressed: boolean;
  color: string;
}

export interface PuzzleState {
  type: 'rune_order' | 'mirror_beams' | 'element_plates';
  solved: boolean;
  targetOrder?: RuneSymbol[];
  enteredOrder?: RuneSymbol[];
  runeNodes?: RuneLanternNode[];
  resetFlash?: number;
  mirrors?: MirrorPillarNode[];
  beamTarget?: Vec2;
  plates?: SealPlateNode[];
  targetPlates?: RuneSymbol[];
  pressedOrder?: RuneSymbol[];
}

export interface HazardZone {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'poison' | 'water' | 'crack';
}

export interface LevelDefinition {
  index: number;
  isHub?: boolean;
  isDungeon?: boolean;
  dungeonId?: DungeonId;
  dungeonRoom?: number;
  dungeonTotalRooms?: number;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  ambientColor: string;
  groundColor: string;
  fogOpacity: number;
  fogTint: string;
  spawn: Vec2;
  campfirePos: Vec2;
  merchantPos: Vec2;
  gatePos: Vec2;
  gateWidth: number;
  gateY: number;
  gateOpen: boolean;
  bossArenaCenter: Vec2;
  bossArenaRadius: number;
  bossKind: BossKind;
  objectivePuzzle: string;
  objectiveBoss: string;
  trees: TreeObstacle[];
  walls: Rect[];
  hazards: HazardZone[];
  interactables: Interactable[];
  enemySpawns: { kind: EnemyKind; x: number; y: number; elite?: EliteModifier }[];
  puzzle: PuzzleState;
  introTitle: string;
  introBody: string;
}

export type WorldZoneId = 'outpost' | 'zone_0' | 'zone_1' | 'zone_2';
export type DungeonId = 'crypt' | 'belltower' | 'sanctum';

export interface WorldNode {
  id: WorldZoneId | DungeonId;
  name: string;
  subtitle: string;
  kind: 'hub' | 'zone' | 'dungeon';
  levelIndex: number;
  xPct: number;
  yPct: number;
  connectedTo: (WorldZoneId | DungeonId)[];
  recommendedLevel: number;
}

export type QuestKind = 'main' | 'side';
export type QuestStatus = 'available' | 'active' | 'ready' | 'completed';
export type QuestEventType =
  | 'kill_enemy'
  | 'kill_elite'
  | 'kill_boss'
  | 'clear_dungeon'
  | 'open_chest'
  | 'open_cursed'
  | 'collect_herb'
  | 'land_parry'
  | 'trigger_triad';

export interface QuestState {
  id: string;
  kind: QuestKind;
  giverNpc: NpcId | null;
  title: string;
  desc: string;
  eventType: QuestEventType;
  target: number;
  progress: number;
  status: QuestStatus;
  rewardGold: number;
  rewardShards: number;
  rewardKeys?: number;
  rewardItemRarity?: Rarity;
}

export interface DungeonProgress {
  dungeonId: DungeonId;
  currentRoom: number;
  totalRooms: number;
  cleared: boolean;
  cursedModifier: boolean;
}

export interface RunStats {
  enemiesDefeated: number;
  elitesDefeated: number;
  bossesDefeated: number;
  dungeonsCleared: number;
  chestsOpened: number;
  parriesLanded: number;
  triadsTriggered: number;
  damageDealt: number;
  elapsedSeconds: number;
  deaths: number;
}

export interface WorldProgress {
  discovered: (WorldZoneId | DungeonId)[];
  clearedDungeons: DungeonId[];
  defeatedZoneBosses: number[];
  quests: QuestState[];
  unlockedLoreIds: string[];
}

export interface SaveData {
  version: 3 | 5;
  currentZone: WorldZoneId;
  progression: PlayerProgression;
  world: WorldProgress;
  stats: RunStats;
  settings: GameSettings;
  savedAt: string;
}

export type SquadFormation = 'aggressive' | 'defensive' | 'focus_boss';

export interface CompanionEntity {
  id: string;
  heroClass: HeroClassId;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  walkCycle: number;
  attackCooldown: number;
  hitFlashTimer: number;
  switchGlowTimer: number;
}

export type DialogueMood = 'calm' | 'urgent' | 'mystic' | 'smile';
export type SpeakerId = NpcId | HeroClassId | 'narrator';

export interface LoreEntry {
  id: string;
  category: 'kisah' | 'tokoh' | 'musuh' | 'triad';
  title: string;
  subtitle: string;
  body: string;
  accent: string;
  defaultUnlocked?: boolean;
}

export interface DialogueScriptLine {
  speaker: SpeakerId;
  name: string;
  role: string;
  mood: DialogueMood;
  text: string;
}

export interface DialoguePayload {
  tag: string;
  title: string;
  body: string;
  speaker?: SpeakerId;
  speakerName?: string;
  speakerRole?: string;
  mood?: DialogueMood;
  lines?: DialogueScriptLine[];
  symbols?: RuneSymbol[];
  npcId?: NpcId;
  actionLabel?: string;
}

export interface UISnapshot {
  mode: GameMode;
  currentZone: WorldZoneId;
  inDungeon: boolean;
  dungeonLabel: string;
  levelIndex: number;
  levelName: string;
  heroClass: HeroClassId;
  heroSkillNames: { q: string; e: string; r: string };
  hp: number;
  ghostHp?: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  lanternOil: number;
  comboStep: number;
  parryActive: boolean;
  dashReadyRatio: number;
  potions: number;
  shards: number;
  gold: number;
  essence: number;
  keys: number;
  consumables: Record<ConsumableId, number>;
  weaponName: string;
  objective: string;
  bossActive: boolean;
  bossName: string;
  bossSubtitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossHint: string;
  bossShield?: { element: ElementKind; hits: number; maxHits: number } | null;
  bossWeakness?: ElementKind | null;
  bossIntro?: { name: string; subtitle: string; lore: string; color: string } | null;
  cooldowns: {
    q: number;
    qMax: number;
    e: number;
    eMax: number;
    r: number;
    rMax: number;
    parry: number;
    parryMax: number;
  };
  cooldownsByHero: Record<HeroClassId, { q: number; e: number; r: number }>;
  switchCooldown: number;
  resonance: number;
  enhancedTagReady: boolean;
  formation: SquadFormation;
  bloodMoonActive: boolean;
  effects: StatusEffect[];
  interactPrompt: string | null;
  activeNpcId: NpcId | null;
  muted: boolean;
  lowHp: boolean;
  atCampfire: boolean;
  canAdvanceLevel: boolean;
  progression: PlayerProgression;
  derivedStats: DerivedPlayerStats;
  shopStock: ShopStockEntry[];
  shopRerollCost: number;
  world: WorldProgress;
  settings: GameSettings;
  runStats: RunStats;
}
