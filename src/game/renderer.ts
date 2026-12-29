import { NPCS } from './npcs';
import { RARITY_META, RUNE_META } from './config';
import {
  drawBossEntity,
  drawCompanionEntity,
  drawHeroCharacter,
  drawMonsterEntity,
  drawNpcRoofOverhead,
  drawNpcWithBuilding,
  drawTreeCanopyOverhead,
  drawTreeTrunk,
} from './render/entities';
import { createBiomeTextures, type BiomeTextures } from './render/textures';
import {
  drawGodRays,
  drawGroundDecals,
  drawProjectedTreeShadows,
  drawRainRipples,
  drawShockwaves,
} from './render/vfx';
import type {
  BossEntity,
  CompanionEntity,
  EnemyEntity,
  FloatingText,
  GroundDecal,
  Interactable,
  LevelDefinition,
  Particle,
  PickupOrb,
  PlayerProgression,
  PlayerState,
  Projectile,
  QuestState,
  ShockwaveRing,
  TelegraphZone,
} from './types';

export interface RenderScene {
  level: LevelDefinition;
  player: PlayerState;
  companions: CompanionEntity[];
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
  decals: GroundDecal[];
  shockwaves: ShockwaveRing[];
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  time: number;
  lightningFlash: number;
  bloodMoonActive?: boolean;
  weatherEnabled: boolean;
  showMinimap: boolean;
}

export class GameRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private bloomCanvas: HTMLCanvasElement;
  private bloomCtx: CanvasRenderingContext2D;
  private cachedKey = '';
  private textures: BiomeTextures | null = null;
  private grainPattern: CanvasPattern | null = null;

  constructor(private canvas: HTMLCanvasElement, private ctx: CanvasRenderingContext2D) {
    this.lightCanvas = document.createElement('canvas');
    const lctx = this.lightCanvas.getContext('2d');
    if (!lctx) throw new Error('Unable to create lighting canvas');
    this.lightCtx = lctx;

    this.bloomCanvas = document.createElement('canvas');
    const bctx = this.bloomCanvas.getContext('2d');
    if (!bctx) throw new Error('Unable to create bloom canvas');
    this.bloomCtx = bctx;
  }

  resize(width: number, height: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.lightCanvas.width = Math.max(1, Math.floor(width * 0.5));
    this.lightCanvas.height = Math.max(1, Math.floor(height * 0.5));
    // Quarter-res bloom buffer for silky additive glow at 60 FPS
    this.bloomCanvas.width = Math.max(1, Math.floor(width * 0.25));
    this.bloomCanvas.height = Math.max(1, Math.floor(height * 0.25));
  }

  private ensureTextures(level: LevelDefinition): BiomeTextures {
    const key = `${level.index}-${Boolean(level.isHub)}-${Boolean(level.isDungeon)}-${level.width}`;
    if (!this.textures || this.cachedKey !== key) {
      this.cachedKey = key;
      this.textures = createBiomeTextures(
        this.ctx,
        level.index,
        Boolean(level.isHub),
        Boolean(level.isDungeon),
        level.width,
        level.height
      );
      this.grainPattern = this.ctx.createPattern(this.textures.grainCanvas, 'repeat');
    }
    return this.textures;
  }

  render(scene: RenderScene, viewW: number, viewH: number): void {
    const { ctx } = this;
    const { level, camX, camY, shakeX, shakeY, time } = scene;
    const ox = -camX + viewW / 2 + shakeX;
    const oy = -camY + viewH / 2 + shakeY;
    const tex = this.ensureTextures(level);

    ctx.fillStyle = '#050807';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(ox, oy);

    // 1. Textured ground & dirt/cobble paths
    this.drawGround(ctx, level, tex, time);
    this.drawHazards(ctx, level, time);
    this.drawBossArenaFloor(ctx, level, time);
    this.drawGate(ctx, level, time);
    this.drawPuzzleFloorLayer(ctx, level, time);

    // 2. Ground decals (footprints, scorch, frost cracks, blood, slash scars)
    drawGroundDecals(ctx, scene.decals);

    // 3. Dynamic projected shadows cast away from Nathaniel's lantern
    drawProjectedTreeShadows(ctx, level.trees, scene.player.x, scene.player.y, camX, camY, viewW, viewH);

    // 4. Telegraphs & shockwaves
    this.drawTelegraphs(ctx, scene.telegraphs);
    drawShockwaves(ctx, scene.shockwaves);

    // 5. Loot & currency orbs
    for (const p of scene.pickups) this.drawPickup(ctx, p, time);

    // 6. Y-sorted entities, buildings, NPCs, hero, monsters, trees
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
        queue.push({ y: m.y, draw: () => this.drawMirrorPillar(ctx, m) });
      }
    }
    for (const e of scene.enemies) {
      queue.push({ y: e.y, draw: () => drawMonsterEntity(ctx, e, time) });
    }
    if (scene.boss && !scene.boss.defeated) {
      const b = scene.boss;
      queue.push({ y: b.y, draw: () => drawBossEntity(ctx, b, time) });
    }
    for (const c of scene.companions) {
      queue.push({ y: c.y, draw: () => drawCompanionEntity(ctx, c, time) });
    }
    queue.push({
      y: scene.player.y,
      draw: () => drawHeroCharacter(ctx, scene.player, scene.progression, time),
    });

    const visibleTrees = level.trees.filter(
      (t) =>
        t.x + t.canopyRadius + 30 >= camX - viewW * 0.65 &&
        t.x - t.canopyRadius - 30 <= camX + viewW * 0.65 &&
        t.y + t.canopyRadius + 30 >= camY - viewH * 0.65 &&
        t.y - t.canopyRadius - 30 <= camY + viewH * 0.65
    );
    for (const t of visibleTrees) {
      queue.push({ y: t.y + 8, draw: () => drawTreeTrunk(ctx, t) });
    }

    queue.sort((a, b) => a.y - b.y);
    for (const item of queue) item.draw();

    // 7. OVERHEAD LAYER: building roofs & tree canopies with proximity fade!
    for (const it of level.interactables) {
      if (it.kind === 'npc' && it.npcId) {
        drawNpcRoofOverhead(ctx, it.npcId, it.x, it.y, scene.player.x, scene.player.y);
      }
    }
    for (const t of visibleTrees) {
      drawTreeCanopyOverhead(ctx, t, time, scene.player.x, scene.player.y);
    }

    if (level.puzzle.type === 'mirror_beams') {
      this.drawMirrorBeams(ctx, level, time);
    }

    // 8. Projectiles & glowing particles
    for (const proj of scene.projectiles) this.drawProjectile(ctx, proj);
    for (const pt of scene.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.alpha * (pt.life / pt.maxLife));
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if ((level.puzzle.resetFlash ?? 0) > 0) {
      ctx.fillStyle = `rgba(220, 50, 50, ${(level.puzzle.resetFlash ?? 0) * 0.28})`;
      ctx.fillRect(0, 0, level.width, level.height);
    }
    ctx.restore();

    // 9. Atmospheric fog mask
    this.renderLightingMask(scene, viewW, viewH, ox, oy);

    // 10. TRUE ADDITIVE RADIANT BLOOM PASS
    this.renderBloomPass(scene, viewW, viewH, ox, oy);

    // 11. Weather: rain, water ripples, god-rays, drifting mist, Blood Moon eclipse, lightning, film grain
    if (scene.weatherEnabled) {
      this.drawRainOverlay(ctx, viewW, viewH, time, level.index);
      drawRainRipples(ctx, viewW, viewH, time);
    }
    drawGodRays(ctx, viewW, viewH, time, level.index);
    this.drawMistOverlay(ctx, viewW, viewH, time, level.index);

    if (scene.bloodMoonActive) {
      ctx.save();
      ctx.fillStyle = 'rgba(138, 18, 34, 0.17)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    if (scene.lightningFlash > 0) {
      ctx.fillStyle = `rgba(215, 235, 255, ${scene.lightningFlash * 0.14})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (this.grainPattern) {
      ctx.save();
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 12. CRISP UN-FOGGED WORLD UI (names, comic/JRPG speech bubbles, !/?, damage popups)
    ctx.save();
    ctx.translate(ox, oy);
    this.drawCrispWorldUI(ctx, scene, time);
    this.drawFloatingTexts(ctx, scene.floatingTexts);
    ctx.restore();

    if (scene.showMinimap) {
      this.drawMinimap(ctx, scene, viewW, viewH);
    }
  }

  private drawGround(ctx: CanvasRenderingContext2D, level: LevelDefinition, tex: BiomeTextures, time: number): void {
    ctx.fillStyle = tex.groundPattern ?? level.groundColor;
    ctx.fillRect(0, 0, level.width, level.height);

    // Organic stone/dirt road connecting key landmarks
    if (!level.isDungeon) {
      ctx.save();
      ctx.strokeStyle =
        level.index === 2
          ? 'rgba(72, 62, 92, 0.52)'
          : level.index === 1
            ? 'rgba(48, 68, 66, 0.52)'
            : 'rgba(84, 68, 48, 0.48)';
      ctx.lineWidth = level.isHub ? 68 : 78;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (level.isHub) {
        const cx = level.campfirePos.x;
        const cy = level.campfirePos.y;
        // Soft central clearing & cobblestone hearth plaza for Desa Kiki
        const plazaGrad = ctx.createRadialGradient(cx, cy + 15, 60, cx, cy + 15, 380);
        plazaGrad.addColorStop(0, 'rgba(96, 82, 60, 0.58)');
        plazaGrad.addColorStop(0.66, 'rgba(72, 62, 46, 0.34)');
        plazaGrad.addColorStop(1, 'rgba(72, 62, 46, 0)');
        ctx.fillStyle = plazaGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 15, 380, 260, 0, 0, Math.PI * 2);
        ctx.fill();

        // Main north road to Village Gate + east-west district roads
        ctx.lineWidth = 68;
        ctx.strokeStyle = 'rgba(78, 65, 48, 0.36)';
        ctx.beginPath();
        ctx.moveTo(cx, level.gateY - 20);
        ctx.lineTo(cx, cy + 220);
        ctx.moveTo(cx - 430, cy - 40);
        ctx.lineTo(cx + 430, cy - 40);
        ctx.moveTo(cx - 430, cy + 215);
        ctx.lineTo(cx + 430, cy + 215);
        ctx.moveTo(cx - 430, cy - 235);
        ctx.lineTo(cx + 430, cy - 235);
        ctx.stroke();

        // Stepping stone ring around campfire
        ctx.fillStyle = 'rgba(122, 120, 108, 0.44)';
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(cx + Math.cos(a) * 68, cy + Math.sin(a) * 52, 13, 8.5, a, 0, Math.PI * 2);
          ctx.fill();
        }
        // Cobblestones leading north to Hero Shrine & Village Gate
        for (let sy = cy - 72; sy >= level.gateY + 40; sy -= 28) {
          ctx.beginPath();
          ctx.ellipse(cx, sy, 17, 8.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Two-pass soft forest trail: wider dusty border + worn inner track
        const drawTrail = (w: number, alpha: number) => {
          ctx.lineWidth = w;
          ctx.strokeStyle =
            level.index === 2
              ? `rgba(72, 62, 92, ${alpha})`
              : level.index === 1
                ? `rgba(48, 68, 66, ${alpha})`
                : `rgba(84, 68, 48, ${alpha})`;
          ctx.beginPath();
          ctx.moveTo(level.spawn.x, level.height + 20);
          ctx.lineTo(level.spawn.x, level.spawn.y);
          ctx.lineTo(level.gatePos.x, level.bossArenaCenter.y + 60);
          ctx.stroke();
        };
        drawTrail(84, 0.24);
        drawTrail(50, 0.34);

        ctx.lineWidth = 42;
        ctx.strokeStyle =
          level.index === 2
            ? 'rgba(72, 62, 92, 0.26)'
            : level.index === 1
              ? 'rgba(48, 68, 66, 0.26)'
              : 'rgba(84, 68, 48, 0.28)';
        ctx.beginPath();
        ctx.moveTo(level.spawn.x, level.spawn.y - 30);
        ctx.lineTo(level.campfirePos.x, level.campfirePos.y);
        ctx.moveTo(level.spawn.x, level.spawn.y - 30);
        ctx.lineTo(level.merchantPos.x, level.merchantPos.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Swaying live grass tufts
    for (const g of tex.grassTufts) {
      const sway = Math.sin(time * 2.1 + g.phase) * 3.5;
      ctx.strokeStyle = g.color;
      ctx.lineWidth = 1.45;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.quadraticCurveTo(g.x - 2, g.y - g.h * 0.5, g.x + sway - 3.5, g.y - g.h);
      ctx.moveTo(g.x + 3, g.y);
      ctx.quadraticCurveTo(g.x + 4, g.y - g.h * 0.45, g.x + 3.5 + sway * 1.1, g.y - g.h * 0.85);
      ctx.stroke();
    }

    // Gently drifting autumn leaves / forest spores for living atmosphere
    for (const lf of tex.ambientLeaves) {
      const lx = (lf.x + time * lf.vx) % level.width;
      const ly = (lf.y + time * lf.vy + Math.sin(time * 1.4 + lf.rot) * 18) % level.height;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(lf.rot + time * 0.9);
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    for (const ft of texts) {
      const t = ft.life / ft.maxLife;
      const pop = t > 0.78 ? 1 + (1 - (1 - t) / 0.22) * 0.45 : 1;
      const scale = (ft.scale ?? 1) * pop;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, t * 1.4));
      const size = Math.round((ft.isBanner ? 20 : ft.isCrit ? 18 : 14) * scale);
      ctx.font = `${ft.isCrit || ft.isBanner ? '800' : '700'} ${size}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = ft.isBanner ? 4.5 : 3.2;
      ctx.strokeStyle = 'rgba(0,0,0,0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private renderBloomPass(
    scene: RenderScene,
    viewW: number,
    viewH: number,
    ox: number,
    oy: number
  ): void {
    const bctx = this.bloomCtx;
    const bw = this.bloomCanvas.width;
    const bh = this.bloomCanvas.height;
    const sx = bw / Math.max(1, viewW);
    const sy = bh / Math.max(1, viewH);

    bctx.globalCompositeOperation = 'source-over';
    bctx.clearRect(0, 0, bw, bh);
    bctx.globalCompositeOperation = 'lighter';

    const glow = (wx: number, wy: number, r: number, color: string, alpha: number) => {
      const px = (wx + ox) * sx;
      const py = (wy + oy) * sy;
      const pr = r * sx;
      if (px + pr < 0 || px - pr > bw || py + pr < 0 || py - pr > bh) return;
      const g = bctx.createRadialGradient(px, py, 0, px, py, pr);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.globalAlpha = alpha;
      bctx.fillStyle = g;
      bctx.beginPath();
      bctx.arc(px, py, pr, 0, Math.PI * 2);
      bctx.fill();
    };

    const oilFactor = 0.45 + 0.55 * Math.min(1, scene.player.lanternOil / 100);
    glow(scene.player.x, scene.player.y, 170 * oilFactor + (scene.player.flareTimer > 0 ? 190 : 0), scene.player.lanternOil > 20 ? '#ffbc54' : '#ff6b35', 0.28);

    for (const it of scene.level.interactables) {
      if (it.kind === 'campfire') glow(it.x, it.y, 180 + Math.sin(scene.time * 10) * 14, '#ff8e30', 0.42);
      else if (it.kind === 'dungeon_portal' || it.kind === 'exit_portal' || it.kind === 'return_village') {
        glow(it.x, it.y, 140, it.kind === 'return_village' ? '#ffcf6b' : it.kind === 'exit_portal' ? '#5ef59b' : '#b87dff', 0.36);
      } else if (it.kind === 'village_gate') glow(it.x, it.y, 180, '#ffd98a', 0.32);
      else if (it.kind === 'lore_tablet') glow(it.x, it.y - 12, 95, '#7ee6ff', 0.28);
      else if (it.kind === 'hero_shrine') glow(it.x, it.y, 130, '#6ce6ff', 0.26);
      else if (it.kind === 'npc' && it.npcId === 'eryna') glow(it.x, it.y - 30, 120, '#ff7d2e', 0.34);
      else if (it.kind === 'npc' && it.npcId === 'kaelen') glow(it.x + 15, it.y - 6, 90, '#6cf5ed', 0.28);
      else if (it.kind === 'chest' && !it.opened && it.chestVariant === 'cursed') glow(it.x, it.y, 100, '#c77dff', 0.3);
      else if (it.kind === 'herb' && !it.opened) glow(it.x, it.y, 70, '#c485ff', 0.28);
    }

    for (const proj of scene.projectiles) glow(proj.x, proj.y, proj.radius * 4.5, proj.color, 0.44);
    for (const p of scene.pickups) {
      if (p.kind === 'item' && p.rarity) glow(p.x, p.y - 20, 115, RARITY_META[p.rarity].color, 0.45);
    }
    for (const sw of scene.shockwaves) {
      const a = Math.max(0, (sw.life / sw.maxLife) * 0.35);
      glow(sw.x, sw.y, sw.maxRadius * 0.85, sw.color, a);
    }
    if (scene.boss && !scene.boss.defeated && scene.boss.visible) {
      glow(scene.boss.x, scene.boss.y, 135, scene.boss.kind === 'kiki' ? '#c87dff' : scene.boss.kind === 'vespera' ? '#5ef5f5' : '#85eb6c', 0.22);
    }

    this.ctx.save();
    this.ctx.globalCompositeOperation = 'lighter';
    this.ctx.globalAlpha = 0.58;
    this.ctx.drawImage(this.bloomCanvas, 0, 0, viewW, viewH);
    this.ctx.restore();
  }

  private drawHazards(ctx: CanvasRenderingContext2D, level: LevelDefinition, time: number): void {
    for (const h of level.hazards) {
      ctx.save();
      if (h.kind === 'poison') {
        ctx.fillStyle = 'rgba(42, 118, 70, 0.56)';
        ctx.beginPath();
        ctx.roundRect(h.x, h.y, h.w, h.h, 36);
        ctx.fill();
        ctx.strokeStyle = 'rgba(130, 240, 145, 0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const bx = h.x + 35 + ((i * 73) % Math.max(40, h.w - 70));
          const by = h.y + 30 + ((i * 47) % Math.max(40, h.h - 60));
          const br = 4 + Math.sin(time * 2.5 + i * 1.9) * 3;
          ctx.fillStyle = 'rgba(165, 255, 175, 0.48)';
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1.5, br), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (h.kind === 'water') {
        ctx.fillStyle = 'rgba(26, 86, 108, 0.58)';
        ctx.beginPath();
        ctx.roundRect(h.x, h.y, h.w, h.h, 30);
        ctx.fill();
      } else {
        ctx.strokeStyle = `rgba(176, 110, 255, ${0.42 + Math.sin(time * 2) * 0.15})`;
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
    if (level.isHub) return;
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
    ctx.restore();
  }

  private drawGate(ctx: CanvasRenderingContext2D, level: LevelDefinition, time: number): void {
    if (level.isHub || level.isDungeon) return;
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
      ctx.fillStyle = level.index === 2 ? 'rgba(92, 42, 130, 0.7)' : 'rgba(62, 42, 28, 0.92)';
      ctx.fillRect(x - half, y - 16, level.gateWidth, 32);
      ctx.strokeStyle = level.index === 2 ? '#c78cff' : level.index === 1 ? '#5ad2d4' : '#e89b4f';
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
      }
    } else {
      const g = ctx.createLinearGradient(x - half, y, x + half, y);
      g.addColorStop(0, 'rgba(242, 184, 87, 0)');
      g.addColorStop(0.5, `rgba(242, 184, 87, ${0.24 + Math.sin(time * 3) * 0.08})`);
      g.addColorStop(1, 'rgba(242, 184, 87, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - half, y - 18, level.gateWidth, 36);
    }
    ctx.restore();
  }

  private drawPuzzleFloorLayer(ctx: CanvasRenderingContext2D, level: LevelDefinition, _time: number): void {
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
        ctx.fillText(meta.glyph, p.x, p.y);
        ctx.restore();
      }
    }
  }

  private drawRuneLantern(ctx: CanvasRenderingContext2D, node: { x: number; y: number; symbol: 'moon' | 'root' | 'fire'; lit: boolean }, time: number): void {
    const meta = RUNE_META[node.symbol];
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(node.x, node.y + 16, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#333b37';
    ctx.fillRect(node.x - 14, node.y - 10, 28, 26);
    ctx.fillStyle = node.lit ? meta.color : '#222b28';
    ctx.beginPath();
    ctx.arc(node.x, node.y - 16, 13 + (node.lit ? Math.sin(time * 5) * 1 : 0), 0, Math.PI * 2);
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
    ctx.beginPath();
    ctx.arc(x, y - 4, 10 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawMirrorPillar(ctx: CanvasRenderingContext2D, m: { x: number; y: number; angleIndex: number; hitByBeam: boolean }): void {
    const angles = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
    ctx.save();
    ctx.fillStyle = '#384748';
    ctx.beginPath();
    ctx.arc(m.x, m.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = m.hitByBeam ? '#8df9f2' : '#657a7c';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.translate(m.x, m.y);
    ctx.rotate(angles[m.angleIndex] ?? 0);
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
    if (!mirrors.length) return;
    const dirs = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255, 226, 130, ${0.85 + Math.sin(time * 8) * 0.12})`;
    ctx.lineWidth = 7;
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
        if (next) { endX = next.x; endY = next.y; }
        else if (level.puzzle.beamTarget) { endX = level.puzzle.beamTarget.x; endY = level.puzzle.beamTarget.y; }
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
        ctx.arc(it.x + Math.cos(a) * 19, it.y + Math.sin(a) * 14, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5c3c24';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(it.x - 14, it.y + 6);
      ctx.lineTo(it.x + 14, it.y - 4);
      ctx.moveTo(it.x - 12, it.y - 5);
      ctx.lineTo(it.x + 13, it.y + 6);
      ctx.stroke();
      const grad = ctx.createRadialGradient(it.x, it.y - 7, 2, it.x, it.y - 7, 25 + flicker * 0.7);
      grad.addColorStop(0, '#fff7cc');
      grad.addColorStop(0.45, '#ff9d3b');
      grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(it.x, it.y - 7, 25 + flicker * 0.7, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 'npc' && it.npcId) {
      drawNpcWithBuilding(ctx, it.npcId, it.x, it.y, time, quests);
    } else if (it.kind === 'hero_shrine') {
      // Carved stone archway Hero Shrine
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(it.x, it.y + 16, 48, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#333d42';
      ctx.fillRect(it.x - 36, it.y - 52, 16, 62);
      ctx.fillRect(it.x + 20, it.y - 52, 16, 62);
      ctx.fillStyle = '#47565c';
      ctx.beginPath();
      ctx.roundRect(it.x - 42, it.y - 62, 84, 16, 4);
      ctx.fill();
      ctx.strokeStyle = `rgba(126, 230, 232, ${0.7 + Math.sin(time * 3) * 0.2})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(it.x, it.y - 16, 20, 0, Math.PI * 2);
      ctx.stroke();
    } else if (it.kind === 'village_gate') {
      // Grand timber gate opening north to Kiki Forest
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(it.x, it.y + 12, 84, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#47301e';
      ctx.fillRect(it.x - 74, it.y - 72, 18, 86);
      ctx.fillRect(it.x + 56, it.y - 72, 18, 86);
      ctx.fillStyle = '#5d3e26';
      ctx.beginPath();
      ctx.roundRect(it.x - 84, it.y - 84, 168, 22, 5);
      ctx.fill();
      // Hanging warm lanterns
      for (const sx of [-52, 52]) {
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath();
        ctx.arc(it.x + sx, it.y - 54 + Math.sin(time * 3 + sx) * 1.5, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (it.kind === 'quest_board') {
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(it.x, it.y + 14, 30, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a3320';
      ctx.fillRect(it.x - 24, it.y - 42, 6, 56);
      ctx.fillRect(it.x + 18, it.y - 42, 6, 56);
      ctx.fillStyle = '#5c4028';
      ctx.beginPath();
      ctx.roundRect(it.x - 26, it.y - 44, 52, 32, 4);
      ctx.fill();
      // Pinned parchment notices
      ctx.fillStyle = '#efe0be';
      ctx.fillRect(it.x - 18, it.y - 38, 12, 14);
      ctx.fillRect(it.x - 2, it.y - 36, 11, 13);
      ctx.fillRect(it.x + 11, it.y - 39, 9, 12);
    } else if (it.kind === 'training_dummy') {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(it.x, it.y + 14, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#593d26';
      ctx.fillRect(it.x - 3, it.y - 26, 6, 40);
      ctx.fillRect(it.x - 18, it.y - 18, 36, 5);
      // Straw torso + head
      ctx.fillStyle = '#b9965b';
      ctx.beginPath();
      ctx.roundRect(it.x - 11, it.y - 24, 22, 24, 7);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(it.x, it.y - 32, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6f4e2a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (it.kind === 'lore_tablet') {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(it.x, it.y + 12, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d3b42';
      ctx.beginPath();
      ctx.roundRect(it.x - 14, it.y - 34, 28, 42, 6);
      ctx.fill();
      ctx.strokeStyle = '#7ee6ff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#7ee6ff';
      ctx.fillRect(it.x - 7, it.y - 24, 14, 2.5);
      ctx.fillRect(it.x - 7, it.y - 17, 10, 2.5);
      ctx.fillRect(it.x - 7, it.y - 10, 12, 2.5);
    } else if (it.kind === 'dungeon_portal' || it.kind === 'exit_portal' || it.kind === 'return_village') {
      const col = it.kind === 'return_village' ? '#ffd257' : it.kind === 'exit_portal' ? '#6ef5a4' : '#b57dff';
      ctx.strokeStyle = '#352e42';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(it.x, it.y, 32, 0, Math.PI * 2);
      ctx.stroke();
      const g = ctx.createRadialGradient(it.x, it.y, 4, it.x, it.y, 34 + Math.sin(time * 5) * 4);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.42, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(it.x, it.y, 34 + Math.sin(time * 5) * 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 'herb' && !it.opened) {
      ctx.fillStyle = '#2d4d32';
      ctx.beginPath();
      ctx.ellipse(it.x, it.y + 4, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d49eff';
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + time * 0.6;
        ctx.beginPath();
        ctx.arc(it.x + Math.cos(a) * 5, it.y - 2 + Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(it.x, it.y - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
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
      const bodyColor = it.opened ? '#2d261e' : variant === 'cursed' ? '#3b2048' : variant === 'locked' ? '#3c454e' : '#6c4928';
      const trimColor = it.opened ? '#57524b' : variant === 'cursed' ? '#c77dff' : variant === 'locked' ? '#7fd3ff' : '#f2c161';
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
    } else if (it.kind === 'arena_lantern') {
      ctx.fillStyle = '#2d3a3c';
      ctx.fillRect(it.x - 10, it.y - 8, 20, 22);
      ctx.fillStyle = it.active ? '#ffd97a' : '#2a3436';
      ctx.beginPath();
      ctx.arc(it.x, it.y - 12, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd97a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTelegraphs(ctx: CanvasRenderingContext2D, telegraphs: TelegraphZone[]): void {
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
      }
      ctx.restore();
    }
  }

  private drawPickup(ctx: CanvasRenderingContext2D, p: PickupOrb, time: number): void {
    const bob = Math.sin(time * 5 + p.x) * 3;
    ctx.save();
    if (p.kind === 'item' && p.rarity) {
      const col = RARITY_META[p.rarity].color;
      const g = ctx.createLinearGradient(p.x, p.y, p.x, p.y - 96);
      g.addColorStop(0, `${col}dd`);
      g.addColorStop(1, `${col}00`);
      ctx.fillStyle = g;
      ctx.fillRect(p.x - 6, p.y - 96, 12, 96);
    }
    const color =
      p.kind === 'item' && p.rarity
        ? RARITY_META[p.rarity].color
        : p.kind === 'essence' ? '#c28aff' : p.kind === 'gold' ? '#ffd257' : p.kind === 'key' ? '#7fd3ff' : '#6cf5ed';
    ctx.fillStyle = color;
    ctx.translate(p.x, p.y + bob);
    if (p.kind === 'gold') {
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(Math.PI / 4);
      const s = p.kind === 'item' ? 8 : 5.5;
      ctx.fillRect(-s, -s, s * 2, s * 2);
    }
    ctx.restore();
  }

  private drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile): void {
    ctx.save();
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderLightingMask(scene: RenderScene, viewW: number, viewH: number, ox: number, oy: number): void {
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
    punch(scene.player.x, scene.player.y, scene.lanternRadius * oilFactor + (scene.player.flareTimer > 0 ? 220 : 0), 1);

    for (const it of scene.level.interactables) {
      if (it.kind === 'campfire') punch(it.x, it.y, 260, 0.98);
      if (it.kind === 'npc' || it.kind === 'hero_shrine' || it.kind === 'dungeon_portal' || it.kind === 'exit_portal' || it.kind === 'village_gate' || it.kind === 'return_village') punch(it.x, it.y, 230, 0.96);
      if (it.kind === 'monolith' || it.kind === 'herb' || it.kind === 'lore_tablet' || it.kind === 'quest_board' || it.kind === 'training_dummy') punch(it.x, it.y, 145, 0.88);
      if (it.kind === 'chest' && !it.opened) punch(it.x, it.y, 125, 0.72);
      if (it.kind === 'arena_lantern' && it.active) punch(it.x, it.y, 230, 0.95);
    }
    if (scene.level.puzzle.runeNodes) for (const r of scene.level.puzzle.runeNodes) punch(r.x, r.y, r.lit ? 190 : 95, 0.9);
    if (scene.boss && !scene.boss.defeated && scene.boss.visible) punch(scene.boss.x, scene.boss.y, 220, 0.9);
    for (const proj of scene.projectiles) punch(proj.x, proj.y, 70, 0.65);

    this.ctx.drawImage(this.lightCanvas, 0, 0, viewW, viewH);
  }

  private drawRainOverlay(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, time: number, levelIdx: number): void {
    const count = levelIdx === 1 ? 66 : 48;
    ctx.save();
    ctx.strokeStyle = levelIdx === 2 ? 'rgba(195, 165, 255, 0.16)' : 'rgba(165, 215, 220, 0.18)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const seed = i * 97.31;
      const x = ((seed * 13 + time * 140) % (viewW + 120)) - 60;
      const y = ((seed * 29 + time * 540) % (viewH + 100)) - 50;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 20);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawMistOverlay(ctx: CanvasRenderingContext2D, viewW: number, viewH: number, time: number, levelIdx: number): void {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const mx = ((time * (14 + i * 7) + i * 380) % (viewW + 480)) - 240;
      const my = viewH * (0.2 + i * 0.28) + Math.sin(time * 0.4 + i) * 35;
      const g = ctx.createRadialGradient(mx, my, 20, mx, my, 250 + i * 50);
      const tint = levelIdx === 2 ? '150, 100, 210' : levelIdx === 1 ? '90, 185, 185' : '115, 155, 130';
      g.addColorStop(0, `rgba(${tint}, 0.06)`);
      g.addColorStop(1, `rgba(${tint}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx, my, 250 + i * 50, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Layer 12: Crisp un-fogged world-space labels, JRPG ambient speech bubbles, and quest badges.
   * Drawn AFTER fog, bloom, weather, and grain so every label stays sharp & legible!
   */
  private drawCrispWorldUI(ctx: CanvasRenderingContext2D, scene: RenderScene, time: number): void {
    const drawTag = (text: string, x: number, y: number, color: string) => {
      ctx.save();
      ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(0,0,0,0.92)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      ctx.restore();
    };

    const drawSpeechBubble = (text: string, x: number, y: number, accent: string) => {
      ctx.save();
      ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
      const shown = text.length > 48 ? `${text.slice(0, 46)}…` : text;
      const measured = Math.min(270, ctx.measureText(shown).width + 20);
      const bh = 25;
      const bx = x - measured / 2;
      const by = y - bh;
      ctx.fillStyle = 'rgba(10, 18, 16, 0.94)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx, by, measured, bh, 8);
      ctx.fill();
      ctx.stroke();
      // Little speech tail
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f6f1e4';
      ctx.fillText(shown, x, by + bh / 2);
      ctx.restore();
    };

    // Subtle companion names
    for (const c of scene.companions) {
      drawTag(c.name, c.x, c.y - 26, 'rgba(235, 240, 232, 0.85)');
    }

    for (const it of scene.level.interactables) {
      if (it.kind === 'npc' && it.npcId) {
        const npc = NPCS[it.npcId];
        drawTag(npc.name.toUpperCase(), it.x, it.y - 31, npc.accent);
        const hasReady = scene.quests.some((q) => q.giverNpc === it.npcId && q.status === 'ready');
        const hasAvail = scene.quests.some((q) => q.giverNpc === it.npcId && q.status === 'available');
        if (hasReady || hasAvail) {
          ctx.save();
          ctx.font = '800 20px sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = 'rgba(0,0,0,0.92)';
          const iy = it.y - 46 + Math.sin(time * 5.5) * 2.5;
          ctx.strokeText(hasReady ? '?' : '!', it.x, iy);
          ctx.fillStyle = hasReady ? '#6ef5a4' : '#ffd257';
          ctx.fillText(hasReady ? '?' : '!', it.x, iy);
          ctx.restore();
        }
        // Ambient village speech bubble when hero walks nearby
        const dPlayer = Math.hypot(scene.player.x - it.x, scene.player.y - it.y);
        if (it.ambientBubble && dPlayer < 260) {
          drawSpeechBubble(it.ambientBubble, it.x, it.y - 68, npc.accent);
        }
      } else if (it.kind === 'hero_shrine') {
        drawTag('HERO SHRINE', it.x, it.y - 72, '#ffd98a');
      } else if (it.kind === 'village_gate') {
        drawTag('▲ KE WHISPERING CANOPY', it.x, it.y - 96, '#ffe18d');
      } else if (it.kind === 'quest_board') {
        drawTag('PAPAN MISI', it.x, it.y - 52, '#f2d38d');
      } else if (it.kind === 'training_dummy') {
        drawTag(
          (it.dummyTotalDmg ?? 0) > 0 ? `LATIHAN · ${Math.round(it.dummyTotalDmg ?? 0)} DMG` : 'BONEKA LATIHAN',
          it.x,
          it.y - 48,
          '#e8c98e'
        );
      } else if (it.kind === 'lore_tablet') {
        drawTag('PRASASTI LORE', it.x, it.y - 42, '#7ee6ff');
      } else if (it.kind === 'dungeon_portal') {
        drawTag('DUNGEON', it.x, it.y - 44, '#e6ccff');
      } else if (it.kind === 'exit_portal') {
        drawTag('PORTAL KELUAR', it.x, it.y - 44, '#9cffc4');
      } else if (it.kind === 'return_village') {
        drawTag('▼ DESA KIKI', it.x, it.y - 44, '#ffe18d');
      }
    }
  }

  private drawMinimap(ctx: CanvasRenderingContext2D, scene: RenderScene, viewW: number, viewH: number): void {
    const mw = 128;
    const mh = Math.round((scene.level.height / scene.level.width) * mw);
    const mx = viewW - mw - 18;
    const my = viewH - mh - 18;
    const sx = mw / scene.level.width;
    const sy = mh / scene.level.height;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 12, 10, 0.8)';
    ctx.strokeStyle = 'rgba(242, 184, 87, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fill();
    ctx.stroke();

    if (!scene.level.isHub && !scene.level.isDungeon) {
      ctx.strokeStyle = scene.level.gateOpen ? '#4cc283' : '#e05b5b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx + 6, my + scene.level.gateY * sy);
      ctx.lineTo(mx + mw - 6, my + scene.level.gateY * sy);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff9d3b';
    ctx.beginPath();
    ctx.arc(mx + scene.level.campfirePos.x * sx, my + scene.level.campfirePos.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();

    for (const it of scene.level.interactables) {
      if (it.kind === 'npc') {
        ctx.fillStyle = '#6cf5ed';
        ctx.fillRect(mx + it.x * sx - 2.2, my + it.y * sy - 2.2, 4.4, 4.4);
      } else if (it.kind === 'chest' && !it.opened) {
        ctx.fillStyle = it.chestVariant === 'cursed' ? '#c77dff' : it.chestVariant === 'locked' ? '#7fd3ff' : '#f2c161';
        ctx.fillRect(mx + it.x * sx - 2, my + it.y * sy - 2, 4, 4);
      } else if (it.kind === 'dungeon_portal' || it.kind === 'exit_portal' || it.kind === 'return_village') {
        ctx.fillStyle = it.kind === 'return_village' ? '#ffd257' : '#b57dff';
        ctx.beginPath();
        ctx.arc(mx + it.x * sx, my + it.y * sy, 3.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (it.kind === 'village_gate') {
        ctx.fillStyle = '#6ef5a4';
        ctx.fillRect(mx + it.x * sx - 5, my + it.y * sy - 2, 10, 4);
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
