export interface BiomeTextures {
  groundPattern: CanvasPattern | null;
  grainCanvas: HTMLCanvasElement;
  grassTufts: { x: number; y: number; h: number; phase: number; color: string }[];
  ambientLeaves: { x: number; y: number; vx: number; vy: number; rot: number; color: string }[];
}

function hash2d(ix: number, iy: number, seed: number): number {
  let n = ix * 374761393 + iy * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Periodically wrapped 2D value noise for guaranteed 100% seamless tiling. */
function periodicNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);

  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;

  const a = hash2d(x0, y0, seed);
  const b = hash2d(x1, y0, seed);
  const c = hash2d(x0, y1, seed);
  const d = hash2d(x1, y1, seed);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

/** 4-octave fractal Brownian motion (fBM) seamlessly wrapped. */
function fbm(u: number, v: number, baseFreq: number, seed: number): number {
  let val = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < 4; o++) {
    val += periodicNoise(u * freq, v * freq, freq, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return val / norm;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawWrapped(
  tileSize: number,
  x: number,
  y: number,
  drawFn: (wx: number, wy: number) => void
): void {
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      drawFn(x + ox * tileSize, y + oy * tileSize);
    }
  }
}

export function createBiomeTextures(
  ctx: CanvasRenderingContext2D,
  levelIndex: number,
  isHub: boolean,
  isDungeon: boolean,
  width: number,
  height: number
): BiomeTextures {
  const tileSize = 256;
  const seed = (levelIndex + 7) * 193 + (isHub ? 77 : 0) + (isDungeon ? 333 : 0);
  const rand = seededRand(seed);

  const tile = document.createElement('canvas');
  tile.width = tileSize;
  tile.height = tileSize;
  const tctx = tile.getContext('2d')!;
  const img = tctx.createImageData(tileSize, tileSize);
  const data = img.data;

  // Heightfield + directional bump-map normal shading for genuine RPG ground texture!
  const heights = new Float32Array(tileSize * tileSize);
  for (let y = 0; y < tileSize; y++) {
    const v = y / tileSize;
    for (let x = 0; x < tileSize; x++) {
      const u = x / tileSize;
      const macro = fbm(u, v, 4, seed);
      const mid = fbm(u, v, 12, seed + 55);
      const micro = periodicNoise(u * 32, v * 32, 32, seed + 123);
      heights[y * tileSize + x] = macro * 0.56 + mid * 0.3 + micro * 0.14;
    }
  }

  for (let y = 0; y < tileSize; y++) {
    const ym = (y - 1 + tileSize) % tileSize;
    const yp = (y + 1) % tileSize;
    for (let x = 0; x < tileSize; x++) {
      const xm = (x - 1 + tileSize) % tileSize;
      const xp = (x + 1) % tileSize;
      const idx = y * tileSize + x;
      const h = heights[idx];
      // Directional normal light from upper-left (-0.7, -0.7)
      const dx = (heights[y * tileSize + xp] - heights[y * tileSize + xm]) * 6.5;
      const dy = (heights[yp * tileSize + x] - heights[ym * tileSize + x]) * 6.5;
      const light = Math.max(0.62, Math.min(1.38, 1.0 - (dx * 0.55 + dy * 0.55)));

      let r = 24;
      let g = 34;
      let b = 26;

      if (isDungeon) {
        // Ashlar carved stone with weathered mortar & bump lighting
        const stoneH = 32;
        const row = Math.floor(y / stoneH);
        const offsetX = row % 2 === 0 ? 0 : 28;
        const bx = (x + offsetX) % 64;
        const by = y % stoneH;
        const seam = bx < 2 || by < 2;
        const bevel = bx < 5 || by < 5 ? 1.12 : bx > 60 || by > stoneH - 4 ? 0.84 : 1.0;
        const baseR = levelIndex === 2 ? 42 : levelIndex === 1 ? 30 : 34;
        const baseG = levelIndex === 2 ? 36 : levelIndex === 1 ? 42 : 40;
        const baseB = levelIndex === 2 ? 56 : levelIndex === 1 ? 48 : 37;
        const shade = (0.82 + h * 0.42) * bevel * (seam ? 0.36 : 1.0);
        r = baseR * shade * light;
        g = baseG * shade * light;
        b = baseB * shade * light;
        // Creeping moss in mortar cracks
        if (seam && h > 0.56) {
          r += 8;
          g += 18;
          b += 10;
        }
      } else if (isHub) {
        // Rich village loam blended with lush velvet grass & mossy patches
        const moss = Math.max(0, Math.min(1, (h - 0.34) * 2.2));
        r = (48 * (1 - moss) + 32 * moss) * light;
        g = (40 * (1 - moss) + 56 * moss) * light;
        b = (30 * (1 - moss) + 36 * moss) * light;
      } else if (levelIndex === 2) {
        // Heart of Kiki: dark slate stone, violetcorruption veins, bruised earth
        const vein = Math.max(0, Math.min(1, (h - 0.5) * 2.8));
        r = (34 + vein * 36) * light;
        g = (25 + vein * 14) * light;
        b = (48 + vein * 52) * light;
      } else if (levelIndex === 1) {
        // Hollow Marsh: glistening slate mud, teal-emerald moss, damp puddles
        const wet = h < 0.38 ? 1.0 : 0.0;
        r = (wet ? 20 : 28 + (h - 0.38) * 28) * light;
        g = (wet ? 42 : 50 + (h - 0.38) * 44) * light;
        b = (wet ? 46 : 46 + (h - 0.38) * 28) * light;
      } else {
        // Whispering Canopy: deep humus soil + emerald moss + pine needles
        const moss = Math.max(0, Math.min(1, (h - 0.38) * 2.5));
        r = (40 * (1 - moss) + 26 * moss) * light;
        g = (32 * (1 - moss) + 54 * moss) * light;
        b = (24 * (1 - moss) + 34 * moss) * light;
      }

      const p = idx * 4;
      data[p] = Math.max(0, Math.min(255, r));
      data[p + 1] = Math.max(0, Math.min(255, g));
      data[p + 2] = Math.max(0, Math.min(255, b));
      data[p + 3] = 255;
    }
  }
  tctx.putImageData(img, 0, 0);

  // Layer micro painted details toroidally: pebbles with highlights, twigs, pine needles, autumn leaves
  if (!isDungeon) {
    // Ground pebbles with shadow + lit side
    for (let i = 0; i < 65; i++) {
      const x = rand() * tileSize;
      const y = rand() * tileSize;
      const rx = 1.6 + rand() * 3.2;
      const ry = rx * (0.65 + rand() * 0.3);
      const rot = rand() * Math.PI;
      const tone = 82 + Math.floor(rand() * 44);
      drawWrapped(tileSize, x, y, (wx, wy) => {
        if (wx < -10 || wx > tileSize + 10 || wy < -10 || wy > tileSize + 10) return;
        tctx.save();
        tctx.translate(wx, wy);
        tctx.rotate(rot);
        tctx.fillStyle = 'rgba(0,0,0,0.45)';
        tctx.beginPath();
        tctx.ellipse(1, 1.4, rx, ry, 0, 0, Math.PI * 2);
        tctx.fill();
        tctx.fillStyle = `rgba(${tone},${tone - 3},${tone - 8},0.65)`;
        tctx.beginPath();
        tctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        tctx.fill();
        tctx.fillStyle = 'rgba(235,230,210,0.22)';
        tctx.beginPath();
        tctx.ellipse(-rx * 0.25, -ry * 0.25, rx * 0.4, ry * 0.35, 0, 0, Math.PI * 2);
        tctx.fill();
        tctx.restore();
      });
    }

    // Scattered twigs & pine needles
    for (let i = 0; i < 70; i++) {
      const x = rand() * tileSize;
      const y = rand() * tileSize;
      const a = rand() * Math.PI;
      const len = 4 + rand() * 8;
      drawWrapped(tileSize, x, y, (wx, wy) => {
        if (wx < -12 || wx > tileSize + 12 || wy < -12 || wy > tileSize + 12) return;
        tctx.strokeStyle = rand() < 0.5 ? 'rgba(66,46,30,0.48)' : 'rgba(98,128,74,0.3)';
        tctx.lineWidth = 1.1;
        tctx.beginPath();
        tctx.moveTo(wx, wy);
        tctx.lineTo(wx + Math.cos(a) * len, wy + Math.sin(a) * len);
        tctx.stroke();
      });
    }

    // Fallen autumn leaves with center vein
    if (levelIndex <= 0) {
      for (let i = 0; i < 24; i++) {
        const x = rand() * tileSize;
        const y = rand() * tileSize;
        const rot = rand() * Math.PI;
        const col = rand() < 0.45 ? 'rgba(154,96,42,0.58)' : rand() < 0.5 ? 'rgba(116,74,34,0.52)' : 'rgba(176,124,52,0.48)';
        drawWrapped(tileSize, x, y, (wx, wy) => {
          if (wx < -10 || wx > tileSize + 10 || wy < -10 || wy > tileSize + 10) return;
          tctx.save();
          tctx.translate(wx, wy);
          tctx.rotate(rot);
          tctx.fillStyle = col;
          tctx.beginPath();
          tctx.ellipse(0, 0, 3.8, 1.9, 0, 0, Math.PI * 2);
          tctx.fill();
          tctx.strokeStyle = 'rgba(42,24,10,0.45)';
          tctx.lineWidth = 0.6;
          tctx.beginPath();
          tctx.moveTo(-3.4, 0);
          tctx.lineTo(3.4, 0);
          tctx.stroke();
          tctx.restore();
        });
      }
    }
  }

  // Subtle fine film grain overlay
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 128;
  grainCanvas.height = 128;
  const gctx = grainCanvas.getContext('2d')!;
  const gimg = gctx.createImageData(128, 128);
  for (let i = 0; i < gimg.data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    gimg.data[i] = v;
    gimg.data[i + 1] = v;
    gimg.data[i + 2] = v;
    gimg.data[i + 3] = 10;
  }
  gctx.putImageData(gimg, 0, 0);

  // Live swaying grass tufts
  const grassTufts: BiomeTextures['grassTufts'] = [];
  if (!isDungeon) {
    const count = isHub ? 105 : 185;
    for (let i = 0; i < count; i++) {
      grassTufts.push({
        x: 70 + rand() * (width - 140),
        y: 70 + rand() * (height - 140),
        h: 7 + rand() * 10,
        phase: rand() * Math.PI * 2,
        color:
          levelIndex === 2
            ? '#745aa0'
            : levelIndex === 1
              ? '#4c9492'
              : '#4f8252',
      });
    }
  }

  // Gently drifting autumn leaves / spores in the air
  const ambientLeaves: BiomeTextures['ambientLeaves'] = [];
  const leafCount = isHub ? 22 : isDungeon ? 10 : 28;
  for (let i = 0; i < leafCount; i++) {
    ambientLeaves.push({
      x: rand() * width,
      y: rand() * height,
      vx: 10 + rand() * 18,
      vy: 8 + rand() * 16,
      rot: rand() * Math.PI * 2,
      color: isDungeon
        ? 'rgba(165, 195, 220, 0.35)'
        : levelIndex === 2
          ? 'rgba(198, 130, 255, 0.52)'
          : levelIndex === 1
            ? 'rgba(120, 232, 220, 0.44)'
            : rand() < 0.65
              ? 'rgba(198, 136, 62, 0.62)'
              : 'rgba(130, 178, 92, 0.52)',
    });
  }

  return {
    groundPattern: ctx.createPattern(tile, 'repeat'),
    grainCanvas,
    grassTufts,
    ambientLeaves,
  };
}
