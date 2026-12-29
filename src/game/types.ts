export type GameMode =
  | 'title'
  | 'playing'
  | 'paused'
  | 'upgrade'
  | 'dialog'
  | 'gameover'
  | 'victory';

export type Vec2 = { x: number; y: number };

export type Rect = { x: number; y: number; w: number; h: number };

export type RuneSymbol = 'moon' | 'root' | 'fire';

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
  arc: number; // radians
  cooldown: number; // seconds
  critChance: number; // 0..1
  shardCost: number;
  essenceCost: number;
  color: string;
}

export interface ArmorTierConfig {
  tier: number;
  name: string;
  desc: string;
  maxHpBonus: number;
  defense: number; // flat reduction + small ratio
  poisonResist: number; // 0..0.8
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
  essenceUnlockLevel?: number;
}

export interface PlayerProgression {
  weaponTier: number; // 0..3
  weaponForge: number; // 0..5 extra upgrades on current weapon
  armorTier: number; // 0..3
  armorForge: number; // 0..5 extra upgrades on current armor
  skills: Record<SkillId, number>;
  shards: number;
  essence: number;
  potions: number;
  maxPotions: number;
}

export interface DerivedPlayerStats {
  maxHp: number;
  damage: number;
  range: number;
  arc: number;
  attackCooldown: number;
  critChance: number;
  defense: number;
  poisonResist: number;
  moveSpeed: number;
  dashCooldown: number;
  shardMultiplier: number;
  potionHeal: number;
  lanternRadius: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  hp: number;
  invulnTimer: number;
  attackTimer: number;
  attackSwingTimer: number;
  attackSwingAngle: number;
  dashTimer: number;
  dashCooldownTimer: number;
  dashDirX: number;
  dashDirY: number;
  skillCooldowns: {
    slashWave: number;
    lanternFlare: number;
    ironWard: number;
  };
  ironWardTimer: number;
  flareTimer: number;
  hitFlashTimer: number;
  stepTimer: number;
  walkCycle: number;
}

export type EnemyKind =
  | 'mossStalker'
  | 'sporeBeetle'
  | 'mireLeaper'
  | 'lanternWisp'
  | 'barkSentinel'
  | 'shadowHusk';

export type BossKind = 'gnarlroot' | 'vespera' | 'kiki';

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  shardReward: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'recover' | 'stunned';
  stateTimer: number;
  hitFlashTimer: number;
  stunTimer: number;
  facing: number;
  attackTarget?: Vec2;
  spawnX: number;
  spawnY: number;
  aggroRange: number;
  patrolPhase: number;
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
}

export interface PickupOrb {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'shard' | 'essence' | 'potion';
  value: number;
  life: number;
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
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

export interface TreeObstacle {
  x: number;
  y: number;
  radius: number;
  canopyRadius: number;
  hueShift: number;
  variant: 'pine' | 'ancient' | 'dead' | 'pillar' | 'statue';
}

export interface Interactable {
  id: string;
  kind: 'campfire' | 'monolith' | 'chest' | 'arena_lantern' | 'gate_portal';
  x: number;
  y: number;
  radius: number;
  label: string;
  opened?: boolean;
  active?: boolean;
  timer?: number;
  title?: string;
  body?: string;
  symbols?: RuneSymbol[];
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
  angleIndex: number; // 0: right, 1: down, 2: left, 3: up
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
  // rune_order
  targetOrder?: RuneSymbol[];
  enteredOrder?: RuneSymbol[];
  runeNodes?: RuneLanternNode[];
  resetFlash?: number;
  // mirror_beams
  mirrors?: MirrorPillarNode[];
  beamTarget?: Vec2;
  // element_plates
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
  enemySpawns: { kind: EnemyKind; x: number; y: number }[];
  puzzle: PuzzleState;
  introTitle: string;
  introBody: string;
}

export interface RunStats {
  enemiesDefeated: number;
  bossesDefeated: number;
  damageDealt: number;
  elapsedSeconds: number;
  deaths: number;
}

export interface SaveData {
  version: 1;
  levelIndex: number;
  progression: PlayerProgression;
  stats: RunStats;
  savedAt: string;
}

export interface DialogPayload {
  tag: string;
  title: string;
  body: string;
  symbols?: RuneSymbol[];
}

export interface UISnapshot {
  mode: GameMode;
  levelIndex: number;
  levelName: string;
  hp: number;
  maxHp: number;
  dashReadyRatio: number;
  potions: number;
  shards: number;
  essence: number;
  weaponName: string;
  objective: string;
  bossActive: boolean;
  bossName: string;
  bossSubtitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossHint: string;
  cooldowns: {
    q: number;
    qMax: number;
    e: number;
    eMax: number;
    r: number;
    rMax: number;
  };
  interactPrompt: string | null;
  muted: boolean;
  lowHp: boolean;
  atCampfire: boolean;
  canAdvanceLevel: boolean;
  progression: PlayerProgression;
  derivedStats: DerivedPlayerStats;
  runStats: RunStats;
}
