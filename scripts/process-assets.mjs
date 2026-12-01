import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ARTIFACT_DIR = 'C:/Users/Administrator/.gemini/antigravity/brain/760b2498-f8c6-4ac7-a1a4-75a121b6607e';
const OUT_DIR = 'c:/meng/游戏/sanguo-td/public/assets';

function findLatest(prefix) {
  const files = fs
    .readdirSync(ARTIFACT_DIR)
    .filter((f) => f.startsWith(prefix) && /\.(jpg|jpeg|png)$/i.test(f))
    .map((f) => {
      const full = path.join(ARTIFACT_DIR, f);
      return { full, mtime: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
  if (files.length === 0) {
    throw new Error(`No generated file found with prefix: ${prefix}`);
  }
  return files[0].full;
}

/**
 * Border-seeded flood-fill background removal with soft fringe feathering
 * and color decontamination (despill) so sprites sit cleanly on dark earth.
 */
async function removeBackgroundToPng(inputPath, outPath, opts) {
  const { mode = 'white', maxSize = 260, pad = 6 } = opts;
  const img = sharp(inputPath).ensureAlpha();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const buf = Buffer.from(data);

  // Sample average corner color
  const samplePts = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
    [Math.floor(w / 2), 2],
    [2, Math.floor(h / 2)]
  ];
  let kr = 0, kg = 0, kb = 0;
  for (const [sx, sy] of samplePts) {
    const idx = (sy * w + sx) * 4;
    kr += buf[idx];
    kg += buf[idx + 1];
    kb += buf[idx + 2];
  }
  kr /= samplePts.length;
  kg /= samplePts.length;
  kb /= samplePts.length;

  const isBgPixel = (r, g, b) => {
    if (mode === 'green') {
      // Chroma-green detection: strong green dominance OR close to sampled green key
      const greenDom = g - Math.max(r, b);
      const dist = Math.hypot(r - kr, g - kg, b - kb);
      return greenDom > 26 || (dist < 82 && g > r + 10 && g > b + 10);
    } else {
      // Pure studio white / very faint neutral shadow connected to exterior
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      const dist = Math.hypot(r - kr, g - kg, b - kb);
      return (dist < 48 && sat < 26) || (r > 232 && g > 232 && b > 232 && sat < 20);
    }
  };

  // Border-seeded BFS flood fill so interior white/silver armor highlights stay 100% opaque!
  const visited = new Uint8Array(w * h);
  const bgMask = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qHead = 0;
  let qTail = 0;

  const pushIfBg = (x, y) => {
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    const idx = p * 4;
    if (isBgPixel(buf[idx], buf[idx + 1], buf[idx + 2])) {
      bgMask[p] = 1;
      queue[qTail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (qHead < qTail) {
    const p = queue[qHead++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) pushIfBg(x - 1, y);
    if (x < w - 1) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y < h - 1) pushIfBg(x, y + 1);
  }

  // Also detect isolated pure-bg interior holes (e.g. between legs / spear and body)
  // Only remove very strict key matches inside the silhouette
  for (let p = 0; p < w * h; p++) {
    if (bgMask[p]) continue;
    const idx = p * 4;
    const r = buf[idx], g = buf[idx + 1], b = buf[idx + 2];
    if (mode === 'green') {
      if (g - Math.max(r, b) > 52 && g > 135) {
        bgMask[p] = 1;
      }
    } else {
      if (r > 246 && g > 246 && b > 246) {
        // Check if part of a larger pure-white pocket (not tiny eye specular)
        let whiteNeighbors = 0;
        const x = p % w;
        const y = (p - x) / w;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
              const ni = (ny * w + nx) * 4;
              if (buf[ni] > 244 && buf[ni + 1] > 244 && buf[ni + 2] > 244) whiteNeighbors++;
            }
          }
        }
        if (whiteNeighbors >= 20) bgMask[p] = 1;
      }
    }
  }

  // Apply alpha + 2-pass edge fringe softening & color decontamination
  for (let p = 0; p < w * h; p++) {
    const idx = p * 4;
    if (bgMask[p]) {
      buf[idx + 3] = 0;
    } else if (mode === 'green') {
      // Gentle global green despill on white/silver characters so zero green reflection remains
      const r = buf[idx], g = buf[idx + 1], b = buf[idx + 2];
      const maxRB = Math.max(r, b);
      if (g > maxRB + 6) {
        buf[idx + 1] = Math.round(maxRB + (g - maxRB) * 0.25);
      }
    }
  }

  // Soften 1-2px border touching transparent pixels & strip white/green halo
  const alphaCopy = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) alphaCopy[p] = buf[p * 4 + 3];

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (alphaCopy[p] === 0) continue;
      let emptyCount = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (alphaCopy[(y + dy) * w + (x + dx)] === 0) emptyCount++;
        }
      }
      if (emptyCount > 0) {
        const idx = p * 4;
        const r = buf[idx], g = buf[idx + 1], b = buf[idx + 2];
        if (mode === 'white') {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (lum > 205 && sat < 35) {
            const keep = Math.max(0, 1 - (lum - 190) / 65);
            buf[idx + 3] = Math.round(255 * keep * (1 - emptyCount * 0.08));
            // Darken white-fringe pixel slightly toward warm earth tone to eliminate white halo
            buf[idx] = Math.round(r * 0.72);
            buf[idx + 1] = Math.round(g * 0.68);
            buf[idx + 2] = Math.round(b * 0.62);
          } else {
            buf[idx + 3] = Math.round(255 * (1 - emptyCount * 0.05));
          }
        } else {
          const greenDom = g - Math.max(r, b);
          if (greenDom > 6) {
            buf[idx + 1] = Math.max(r, b);
            buf[idx + 3] = Math.round(255 * Math.max(0.1, 1 - greenDom / 32));
          } else {
            buf[idx + 3] = Math.round(255 * (1 - emptyCount * 0.06));
          }
        }
      }
    }
  }

  // Compute tight bounding box of non-transparent pixels (alpha > 20)
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (buf[(y * w + x) * 4 + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    throw new Error(`Empty crop after background removal for ${inputPath}`);
  }

  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  await sharp(buf, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: cropX, top: cropY, width: cropW, height: cropH })
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
    .png({ compressionLevel: 9, palette: false })
    .toFile(outPath);

  return { cropW, cropH };
}

async function makeHeroPortrait(cleanPngPath, outPath, opts = {}) {
  const meta = await sharp(cleanPngPath).metadata();
  const w = meta.width || 240;
  const h = meta.height || 240;
  const { focusX = 0.5, focusY = 0, scale = 0.62 } = opts;
  // Crop commanding square bust portrait focused cleanly on hero face & crown
  const size = Math.max(48, Math.min(w, h, Math.round(Math.max(w, h) * scale)));
  const maxLeft = Math.max(0, w - size);
  const maxTop = Math.max(0, h - size);
  const left = Math.max(0, Math.min(maxLeft, Math.round(w * focusX - size / 2)));
  const top = Math.max(0, Math.min(maxTop, Math.round(h * focusY)));

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(cleanPngPath)
    .extract({ left, top, width: Math.min(size, w - left), height: Math.min(size, h - top) })
    .resize(160, 160, { fit: 'cover', position: 'top' })
    .png({ compressionLevel: 9 })
    .toFile(outPath);
}

async function processMapPanorama(srcPath, outPath, trimLeftPct = 0, trimRightPct = 0) {
  const meta = await sharp(srcPath).metadata();
  const w = meta.width || 1280;
  const h = meta.height || 720;
  const left = Math.max(0, Math.round(w * trimLeftPct));
  const right = Math.max(0, Math.round(w * trimRightPct));
  const cropW = Math.max(16, w - left - right);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(srcPath)
    .extract({ left, top: 0, width: cropW, height: h })
    .resize(1280, 560, { fit: 'cover', position: 'center' })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(outPath);
}

async function main() {
  const onlyNewHeroes = process.argv.includes('--only-new-heroes');
  const onlyNewMaps = process.argv.includes('--only-new-maps');
  console.log(
    onlyNewMaps
      ? 'Processing 4 new v2.1 biome maps & mountain sprite...'
      : onlyNewHeroes
      ? 'Processing 4 new v1.2 photorealistic heroes...'
      : 'Processing photorealistic Three Kingdoms assets...'
  );

  const newMaps = [
    {
      out: 'map/mountain_valley.jpg',
      src: path.join(ARTIFACT_DIR, 'map_mountain_valley_v3_1796131956701.jpg'),
      trimLeft: 0.068,
      trimRight: 0.062
    },
    {
      out: 'map/yangtze_river.jpg',
      src: path.join(ARTIFACT_DIR, 'map_yangtze_river_v2_1796131941649.jpg'),
      trimLeft: 0.055,
      trimRight: 0.055
    },
    {
      out: 'map/frontier_bastion.jpg',
      src: path.join(ARTIFACT_DIR, 'map_frontier_bastion_1796131888584.jpg'),
      trimLeft: 0.055,
      trimRight: 0.055
    }
  ];
  const mountainSrc = path.join(ARTIFACT_DIR, 'terrain_mountain_1796131850223.jpg');

  const processNewBiomeAssets = async () => {
    for (const m of newMaps) {
      await processMapPanorama(m.src, path.join(OUT_DIR, m.out), m.trimLeft, m.trimRight);
      console.log(`✓ ${m.out} (1280x560)`);
    }
    await removeBackgroundToPng(mountainSrc, path.join(OUT_DIR, 'terrain/mountain.png'), {
      mode: 'white',
      maxSize: 256
    });
    console.log('✓ terrain/mountain.png (<=256x256)');
  };

  if (onlyNewMaps) {
    await processNewBiomeAssets();
    console.log('4 NEW BIOME MAP & MOUNTAIN ASSETS PROCESSED SUCCESSFULLY!');
    return;
  }

  const newHeroes = [
    {
      id: 'lubu',
      mode: 'white',
      src: path.join(ARTIFACT_DIR, 'hero_lubu_elevated_1796113599601.jpg'),
      portrait: { focusX: 0.52, focusY: 0.14, scale: 0.44 }
    },
    {
      id: 'diaochan',
      mode: 'white',
      src: path.join(ARTIFACT_DIR, 'hero_diaochan_1796113562394.jpg'),
      portrait: { focusX: 0.36, focusY: 0.0, scale: 0.46 }
    },
    {
      id: 'huangzhong',
      mode: 'white',
      src: path.join(ARTIFACT_DIR, 'hero_huangzhong_final_1796113624473.jpg'),
      portrait: { focusX: 0.36, focusY: 0.07, scale: 0.48 }
    },
    {
      id: 'sunshangxiang',
      mode: 'white',
      src: path.join(ARTIFACT_DIR, 'hero_sunshangxiang_1796113625027.jpg'),
      portrait: { focusX: 0.58, focusY: 0.03, scale: 0.50 }
    }
  ];

  if (onlyNewHeroes) {
    fs.mkdirSync(path.join(OUT_DIR, 'portraits'), { recursive: true });
    for (const h of newHeroes) {
      const out = path.join(OUT_DIR, `heroes/${h.id}.png`);
      await removeBackgroundToPng(h.src, out, { mode: h.mode, maxSize: 280 });
      await makeHeroPortrait(out, path.join(OUT_DIR, `portraits/${h.id}.png`), h.portrait);
      console.log(`✓ heroes/${h.id}.png + portrait`);
    }
    console.log('4 NEW HERO ASSETS PROCESSED SUCCESSFULLY!');
    return;
  }

  // 1. Battlefield Panorama Backdrop (1280 x 560)
  const mapSrc = findLatest('battlefield_base');
  fs.mkdirSync(path.join(OUT_DIR, 'map'), { recursive: true });
  await sharp(mapSrc)
    .resize(1280, 560, { fit: 'cover', position: 'center' })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(path.join(OUT_DIR, 'map/battlefield_base.jpg'));
  console.log('✓ map/battlefield_base.jpg');

  // 2. Terrain Textures
  fs.mkdirSync(path.join(OUT_DIR, 'terrain'), { recursive: true });
  await sharp(findLatest('terrain_water'))
    .resize(256, 256, { fit: 'cover' })
    .webp({ quality: 86 })
    .toFile(path.join(OUT_DIR, 'terrain/water.webp'));
  console.log('✓ terrain/water.webp');

  await sharp(findLatest('terrain_oilgrass'))
    .resize(256, 256, { fit: 'cover' })
    .webp({ quality: 86 })
    .toFile(path.join(OUT_DIR, 'terrain/oilgrass.webp'));
  console.log('✓ terrain/oilgrass.webp');

  await removeBackgroundToPng(
    findLatest('terrain_highland'),
    path.join(OUT_DIR, 'terrain/highland.png'),
    { mode: 'white', maxSize: 256 }
  );
  console.log('✓ terrain/highland.png');

  await processNewBiomeAssets();

  // 3. 6 Buildings + thumbnails
  fs.mkdirSync(path.join(OUT_DIR, 'portraits'), { recursive: true });
  const buildings = ['granary', 'foundry', 'barricade', 'arrow_tower', 'barracks', 'trebuchet'];
  for (const id of buildings) {
    const out = path.join(OUT_DIR, `buildings/${id}.png`);
    await removeBackgroundToPng(findLatest(`bld_${id}`), out, { mode: 'white', maxSize: 240 });
    await sharp(out)
      .resize(140, 110, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toFile(path.join(OUT_DIR, `portraits/bld_${id}.png`));
    console.log(`✓ buildings/${id}.png + thumb`);
  }

  // 4. 12 Heroes + Portraits (8 original + 4 pinned v1.2 additions)
  const heroes = [
    { id: 'liubei', mode: 'white' },
    { id: 'guanyu', mode: 'white' },
    { id: 'zhangfei', mode: 'white' },
    { id: 'zhugeliang', mode: 'green' },
    { id: 'zhouyu', mode: 'white' },
    { id: 'zhaoyun', mode: 'green' },
    { id: 'caocao', mode: 'white' },
    { id: 'guojia', mode: 'white' },
    ...newHeroes
  ];
  for (const h of heroes) {
    const out = path.join(OUT_DIR, `heroes/${h.id}.png`);
    const src = h.src || findLatest(`hero_${h.id}`);
    await removeBackgroundToPng(src, out, { mode: h.mode, maxSize: 280 });
    await makeHeroPortrait(out, path.join(OUT_DIR, `portraits/${h.id}.png`), h.portrait);
    console.log(`✓ heroes/${h.id}.png + portrait`);
  }

  // 5. Ally & Enemy Units
  const units = [
    'ally_footman',
    'ally_elite',
    'ally_cavalry',
    'enemy_infantry',
    'enemy_archer',
    'enemy_cavalry',
    'enemy_ram'
  ];
  for (const u of units) {
    const out = path.join(OUT_DIR, `units/${u}.png`);
    await removeBackgroundToPng(findLatest(u), out, { mode: 'white', maxSize: 220 });
    console.log(`✓ units/${u}.png`);
  }

  // 6. 4 Bosses
  const bosses = [
    { id: 'boss_huaxiong', src: findLatest('boss_huaxiong') },
    { id: 'boss_xiahoudun', src: path.join(ARTIFACT_DIR, 'boss_xiahoudun_1796099215712.jpg') },
    { id: 'boss_caoren', src: findLatest('boss_caoren_final') },
    { id: 'boss_caocao_ship', src: findLatest('boss_caocao_ship') }
  ];
  for (const b of bosses) {
    const out = path.join(OUT_DIR, `bosses/${b.id}.png`);
    await removeBackgroundToPng(b.src, out, { mode: 'white', maxSize: 320 });
    console.log(`✓ bosses/${b.id}.png`);
  }

  console.log('ALL 29 PHOTOREALISTIC ASSETS PROCESSED SUCCESSFULLY!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
