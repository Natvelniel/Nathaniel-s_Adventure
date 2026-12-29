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
import { getPaintedSprites } from './sprites';

export function drawTreeTrunk(ctx: CanvasRenderingContext2D, t: TreeObstacle): void {
  ctx.save();
  ctx.translate(t.x, t.y);

  // Soft multi-layer AO shadow under trunk & roots
  const sg = ctx.createRadialGradient(2, 12, 4, 2, 12, t.canopyRadius * 0.72);
  sg.addColorStop(0, 'rgba(0,0,0,0.52)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(2, 12, t.canopyRadius * 0.72, t.radius * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (t.variant === 'pillar' || t.variant === 'statue') {
    const pg = ctx.createLinearGradient(-t.radius, 0, t.radius, 0);
    pg.addColorStop(0, '#463f54');
    pg.addColorStop(0.38, '#322d3e');
    pg.addColorStop(1, '#1c1824');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.roundRect(-t.radius, -t.radius * 1.9, t.radius * 2, t.radius * 2.5, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(18,14,24,0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Carved ashlar stone lines & glowing arcane fissure
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    for (let y = -t.radius * 1.3; y < t.radius * 0.4; y += 11) {
      ctx.beginPath();
      ctx.moveTo(-t.radius + 2, y);
      ctx.lineTo(t.radius - 2, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(178, 138, 232, 0.56)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -t.radius * 1.45);
    ctx.lineTo(-4, -t.radius * 0.65);
    ctx.lineTo(3, t.radius * 0.08);
    ctx.stroke();
    ctx.fillStyle = '#524964';
    ctx.beginPath();
    ctx.roundRect(-t.radius - 4, -t.radius * 2.1, t.radius * 2 + 8, 12, 3);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Gnarled furrowed roots gripping damp forest earth
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.35;
    ctx.strokeStyle = '#1f150f';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 4, 2);
    ctx.quadraticCurveTo(Math.cos(a) * 14, 10, Math.cos(a) * (t.radius + 8), 14 + Math.sin(a) * 5);
    ctx.stroke();
    ctx.strokeStyle = '#4a3525';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 4, 0);
    ctx.quadraticCurveTo(Math.cos(a) * 13, 8, Math.cos(a) * (t.radius + 5), 11 + Math.sin(a) * 4);
    ctx.stroke();
  }

  // Shaded cylindrical bark trunk with vertical grain fissures
  const bg = ctx.createLinearGradient(-t.radius * 0.5, 0, t.radius * 0.5, 0);
  bg.addColorStop(0, '#5a412e');
  bg.addColorStop(0.35, '#3a291d');
  bg.addColorStop(1, '#1c120c');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(-t.radius * 0.46, -t.radius * 1.32, t.radius * 0.92, t.radius * 1.9, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,10,6,0.6)';
  ctx.lineWidth = 1.2;
  for (const fx of [-5, -1, 4]) {
    ctx.beginPath();
    ctx.moveTo(fx, -t.radius * 1.1);
    ctx.lineTo(fx + 1.5, t.radius * 0.4);
    ctx.stroke();
  }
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
  const sway = Math.sin(time * 0.85 + t.x * 0.013) * 2.4;
  const behind = playerY < t.y + 8 && Math.abs(playerX - t.x) < t.canopyRadius + 18 && t.y - playerY < t.canopyRadius + 46;

  ctx.save();
  ctx.translate(t.x + sway, t.y - 28);
  if (behind) ctx.globalAlpha = 0.38;

  if (t.variant === 'dead') {
    ctx.strokeStyle = '#362921';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.quadraticCurveTo(-16, -2, -30, -24);
    ctx.moveTo(0, 10);
    ctx.quadraticCurveTo(14, -6, 26, -20);
    ctx.moveTo(-12, -4);
    ctx.lineTo(-10, -28);
    ctx.stroke();
    ctx.strokeStyle = '#5c4637';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2, 12);
    ctx.quadraticCurveTo(-17, -4, -29, -24);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const sprites = getPaintedSprites();
  const img = t.variant === 'pine' ? sprites.treePine : sprites.treeAncient;
  const drawSize = t.canopyRadius * 2.45;
  ctx.drawImage(img, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  ctx.restore();
}

export function drawRealisticTree(ctx: CanvasRenderingContext2D, t: TreeObstacle, time: number): void {
  drawTreeTrunk(ctx, t);
  drawTreeCanopyOverhead(ctx, t, time, -9999, -9999);
}

/** Layer 6: lower masonry/wood walls, crates, glowing furnace, anvil, weapon rack & shaded NPC figure. */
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
    // Ground rug with gold embroidered trim
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.beginPath();
    ctx.ellipse(0, -6, 60, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    const rugG = ctx.createLinearGradient(-38, 0, 38, 0);
    rugG.addColorStop(0, '#3a1f36');
    rugG.addColorStop(0.5, '#592e4e');
    rugG.addColorStop(1, '#311a2c');
    ctx.fillStyle = rugG;
    ctx.beginPath();
    ctx.roundRect(-38, 4, 76, 20, 4);
    ctx.fill();
    ctx.strokeStyle = '#c8a256';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-35, 7, 70, 14);
    // Shaded timber crates & barrel
    for (const [cx, cy, cw, ch] of [[-52, -24, 22, 20], [32, -22, 20, 18]]) {
      const cg = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
      cg.addColorStop(0, '#724d2d');
      cg.addColorStop(1, '#392312');
      ctx.fillStyle = cg;
      ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = '#221409';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx, cy, cw, ch);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + cw, cy + ch);
      ctx.stroke();
    }
    ctx.fillStyle = '#332216';
    ctx.fillRect(-45, -52, 5, 36);
    ctx.fillRect(40, -52, 5, 36);
  } else if (npcId === 'eryna') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, -10, 66, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    // Weathered stone masonry lower wall
    const wg = ctx.createLinearGradient(-52, -52, 52, -16);
    wg.addColorStop(0, '#4a433e');
    wg.addColorStop(0.5, '#383330');
    wg.addColorStop(1, '#231f1d');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.roundRect(-52, -54, 104, 38, 4);
    ctx.fill();
    // Stone courses
    ctx.strokeStyle = 'rgba(14,10,8,0.55)';
    ctx.lineWidth = 1.2;
    for (let ry = -44; ry < -16; ry += 10) {
      ctx.beginPath();
      ctx.moveTo(-50, ry);
      ctx.lineTo(50, ry);
      ctx.stroke();
    }
    // Glowing forge furnace mouth
    const fg = ctx.createRadialGradient(0, -28, 2, 0, -28, 16);
    fg.addColorStop(0, '#fff4be');
    fg.addColorStop(0.45, '#ff8826');
    fg.addColorStop(1, 'rgba(180,42,8,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, -28, 16 + Math.sin(time * 9) * 1.4, Math.PI, 0);
    ctx.fill();
    // Cast iron anvil + glowing tongs + weapon rack
    ctx.fillStyle = '#2d3338';
    ctx.beginPath();
    ctx.moveTo(-39, -6);
    ctx.lineTo(-17, -6);
    ctx.lineTo(-22, 2);
    ctx.lineTo(-34, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-31, 2, 10, 7);
    ctx.fillStyle = '#4e3322';
    ctx.fillRect(28, -22, 20, 20);
    ctx.strokeStyle = '#c8d6dc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(33, -4);
    ctx.lineTo(33, -30);
    ctx.moveTo(41, -4);
    ctx.lineTo(41, -27);
    ctx.stroke();
  } else if (npcId === 'sylas') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(-18, -10, 32, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hewn timber palisade stakes
    for (let i = -42; i <= -10; i += 9) {
      const lg = ctx.createLinearGradient(i, 0, i + 7, 0);
      lg.addColorStop(0, '#6a4b32');
      lg.addColorStop(1, '#2b1d12');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(i, -6);
      ctx.lineTo(i, -38);
      ctx.lineTo(i + 3.5, -44);
      ctx.lineTo(i + 7, -38);
      ctx.lineTo(i + 7, -6);
      ctx.closePath();
      ctx.fill();
    }
    const wave = Math.sin(time * 3.5) * 4;
    ctx.fillStyle = '#33241a';
    ctx.fillRect(24, -68, 4.5, 68);
    const bg = ctx.createLinearGradient(28, -64, 52, -40);
    bg.addColorStop(0, '#3a8462');
    bg.addColorStop(1, '#1d4533');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(28.5, -65);
    ctx.lineTo(54 + wave, -56);
    ctx.lineTo(45 + wave, -46);
    ctx.lineTo(28.5, -41);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c8a85c';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (npcId === 'mora') {
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.beginPath();
    ctx.ellipse(0, -10, 56, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    // Timber wall lower hut
    ctx.fillStyle = '#362a20';
    ctx.fillRect(-44, -36, 52, 24);
    ctx.strokeStyle = '#1b140f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-44, -36, 52, 24);
    // Moonpetal raised wooden garden bed
    ctx.fillStyle = '#2d2118';
    ctx.beginPath();
    ctx.roundRect(16, -26, 40, 28, 5);
    ctx.fill();
    ctx.strokeStyle = '#5a412d';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c485ff' : '#7ee6e8';
      ctx.beginPath();
      ctx.arc(26 + (i % 2) * 18, -16 + Math.floor(i / 2) * 10, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bubbling cast-iron cauldron
    ctx.fillStyle = '#1e2226';
    ctx.beginPath();
    ctx.arc(-30, 3, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7dffbe';
    ctx.beginPath();
    ctx.ellipse(-30, -0.5, 6.5, 3.2 + Math.sin(time * 5) * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Semi-realistic shaded NPC figure
  drawShadedHumanoid(ctx, 0, 0, {
    cloak: npc.color,
    trim: npc.accent,
    hair: npcId === 'eryna' ? '#682a1e' : npcId === 'mora' ? '#3a1f52' : '#262426',
    skin: '#e6bfa0',
    angle: Math.PI / 2,
    bob: Math.sin(time * 2.2 + x * 0.03) * 1.1,
    stride: 0,
    scale: 1,
    hooded: npcId === 'mora',
    flash: false,
  });

  // Held glowing lantern / hammer accent
  ctx.fillStyle = npc.accent;
  ctx.beginPath();
  ctx.arc(15, -3 + Math.sin(time * 2.2) * 1, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Layer 7: Painted shingle/fabric/thatch roofs drawn OVER heroes walking behind buildings. */
export function drawNpcRoofOverhead(
  ctx: CanvasRenderingContext2D,
  npcId: NpcId,
  x: number,
  y: number,
  playerX: number,
  playerY: number
): void {
  if (npcId === 'sylas') return;
  const behind = playerY < y - 6 && Math.abs(playerX - x) < 78 && y - playerY < 108;
  const sprites = getPaintedSprites();
  ctx.save();
  ctx.translate(x, y);
  if (behind) ctx.globalAlpha = 0.4;

  if (npcId === 'eryna') {
    ctx.drawImage(sprites.roofEryna, -76, -108, 152, 112);
  } else if (npcId === 'kaelen') {
    ctx.drawImage(sprites.roofKaelen, -66, -74, 132, 72);
  } else if (npcId === 'mora') {
    ctx.drawImage(sprites.roofMora, -66, -72, 112, 76);
  }
  ctx.restore();
}

interface HumanoidStyle {
  cloak: string;
  trim: string;
  hair: string;
  skin: string;
  angle: number;
  bob: number;
  stride: number;
  scale: number;
  hooded: boolean;
  flash: boolean;
}

/** Shaded semi-2D RPG humanoid renderer with pauldrons, cloak folds, belt, and directional rim light. */
function drawShadedHumanoid(ctx: CanvasRenderingContext2D, x: number, y: number, st: HumanoidStyle): void {
  const s = st.scale;
  const bob = st.bob;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // Soft grounded shadow
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 15, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Flowing cloak tail behind facing angle with fold highlight
  const bx = -Math.cos(st.angle) * 14;
  const by = -Math.sin(st.angle) * 8 + 4;
  const cg = ctx.createLinearGradient(-10, -6, bx, by + 13);
  cg.addColorStop(0, st.flash ? '#ffffff' : st.cloak);
  cg.addColorStop(1, st.flash ? '#ffcccc' : '#120f14');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-8, -3 + bob);
  ctx.quadraticCurveTo(bx - 5, by + 12 + bob, bx + 2, by + 14 + bob);
  ctx.lineTo(8, -3 + bob);
  ctx.closePath();
  ctx.fill();

  // Leather boots
  ctx.fillStyle = '#1b1410';
  ctx.beginPath();
  ctx.ellipse(-5, 11 + st.stride * 0.4, 3.6, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(5, 11 - st.stride * 0.4, 3.6, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shaded armored torso + directional top-left specular
  const tg = ctx.createLinearGradient(-12, -10, 12, 10);
  tg.addColorStop(0, st.flash ? '#ffffff' : st.cloak);
  tg.addColorStop(0.55, st.flash ? '#ffe6e6' : st.cloak);
  tg.addColorStop(1, '#111014');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.roundRect(-12, -10 + bob, 24, 20, 7);
  ctx.fill();

  // Sculpted shoulder pauldrons with metallic rim highlight
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? st.trim : '#3d3935';
    ctx.beginPath();
    ctx.ellipse(side * 10.5, -5 + bob, 4.8, 6, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Embossed leather belt + bronze buckle
  ctx.fillStyle = '#2c1d13';
  ctx.fillRect(-10, 3 + bob, 20, 3.8);
  ctx.fillStyle = st.trim;
  ctx.fillRect(-2.8, 2.5 + bob, 5.6, 4.8);

  // Shaded head with subtle rim highlight
  const hg = ctx.createRadialGradient(-2.5, -16 + bob, 1.5, 0, -13 + bob, 8.5);
  hg.addColorStop(0, st.skin);
  hg.addColorStop(1, '#9e7458');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(0, -13.5 + bob, 7.6, 0, Math.PI * 2);
  ctx.fill();

  // Hair / dark-fantasy hood
  ctx.fillStyle = st.hooded ? st.cloak : st.hair;
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 8.2, Math.PI * 0.85, Math.PI * 2.15);
  ctx.fill();
  if (st.hooded) {
    ctx.strokeStyle = st.trim;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Subtle shaded brow & focused gaze (not cartoon dot eyes)
  const ex = Math.cos(st.angle) * 2.4;
  const ey = Math.sin(st.angle) * 1.2 - 12.8 + bob;
  ctx.fillStyle = '#1d1714';
  ctx.fillRect(ex - 3.6, ey - 1, 2.2, 1.6);
  ctx.fillRect(ex + 1.4, ey - 1, 2.2, 1.6);
  ctx.restore();
}

export function drawCompanionEntity(
  ctx: CanvasRenderingContext2D,
  c: CompanionEntity,
  time: number
): void {
  const hero = HERO_CLASSES[c.heroClass];
  const moving = Math.hypot(c.vx, c.vy) > 10;
  ctx.save();
  ctx.translate(c.x, c.y);

  // Subtle dashed squad ring under companion boots
  ctx.strokeStyle = c.switchGlowTimer > 0 ? '#ffffff' : `${hero.trimColor}88`;
  ctx.lineWidth = c.switchGlowTimer > 0 ? 3 : 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.ellipse(0, 12, 15, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  drawShadedHumanoid(ctx, 0, 0, {
    cloak: hero.cloakColor,
    trim: hero.trimColor,
    hair: c.heroClass === 'archer' ? '#6d4e2d' : '#241e26',
    skin: '#ebc5a5',
    angle: c.angle,
    bob: moving ? Math.abs(Math.cos(c.walkCycle * 12)) * -1.4 : Math.sin(time * 2.5 + c.x * 0.02) * 0.8,
    stride: moving ? Math.sin(c.walkCycle * 12) * 3.8 : 0,
    scale: 0.88,
    hooded: c.heroClass === 'assassin' || c.heroClass === 'mage',
    flash: c.hitFlashTimer > 0,
  });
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
  const bob = moving ? Math.abs(Math.cos(p.walkCycle * 13)) * -2 : Math.sin(time * 2.8) * 0.9;

  ctx.save();
  ctx.translate(p.x, p.y);
  if (stealthed) ctx.globalAlpha = 0.42;

  // Crisp glowing selection ring under active main hero
  ctx.strokeStyle = `${hero.trimColor}cc`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 15, 19, 8.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (p.parryTimer > 0) {
    ctx.strokeStyle = '#ffe28f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 27, p.angle - 1.15, p.angle + 1.15);
    ctx.stroke();
  }

  drawShadedHumanoid(ctx, 0, 0, {
    cloak: hero.cloakColor,
    trim: hasStatus(p.effects, 'might') ? '#ff9d47' : hero.trimColor,
    hair: '#3a2a1e',
    skin: '#f0cfb0',
    angle: p.angle,
    bob,
    stride,
    scale: 1.04,
    hooded: hero.id === 'assassin' || hero.id === 'mage',
    flash: p.hitFlashTimer > 0,
  });

  // Shaded class weapon held in right hand oriented to mouse aim
  ctx.save();
  ctx.translate(0, -1 + bob);
  ctx.rotate(p.angle);
  const elColor = prog.equipped.weapon?.element
    ? ELEMENT_META[prog.equipped.weapon.element].color
    : hero.trimColor;

  if (hero.id === 'archer') {
    ctx.strokeStyle = '#7e5633';
    ctx.lineWidth = 3.2;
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
    ctx.strokeStyle = '#5a3f29';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(8, 12);
    ctx.lineTo(22, -2);
    ctx.stroke();
    ctx.fillStyle = elColor;
    ctx.beginPath();
    ctx.arc(23, -3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(22, -4, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (hero.id === 'assassin') {
    ctx.fillStyle = elColor;
    ctx.beginPath();
    ctx.moveTo(12, -7);
    ctx.lineTo(27, -9);
    ctx.lineTo(14, -3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, 7);
    ctx.lineTo(27, 9);
    ctx.lineTo(14, 3);
    ctx.closePath();
    ctx.fill();
  } else {
    const sg = ctx.createLinearGradient(12, -3, 35, 3);
    sg.addColorStop(0, '#eef4f7');
    sg.addColorStop(0.5, weapon.color);
    sg.addColorStop(1, '#4b555a');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(12, -3);
    ctx.lineTo(31, -1.6);
    ctx.lineTo(36, 0);
    ctx.lineTo(31, 1.6);
    ctx.lineTo(12, 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d4a34c';
    ctx.fillRect(11, -7.5, 3, 15);
  }
  ctx.restore();

  // Brass lantern swinging slightly ahead
  const lx = Math.cos(p.angle + 0.65) * 18;
  const ly = Math.sin(p.angle + 0.65) * 14 + bob;
  ctx.fillStyle = p.lanternOil > 20 ? '#ffd97a' : '#ff7b4a';
  ctx.beginPath();
  ctx.arc(lx, ly, 4, 0, Math.PI * 2);
  ctx.fill();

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

  if (p.ironWardTimer > 0) {
    ctx.strokeStyle = '#58e296';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 29 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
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

export function drawMonsterEntity(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number): void {
  const cfg = ENEMY_BASE_STATS[e.kind];
  const bob = Math.sin(time * 5.8 + e.patrolPhase) * 2;
  const hit = e.hitFlashTimer > 0;
  ctx.save();
  ctx.translate(e.x, e.y);

  // Soft AO shadow
  const sg = ctx.createRadialGradient(0, e.radius * 0.72, 2, 0, e.radius * 0.72, e.radius * 1.15);
  sg.addColorStop(0, 'rgba(0,0,0,0.58)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(0, e.radius * 0.75, e.radius * 1.15, e.radius * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  if (e.elite) {
    ctx.strokeStyle = ELITE_META[e.elite].color;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 9 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Sharp golden Parry Telegraph Glint right before enemy strike!
  if (e.state === 'windup') {
    ctx.strokeStyle = 'rgba(255, 224, 120, 0.92)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 8 + Math.sin(time * 26) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe994';
    ctx.font = '800 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✦', 0, -e.radius - 18);
  }

  const fill = hit ? '#ffffff' : cfg.color;
  const accent = hit ? '#ffffff' : cfg.accent;
  const bodyG = ctx.createRadialGradient(-e.radius * 0.3, -e.radius * 0.3 + bob, 2, 0, bob, e.radius * 1.25);
  bodyG.addColorStop(0, accent);
  bodyG.addColorStop(0.45, fill);
  bodyG.addColorStop(1, '#100c12');

  if (e.kind === 'mossStalker' || e.kind === 'mireLeaper') {
    ctx.strokeStyle = '#1b2019';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const legMove = Math.sin(time * 12 + sx + sy) * 3.5;
        ctx.beginPath();
        ctx.moveTo(sx * 7, sy * 4 + bob);
        ctx.lineTo(sx * (e.radius + 5), sy * (e.radius * 0.58) + legMove);
        ctx.stroke();
      }
    }
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.ellipse(0, bob, e.radius, e.radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (e.kind === 'barkSentinel' || e.kind === 'blightBrute') {
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.roundRect(-e.radius, -e.radius * 0.9 + bob, e.radius * 2, e.radius * 1.72, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -8 + bob);
    ctx.lineTo(-4, 2 + bob);
    ctx.lineTo(4, 2 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.rotate(e.facing);
    ctx.fillStyle = '#332418';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(e.radius * 0.65, -14, 9, 28, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'thornArcher' || e.kind === 'forestShaman') {
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 7 + bob);
    ctx.lineTo(e.radius + 2, e.radius * 0.8 + bob);
    ctx.lineTo(-e.radius - 2, e.radius * 0.8 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (e.kind === 'forestShaman') {
      ctx.fillStyle = '#78ffb8';
      ctx.beginPath();
      ctx.arc(e.radius * 0.85, -10 + bob, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (e.kind === 'shadowHusk') {
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 7 + bob);
    ctx.quadraticCurveTo(e.radius + 4, 0, e.radius * 0.72, e.radius + 4);
    ctx.lineTo(0, e.radius - 3);
    ctx.lineTo(-e.radius * 0.72, e.radius + 4);
    ctx.quadraticCurveTo(-e.radius - 4, 0, 0, -e.radius - 7 + bob);
    ctx.fill();
    ctx.fillStyle = '#ded6eb';
    ctx.beginPath();
    ctx.arc(0, -6 + bob, 6.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'mimic') {
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.roundRect(-e.radius, -e.radius * 0.8 + bob, e.radius * 2, e.radius * 1.6, 5);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#ff384f';
    ctx.fillRect(-e.radius + 4, -2 + bob, e.radius * 2 - 8, 9);
    ctx.fillStyle = '#fff';
    for (let tx = -12; tx <= 10; tx += 7) ctx.fillRect(tx, -2 + bob, 4, 5);
  } else {
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.arc(0, bob, e.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  if (e.shieldElement) drawElementalShield(ctx, e.radius, e.shieldElement, time);

  if (e.kind !== 'mimic') {
    const ex = Math.cos(e.facing) * (e.radius * 0.34);
    const ey = Math.sin(e.facing) * (e.radius * 0.25) - 3 + bob;
    ctx.fillStyle = e.stunTimer > 0 ? '#ffd97a' : accent;
    ctx.beginPath();
    ctx.arc(ex - 4, ey, 2.2, 0, Math.PI * 2);
    ctx.arc(ex + 4, ey, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (e.elementStacks.length > 0) {
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.elementStacks.map((el) => ELEMENT_META[el].glyph).join(' '), 0, -e.radius - 26);
  }

  if (e.hp < e.maxHp || e.elite) {
    const bw = e.elite ? 44 : 36;
    const bh = 6;
    const by = -e.radius - 15;
    const ghost = Math.max(e.hp, e.ghostHp ?? e.hp);
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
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

  const sg = ctx.createRadialGradient(0, b.radius * 0.8, 10, 0, b.radius * 0.8, b.radius * 1.45);
  sg.addColorStop(0, 'rgba(0,0,0,0.68)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(0, b.radius * 0.85, b.radius * 1.45, b.radius * 0.56, 0, 0, Math.PI * 2);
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

  if (b.enraged) {
    ctx.strokeStyle = b.kind === 'kiki' ? '#d58cff' : '#ff6b4a';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 18 + Math.sin(time * 8) * 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.strokeStyle = fill;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.sin(time * 2 + i) * 0.14;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * b.radius * 0.45, Math.sin(a) * b.radius * 0.45);
    ctx.quadraticCurveTo(
      Math.cos(a + 0.3) * (b.radius + 15),
      Math.sin(a + 0.3) * (b.radius + 10),
      Math.cos(a) * (b.radius + 24),
      Math.sin(a) * (b.radius + 18)
    );
    ctx.stroke();
  }

  const bg = ctx.createRadialGradient(-12, -16, 4, 0, 0, b.radius * 1.25);
  bg.addColorStop(0, accent);
  bg.addColorStop(0.32, fill);
  bg.addColorStop(1, '#09070c');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, Math.sin(time * 3) * 3, b.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // Branching antlers/crown
  ctx.strokeStyle = '#3a2b1d';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-18, -b.radius * 0.7);
  ctx.lineTo(-34, -b.radius - 18);
  ctx.lineTo(-44, -b.radius - 10);
  ctx.moveTo(18, -b.radius * 0.7);
  ctx.lineTo(34, -b.radius - 18);
  ctx.lineTo(44, -b.radius - 10);
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.fillStyle = b.enraged ? '#ff5555' : accent;
  ctx.beginPath();
  ctx.arc(-13, -6, 6.2, 0, Math.PI * 2);
  ctx.arc(13, -6, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(-7, 16);
  ctx.lineTo(7, 16);
  ctx.closePath();
  ctx.fill();

  if (b.shieldElement) drawElementalShield(ctx, b.radius + 4, b.shieldElement, time);
  else if (b.shielded) {
    ctx.strokeStyle = 'rgba(130, 240, 255, 0.78)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (b.elementStacks.length > 0) {
    ctx.font = '700 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.elementStacks.map((el) => ELEMENT_META[el].glyph).join(' '), 0, -b.radius - 26);
  }
  ctx.restore();
}
