/* Дикий Край — мир: генерация, тайлы, деревья, сохранение. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C, U = DK.U, B = DK.B;
  const W = C.W, H = C.H, SEA = C.SEA;

  const LAVA_Y = H - 14;
  const BIOME = { FOREST: 0, SNOW: 1, DESERT: 2 };

  function isOpaque(id) { return !!DK.blocks[id].opaque; }
  function isSolid(id) { return !!DK.blocks[id].solid; }

  class World {
    constructor(seed) {
      this.seed = (seed >>> 0) || 1;
      this.tiles = new Uint8Array(W * H);
      this.top = new Int16Array(W);       // первый непрозрачный тайл сверху (для света)
      this.surface = new Int16Array(W);   // исходная высота поверхности (для фона пещер)
      this.biome = new Uint8Array(W);
      this.spawnTX = Math.floor(W / 2);
      this.spawn = { x: (this.spawnTX + 0.5) * C.TS, y: 0 };
      this.clock = 0;                     // секунды с начала мира (0 — рассвет)
      this.saplings = new Map();          // index -> { t, dur }
      this.rng = U.mulberry32(this.seed);
    }

    idx(x, y) { return y * W + x; }
    inBounds(x, y) { return x >= 0 && x < W && y >= 0 && y < H; }

    get(x, y) {
      if (y < 0) return B.AIR;
      if (x < 0 || x >= W || y >= H) return B.BEDROCK;
      return this.tiles[y * W + x];
    }

    rawSet(x, y, id) {
      if (x < 0 || x >= W || y < 0 || y >= H) return;
      const i = y * W + x;
      this.tiles[i] = id;
      const sap = this.saplings.get(i);
      if (sap && id !== B.SAPLING) this.saplings.delete(i);
    }

    // Изменение тайла с обновлением карты освещения и саженцев
    set(x, y, id, silent) {
      if (x < 0 || x >= W || y < 0 || y >= H) return;
      const i = y * W + x;
      const prev = this.tiles[i];
      if (prev === id) return;
      this.tiles[i] = id;
      if (prev === B.SAPLING) this.saplings.delete(i);
      if (id === B.SAPLING) this.saplings.set(i, { t: 0, dur: 30 + Math.random() * 20 });
      this.refreshTop(x);
    }

    refreshTop(x) {
      let y = 0;
      while (y < H && !isOpaque(this.tiles[y * W + x])) y++;
      this.top[x] = y;
    }

    refreshAllTop() { for (let x = 0; x < W; x++) this.refreshTop(x); }

    isSolidAt(x, y) { return isSolid(this.get(x, y)); }
    isOpaqueAt(x, y) { return isOpaque(this.get(x, y)); }

    // ---------- Генерация ----------
    generate() {
      const seed = this.seed, tiles = this.tiles;
      tiles.fill(B.AIR);
      const heights = new Int16Array(W);
      const sx = this.spawnTX;
      const edgeR = U.mulberry32(seed ^ 0x9e3779b9);

      // 1. Высоты и биомы
      for (let x = 0; x < W; x++) {
        const nx = x / W;
        const bn = nx + (U.fbm1(x * 0.016, seed + 51, 3) - 0.5) * 0.11 + 0.015;
        let bio = BIOME.FOREST;
        if (bn > 0.09 && bn < 0.255) bio = BIOME.SNOW;
        else if (bn > 0.675 && bn < 0.855) bio = BIOME.DESERT;
        this.biome[x] = bio;

        const big = (U.fbm1(x * 0.013, seed + 23, 4) - 0.5) * 30;
        const mid = (U.fbm1(x * 0.041, seed + 37, 3) - 0.5) * 10;
        const fine = (U.fbm1(x * 0.11, seed + 67, 2) - 0.5) * 3;
        let hF = 63 + big + mid + fine;
        if (bio === BIOME.DESERT) {
          const dunes = Math.sin(x * 0.13 + U.noise1(x * 0.03, seed + 91) * 5) * 2.2;
          hF = U.lerp(hF, 67.5 + dunes + mid * 0.3, 0.82);
        } else if (bio === BIOME.SNOW) {
          hF = U.lerp(hF, 61.5 + big * 1.12 + mid * 0.6, 0.55);
        }
        // Поляна для спавна
        const dSpawn = Math.abs(x - sx);
        const flat = 1 - U.smoothstep(4, 16, dSpawn);
        hF = U.lerp(hF, 61.6, flat);
        // Горы по краям мира
        let e = Math.max(0, 11 - x, x - (W - 12));
        if (e > 0) hF -= e * e * 0.72;
        let h = Math.round(U.clamp(hF, 20, SEA + 11));
        heights[x] = h;
        this.surface[x] = h;
      }
      // Слегка сгладим резкие ступеньки (кроме краёв)
      for (let x = 12; x < W - 12; x++) {
        const a = heights[x - 1], b = heights[x], c = heights[x + 1];
        if (Math.abs(b - a) > 2 && Math.abs(b - c) > 2) {
          heights[x] = Math.round((a + c) / 2);
          this.surface[x] = heights[x];
        }
      }

      // 2. Заполнение породой
      for (let x = 0; x < W; x++) {
        const h = heights[x], bio = this.biome[x];
        const beach = bio === BIOME.FOREST && h >= SEA - 2 && h <= SEA + 2;
        const r = U.mulberry32(seed + x * 7759 + 13);
        const soilDepth = bio === BIOME.DESERT ? 5 + Math.floor(r() * 4) : 4 + Math.floor(r() * 4);
        const sandDepth = soilDepth + 6 + Math.floor(r() * 4);
        for (let y = h; y < H; y++) {
          let id = B.STONE;
          const d = y - h;
          if (bio === BIOME.DESERT || beach) {
            if (d === 0) id = B.SAND;
            else if (d < soilDepth) id = B.SAND;
            else if (d < sandDepth) id = B.SANDSTONE;
            else if (d < sandDepth + 12 && r() < 0.18) id = B.SANDSTONE;
            else id = B.STONE;
            if (beach && d >= soilDepth) id = d < soilDepth + 3 ? B.SANDSTONE : B.STONE;
          } else if (bio === BIOME.SNOW) {
            if (d === 0) id = B.SNOW;
            else if (d < soilDepth) id = r() < 0.35 ? B.SNOW : B.DIRT;
            else if (d < soilDepth + 3 + r() * 5) id = B.DIRT;
            else if (d < 46 && r() < 0.085) id = B.ICE;
            else id = B.STONE;
          } else {
            if (d === 0) id = B.GRASS;
            else if (d < soilDepth) id = B.DIRT;
            else if (d < soilDepth + 1 + r() * 3) id = B.DIRT;
            else if (d < 40 && r() < 0.045) id = B.DIRT;
            else id = B.STONE;
          }
          tiles[y * W + x] = id;
        }
        // Адский камень на дне (неровный)
        const bedTop = H - 3 - (edgeR() < 0.5 ? 1 : 0);
        for (let y = bedTop; y < H; y++) tiles[y * W + x] = B.BEDROCK;
      }

      // 3. Пещеры (шумовые каверны)
      for (let x = 6; x < W - 6; x++) {
        const h = heights[x];
        for (let y = h + 7; y < H - 5; y++) {
          const n1 = U.fbm2(x * 0.047, y * 0.075, seed + 301, 4, 2, 0.52);
          const n2 = U.fbm2(x * 0.028 + 40, y * 0.052 + 11, seed + 401, 3, 2, 0.5);
          const depth = U.clamp((y - 80) / 72, 0, 1);
          const thr = U.lerp(0.625, 0.565, depth);
          // Две системы пещер: округлые залы и вытянутые ходы
          if (n1 > thr || (Math.abs(n2 - 0.5) < 0.035 * (0.6 + depth) && n1 > 0.585 - depth * 0.03)) {
            if (tiles[y * W + x] !== B.BEDROCK) tiles[y * W + x] = B.AIR;
          }
        }
      }

      // 4. Червеобразные туннели и входы в пещеры
      const carveBlob = (cx, cy, rad) => {
        const x0 = Math.floor(cx - rad), x1 = Math.ceil(cx + rad), y0 = Math.floor(cy - rad), y1 = Math.ceil(cy + rad);
        for (let y = Math.max(8, y0); y <= Math.min(H - 6, y1); y++) for (let x = Math.max(4, x0); x <= Math.min(W - 5, x1); x++) {
          const dx = x - cx, dy = (y - cy) * 1.12;
          if (dx * dx + dy * dy <= rad * rad) {
            const id = tiles[y * W + x];
            if (id !== B.BEDROCK && id !== B.WATER && id !== B.LAVA) tiles[y * W + x] = B.AIR;
          }
        }
      };
      const worm = (startX, startY, angle, length, rad, drift) => {
        let x = startX, y = startY, a = angle;
        for (let i = 0; i < length; i++) {
          const rr = rad * (0.72 + 0.3 * Math.sin(i * 0.42 + startX));
          carveBlob(x, y, rr);
          a += Math.sin(i * 0.33 + startX * 0.7) * 0.17 * drift + (edgeR() - 0.5) * 0.24;
          // Тяготение к горизонтали на глубине
          if (y > 100) a += Math.cos(a) > 0 ? 0 : Math.PI;
          a = U.clamp(a, -Math.PI * 0.92, Math.PI * 0.92);
          x += Math.cos(a) * 0.95;
          y += Math.sin(a) * 0.72 * (y > 145 ? 0.6 : 1);
          if (x < 8 || x > W - 9 || y > H - 9) break;
          if (y < 3) y = 3;
        }
      };
      // Глубинные туннели
      for (let i = 0; i < 30; i++) {
        const x = 14 + Math.floor(edgeR() * (W - 28));
        const minY = heights[x] + 14;
        const y = minY + Math.floor(edgeR() * Math.max(10, 138 - minY));
        const ang = edgeR() < 0.5 ? 0 : Math.PI;
        worm(x, y, ang + (edgeR() - 0.5) * 0.8, 26 + Math.floor(edgeR() * 58), 1.15 + edgeR() * 1.5, 1);
      }
      // Входы с поверхности (только в сухих местах)
      let entrances = 0;
      for (let attempt = 0; attempt < 60 && entrances < 9; attempt++) {
        const x = 16 + Math.floor(edgeR() * (W - 32));
        if (heights[x] > SEA - 6 || Math.abs(x - sx) < 26) continue;
        if (x % 3 !== 0) continue;
        worm(x, heights[x] + 1, Math.PI / 2 + (edgeR() - 0.5) * 0.35, 28 + Math.floor(edgeR() * 34), 1.15 + edgeR() * 0.45, 0.8);
        entrances++;
      }

      // 5. Руды
      const vein = (blockId, count, minY, maxY, minS, maxS) => {
        for (let i = 0; i < count; i++) {
          let x = 5 + Math.floor(edgeR() * (W - 10));
          let y = minY + Math.floor(edgeR() * Math.max(1, maxY - minY));
          const size = minS + Math.floor(edgeR() * (maxS - minS + 1));
          for (let k = 0; k < size; k++) {
            if (x > 3 && x < W - 4 && y > heights[x] + 5 && y < H - 5 && tiles[y * W + x] === B.STONE) {
              tiles[y * W + x] = blockId;
            }
            const dir = Math.floor(edgeR() * 4);
            if (dir === 0) x++; else if (dir === 1) x--; else if (dir === 2) y++; else y--;
            if (edgeR() < 0.3) y += edgeR() < 0.5 ? -1 : 1;
          }
        }
      };
      vein(B.COAL_ORE, 175, SEA + 6, H - 10, 5, 10);
      vein(B.COPPER_ORE, 140, SEA + 5, 128, 4, 8);
      vein(B.IRON_ORE, 112, SEA + 18, H - 9, 4, 8);
      vein(B.GOLD_ORE, 62, 112, H - 9, 3, 6);
      vein(B.CRYSTAL_ORE, 46, 136, H - 8, 3, 5);

      // 6. Вода до уровня моря
      for (let x = 0; x < W; x++) {
        const h = heights[x];
        for (let y = SEA; y < h; y++) {
          if (tiles[y * W + x] === B.AIR) tiles[y * W + x] = B.WATER;
        }
      }
      // 7. Лавовые озёра в глубине
      for (let x = 4; x < W - 4; x++) for (let y = LAVA_Y; y < H - 4; y++) {
        const i = y * W + x;
        if (tiles[i] === B.AIR) tiles[i] = B.LAVA;
      }

      // 8. Деревья, кактусы, трава, цветы
      const setIfAir = (x, y, id) => {
        if (x < 1 || x >= W - 1 || y < 1 || y >= H) return false;
        if (tiles[y * W + x] === B.AIR) { tiles[y * W + x] = id; return true; }
        return false;
      };
      const leafDisk = (cx, cy, rx, ry, leafId, r) => {
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          const dx = (x - cx) / rx, dy = (y - cy) / ry;
          const d = dx * dx + dy * dy;
          if (d <= 1.0 + (r() - 0.5) * 0.25) setIfAir(x, y, leafId);
        }
      };
      const growTree = (tx, groundY, style, height, r) => {
        // groundY — тайл земли; ствол растёт вверх от groundY-1
        const th = height;
        const baseY = groundY - 1, topY = baseY - th + 1;
        for (let y = baseY; y >= topY; y--) setIfAir(tx, y, B.WOOD);
        if (style === 'pine') {
          for (let dy = -2; dy <= 5; dy++) {
            const hw = dy < -1 ? 0 : Math.min(3, Math.floor((dy + 2.2) / 1.45));
            for (let dx = -hw; dx <= hw; dx++) {
              if (dx === 0 && dy >= 0 && dy <= 2) continue;
              if (hw >= 3 && Math.abs(dx) === hw && r() < 0.35) continue;
              if (dx === 0 && dy < 0) continue;
              setIfAir(tx + dx, topY + dy, B.PINE_LEAVES);
            }
          }
          setIfAir(tx, topY - 2, B.PINE_LEAVES);
          setIfAir(tx, topY - 1, B.PINE_LEAVES);
        } else {
          const cy = topY + 0.6;
          leafDisk(tx + 0.5, cy, 3.1 + r() * 0.4, 2.25 + r() * 0.35, B.LEAVES, r);
          leafDisk(tx + (r() < 0.5 ? -1.8 : 1.8), cy + 0.8, 2.0, 1.55, B.LEAVES, r);
        }
      };
      this._growTree = growTree;

      for (let x = 12; x < W - 12; x++) {
        const h = heights[x], bio = this.biome[x];
        const top = tiles[h * W + x];
        if (bio === BIOME.FOREST && top === B.GRASS && h > SEA + 1) {
          if (Math.abs(x - sx) > 3 && edgeR() < 0.16 && tiles[(h - 1) * W + x] === B.AIR) {
            const th = 4 + Math.floor(edgeR() * 4);
            growTree(x, h, 'oak', th, edgeR);
            x += 1 + Math.floor(edgeR() * 3);
            continue;
          }
        } else if (bio === BIOME.SNOW && top === B.SNOW && h > SEA + 1) {
          if (Math.abs(x - sx) > 2 && edgeR() < 0.19 && tiles[(h - 1) * W + x] === B.AIR) {
            const th = 5 + Math.floor(edgeR() * 4);
            growTree(x, h, 'pine', th, edgeR);
            x += 1 + Math.floor(edgeR() * 2);
            continue;
          }
        } else if (bio === BIOME.DESERT && top === B.SAND && h > SEA + 1) {
          if (Math.abs(x - sx) > 2 && edgeR() < 0.075 && tiles[(h - 1) * W + x] === B.AIR) {
            const ch = 3 + Math.floor(edgeR() * 3);
            for (let k = 1; k <= ch; k++) setIfAir(x, h - k, B.CACTUS);
            x += 2 + Math.floor(edgeR() * 3);
            continue;
          }
        }
      }
      // Наземные растения
      for (let x = 8; x < W - 8; x++) {
        const h = heights[x], bio = this.biome[x];
        const top = tiles[h * W + x];
        const above = (h - 1) * W + x;
        if (tiles[above] !== B.AIR) continue;
        const r = edgeR();
        if (bio === BIOME.FOREST && top === B.GRASS) {
          if (r < 0.115) tiles[above] = B.FLOWER;
          else if (r < 0.36) tiles[above] = B.TALL_GRASS;
        } else if (bio === BIOME.SNOW && top === B.SNOW) {
          if (r < 0.04) tiles[above] = B.TALL_GRASS;
        } else if (bio === BIOME.DESERT && top === B.SAND) {
          if (r < 0.03) tiles[above] = B.TALL_GRASS;
        }
      }
      // Подземные грибы на полу пещер
      for (let y = SEA + 8; y < LAVA_Y - 2; y++) for (let x = 6; x < W - 6; x++) {
        if (tiles[y * W + x] !== B.AIR) continue;
        const below = tiles[(y + 1) * W + x];
        if (below !== B.STONE && below !== B.DIRT && below !== B.SANDSTONE) continue;
        if (y <= heights[x] + 6) continue;
        if (edgeR() < 0.0038) tiles[y * W + x] = B.MUSHROOM;
      }

      // 9. Спавн и служебные массивы
      const sh = heights[sx];
      for (let dy = 1; dy <= 3; dy++) for (let dx = -2; dx <= 2; dx++) {
        const id = tiles[(sh - dy) * W + sx + dx];
        if (id !== B.AIR && id !== B.FLOWER && id !== B.TALL_GRASS) tiles[(sh - dy) * W + sx + dx] = B.AIR;
      }
      this.spawnTX = sx;
      this.spawn = { x: (sx + 0.5) * C.TS, y: sh * C.TS };
      this.clock = 0.085 * C.DAY_LENGTH;
      this.saplings.clear();
      this.refreshAllTop();
      return this;
    }

    // Превратить саженец в дерево (или вернуть false, если не хватает места)
    growTreeAt(tx, ty) {
      let ground = ty + 1;
      while (ground < H && !isSolid(this.get(tx, ground))) ground++;
      if (ground >= H) return false;
      const gid = this.get(tx, ground);
      if (gid !== B.GRASS && gid !== B.DIRT) return false;
      for (let k = 1; k <= 5; k++) {
        if (this.get(tx, ty - k + 1) !== B.AIR && this.get(tx, ty - k + 1) !== B.SAPLING) {
          // допускаем листву/траву над саженцем
          const id = this.get(tx, ty - k + 1);
          if (id !== B.TALL_GRASS && id !== B.FLOWER && id !== B.LEAVES) return false;
        }
      }
      const r = U.mulberry32((tx * 7919 + ty * 104729 + this.seed) >>> 0);
      const isSnow = this.biome[tx] === BIOME.SNOW;
      const style = isSnow ? 'pine' : 'oak';
      const th = style === 'pine' ? 6 + Math.floor(r() * 3) : 5 + Math.floor(r() * 3);
      const baseY = ground - 1, topY = baseY - th + 1;
      for (let y = baseY; y >= topY; y--) this.set(tx, y, B.WOOD);
      if (style === 'pine') {
        for (let dy = -2; dy <= 5; dy++) {
          const hw = dy < -1 ? 0 : Math.min(3, Math.floor((dy + 2.2) / 1.45));
          for (let dx = -hw; dx <= hw; dx++) {
            if (dx === 0 && dy >= 0 && dy <= 2) continue;
            if (hw >= 3 && Math.abs(dx) === hw && r() < 0.35) continue;
            if (dx === 0 && dy < 0) continue;
            if (this.get(tx + dx, topY + dy) === B.AIR) this.set(tx + dx, topY + dy, B.PINE_LEAVES);
          }
        }
        if (this.get(tx, topY - 1) === B.AIR) this.set(tx, topY - 1, B.PINE_LEAVES);
        if (this.get(tx, topY - 2) === B.AIR) this.set(tx, topY - 2, B.PINE_LEAVES);
      } else {
        const leafDisk = (cx, cy, rx, ry) => {
          for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            const dx = (x - cx) / rx, dy = (y - cy) / ry;
            if (dx * dx + dy * dy <= 1 + (r() - 0.5) * 0.25 && this.get(x, y) === B.AIR) this.set(x, y, B.LEAVES);
          }
        };
        leafDisk(tx + 0.5, topY + 0.6, 3.1 + r() * 0.4, 2.25 + r() * 0.35);
        leafDisk(tx + (r() < 0.5 ? -1.8 : 1.8), topY + 1.4, 2.0, 1.55);
      }
      return true;
    }

    // Срубить ствол и осыпать листву; возвращает число удалённых блоков
    fellTree(tx, ty) {
      const wood = [], leaves = [];
      // Ствол вверх
      let y = ty;
      while (y >= 0 && this.get(tx, y) === B.WOOD) {
        wood.push([tx, y]);
        this.set(tx, y, B.AIR);
        y--;
      }
      // Также ствол вниз, если игрок срубил середину (на случай разрушенной земли)
      y = ty + 1;
      while (y < H && this.get(tx, y) === B.WOOD) {
        wood.push([tx, y]);
        this.set(tx, y, B.AIR);
        y++;
      }
      // Листва в радиусе от верхушки и ствола
      const seen = new Set();
      const scan = (cx, cy, rad) => {
        for (let yy = cy - rad; yy <= cy + rad; yy++) for (let xx = cx - rad; xx <= cx + rad; xx++) {
          if ((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) > rad * rad + 1) continue;
          const k = yy * W + xx;
          if (seen.has(k)) continue;
          const id = this.get(xx, yy);
          if (id === B.LEAVES || id === B.PINE_LEAVES) {
            seen.add(k);
            leaves.push([xx, yy, id]);
            this.set(xx, yy, B.AIR);
          }
        }
      };
      for (const [wx, wy] of wood) scan(wx, wy, 3.4);
      for (let k = 0; k < leaves.length; k++) {
        const [lx, ly] = leaves[k];
        scan(lx, ly, 1.8);
      }
      return { wood, leaves };
    }

    // ---------- Обновление мира ----------
    update(dt) {
      this.clock += dt;
      if (this.saplings.size === 0) return;
      for (const [i, s] of Array.from(this.saplings.entries())) {
        // саженец могли срубить/заменить — карта уже очищается в set/rawSet
        const tx = i % W, ty = (i / W) | 0;
        if (this.tiles[i] !== B.SAPLING) { this.saplings.delete(i); continue; }
        s.t += dt;
        if (s.t < s.dur) continue;
        if (this.growTreeAt(tx, ty)) {
          // дерево выросло: уведомляем игру для эффекта
          if (this.onTreeGrown) this.onTreeGrown(tx, ty);
        } else {
          s.t = s.dur * 0.45; // не хватило места — попробуем позже
        }
      }
    }

    // ---------- Сохранение ----------
    serialize() {
      const surf = btoa(String.fromCharCode.apply(null, Array.from(this.surface)));
      const bio = btoa(String.fromCharCode.apply(null, Array.from(this.biome)));
      const saps = [];
      for (const [i, s] of this.saplings) saps.push([i, Math.round(s.t * 10) / 10, Math.round(s.dur * 10) / 10]);
      return {
        v: 1, seed: this.seed, clock: this.clock, tiles: U.encodeTiles(this.tiles),
        surf, bio, spawnTX: this.spawnTX, saps, ts: Date.now()
      };
    }

    static deserialize(data) {
      if (!data || data.v !== 1 || !data.tiles) return null;
      try {
        const w = new World(data.seed);
        const tiles = U.decodeTiles(data.tiles, W * H);
        if (tiles.length !== W * H) return null;
        w.tiles = tiles;
        w.clock = +data.clock || 0;
        w.spawnTX = data.spawnTX | 0;
        if (data.surf) {
          const s = atob(data.surf);
          for (let x = 0; x < W; x++) w.surface[x] = s.charCodeAt(x) || 60;
        } else for (let x = 0; x < W; x++) w.surface[x] = 64;
        if (data.bio) {
          const b = atob(data.bio);
          for (let x = 0; x < W; x++) w.biome[x] = b.charCodeAt(x) || 0;
        }
        if (Array.isArray(data.saps)) {
          w.saplings.clear();
          for (const s of data.saps) w.saplings.set(s[0], { t: +s[1] || 0, dur: +s[2] || 40 });
        }
        w.refreshAllTop();
        let sy = 0;
        while (sy < H && !isSolid(w.get(w.spawnTX, sy))) sy++;
        w.spawn = { x: (w.spawnTX + 0.5) * C.TS, y: sy * C.TS };
        return w;
      } catch (e) { return null; }
    }
  }

  World.LAVA_Y = LAVA_Y;
  World.BIOME = BIOME;
  World.isOpaque = isOpaque;
  World.isSolid = isSolid;
  DK.World = World;
})();
