export interface BiomeTextures {
  groundPattern: CanvasPattern | null;
  grainCanvas: HTMLCanvasElement;
  grassTufts: { x: number; y: number; h: number; phase: number; color: string }[];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Draw callback wrapped toroidally across all 9 neighbor offsets so tile edges are 100% seamless. */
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
  const tile = document.createElement('canvas');
  tile.width = tileSize;
  tile.height = tileSize;
  const tctx = tile.getContext('2d')!;
  const rand = seededRand((levelIndex + 5) * 997 + (isHub ? 77 : 0) + (isDungeon ? 333 : 0));

  // Base soil / stone color
  if (isHub) {
    tctx.fillStyle = '#18241d';
  } else if (isDungeon) {
    tctx.fillStyle = levelIndex === 2 ? '#1d1727' : levelIndex === 1 ? '#132026' : '#17201a';
  } else if (levelIndex === 2) {
    tctx.fillStyle = '#1c1628';
  } else if (levelIndex === 1) {
    tctx.fillStyle = '#122225';
  } else {
    tctx.fillStyle = '#142119';
  }
  tctx.fillRect(0, 0, tileSize, tileSize);

  if (isDungeon) {
    // Weathered dungeon flagstones with bevels and fine mortar cracks
    const stone = 64;
    for (let y = 0; y < tileSize; y += stone) {
      for (let x = 0; x < tileSize; x += stone) {
        const shade = Math.floor(rand() * 14) - 7;
        tctx.fillStyle = `rgba(${240 + shade}, ${240 + shade}, ${245 + shade}, ${0.028 + rand() * 0.032})`;
        tctx.beginPath();
        tctx.roundRect(x + 2, y + 2, stone - 4, stone - 4, 4);
        tctx.fill();
        tctx.strokeStyle = 'rgba(0,0,0,0.38)';
        tctx.lineWidth = 2;
        tctx.stroke();
        // Top-left bevel highlight
        tctx.strokeStyle = 'rgba(255,255,255,0.035)';
        tctx.lineWidth = 1;
        tctx.beginPath();
        tctx.moveTo(x + 5, y + stone - 6);
        tctx.lineTo(x + 5, y + 5);
        tctx.lineTo(x + stone - 6, y + 5);
        tctx.stroke();
        // Occasional hairline crack
        if (rand() < 0.35) {
          tctx.strokeStyle = 'rgba(0,0,0,0.28)';
          tctx.beginPath();
          const cx = x + 12 + rand() * 34;
          const cy = y + 12 + rand() * 34;
          tctx.moveTo(cx, cy);
          tctx.lineTo(cx + (rand() - 0.5) * 18, cy + (rand() - 0.5) * 18);
          tctx.stroke();
        }
      }
    }
  } else {
    // Soft seamless radial moss/soil blotches (wrapped toroidally = zero tile seams!)
    for (let i = 0; i < 42; i++) {
      const x = rand() * tileSize;
      const y = rand() * tileSize;
      const r = 18 + rand() * 44;
      const c = isHub
        ? rand() < 0.55 ? '58, 92, 62' : '48, 40, 30'
        : levelIndex === 2
          ? rand() < 0.5 ? '88, 62, 132' : '24, 17, 36'
          : levelIndex === 1
            ? rand() < 0.5 ? '42, 98, 98' : '20, 40, 40'
            : rand() < 0.55 ? '42, 84, 52' : '40, 33, 24';
      const a = 0.08 + rand() * 0.14;
      drawWrapped(tileSize, x, y, (wx, wy) => {
        if (wx + r < 0 || wx - r > tileSize || wy + r < 0 || wy - r > tileSize) return;
        const g = tctx.createRadialGradient(wx, wy, 0, wx, wy, r);
        g.addColorStop(0, `rgba(${c}, ${a})`);
        g.addColorStop(1, `rgba(${c}, 0)`);
        tctx.fillStyle = g;
        tctx.beginPath();
        tctx.arc(wx, wy, r, 0, Math.PI * 2);
        tctx.fill();
      });
    }

    // Damp pebbles & rich micro-soil texture
    for (let i = 0; i < 240; i++) {
      const x = rand() * tileSize;
      const y = rand() * tileSize;
      const w = 1 + rand() * 2.2;
      tctx.fillStyle = rand() < 0.34 ? 'rgba(205, 198, 174, 0.075)' : 'rgba(0, 0, 0, 0.24)';
      tctx.fillRect(x, y, w, w);
    }

    // Seamless wrapped grass strokes & tiny clover fronds
    for (let i = 0; i < 55; i++) {
      const x = rand() * tileSize;
      const y = rand() * tileSize;
      const lean = (rand() - 0.5) * 7;
      const h = 4 + rand() * 6;
      const stroke =
        levelIndex === 2
          ? 'rgba(138, 112, 180, 0.22)'
          : levelIndex === 1
            ? 'rgba(84, 160, 152, 0.24)'
            : 'rgba(92, 152, 92, 0.26)';
      drawWrapped(tileSize, x, y, (wx, wy) => {
        if (wx < -12 || wx > tileSize + 12 || wy < -12 || wy > tileSize + 12) return;
        tctx.strokeStyle = stroke;
        tctx.lineWidth = 1.15;
        tctx.beginPath();
        tctx.moveTo(wx, wy);
        tctx.lineTo(wx + lean, wy - h);
        tctx.stroke();
      });
    }

    // Fallen amber/brown leaves wrapped cleanly
    if (levelIndex <= 0) {
      for (let i = 0; i < 14; i++) {
        const x = rand() * tileSize;
        const y = rand() * tileSize;
        const rot = rand() * Math.PI;
        const col = rand() < 0.5 ? 'rgba(166, 110, 56, 0.34)' : 'rgba(122, 82, 42, 0.3)';
        drawWrapped(tileSize, x, y, (wx, wy) => {
          if (wx < -8 || wx > tileSize + 8 || wy < -8 || wy > tileSize + 8) return;
          tctx.fillStyle = col;
          tctx.beginPath();
          tctx.ellipse(wx, wy, 3.4, 1.7, rot, 0, Math.PI * 2);
          tctx.fill();
        });
      }
    }
  }

  // Subtle film grain overlay (128x128 monochrome noise)
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 128;
  grainCanvas.height = 128;
  const gctx = grainCanvas.getContext('2d')!;
  const img = gctx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 8;
  }
  gctx.putImageData(img, 0, 0);

  // Live swaying grass tufts scattered across map
  const grassTufts: BiomeTextures['grassTufts'] = [];
  if (!isDungeon) {
    const count = isHub ? 85 : 165;
    for (let i = 0; i < count; i++) {
      grassTufts.push({
        x: 70 + rand() * (width - 140),
        y: 70 + rand() * (height - 140),
        h: 7 + rand() * 9,
        phase: rand() * Math.PI * 2,
        color:
          levelIndex === 2
            ? '#745aa0'
            : levelIndex === 1
              ? '#529896'
              : '#568d5b',
      });
    }
  }

  return {
    groundPattern: ctx.createPattern(tile, 'repeat'),
    grainCanvas,
    grassTufts,
  };
}
