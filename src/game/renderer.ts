import { ELITE_META, ENEMY_BASE_STATS, RARITY_META, RUNE_META, WEAPON_TIERS } from './config';
import { hasStatus } from './effects';
import { ELEMENT_META } from './elements';
import { HERO_CLASSES } from './heroes';
import { NPCS } from './npcs';
import type {
  BossEntity,
  EnemyEntity,
  FloatingText,
  Interactable,
  LevelDefinition,
  Particle,
  PickupOrb,
  PlayerProgression,
  PlayerState,
  Projectile,
  QuestState,
  TelegraphZone,
  TreeObstacle,
} from './types';

export interface RenderScene {
  level: LevelDefinition;
  player: PlayerState;
  progression: PlayerProgression;
  quests: QuestState[];
  lanternRadius: number;
  enemies: EnemyEntity[];
  boss: BossEntity | null;
  telegraphs: TelegraphZone[];
  projectiles: Projectile[];
  pickups: PickupOrb[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  time: number;
  lightningFlash: number;
  weatherEnabled: boolean;
  showMinimap: boolean;
}

export class GameRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement, private ctx: CanvasRenderingContext2D) {
    this.lightCanvas = document.createElement('canvas');
    const lctx = this.lightCanvas.getContext('2d');
    if (!lctx) throw new Error('Unable to create lighting canvas');
    this.lightCtx = lctx;
  }

  resize(width: number, height: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.lightCanvas.width = Math.max(1, Math.floor(width * 0.5));
    this.lightCanvas.height = Math.max(1, Math.floor(height * 0.5));
  }

  render(scene: RenderScene, viewW: number, viewH: number): void {
    const { ctx } = this;
    const { level, camX, camY, shakeX, shakeY, time } = scene;
    const ox = -camX + viewW / 2 + shakeX;
    const oy = -camY + viewH / 2 + shakeY;

    ctx.fillStyle = '#050807';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(ox, oy);

    this.drawGround(ctx, level, time);
    this.drawHazards(ctx, level, time);
    this.drawBossArenaFloor(ctx, level, time);
    this.drawGate(ctx, level, time);
    this.drawPuzzleFloorLayer(ctx, level, time);
    this.drawTelegraphs(ctx, scene.telegraphs, time);

    for (const p of scene.pickups) {
      this.drawPickup(ctx, p, time);
    }

    type DrawItem = { y: number; draw: () => void };
    const queue: DrawItem[] = [];

    for (const it of level.interactables) {
      queue.push({ y: it.y, draw: () => this.drawInteractable(ctx, it, time, scene.quests) });
    }
    if (level.puzzle.type === 'rune_order' && level.puzzle.runeNodes) {
      for (const n of level.puzzle.runeNodes) {
        queue.push({ y: n.y, draw: () => this.drawRuneLantern(ctx, n, time) });
      }
    }
    if (level.puzzle.type === 'mirror_beams' && level.puzzle.mirrors) {
      queue.push({ y: 1300, draw: () => this.drawMirrorSource(ctx, 350, 1300, time) });
      for (const m of level.puzzle.mirrors) {
        queue.push({ y: m.y, draw: () => this.drawMirrorPillar(ctx, m, time) });
      }
    }

    for (const e of scene.enemies) {
      queue.push({ y: e.y, draw: () => this.drawEnemy(ctx, e, time) });
    }

    if (scene.boss && !scene.boss.defeated) {
      const b = scene.boss;
      queue.push({ y: b.y, draw: () => this.drawBoss(ctx, b, time) });
    }

    queue.push({
      y: scene.player.y,
      draw: () => this.drawPlayer(ctx, scene.player, scene.progression, time),
    });

    for (const t of level.trees) {
      if (
        t.x + t.canopyRadius < camX - viewW * 0.65 ||
        t.x - t.canopyRadius > camX + viewW * 0.65 ||
        t.y + t.canopyRadius < camY - viewH * 0.65 ||
        t.y - t.canopyRadius > camY + viewH * 0.65
      ) {
        continue;
      }
      queue.push({ y: t.y + 8, draw: () => this.drawTree(ctx, t, time) });
    }

    queue.sort((a, b) => a.y - b.y);
    for (const item of queue) item.draw();

    if (level.puzzle.type === 'mirror_beams') {
      this.drawMirrorBeams(ctx, level, time);
    }

    for (const proj of scene.projectiles) {
      this.drawProjectile(ctx, proj);
    }

    for (const pt of scene.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha * (pt.life / pt.maxLife));
      if (pt.glow) {
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 12;
      }
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ft of scene.floatingTexts) {
      ctx.save();
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(14 * (ft.scale ?? 1))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    if ((level.puzzle.resetFlash ?? 0) > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(220, 50, 50, ${(level.puzzle.resetFlash ?? 0) * 0.28})`;
      ctx.fillRect(0, 0, level.width, level.height);
      ctx.restore();
    }

    ctx.restore();

    this.renderLightingMask(scene, viewW, viewH, ox, oy);
    if (scene.weatherEnabled) {
      this.drawRainOverlay(ctx, viewW, viewH, time, level.index);
    }
    this.drawMistOverlay(ctx, viewW, viewH, time, level.index);

    // Subtle soft lightning illumination (rare, WCAG-safe gentle opacity)
    if (scene.lightningFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(210, 232, 255, ${scene.lightningFlash * 0.16})`;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    if (scene.showMinimap) {
      this.drawMinimap(ctx, scene, viewW, viewH);
    }
  }

  private drawGround(ctx: CanvasRenderingContext2D, level: LevelDefinition, time: number): void {
    ctx.fillStyle = level.groundColor;
    ctx.fillRect(0, 0, level.width, level.height);

    const tile = 110;
    for (let y = 0; y < level.height; y += tile) {
      for (let x = 0; x < level.width; x += tile) {
        const hash = Math.sin(x * 12.9898 + y * 78.233 + level.index * 31) * 43758.5453;
        const frac = hash - Math.floor(hash);
        if (frac > 0.42) {
          ctx.fillStyle =
            level.index === 2
              ? 'rgba(120, 92, 165, 0.06)'
              : level.index === 1
                ? 'rgba(72, 148, 152, 0.06)'
                : 'rgba(65, 118, 86, 0.08)';
          ctx.beginPath();
          ctx.ellipse(x + frac * 60, y + 40, 32 + frac * 22, 18 + frac * 14, frac * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.save();
    ctx.strokeStyle =
      level.index === 2
        ? 'rgba(84, 72, 110, 0.52)'
        : level.index === 1
          ? 'rgba(56, 78, 76, 0.52)'
          : 'rgba(86, 72, 52, 0.48)';
    ctx.lineWidth = 78;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(level.spawn.x, level.height + 20);
    ctx.lineTo(level.spawn.x, level.spawn.y);
    ctx.lineTo(level.gatePos.x, level.bossArenaCenter.y + 60);
    ctx.stroke();

    // Side branches to campfire & merchant
    ctx.lineWidth = 44;
    ctx.beginPath();
    ctx.moveTo(level.spawn.x, level.spawn.y - 30);
    ctx.lineTo(level.campfirePos.x, level.campfirePos.y);
    ctx.moveTo(level.spawn.x, level.spawn.y - 30);
    ctx.lineTo(level.merchantPos.x, level.merchantPos.y);
    ctx.stroke();

    ctx.fillStyle = `rgba(255, 240, 210, ${0.04 + Math.sin(time * 0.4) * 0.01})`;
    for (let y = level.bossArenaCenter.y + 120; y < level.height - 20; y += 64) {
      ctx.beginPath();
      ctx.arc(level.gatePos.x + Math.sin(y * 0.05) * 16, y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawHazards(ctx: CanvasRenderingContext2D, level: LevelDefinition, time: number): void {
    for (const h of level.hazards) {
      ctx.save();
      if (h.kind === 'poison') {
        ctx.fillStyle = 'rgba(46, 126, 76, 0.52)';
        ctx.beginPath();
        ctx.roundRect(h.x, h.y, h.w, h.h, 36);
        ctx.fill();
        ctx.strokeStyle = 'rgba(122, 232, 134, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const bx = h.x + 35 + ((i * 73) % Math.max(40, h.w - 70));
          const by = h.y + 30 + ((i * 47) % Math.max(40, h.h - 60));
          const br = 4 + Math.sin(time * 2.5 + i * 1.9) * 3;
          ctx.fillStyle = 'rgba(155, 255, 165, 0.45)';
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1.5, br), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (h.kind === 'water') {
        ctx.fillStyle = 'rgba(30, 88, 108, 0.55)';
        ctx.beginPath();
        ctx.roundRect(h.x, h.y, h.w, h.h, 30);
        ctx.fill();
      } else {
        ctx.strokeStyle = `rgba(176, 110, 255, ${0.4 + Math.sin(time * 2) * 0.15})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(h.x + 12, h.y + h.h * 0.5);
        ctx.lineTo(h.x + h.w * 0.4, h.y + h.h * 0.2);
        ctx.lineTo(h.x + h.w * 0.72, h.y + h.h * 0.75);
        ctx.lineTo(h.x + h.w - 14, h.y + h.h * 0.45);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawBossArenaFloor(ctx: CanvasRenderingContext2D, level: LevelDefinition, time: number): void {
    const { x, y } = level.bossArenaCenter;
    const r = level.bossArenaRadius;
    ctx.save();
    const grad = ctx.createRadialGradient(x, y, 20, x, y, r);
    if (level.index === 2) {
      grad.addColorStop(0, 'rgba(72, 42, 110, 0.48)');
      grad.addColorStop(1, 'rgba(20, 14, 30, 0.1)');
    } else if (level.index === 1) {
      grad.addColorStop(0, 'rgba(42, 105, 112, 0.44)');
      grad.addColorStop(1, 'rgba(12, 26, 28, 0.1)');
    } else {
      grad.addColorStop(0, 'rgba(54, 78, 48, 0.42)');
      grad.addColorStop(1, 'rgba(15, 26, 20, 0.1)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle =
      level.index === 2
        ? `rgba(182, 120, 255, ${0.42 + Math.sin(time * 2) * 0.12})`
        : level.index === 1
          ? `rgba(90, 210, 212, ${0.4 + Math.sin(time * 1.8) * 0.12})`
          : `rgba(218, 178, 102, ${0.32 + Math.sin(time * 1.6) * 0.08})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r - 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([12, 14]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawGate(ctx: CanvasRenderingContext2D, level: LevelDefinition, time: number): void {
    const x = level.gatePos.x;
    const y = level.gateY;
    const half = level.gateWidth / 2;

    ctx.save();
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#333d38';
      ctx.beginPath();
      ctx.arc(x + side * (half + 14), y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = level.gateOpen ? '#f2c161' : '#7a5252';
      ctx.beginPath();
      ctx.arc(x + side * (half + 14), y - 2, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!level.gateOpen) {
      ctx.fillStyle = level.index === 2 ? 'rgba(92, 42, 130, 0.65)' : 'rgba(62, 42, 28, 0.9)';
      ctx.fillRect(x - half, y - 16, level.gateWidth, 32);
      ctx.strokeStyle =
        level.index === 2 ? '#c78cff' : level.index === 1 ? '#5ad2d4' : '#e89b4f';
      ctx.lineWidth = 3;
      ctx.strokeRect(x - half + 2, y - 14, level.gateWidth - 4, 28);

      if (level.puzzle.type === 'mirror_beams' && level.puzzle.beamTarget) {
        const t = level.puzzle.beamTarget;
        ctx.fillStyle = '#1b2c2e';
        ctx.beginPath();
        ctx.arc(t.x, t.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5ad2d4';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = `rgba(90, 210, 212, ${0.4 + Math.sin(time * 3) * 0.2})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const g = ctx.createLinearGradient(x - half, y, x + half, y);
      g.addColorStop(0, 'rgba(242, 184, 87, 0)');
      g.addColorStop(0.5, `rgba(242, 184, 87, ${0.22 + Math.sin(time * 3) * 0.08})`);
      g.addColorStop(1, 'rgba(242, 184, 87, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - half, y - 18, level.gateWidth, 36);
    }
    ctx.restore();
  }

  private drawPuzzleFloorLayer(ctx: CanvasRenderingContext2D, level: LevelDefinition, time: number): void {
    if (level.puzzle.type === 'element_plates' && level.puzzle.plates) {
      for (const p of level.puzzle.plates) {
        ctx.save();
        ctx.fillStyle = p.pressed ? `${p.color}38` : 'rgba(30, 24, 42, 0.85)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.pressed ? p.color : 'rgba(200, 190, 220, 0.4)';
        ctx.lineWidth = p.pressed ? 4 : 2;
        ctx.stroke();

        const meta = RUNE_META[p.symbol];
        ctx.font = '700 28px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = p.pressed ? '#fff6d8' : p.color;
        if (p.pressed) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 16;
        }
        ctx.fillText(meta.glyph, p.x, p.y + Math.sin(time * 2) * 1);
        ctx.restore();
      }
    }
  }

  private drawRuneLantern(
    ctx: CanvasRenderingContext2D,
    node: { x: number; y: number; symbol: 'moon' | 'root' | 'fire'; lit: boolean; label: string },
    time: number
  ): void {
    const meta = RUNE_META[node.symbol];
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + 16, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#333b37';
    ctx.fillRect(node.x - 14, node.y - 10, 28, 26);

    if (node.lit) {
      const pulse = 1 + Math.sin(time * 4) * 0.08;
      const g = ctx.createRadialGradient(node.x, node.y - 16, 4, node.x, node.y - 16, 46 * pulse);
      g.addColorStop(0, `${meta.color}bb`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(node.x, node.y - 16, 46 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = node.lit ? meta.color : '#222b28';
    ctx.beginPath();
    ctx.arc(node.x, node.y - 16, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '700 18px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = node.lit ? '#0d1412' : meta.color;
    ctx.fillText(meta.glyph, node.x, node.y - 15);
    ctx.restore();
  }

  private drawMirrorSource(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    ctx.save();
    ctx.fillStyle = '#2d3b3d';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.shadowColor = '#ffd97a';
    ctx.shadowBlur = 18 + Math.sin(time * 4) * 4;
    ctx.beginPath();
    ctx.arc(x, y - 4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawMirrorPillar(
    ctx: CanvasRenderingContext2D,
    m: { x: number; y: number; angleIndex: number; hitByBeam: boolean },
    _time: number
  ): void {
    const angles = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
    const dir = angles[m.angleIndex] ?? 0;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y + 18, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#384748';
    ctx.beginPath();
    ctx.arc(m.x, m.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = m.hitByBeam ? '#8df9f2' : '#657a7c';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.translate(m.x, m.y);
    ctx.rotate(dir);
    ctx.fillStyle = m.hitByBeam ? '#ffe18d' : '#a9c7c9';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawMirrorBeams(ctx: CanvasRenderingContext2D, level: LevelDefinition, time: number): void {
    const mirrors = level.puzzle.mirrors ?? [];
    if (mirrors.length === 0) return;

    const dirs = [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 0, y: -1 },
    ];

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255, 226, 130, ${0.78 + Math.sin(time * 8) * 0.14})`;
    ctx.lineWidth = 7;
    ctx.shadowColor = '#ffd97a';
    ctx.shadowBlur = 16;

    ctx.beginPath();
    ctx.moveTo(350, 1300);
    ctx.lineTo(mirrors[0].x, mirrors[0].y);
    ctx.stroke();

    for (let i = 0; i < mirrors.length; i++) {
      const m = mirrors[i];
      if (!m.hitByBeam) break;
      const d = dirs[m.angleIndex];
      const next = mirrors[i + 1];
      let endX = m.x + d.x * 200;
      let endY = m.y + d.y * 200;
      if (m.angleIndex === m.targetAngleIndex) {
        if (next) {
          endX = next.x;
          endY = next.y;
        } else if (level.puzzle.beamTarget) {
          endX = level.puzzle.beamTarget.x;
          endY = level.puzzle.beamTarget.y;
        }
      }
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawInteractable(ctx: CanvasRenderingContext2D, it: Interactable, time: number, quests: QuestState[]): void {
    ctx.save();
    if (it.kind === 'campfire') {
      const flicker = Math.sin(time * 9) * 3 + Math.cos(time * 13) * 1.5;
      ctx.fillStyle = '#404542';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(it.x + Math.cos(a) * 18, it.y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5c3c24';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(it.x - 13, it.y + 6);
      ctx.lineTo(it.x + 13, it.y - 4);
      ctx.moveTo(it.x - 11, it.y - 5);
      ctx.lineTo(it.x + 12, it.y + 6);
      ctx.stroke();
      const grad = ctx.createRadialGradient(it.x, it.y - 6, 2, it.x, it.y - 6, 22 + flicker * 0.6);
      grad.addColorStop(0, '#fff4b8');
      grad.addColorStop(0.5, '#ff9d3b');
      grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(it.x, it.y - 6, 22 + flicker * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 'merchant') {
      const bob = Math.sin(time * 2.5) * 1.5;
      // Rug stall
      ctx.fillStyle = 'rgba(72, 42, 68, 0.7)';
      ctx.beginPath();
      ctx.roundRect(it.x - 28, it.y + 6, 56, 18, 6);
      ctx.fill();
      // Kaelen cloak
      ctx.fillStyle = '#2d4c5c';
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd257';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Hood
      ctx.fillStyle = '#1f2b33';
      ctx.beginPath();
      ctx.arc(it.x, it.y - 6 + bob, 9.5, 0, Math.PI * 2);
      ctx.fill();
      // Cyan merchant lantern
      ctx.fillStyle = '#6cf5ed';
      ctx.shadowColor = '#6cf5ed';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(it.x + 17, it.y - 6 + bob, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd98a';
      ctx.fillText('KAELEN', it.x, it.y - 24);
    } else if (it.kind === 'monolith') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(it.x, it.y + 16, 24, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b4540';
      ctx.beginPath();
      ctx.moveTo(it.x - 18, it.y + 14);
      ctx.lineTo(it.x - 13, it.y - 34);
      ctx.lineTo(it.x, it.y - 44);
      ctx.lineTo(it.x + 13, it.y - 34);
      ctx.lineTo(it.x + 18, it.y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(126, 230, 232, ${0.55 + Math.sin(time * 2.5) * 0.25})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(it.x, it.y - 30);
      ctx.lineTo(it.x, it.y + 4);
      ctx.stroke();
    } else if (it.kind === 'chest') {
      const variant = it.chestVariant ?? 'normal';
      const bodyColor = it.opened
        ? '#2d261e'
        : variant === 'cursed'
          ? '#3b2048'
          : variant === 'locked'
            ? '#3c454e'
            : '#6c4928';
      const trimColor = it.opened
        ? '#57524b'
        : variant === 'cursed'
          ? '#c77dff'
          : variant === 'locked'
            ? '#7fd3ff'
            : '#f2c161';

      if (!it.opened && (variant === 'cursed' || variant === 'locked')) {
        ctx.strokeStyle = `${trimColor}66`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(it.x, it.y, 26 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(it.x - 19, it.y - 13, 38, 26, 5);
      ctx.fill();
      ctx.strokeStyle = trimColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      if (!it.opened) {
        ctx.fillStyle = trimColor;
        ctx.fillRect(it.x - 4, it.y - 3, 8, 8);
      }
    } else if (it.kind === 'npc' && it.npcId) {
      const npc = NPCS[it.npcId];
      const bob = Math.sin(time * 2.5 + it.x) * 1.5;
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(it.x, it.y + 16, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = npc.color;
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = npc.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#1b2024';
      ctx.beginPath();
      ctx.arc(it.x, it.y - 6 + bob, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = npc.accent;
      ctx.fillText(npc.name.toUpperCase(), it.x, it.y - 22);
      // Quest marker ! or ?
      const hasReady = quests.some((q) => q.giverNpc === it.npcId && q.status === 'ready');
      const hasAvail = quests.some((q) => q.giverNpc === it.npcId && q.status === 'available');
      if (hasReady || hasAvail) {
        ctx.font = '800 18px sans-serif';
        ctx.fillStyle = hasReady ? '#6cf59a' : '#ffd257';
        ctx.fillText(hasReady ? '?' : '!', it.x, it.y - 36 + Math.sin(time * 6) * 2);
      }
    } else if (it.kind === 'hero_shrine') {
      ctx.fillStyle = '#25353a';
      ctx.beginPath();
      ctx.arc(it.x, it.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(126, 230, 232, ${0.65 + Math.sin(time * 3) * 0.25})`;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.font = '700 22px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffd98a';
      ctx.fillText('⚔', it.x, it.y);
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('HERO SHRINE', it.x, it.y - 36);
    } else if (it.kind === 'dungeon_portal' || it.kind === 'exit_portal') {
      const col = it.kind === 'exit_portal' ? '#6ef5a4' : '#b57dff';
      const g = ctx.createRadialGradient(it.x, it.y, 6, it.x, it.y, 38 + Math.sin(time * 4) * 5);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(it.x, it.y, 38 + Math.sin(time * 4) * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f2e8ff';
      ctx.fillText(it.kind === 'exit_portal' ? 'PORTAL KELUAR' : 'DUNGEON', it.x, it.y - 40);
    } else if (it.kind === 'herb' && !it.opened) {
      ctx.fillStyle = '#c485ff';
      ctx.shadowColor = '#c485ff';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(it.x, it.y + Math.sin(time * 4) * 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else if (it.kind === 'arena_lantern') {
      const lit = Boolean(it.active);
      ctx.fillStyle = '#2d3a3c';
      ctx.fillRect(it.x - 10, it.y - 8, 20, 22);
      ctx.fillStyle = lit ? '#ffd97a' : '#2a3436';
      ctx.beginPath();
      ctx.arc(it.x, it.y - 12, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd97a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTree(ctx: CanvasRenderingContext2D, t: TreeObstacle, time: number): void {
    const sway = Math.sin(time * 0.9 + t.x * 0.015) * 2.2;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(t.x + 6, t.y + 12, t.canopyRadius * 0.72, t.radius * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();

    if (t.variant === 'pillar' || t.variant === 'statue') {
      ctx.fillStyle = '#332d3d';
      ctx.beginPath();
      ctx.roundRect(t.x - t.radius, t.y - t.radius * 1.4, t.radius * 2, t.radius * 2, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(165, 130, 210, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.fillStyle = '#2d2219';
    ctx.fillRect(t.x - t.radius * 0.45, t.y - t.radius * 0.9, t.radius * 0.9, t.radius * 1.4);

    if (t.variant === 'dead') {
      ctx.strokeStyle = '#3a302b';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(t.x, t.y - 10);
      ctx.lineTo(t.x - 24 + sway, t.y - 42);
      ctx.moveTo(t.x, t.y - 14);
      ctx.lineTo(t.x + 22 + sway, t.y - 38);
      ctx.stroke();
    } else {
      const dark = t.variant === 'ancient' ? '#132a20' : '#163326';
      const mid = t.variant === 'ancient' ? '#1f4433' : '#244d38';
      const rim = t.variant === 'ancient' ? '#2c5a44' : '#316549';
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(t.x + sway * 0.6, t.y - 22, t.canopyRadius * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mid;
      ctx.beginPath();
      ctx.arc(t.x - 6 + sway, t.y - 28, t.canopyRadius * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(t.x - 10 + sway * 1.15, t.y - 34, t.canopyRadius * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTelegraphs(ctx: CanvasRenderingContext2D, telegraphs: TelegraphZone[], _time: number): void {
    for (const t of telegraphs) {
      const progress = Math.min(1, t.timer / Math.max(0.01, t.duration));
      ctx.save();
      if (t.kind === 'circle') {
        ctx.fillStyle = t.triggered ? `${t.color}b0` : `${t.color}28`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
        ctx.stroke();
        if (!t.triggered) {
          ctx.fillStyle = `${t.color}55`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.radius * progress, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (t.kind === 'line' && t.endX !== undefined && t.endY !== undefined) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = t.triggered ? `${t.color}cc` : `${t.color}40`;
        ctx.lineWidth = t.width ?? 40;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.endX, t.endY);
        ctx.stroke();
        ctx.strokeStyle = t.color;
        ctx.lineWidth = Math.max(3, (t.width ?? 40) * progress * 0.45);
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.endX, t.endY);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawPickup(ctx: CanvasRenderingContext2D, p: PickupOrb, time: number): void {
    const bob = Math.sin(time * 5 + p.x) * 3;
    ctx.save();

    // Vertical rarity loot beam for dropped gear/relics!
    if (p.kind === 'item' && p.rarity) {
      const col = RARITY_META[p.rarity].color;
      const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y - 84);
      g.addColorStop(0, `${col}cc`);
      g.addColorStop(1, `${col}00`);
      ctx.fillStyle = g;
      ctx.fillRect(p.x - 5, p.y - 84, 10, 84);
    }

    const color =
      p.kind === 'item' && p.rarity
        ? RARITY_META[p.rarity].color
        : p.kind === 'essence'
          ? '#c28aff'
          : p.kind === 'gold'
            ? '#ffd257'
            : p.kind === 'key'
              ? '#7fd3ff'
              : p.kind === 'potion'
                ? '#ff6464'
                : '#6cf5ed';

    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.translate(p.x, p.y + bob);
    if (p.kind === 'potion' || p.kind === 'gold') {
      ctx.beginPath();
      ctx.arc(0, 0, p.kind === 'gold' ? 5.5 : 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'key') {
      ctx.fillRect(-6, -2, 12, 4);
      ctx.beginPath();
      ctx.arc(-6, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(Math.PI / 4);
      const s = p.kind === 'item' || p.kind === 'essence' ? 8 : 5.5;
      ctx.fillRect(-s, -s, s * 2, s * 2);
    }
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number): void {
    const cfg = ENEMY_BASE_STATS[e.kind];
    const bob = Math.sin(time * 6 + e.patrolPhase) * 2;
    ctx.save();
    ctx.translate(e.x, e.y);

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.72, e.radius * 0.9, e.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elite modifier aura ring
    if (e.elite) {
      const em = ELITE_META[e.elite];
      ctx.strokeStyle = em.color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, bob, e.radius + 7 + Math.sin(time * 7) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (e.state === 'windup') {
      ctx.strokeStyle = 'rgba(255, 110, 110, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 7 + Math.sin(time * 24) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = e.hitFlashTimer > 0 ? '#ffffff' : cfg.color;
    if (e.kind === 'mimic') {
      ctx.beginPath();
      ctx.roundRect(-e.radius, -e.radius * 0.8 + bob, e.radius * 2, e.radius * 1.6, 5);
      ctx.fill();
      ctx.strokeStyle = cfg.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Jagged teeth
      ctx.fillStyle = '#fff';
      ctx.fillRect(-10, -2 + bob, 5, 5);
      ctx.fillRect(-2, -2 + bob, 5, 5);
      ctx.fillRect(6, -2 + bob, 5, 5);
    } else {
      ctx.beginPath();
      ctx.arc(0, bob, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cfg.accent;
      ctx.lineWidth = 2;
      ctx.stroke();

      const ex = Math.cos(e.facing) * (e.radius * 0.36);
      const ey = Math.sin(e.facing) * (e.radius * 0.36) + bob;
      const px = -Math.sin(e.facing) * 5;
      const py = Math.cos(e.facing) * 5;
      ctx.fillStyle = e.stunTimer > 0 ? '#ffd97a' : cfg.accent;
      ctx.beginPath();
      ctx.arc(ex + px, ey + py, 3, 0, Math.PI * 2);
      ctx.arc(ex - px, ey - py, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Status indicators (burn/frost/vulnerable)
    let badgeX = -10;
    if (hasStatus(e.effects, 'burn')) {
      ctx.fillStyle = '#ff8a42';
      ctx.font = '700 11px sans-serif';
      ctx.fillText('✦', badgeX, -e.radius - 17);
      badgeX += 11;
    }
    if (hasStatus(e.effects, 'frost')) {
      ctx.fillStyle = '#7ee6ff';
      ctx.font = '700 11px sans-serif';
      ctx.fillText('❄', badgeX, -e.radius - 17);
      badgeX += 11;
    }
    if (hasStatus(e.effects, 'vulnerable')) {
      ctx.fillStyle = '#ff70a6';
      ctx.font = '700 12px sans-serif';
      ctx.fillText('!', badgeX, -e.radius - 17);
    }

    if (e.elementStacks.length > 0) {
      ctx.font = '700 12px sans-serif';
      ctx.textAlign = 'center';
      const icons = e.elementStacks.map((el) => ELEMENT_META[el].glyph).join(' ');
      ctx.fillText(icons, 0, -e.radius - 26);
    }

    if (e.hp < e.maxHp || e.elite) {
      const bw = e.elite ? 42 : 34;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(-bw / 2, -e.radius - 13, bw, 5);
      ctx.fillStyle = e.elite ? ELITE_META[e.elite].color : '#e05050';
      ctx.fillRect(-bw / 2, -e.radius - 13, bw * Math.max(0, e.hp / e.maxHp), 5);
    }

    if (e.stunTimer > 0) {
      ctx.fillStyle = '#ffd97a';
      ctx.font = '700 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', Math.sin(time * 10) * 8, -e.radius - 20);
    }
    ctx.restore();
  }

  private drawBoss(ctx: CanvasRenderingContext2D, b: BossEntity, time: number): void {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.globalAlpha = b.visible ? 1 : 0.2;

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, b.radius * 0.78, b.radius * 1.08, b.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    if (b.enraged) {
      ctx.strokeStyle = b.kind === 'kiki' ? '#d58cff' : b.kind === 'vespera' ? '#7ff7f2' : '#ff7b4a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 12 + Math.sin(time * 8) * 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const baseFill =
      b.hitFlashTimer > 0
        ? '#ffffff'
        : b.kind === 'gnarlroot'
          ? '#3a2c22'
          : b.kind === 'vespera'
            ? '#22454c'
            : '#2c173d';
    const accent =
      b.kind === 'gnarlroot' ? '#89e86f' : b.kind === 'vespera' ? '#7df2f2' : '#d68fff';

    const count = b.kind === 'kiki' ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const a = time * (b.enraged ? 2.2 : 1.1) + (i / count) * Math.PI * 2;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (b.radius + 8), Math.sin(a) * (b.radius * 0.65), 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = baseFill;
    ctx.beginPath();
    ctx.arc(0, Math.sin(time * 3) * 3, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    if (b.kind === 'kiki' || b.kind === 'gnarlroot') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-18, -b.radius * 0.72);
      ctx.lineTo(-32, -b.radius - 16);
      ctx.moveTo(18, -b.radius * 0.72);
      ctx.lineTo(32, -b.radius - 16);
      ctx.stroke();
    }

    ctx.fillStyle = b.enraged ? '#ff5f5f' : accent;
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(-13, -6, 6, 0, Math.PI * 2);
    ctx.arc(13, -6, 6, 0, Math.PI * 2);
    ctx.fill();

    if (b.shielded) {
      ctx.strokeStyle = 'rgba(130, 240, 255, 0.7)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius + 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    p: PlayerState,
    prog: PlayerProgression,
    time: number
  ): void {
    const weapon = WEAPON_TIERS[Math.min(prog.weaponTier, WEAPON_TIERS.length - 1)];
    const stealthed = hasStatus(p.effects, 'stealth');
    ctx.save();
    ctx.translate(p.x, p.y);
    if (stealthed) ctx.globalAlpha = 0.45;

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 15, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Active Parry flash ring
    if (p.parryTimer > 0) {
      ctx.strokeStyle = '#ffd97a';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#ffd97a';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 25, p.angle - 1.1, p.angle + 1.1);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    if (p.ironWardTimer > 0) {
      ctx.strokeStyle = '#58e296';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#58e296';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 28 + Math.sin(time * 12) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    if (p.flareTimer > 0) {
      const progress = 1 - p.flareTimer / 0.6;
      ctx.strokeStyle = `rgba(255, 224, 128, ${1 - progress})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 30 + progress * 220, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (p.attackSwingTimer > 0) {
      const t = p.attackSwingTimer / 0.16;
      const isFinisher = p.comboStep === 2;
      ctx.save();
      ctx.rotate(p.attackSwingAngle);
      ctx.strokeStyle = isFinisher ? '#ffd257' : weapon.color;
      ctx.globalAlpha = t * 0.92;
      ctx.lineWidth = (isFinisher ? 14 : 10) * t + 3;
      ctx.lineCap = 'round';
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = isFinisher ? 18 : 12;
      ctx.beginPath();
      ctx.arc(0, 0, weapon.range * (isFinisher ? 1.0 : 0.85), -weapon.arc * 0.45, weapon.arc * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    if (p.dashTimer > 0) {
      ctx.fillStyle = 'rgba(110, 240, 236, 0.35)';
      ctx.beginPath();
      ctx.arc(-p.dashDirX * 16, -p.dashDirY * 16, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    const bob = Math.sin(p.walkCycle * 10) * 1.8;

    const hero = HERO_CLASSES[prog.heroClass ?? 'fighter'];
    ctx.fillStyle = p.hitFlashTimer > 0 ? '#ff9999' : hero.cloakColor;
    ctx.beginPath();
    ctx.arc(0, bob, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hasStatus(p.effects, 'might') ? '#ff9d47' : hero.trimColor;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = '#3a2b20';
    ctx.beginPath();
    ctx.arc(0, -4 + bob, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0cfb0';
    const fx = Math.cos(p.angle) * 4;
    const fy = Math.sin(p.angle) * 4 - 4 + bob;
    ctx.beginPath();
    ctx.arc(fx, fy, 5, 0, Math.PI * 2);
    ctx.fill();

    const lx = Math.cos(p.angle + 0.55) * 17;
    const ly = Math.sin(p.angle + 0.55) * 17 + bob;
    ctx.fillStyle = p.lanternOil > 20 ? '#ffd97a' : '#ff7b4a';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile): void {
    ctx.save();
    ctx.fillStyle = proj.color;
    ctx.shadowColor = proj.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderLightingMask(
    scene: RenderScene,
    viewW: number,
    viewH: number,
    ox: number,
    oy: number
  ): void {
    const lctx = this.lightCtx;
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const sx = lw / Math.max(1, viewW);
    const sy = lh / Math.max(1, viewH);

    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = scene.level.fogTint;
    lctx.globalAlpha = scene.level.fogOpacity;
    lctx.fillRect(0, 0, lw, lh);

    lctx.globalCompositeOperation = 'destination-out';
    lctx.globalAlpha = 1;

    const punch = (wx: number, wy: number, radius: number, strength = 1) => {
      const px = (wx + ox) * sx;
      const py = (wy + oy) * sy;
      const pr = radius * sx;
      if (px + pr < 0 || px - pr > lw || py + pr < 0 || py - pr > lh) return;
      const g = lctx.createRadialGradient(px, py, pr * 0.12, px, py, pr);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(px, py, pr, 0, Math.PI * 2);
      lctx.fill();
    };

    const oilFactor = 0.52 + 0.48 * Math.min(1, Math.max(0, scene.player.lanternOil / 100));
    const flareBoost = scene.player.flareTimer > 0 ? 220 : 0;
    const flicker = Math.sin(scene.time * 7) * 8;
    punch(scene.player.x, scene.player.y, scene.lanternRadius * oilFactor + flareBoost + flicker, 1);

    for (const it of scene.level.interactables) {
      if (it.kind === 'campfire') punch(it.x, it.y, 250 + Math.sin(scene.time * 9) * 10, 0.98);
      if (it.kind === 'merchant' || it.kind === 'npc') punch(it.x, it.y, 175, 0.92);
      if (it.kind === 'hero_shrine' || it.kind === 'dungeon_portal' || it.kind === 'exit_portal') punch(it.x, it.y, 210, 0.95);
      if (it.kind === 'herb' && !it.opened) punch(it.x, it.y, 110, 0.8);
      if (it.kind === 'monolith') punch(it.x, it.y, 145, 0.85);
      if (it.kind === 'chest' && !it.opened) punch(it.x, it.y, 125, 0.7);
      if (it.kind === 'arena_lantern' && it.active) punch(it.x, it.y, 230, 0.95);
    }

    if (scene.level.puzzle.runeNodes) {
      for (const r of scene.level.puzzle.runeNodes) {
        punch(r.x, r.y, r.lit ? 190 : 95, r.lit ? 0.95 : 0.6);
      }
    }
    if (scene.level.puzzle.mirrors) {
      punch(350, 1300, 160, 0.9);
      for (const m of scene.level.puzzle.mirrors) {
        punch(m.x, m.y, m.hitByBeam ? 170 : 100, m.hitByBeam ? 0.9 : 0.55);
      }
    }
    if (scene.level.puzzle.plates) {
      for (const pl of scene.level.puzzle.plates) {
        punch(pl.x, pl.y, pl.pressed ? 175 : 115, 0.82);
      }
    }
    if (scene.boss && !scene.boss.defeated && scene.boss.visible) {
      punch(scene.boss.x, scene.boss.y, 210, 0.9);
    }
    for (const proj of scene.projectiles) punch(proj.x, proj.y, 68, 0.65);
    for (const p of scene.pickups) {
      if (p.kind === 'item') punch(p.x, p.y, 90, 0.8);
    }

    this.ctx.drawImage(this.lightCanvas, 0, 0, viewW, viewH);
  }

  private drawRainOverlay(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    time: number,
    levelIdx: number
  ): void {
    const count = levelIdx === 1 ? 58 : 42;
    ctx.save();
    ctx.strokeStyle =
      levelIdx === 2
        ? 'rgba(195, 165, 255, 0.16)'
        : 'rgba(165, 215, 220, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const seed = i * 97.31;
      const x = ((seed * 13 + time * 140) % (viewW + 120)) - 60;
      const y = ((seed * 29 + time * 520) % (viewH + 100)) - 50;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 19);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawMistOverlay(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    time: number,
    levelIdx: number
  ): void {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const mx = ((time * (14 + i * 7) + i * 380) % (viewW + 480)) - 240;
      const my = viewH * (0.2 + i * 0.28) + Math.sin(time * 0.4 + i) * 35;
      const g = ctx.createRadialGradient(mx, my, 20, mx, my, 240 + i * 50);
      const tint =
        levelIdx === 2
          ? '150, 100, 210'
          : levelIdx === 1
            ? '90, 185, 185'
            : '115, 155, 130';
      g.addColorStop(0, `rgba(${tint}, 0.055)`);
      g.addColorStop(1, `rgba(${tint}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx, my, 240 + i * 50, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawMinimap(
    ctx: CanvasRenderingContext2D,
    scene: RenderScene,
    viewW: number,
    viewH: number
  ): void {
    const mw = 128;
    const mh = Math.round((scene.level.height / scene.level.width) * mw);
    const mx = viewW - mw - 18;
    const my = viewH - mh - 18;
    const sx = mw / scene.level.width;
    const sy = mh / scene.level.height;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 12, 10, 0.78)';
    ctx.strokeStyle = 'rgba(242, 184, 87, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = scene.level.gateOpen ? '#4cc283' : '#e05b5b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx + 6, my + scene.level.gateY * sy);
    ctx.lineTo(mx + mw - 6, my + scene.level.gateY * sy);
    ctx.stroke();

    ctx.fillStyle = '#ff9d3b';
    ctx.beginPath();
    ctx.arc(mx + scene.level.campfirePos.x * sx, my + scene.level.campfirePos.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#6cf5ed';
    ctx.beginPath();
    ctx.arc(mx + scene.level.merchantPos.x * sx, my + scene.level.merchantPos.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();

    if (scene.level.puzzle.runeNodes) {
      for (const n of scene.level.puzzle.runeNodes) {
        ctx.fillStyle = n.lit ? '#7ee6e8' : '#78857d';
        ctx.fillRect(mx + n.x * sx - 2.5, my + n.y * sy - 2.5, 5, 5);
      }
    }
    if (scene.level.puzzle.mirrors) {
      for (const m of scene.level.puzzle.mirrors) {
        ctx.fillStyle = m.hitByBeam ? '#ffd97a' : '#78857d';
        ctx.fillRect(mx + m.x * sx - 2.5, my + m.y * sy - 2.5, 5, 5);
      }
    }
    if (scene.level.puzzle.plates) {
      for (const p of scene.level.puzzle.plates) {
        ctx.fillStyle = p.pressed ? '#d68fff' : '#78857d';
        ctx.fillRect(mx + p.x * sx - 2.5, my + p.y * sy - 2.5, 5, 5);
      }
    }

    for (const it of scene.level.interactables) {
      if (it.kind === 'chest' && !it.opened) {
        ctx.fillStyle =
          it.chestVariant === 'cursed'
            ? '#c77dff'
            : it.chestVariant === 'locked'
              ? '#7fd3ff'
              : '#f2c161';
        ctx.fillRect(mx + it.x * sx - 2, my + it.y * sy - 2, 4, 4);
      }
    }

    if (scene.boss && !scene.boss.defeated) {
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath();
      ctx.arc(mx + scene.boss.x * sx, my + scene.boss.y * sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + scene.player.x * sx, my + scene.player.y * sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
