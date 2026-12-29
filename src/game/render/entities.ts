import { ELITE_META, ENEMY_BASE_STATS, WEAPON_TIERS } from '../config';
import { hasStatus } from '../effects';
import { ELEMENT_META } from '../elements';
import { HERO_CLASSES } from '../heroes';
import { NPCS } from '../npcs';
import type {
  BossEntity,
  CompanionEntity,
  ElementKind,
  EnemyEntity,
  NpcId,
  PlayerProgression,
  PlayerState,
  QuestState,
  TreeObstacle,
} from '../types';

export function drawTreeTrunk(ctx: CanvasRenderingContext2D, t: TreeObstacle): void {
  ctx.save();
  ctx.translate(t.x, t.y);

  // Soft grounded contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.beginPath();
  ctx.ellipse(4, 14, t.canopyRadius * 0.62, t.radius * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  if (t.variant === 'pillar' || t.variant === 'statue') {
    ctx.fillStyle = '#2b2636';
    ctx.beginPath();
    ctx.roundRect(-t.radius, -t.radius * 1.9, t.radius * 2, t.radius * 2.5, 5);
    ctx.fill();
    ctx.fillStyle = '#3d364d';
    ctx.fillRect(-t.radius + 3, -t.radius * 1.85, t.radius * 0.65, t.radius * 2.3);
    ctx.strokeStyle = 'rgba(178, 138, 232, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -t.radius * 1.4);
    ctx.lineTo(-4, -t.radius * 0.6);
    ctx.lineTo(3, t.radius * 0.1);
    ctx.stroke();
    ctx.fillStyle = '#473f59';
    ctx.beginPath();
    ctx.roundRect(-t.radius - 4, -t.radius * 2.1, t.radius * 2 + 8, 12, 3);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Gnarled roots gripping the earth
  ctx.strokeStyle = '#291d14';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 4, 2);
    ctx.quadraticCurveTo(Math.cos(a) * 14, 10, Math.cos(a) * (t.radius + 6), 12 + Math.sin(a) * 4);
    ctx.stroke();
  }

  // Bark trunk with highlight side
  ctx.fillStyle = '#2c2017';
  ctx.beginPath();
  ctx.roundRect(-t.radius * 0.44, -t.radius * 1.25, t.radius * 0.88, t.radius * 1.8, 4);
  ctx.fill();
  ctx.fillStyle = '#433124';
  ctx.fillRect(-t.radius * 0.36, -t.radius * 1.2, t.radius * 0.28, t.radius * 1.65);

  ctx.restore();
}

export function drawTreeCanopyOverhead(
  ctx: CanvasRenderingContext2D,
  t: TreeObstacle,
  time: number,
  playerX: number,
  playerY: number
): void {
  if (t.variant === 'pillar' || t.variant === 'statue') return;
  const sway = Math.sin(time * 0.95 + t.x * 0.014) * 2.8;

  // Fade gently when player walks behind the tree canopy
  const behind = playerY < t.y + 8 && Math.abs(playerX - t.x) < t.canopyRadius + 18 && t.y - playerY < t.canopyRadius + 46;
  ctx.save();
  ctx.translate(t.x, t.y);
  if (behind) ctx.globalAlpha = 0.42;

  if (t.variant === 'dead') {
    ctx.strokeStyle = '#3b2e26';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(-14, -30, -26 + sway, -50);
    ctx.moveTo(0, -18);
    ctx.quadraticCurveTo(12, -32, 24 + sway, -46);
    ctx.moveTo(-12, -34);
    ctx.lineTo(-10 + sway, -52);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const darkCol = t.variant === 'ancient' ? '#0f2319' : '#122b1e';
  const midCol = t.variant === 'ancient' ? '#1c3b2c' : '#214732';
  const hiCol = t.variant === 'ancient' ? '#2e5d45' : '#356c4c';

  const puffs = [
    { ox: -16, oy: -20, r: t.canopyRadius * 0.56, c: darkCol },
    { ox: 17, oy: -18, r: t.canopyRadius * 0.54, c: darkCol },
    { ox: 0, oy: -34, r: t.canopyRadius * 0.64, c: darkCol },
    { ox: -11, oy: -26, r: t.canopyRadius * 0.46, c: midCol },
    { ox: 11, oy: -24, r: t.canopyRadius * 0.44, c: midCol },
    { ox: -2, oy: -38, r: t.canopyRadius * 0.5, c: midCol },
    { ox: -6, oy: -40, r: t.canopyRadius * 0.28, c: hiCol },
    { ox: 7, oy: -32, r: t.canopyRadius * 0.22, c: hiCol },
  ];
  for (const pf of puffs) {
    ctx.fillStyle = pf.c;
    ctx.beginPath();
    ctx.arc(pf.ox + sway * (pf.oy < -30 ? 1.1 : 0.65), pf.oy, pf.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawRealisticTree(ctx: CanvasRenderingContext2D, t: TreeObstacle, time: number): void {
  drawTreeTrunk(ctx, t);
  drawTreeCanopyOverhead(ctx, t, time, -9999, -9999);
}

/** Layer 6: ground clutter, lower walls, anvil/crates/garden beds, and the NPC body itself. */
export function drawNpcWithBuilding(
  ctx: CanvasRenderingContext2D,
  npcId: NpcId,
  x: number,
  y: number,
  time: number,
  _quests: QuestState[]
): void {
  const npc = NPCS[npcId];
  ctx.save();
  ctx.translate(x, y);

  if (npcId === 'kaelen') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, -10, 56, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wooden crates & rug
    ctx.fillStyle = 'rgba(84, 48, 76, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-34, 6, 68, 18, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 181, 108, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#5a3d24';
    ctx.fillRect(-48, -22, 22, 18);
    ctx.fillRect(28, -18, 20, 16);
    ctx.strokeStyle = '#332011';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-48, -22, 22, 18);
    ctx.strokeRect(28, -18, 20, 16);
    // Support poles
    ctx.fillStyle = '#3c2a1b';
    ctx.fillRect(-42, -52, 4, 34);
    ctx.fillRect(38, -52, 4, 34);
  } else if (npcId === 'eryna') {
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.beginPath();
    ctx.ellipse(0, -12, 60, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    // Stone lower wall + glowing furnace arch
    ctx.fillStyle = '#363230';
    ctx.beginPath();
    ctx.roundRect(-48, -54, 96, 36, 4);
    ctx.fill();
    ctx.fillStyle = '#ff7b29';
    ctx.beginPath();
    ctx.arc(0, -28, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffe18d';
    ctx.beginPath();
    ctx.arc(0, -26, 6.5 + Math.sin(time * 10) * 1.2, Math.PI, 0);
    ctx.fill();
    // Anvil & weapon rack
    ctx.fillStyle = '#25292e';
    ctx.fillRect(-34, -6, 20, 9);
    ctx.fillRect(-29, 2, 10, 6);
    ctx.fillStyle = '#4c3423';
    ctx.fillRect(28, -18, 16, 18);
    ctx.strokeStyle = '#b9c6cc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, -4);
    ctx.lineTo(32, -26);
    ctx.moveTo(38, -4);
    ctx.lineTo(38, -24);
    ctx.stroke();
  } else if (npcId === 'sylas') {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(-18, -12, 30, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a3525';
    for (let i = -40; i <= -10; i += 8) {
      ctx.fillRect(i, -38, 6, 30);
    }
    const wave = Math.sin(time * 3.5) * 4;
    ctx.fillStyle = '#2f241c';
    ctx.fillRect(24, -62, 4, 62);
    ctx.fillStyle = '#2d6a4f';
    ctx.beginPath();
    ctx.moveTo(28, -60);
    ctx.lineTo(52 + wave, -52);
    ctx.lineTo(44 + wave, -42);
    ctx.lineTo(28, -38);
    ctx.closePath();
    ctx.fill();
  } else if (npcId === 'mora') {
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, -12, 50, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    // Herb flowerbed + bubbling cauldron
    ctx.fillStyle = '#2c221b';
    ctx.beginPath();
    ctx.roundRect(16, -24, 38, 26, 6);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c485ff' : '#7ee6e8';
      ctx.beginPath();
      ctx.arc(25 + (i % 2) * 18, -16 + Math.floor(i / 2) * 10, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lower wooden walls of shelter
    ctx.fillStyle = '#332820';
    ctx.fillRect(-40, -34, 48, 20);
    // Cauldron
    ctx.fillStyle = '#22262b';
    ctx.beginPath();
    ctx.arc(-28, 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8affc4';
    ctx.beginPath();
    ctx.ellipse(-28, -1, 6.5, 3.5 + Math.sin(time * 5) * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // NPC Character Silhouette
  const bob = Math.sin(time * 2.4 + x * 0.03) * 1.4;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1815';
  ctx.fillRect(-7, 7, 5, 7);
  ctx.fillRect(2, 7, 5, 7);
  ctx.fillStyle = npc.color;
  ctx.beginPath();
  ctx.roundRect(-12, -10 + bob, 24, 20, 7);
  ctx.fill();
  ctx.strokeStyle = npc.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#eecab0';
  ctx.beginPath();
  ctx.arc(0, -14 + bob, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = npcId === 'eryna' ? '#5e2c22' : npcId === 'mora' ? '#3a224d' : '#252c30';
  ctx.beginPath();
  ctx.arc(0, -16 + bob, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = npc.accent;
  ctx.beginPath();
  ctx.arc(15, -4 + bob, 4.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Layer 7: Elevated roofs rendered above players walking behind NPC stalls/houses with proximity fade! */
export function drawNpcRoofOverhead(
  ctx: CanvasRenderingContext2D,
  npcId: NpcId,
  x: number,
  y: number,
  playerX: number,
  playerY: number
): void {
  if (npcId === 'sylas') return;
  const behind = playerY < y - 6 && Math.abs(playerX - x) < 76 && y - playerY < 105;
  ctx.save();
  ctx.translate(x, y);
  if (behind) ctx.globalAlpha = 0.42;

  if (npcId === 'kaelen') {
    ctx.fillStyle = '#2d4c5c';
    ctx.beginPath();
    ctx.roundRect(-48, -60, 96, 36, 7);
    ctx.fill();
    ctx.fillStyle = '#d9b56c';
    for (let sx = -36; sx <= 34; sx += 22) {
      ctx.fillRect(sx, -60, 9, 36);
    }
    ctx.strokeStyle = '#1b2d36';
    ctx.lineWidth = 2;
    ctx.strokeRect(-48, -60, 96, 36);
  } else if (npcId === 'eryna') {
    // Stone chimney + warm pitched roof
    ctx.fillStyle = '#3f3a37';
    ctx.fillRect(22, -92, 16, 32);
    ctx.fillStyle = '#532d21';
    ctx.beginPath();
    ctx.moveTo(-58, -50);
    ctx.lineTo(0, -88);
    ctx.lineTo(58, -50);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2d160f';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (npcId === 'mora') {
    ctx.fillStyle = '#294530';
    ctx.beginPath();
    ctx.roundRect(-46, -56, 60, 32, 10);
    ctx.fill();
    ctx.strokeStyle = '#6fe08f';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCompanionEntity(
  ctx: CanvasRenderingContext2D,
  c: CompanionEntity,
  time: number
): void {
  const hero = HERO_CLASSES[c.heroClass];
  const moving = Math.hypot(c.vx, c.vy) > 10;
  const stride = moving ? Math.sin(c.walkCycle * 12) * 3.8 : 0;
  const bob = moving ? Math.abs(Math.cos(c.walkCycle * 12)) * -1.6 : Math.sin(time * 2.6 + c.x * 0.02) * 0.8;

  ctx.save();
  ctx.translate(c.x, c.y);

  // Subtle companion ring (differentiated from active hero's golden selection ring)
  ctx.strokeStyle = c.switchGlowTimer > 0 ? '#ffffff' : `${hero.trimColor}88`;
  ctx.lineWidth = c.switchGlowTimer > 0 ? 3 : 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.ellipse(0, 12, 16, 7.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 13, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boots
  ctx.fillStyle = '#1b1713';
  ctx.beginPath();
  ctx.ellipse(-4.5, 9 + stride * 0.4, 3.2, 4.2, 0, 0, Math.PI * 2);
  ctx.ellipse(4.5, 9 - stride * 0.4, 3.2, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso slightly smaller than lead hero for clear visual hierarchy
  ctx.fillStyle = c.hitFlashTimer > 0 ? '#ffaaaa' : hero.cloakColor;
  ctx.beginPath();
  ctx.roundRect(-10.5, -8 + bob, 21, 17, 7);
  ctx.fill();
  ctx.strokeStyle = hero.trimColor;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Head
  ctx.fillStyle = '#f0cfb0';
  ctx.beginPath();
  ctx.arc(0, -12 + bob, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.heroClass === 'assassin' ? '#20182b' : c.heroClass === 'mage' ? '#29355c' : c.heroClass === 'archer' ? '#3d5a42' : '#3a2b20';
  ctx.beginPath();
  ctx.arc(0, -14 + bob, 7.2, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();

  // Mini class weapon dot
  const wx = Math.cos(c.angle) * 14;
  const wy = Math.sin(c.angle) * 10 + bob;
  ctx.fillStyle = hero.trimColor;
  ctx.beginPath();
  ctx.arc(wx, wy, 3.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawElementalShield(
  ctx: CanvasRenderingContext2D,
  radius: number,
  shieldElement: ElementKind,
  time: number
): void {
  const em = ELEMENT_META[shieldElement];
  ctx.save();
  ctx.strokeStyle = em.color;
  ctx.fillStyle = em.bg;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  const r = radius + 14 + Math.sin(time * 6) * 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + time * 0.65;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawHeroCharacter(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  prog: PlayerProgression,
  time: number
): void {
  const hero = HERO_CLASSES[prog.heroClass ?? 'fighter'];
  const weapon = WEAPON_TIERS[Math.min(prog.weaponTier, WEAPON_TIERS.length - 1)];
  const stealthed = hasStatus(p.effects, 'stealth');
  const moving = Math.hypot(p.vx, p.vy) > 12;
  const stride = moving ? Math.sin(p.walkCycle * 13) * 4.5 : 0;
  const bob = moving ? Math.abs(Math.cos(p.walkCycle * 13)) * -2 : Math.sin(time * 2.8) * 1;

  ctx.save();
  ctx.translate(p.x, p.y);
  if (stealthed) ctx.globalAlpha = 0.42;

  // Active Hero selection ring under boots
  ctx.strokeStyle = `${hero.trimColor}bb`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 15, 19, 8.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 15, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Parry glint arc
  if (p.parryTimer > 0) {
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 26, p.angle - 1.15, p.angle + 1.15);
    ctx.stroke();
  }

  // Flowing cloak tail behind facing angle
  const backX = -Math.cos(p.angle) * 14;
  const backY = -Math.sin(p.angle) * 10 + 4;
  const cloakWave = Math.sin(time * 8 + p.walkCycle * 6) * 3;
  ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffffff' : hero.cloakColor;
  ctx.beginPath();
  ctx.moveTo(-7, -2 + bob);
  ctx.lineTo(backX - cloakWave, backY + 12 + bob);
  ctx.lineTo(backX + 6 + cloakWave, backY + 10 + bob);
  ctx.lineTo(7, -2 + bob);
  ctx.closePath();
  ctx.fill();

  // Animated walking boots
  ctx.fillStyle = '#1b1713';
  ctx.beginPath();
  ctx.ellipse(-5, 11 + stride * 0.4, 3.8, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(5, 11 - stride * 0.4, 3.8, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso / Shoulders armor
  ctx.fillStyle = p.hitFlashTimer > 0 ? '#ffaaaa' : hero.cloakColor;
  ctx.beginPath();
  ctx.roundRect(-12, -9 + bob, 24, 19, 8);
  ctx.fill();
  ctx.strokeStyle = hasStatus(p.effects, 'might') ? '#ff9d47' : hero.trimColor;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Leather belt & buckle
  ctx.fillStyle = '#332216';
  ctx.fillRect(-10, 3 + bob, 20, 3.5);
  ctx.fillStyle = '#ffd257';
  ctx.fillRect(-2.5, 2.5 + bob, 5, 4.5);

  // Weapon held in right hand oriented to mouse angle
  ctx.save();
  ctx.translate(0, -1 + bob);
  ctx.rotate(p.angle);
  const elColor = prog.equipped.weapon?.element
    ? ELEMENT_META[prog.equipped.weapon.element].color
    : hero.trimColor;
  if (hero.id === 'archer') {
    // Recurve bow
    ctx.strokeStyle = '#9c6e44';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(10, 0, 14, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();
    ctx.strokeStyle = elColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(12, -13);
    ctx.lineTo(12, 13);
    ctx.stroke();
  } else if (hero.id === 'mage') {
    // Elemental Rune Staff
    ctx.strokeStyle = '#6e4e35';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(8, 12);
    ctx.lineTo(22, -2);
    ctx.stroke();
    ctx.fillStyle = elColor;
    ctx.beginPath();
    ctx.arc(23, -3, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (hero.id === 'assassin') {
    // Twin curved daggers
    ctx.fillStyle = elColor;
    ctx.beginPath();
    ctx.moveTo(12, -7);
    ctx.lineTo(26, -9);
    ctx.lineTo(14, -3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, 7);
    ctx.lineTo(26, 9);
    ctx.lineTo(14, 3);
    ctx.closePath();
    ctx.fill();
  } else {
    // Broad greatsword
    ctx.fillStyle = weapon.color;
    ctx.beginPath();
    ctx.moveTo(12, -3);
    ctx.lineTo(31, -1.5);
    ctx.lineTo(35, 0);
    ctx.lineTo(31, 1.5);
    ctx.lineTo(12, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d4a34c';
    ctx.fillRect(11, -7, 3, 14);
  }
  ctx.restore();

  // Head & hair/hood
  ctx.fillStyle = '#f0cfb0';
  ctx.beginPath();
  ctx.arc(0, -13 + bob, 7.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hero.id === 'assassin' ? '#20182b' : '#3a2b20';
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 8.2, Math.PI * 0.92, Math.PI * 2.08);
  ctx.fill();

  // Eyes looking toward mouse
  ctx.fillStyle = '#1b1d1c';
  const ex = Math.cos(p.angle) * 2.6;
  const ey = Math.sin(p.angle) * 1.4 - 12.5 + bob;
  ctx.beginPath();
  ctx.arc(ex - 2.3, ey, 1.15, 0, Math.PI * 2);
  ctx.arc(ex + 2.3, ey, 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Brass lantern swinging slightly ahead
  const lx = Math.cos(p.angle + 0.65) * 18;
  const ly = Math.sin(p.angle + 0.65) * 14 + bob;
  ctx.fillStyle = p.lanternOil > 20 ? '#ffd97a' : '#ff7b4a';
  ctx.beginPath();
  ctx.arc(lx, ly, 4.4, 0, Math.PI * 2);
  ctx.fill();

  // Swing smear arc
  if (p.attackSwingTimer > 0) {
    const t = p.attackSwingTimer / 0.16;
    const isFinisher = p.comboStep === 2;
    ctx.save();
    ctx.rotate(p.attackSwingAngle);
    ctx.strokeStyle = isFinisher ? '#ffd257' : weapon.color;
    ctx.globalAlpha = t * 0.9;
    ctx.lineWidth = (isFinisher ? 14 : 10) * t + 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, weapon.range * (isFinisher ? 1.0 : 0.86), -weapon.arc * 0.45, weapon.arc * 0.45);
    ctx.stroke();
    ctx.restore();
  }

  // Iron Ward ring
  if (p.ironWardTimer > 0) {
    ctx.strokeStyle = '#58e296';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 29 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawMonsterEntity(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number): void {
  const cfg = ENEMY_BASE_STATS[e.kind];
  const bob = Math.sin(time * 5.8 + e.patrolPhase) * 2.2;
  const hit = e.hitFlashTimer > 0;
  ctx.save();
  ctx.translate(e.x, e.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(0, e.radius * 0.78, e.radius * 0.98, e.radius * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Elite aura
  if (e.elite) {
    ctx.strokeStyle = ELITE_META[e.elite].color;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 9 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (e.state === 'windup') {
    ctx.strokeStyle = 'rgba(255, 95, 95, 0.8)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 8 + Math.sin(time * 24) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  const fill = hit ? '#ffffff' : cfg.color;
  const accent = hit ? '#ffffff' : cfg.accent;

  if (e.kind === 'mossStalker' || e.kind === 'mireLeaper') {
    // 4 crawling beast legs
    ctx.strokeStyle = fill;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const legMove = Math.sin(time * 12 + sx + sy) * 3.5;
        ctx.beginPath();
        ctx.moveTo(sx * 7, sy * 4 + bob);
        ctx.lineTo(sx * (e.radius + 4), sy * (e.radius * 0.55) + legMove);
        ctx.stroke();
      }
    }
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(0, bob, e.radius, e.radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  } else if (e.kind === 'barkSentinel' || e.kind === 'blightBrute') {
    // Hulking shoulders + torso + real shield/arms
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(-e.radius, -e.radius * 0.9 + bob, e.radius * 2, e.radius * 1.7, 9);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Glowing core crack
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -8 + bob);
    ctx.lineTo(-4, 2 + bob);
    ctx.lineTo(4, 2 + bob);
    ctx.closePath();
    ctx.fill();
    // Front shield facing player
    ctx.save();
    ctx.rotate(e.facing);
    ctx.fillStyle = '#3a2b1e';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(e.radius * 0.65, -14, 9, 28, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'thornArcher') {
    // Cloaked archer with bow drawn
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 6 + bob);
    ctx.lineTo(e.radius, e.radius * 0.7 + bob);
    ctx.lineTo(-e.radius, e.radius * 0.7 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.rotate(e.facing);
    ctx.strokeStyle = '#9db55b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(8, 0, 12, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'forestShaman') {
    // Tiered robe + totem staff
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 8 + bob);
    ctx.lineTo(e.radius + 3, e.radius * 0.8 + bob);
    ctx.lineTo(-e.radius - 3, e.radius * 0.8 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#78ffb8';
    ctx.beginPath();
    ctx.arc(e.radius * 0.85, -10 + bob, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'shadowHusk') {
    // Tattered floating shade with horned bone mask
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 6 + bob);
    ctx.quadraticCurveTo(e.radius + 4, 0, e.radius * 0.7, e.radius + 4);
    ctx.lineTo(0, e.radius - 3);
    ctx.lineTo(-e.radius * 0.7, e.radius + 4);
    ctx.quadraticCurveTo(-e.radius - 4, 0, 0, -e.radius - 6 + bob);
    ctx.fill();
    ctx.fillStyle = '#dfd8ec';
    ctx.beginPath();
    ctx.arc(0, -6 + bob, 6.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'mimic') {
    // Fang-lined living chest
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(-e.radius, -e.radius * 0.8 + bob, e.radius * 2, e.radius * 1.6, 5);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ff384f';
    ctx.fillRect(-e.radius + 4, -2 + bob, e.radius * 2 - 8, 9);
    ctx.fillStyle = '#fff';
    for (let tx = -12; tx <= 10; tx += 7) {
      ctx.fillRect(tx, -2 + bob, 4, 5);
    }
  } else {
    // Spore Beetle / Lantern Wisp
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, bob, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Pulsing spore sacs / flame wisps
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(-6, -e.radius * 0.45 + bob, 4 + Math.sin(time * 7) * 1.2, 0, Math.PI * 2);
    ctx.arc(6, -e.radius * 0.45 + bob, 4 + Math.cos(time * 7) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (e.shieldElement) {
    drawElementalShield(ctx, e.radius, e.shieldElement, time);
  }

  // Glowing eyes
  if (e.kind !== 'mimic') {
    const ex = Math.cos(e.facing) * (e.radius * 0.34);
    const ey = Math.sin(e.facing) * (e.radius * 0.25) - 3 + bob;
    ctx.fillStyle = e.stunTimer > 0 ? '#ffd97a' : accent;
    ctx.beginPath();
    ctx.arc(ex - 4, ey, 2.5, 0, Math.PI * 2);
    ctx.arc(ex + 4, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Elemental stack glyphs above head
  if (e.elementStacks.length > 0) {
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.elementStacks.map((el) => ELEMENT_META[el].glyph).join(' '), 0, -e.radius - 26);
  }

  // Delayed ghost damage HP bar!
  if (e.hp < e.maxHp || e.elite) {
    const bw = e.elite ? 44 : 36;
    const bh = 6;
    const by = -e.radius - 15;
    const ghost = Math.max(e.hp, e.ghostHp ?? e.hp);
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#fff0b8';
    ctx.fillRect(-bw / 2, by, bw * Math.max(0, ghost / e.maxHp), bh);
    ctx.fillStyle = e.elite ? ELITE_META[e.elite].color : '#df4444';
    ctx.fillRect(-bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), bh);
  }

  if (e.stunTimer > 0) {
    ctx.fillStyle = '#ffd97a';
    ctx.font = '700 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', Math.sin(time * 10) * 8, -e.radius - 22);
  }
  ctx.restore();
}

export function drawBossEntity(ctx: CanvasRenderingContext2D, b: BossEntity, time: number): void {
  const hit = b.hitFlashTimer > 0;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.globalAlpha = b.visible ? 1 : 0.22;

  ctx.fillStyle = 'rgba(0,0,0,0.58)';
  ctx.beginPath();
  ctx.ellipse(0, b.radius * 0.85, b.radius * 1.25, b.radius * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  const accent =
    b.kind === 'gnarlroot' || b.kind === 'rotfang'
      ? '#89e86f'
      : b.kind === 'vespera' || b.kind === 'mistHerald'
        ? '#7df2f2'
        : '#d68fff';
  const fill = hit
    ? '#ffffff'
    : b.kind === 'gnarlroot' || b.kind === 'rotfang'
      ? '#322419'
      : b.kind === 'vespera' || b.kind === 'mistHerald'
        ? '#1c3b42'
        : '#261438';

  // Enraged rotating sigil ring
  if (b.enraged) {
    ctx.strokeStyle = b.kind === 'kiki' ? '#d58cff' : '#ff6b4a';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 18 + Math.sin(time * 8) * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Dramatic wings / grasping root tentacles / mist veil
  ctx.strokeStyle = fill;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.sin(time * 2 + i) * 0.14;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * b.radius * 0.5, Math.sin(a) * b.radius * 0.5);
    ctx.quadraticCurveTo(
      Math.cos(a + 0.3) * (b.radius + 14),
      Math.sin(a + 0.3) * (b.radius + 8),
      Math.cos(a) * (b.radius + 22),
      Math.sin(a) * (b.radius + 16)
    );
    ctx.stroke();
  }

  // Body armor / torso
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(0, Math.sin(time * 3) * 3, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Branching antlers/crown
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, -b.radius * 0.7);
  ctx.lineTo(-34, -b.radius - 18);
  ctx.lineTo(-42, -b.radius - 10);
  ctx.moveTo(18, -b.radius * 0.7);
  ctx.lineTo(34, -b.radius - 18);
  ctx.lineTo(42, -b.radius - 10);
  ctx.stroke();

  // Glowing chest core & eyes
  ctx.fillStyle = b.enraged ? '#ff5555' : accent;
  ctx.beginPath();
  ctx.arc(-13, -6, 6.5, 0, Math.PI * 2);
  ctx.arc(13, -6, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(-7, 16);
  ctx.lineTo(7, 16);
  ctx.closePath();
  ctx.fill();

  if (b.shieldElement) {
    drawElementalShield(ctx, b.radius + 4, b.shieldElement, time);
  } else if (b.shielded) {
    ctx.strokeStyle = 'rgba(130, 240, 255, 0.78)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Boss element stacks floating overhead
  if (b.elementStacks.length > 0) {
    ctx.font = '700 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.elementStacks.map((el) => ELEMENT_META[el].glyph).join(' '), 0, -b.radius - 26);
  }
  ctx.restore();
}
