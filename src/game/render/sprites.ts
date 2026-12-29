/**
 * Pre-baked high-detail painterly offscreen sprites for foliage & roofs.
 * Replaces flat vector puffs/rectangles with layered brushstrokes, shingle/stone masonry,
 * fabric fold shading, and directional AO + rim light at 60 FPS!
 */

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface PaintedSpriteCache {
  treeAncient: HTMLCanvasElement;
  treePine: HTMLCanvasElement;
  roofEryna: HTMLCanvasElement;
  roofKaelen: HTMLCanvasElement;
  roofMora: HTMLCanvasElement;
}

let cached: PaintedSpriteCache | null = null;

function bakeTreeCanopy(seed: number, isPine: boolean): HTMLCanvasElement {
  const size = 180;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seeded(seed);
  const cx = size / 2;
  const cy = size / 2 + 8;

  // Deep interior ambient occlusion crown core
  const coreG = ctx.createRadialGradient(cx, cy, 8, cx, cy, 74);
  coreG.addColorStop(0, isPine ? 'rgba(6, 18, 12, 0.96)' : 'rgba(10, 22, 14, 0.95)');
  coreG.addColorStop(1, 'rgba(6, 16, 10, 0)');
  ctx.fillStyle = coreG;
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.fill();

  if (isPine) {
    // 4 overlapping tiered conifer rings painted with hundreds of needle strokes
    const tiers = [
      { r: 68, y: 12, col: '#0d2217', hi: '#1b3e2b' },
      { r: 54, y: -2, col: '#112a1c', hi: '#255038' },
      { r: 40, y: -15, col: '#173725', hi: '#2f6444' },
      { r: 24, y: -26, col: '#204a31', hi: '#468458' },
    ];
    for (const t of tiers) {
      const needles = 64;
      for (let i = 0; i < needles; i++) {
        const a = (i / needles) * Math.PI * 2 + (rand() - 0.5) * 0.1;
        const len = t.r * (0.76 + rand() * 0.34);
        const lit = Math.cos(a + Math.PI * 0.75) > 0.1;
        ctx.strokeStyle = lit ? t.hi : t.col;
        ctx.lineWidth = 3.2 + rand() * 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (t.r * 0.22), cy + t.y + Math.sin(a) * (t.r * 0.18));
        ctx.lineTo(cx + Math.cos(a) * len, cy + t.y + Math.sin(a) * len * 0.88);
        ctx.stroke();
      }
      // Subtle rim speckle on upper-left sunlit needles
      for (let i = 0; i < 20; i++) {
        const a = -Math.PI * 0.98 + rand() * Math.PI * 0.9;
        const len = t.r * (0.55 + rand() * 0.38);
        ctx.fillStyle = `rgba(112, 168, 108, ${0.14 + rand() * 0.22})`;
        ctx.beginPath();
        ctx.ellipse(
          cx + Math.cos(a) * len,
          cy + t.y + Math.sin(a) * len * 0.85,
          3.4,
          1.8,
          a,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
  } else {
    // Broad ancient oak: 220 painted layered leaf brushstrokes with upper-left warm sunlight
    const clusters = [
      { ox: -28, oy: 12, r: 34 },
      { ox: 30, oy: 10, r: 33 },
      { ox: -18, oy: -20, r: 36 },
      { ox: 20, oy: -18, r: 35 },
      { ox: 0, oy: 4, r: 42 },
      { ox: -4, oy: -32, r: 30 },
    ];
    for (const cl of clusters) {
      for (let i = 0; i < 42; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * cl.r;
        const lx = cx + cl.ox + Math.cos(a) * d;
        const ly = cy + cl.oy + Math.sin(a) * d * 0.86;
        // Lighting factor from top-left (-1, -1)
        const light = (-(lx - cx) - (ly - cy)) / 130;
        const r = Math.max(12, Math.min(92, Math.round(28 + light * 48 + (rand() - 0.5) * 14)));
        const g = Math.max(24, Math.min(132, Math.round(52 + light * 62 + (rand() - 0.5) * 16)));
        const b = Math.max(16, Math.min(78, Math.round(32 + light * 26 + (rand() - 0.5) * 10)));
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = `rgba(${r},${g},${b},0.92)`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5 + rand() * 4.5, 3 + rand() * 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    // Delicate moss/autumn accent specks on top crown
    for (let i = 0; i < 28; i++) {
      const a = -Math.PI * 0.95 + rand() * Math.PI;
      const d = 14 + rand() * 46;
      ctx.fillStyle = rand() < 0.25 ? 'rgba(182, 134, 62, 0.34)' : 'rgba(130, 184, 108, 0.24)';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, 1.8 + rand() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c;
}

function bakeErynaRoof(): HTMLCanvasElement {
  const w = 152;
  const h = 112;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = seeded(404);

  // Stone chimney with soot rim
  ctx.fillStyle = '#36312e';
  ctx.fillRect(98, 4, 24, 42);
  for (let y = 8; y < 44; y += 8) {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(98, y);
    ctx.lineTo(122, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#4c4540';
  ctx.fillRect(95, 2, 30, 6);

  // Pitched roof silhouette clip
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(10, 68);
  ctx.lineTo(76, 18);
  ctx.lineTo(142, 68);
  ctx.lineTo(136, 78);
  ctx.lineTo(16, 78);
  ctx.closePath();
  ctx.clip();

  // Base slate-terracotta gradient
  const rg = ctx.createLinearGradient(0, 18, 0, 78);
  rg.addColorStop(0, '#5a3225');
  rg.addColorStop(0.55, '#46261d');
  rg.addColorStop(1, '#2b1610');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, w, h);

  // Individual overlapping weathered roof shingles!
  for (let row = 0; row < 7; row++) {
    const sy = 20 + row * 9;
    const off = row % 2 === 0 ? 0 : 7;
    for (let sx = 6 + off; sx < 146; sx += 14) {
      const shade = Math.floor((rand() - 0.5) * 24);
      const r = Math.min(130, 92 + shade);
      const g = Math.min(72, 48 + Math.round(shade * 0.6));
      const b = Math.min(58, 36 + Math.round(shade * 0.4));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath();
      ctx.roundRect(sx, sy, 12, 9, [0, 0, 3, 3]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(18, 8, 5, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Subtle moss dab
      if (rand() < 0.22) {
        ctx.fillStyle = 'rgba(58, 92, 48, 0.45)';
        ctx.beginPath();
        ctx.arc(sx + 6, sy + 7, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Ridge beam & timber fascia edge
  ctx.strokeStyle = '#2a1810';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(10, 68);
  ctx.lineTo(76, 18);
  ctx.lineTo(142, 68);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(235, 195, 145, 0.25)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(14, 66);
  ctx.lineTo(76, 20);
  ctx.stroke();
  return c;
}

function bakeKaelenRoof(): HTMLCanvasElement {
  const w = 132;
  const h = 72;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Woven striped bazaar awning with soft cloth drape folds
  const stripes = 7;
  const sw = 108 / stripes;
  for (let i = 0; i < stripes; i++) {
    const sx = 12 + i * sw;
    const isGold = i % 2 === 1;
    const fg = ctx.createLinearGradient(sx, 14, sx + sw, 52);
    if (isGold) {
      fg.addColorStop(0, '#c89e4e');
      fg.addColorStop(0.5, '#e2c074');
      fg.addColorStop(1, '#8c6b30');
    } else {
      fg.addColorStop(0, '#1f3b4a');
      fg.addColorStop(0.5, '#345c70');
      fg.addColorStop(1, '#142731');
    }
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(sx, 14);
    ctx.lineTo(sx + sw, 14);
    ctx.lineTo(sx + sw, 46);
    ctx.quadraticCurveTo(sx + sw * 0.5, 55, sx, 46);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Ornate brass corner finials
  ctx.fillStyle = '#e5be6c';
  for (const fx of [12, 120]) {
    ctx.beginPath();
    ctx.arc(fx, 14, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Top ridge shadow highlight
  ctx.fillStyle = 'rgba(255, 240, 200, 0.22)';
  ctx.fillRect(14, 15, 104, 4);
  return c;
}

function bakeMoraRoof(): HTMLCanvasElement {
  const w = 112;
  const h = 76;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = seeded(909);

  // Layered mossy thatched shelter roof with individual straw strands
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(8, 52);
  ctx.quadraticCurveTo(56, 4, 104, 52);
  ctx.quadraticCurveTo(56, 62, 8, 52);
  ctx.closePath();
  ctx.clip();

  const tg = ctx.createLinearGradient(0, 10, 0, 60);
  tg.addColorStop(0, '#3a5c3c');
  tg.addColorStop(0.55, '#2b472d');
  tg.addColorStop(1, '#1a2d1d');
  ctx.fillStyle = tg;
  ctx.fillRect(0, 0, w, h);

  // Straw thatch & vine brushstrokes
  for (let i = 0; i < 120; i++) {
    const sx = 8 + rand() * 96;
    const sy = 14 + rand() * 44;
    ctx.strokeStyle = rand() < 0.3 ? 'rgba(134, 178, 106, 0.42)' : 'rgba(66, 88, 54, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (sx - 56) * 0.14, sy + 10);
    ctx.stroke();
  }
  // Tiny glowing Moonpetal moss blossoms across roof
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(202, 138, 255, 0.72)' : 'rgba(116, 232, 232, 0.65)';
    ctx.beginPath();
    ctx.arc(22 + rand() * 68, 24 + rand() * 26, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = '#1b2b1d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(8, 52);
  ctx.quadraticCurveTo(56, 4, 104, 52);
  ctx.stroke();
  return c;
}

export function getPaintedSprites(): PaintedSpriteCache {
  if (!cached) {
    cached = {
      treeAncient: bakeTreeCanopy(107, false),
      treePine: bakeTreeCanopy(211, true),
      roofEryna: bakeErynaRoof(),
      roofKaelen: bakeKaelenRoof(),
      roofMora: bakeMoraRoof(),
    };
  }
  return cached;
}
