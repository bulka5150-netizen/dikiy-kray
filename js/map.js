/* Дикий Край — карта мира (отрисовка на canvas) и привязка к UI. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C, U = DK.U, B = DK.B;

  const MAP_COL = {
    [B.AIR]: [0, 0, 0], [B.GRASS]: [98, 168, 74], [B.DIRT]: [122, 81, 51], [B.STONE]: [139, 144, 152],
    [B.WOOD]: [107, 69, 43], [B.LEAVES]: [78, 154, 68], [B.SAND]: [227, 200, 140], [B.SANDSTONE]: [185, 154, 99],
    [B.SNOW]: [238, 245, 251], [B.ICE]: [169, 220, 240], [B.COAL_ORE]: [52, 54, 60], [B.COPPER_ORE]: [208, 127, 69],
    [B.IRON_ORE]: [201, 165, 141], [B.GOLD_ORE]: [255, 210, 74], [B.CRYSTAL_ORE]: [196, 140, 255],
    [B.WATER]: [63, 143, 214], [B.LAVA]: [242, 106, 27], [B.TORCH]: [255, 207, 90], [B.WORKBENCH]: [185, 133, 82],
    [B.PLANKS]: [185, 133, 82], [B.STONE_BRICKS]: [138, 143, 151], [B.PLATFORM]: [185, 133, 82],
    [B.CACTUS]: [74, 154, 88], [B.PINE_LEAVES]: [61, 122, 99], [B.FLOWER]: [255, 123, 134],
    [B.TALL_GRASS]: [111, 174, 74], [B.MUSHROOM]: [224, 138, 114], [B.SAPLING]: [111, 174, 74],
    [B.BEDROCK]: [48, 50, 60], [B.CAMPFIRE]: [255, 178, 56], [B.GLASS]: [191, 230, 245]
  };
  const SKY_DAY_TOP = [92, 160, 222], SKY_DAY_BOT = [176, 224, 246];
  const SKY_NIGHT_TOP = [14, 22, 52], SKY_NIGHT_BOT = [36, 54, 96];

  DK.UI.prototype.showMap = function (game) {
    const canvas = this.el['map-canvas'];
    const ctx = canvas.getContext('2d');
    const world = game.world, p = game.player;
    if (!world) return;
    const scale = 2, cw = C.W * scale, ch = C.H * scale;
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const img = ctx.createImageData(cw, ch);
    const data = img.data;
    const tiles = world.tiles, surface = world.surface, seed = world.seed;
    const dl = U.clamp(game.daylight, 0, 1);
    const skyTop = U.mixColor(SKY_NIGHT_TOP, SKY_DAY_TOP, dl);
    const skyBot = U.mixColor(SKY_NIGHT_BOT, SKY_DAY_BOT, dl);

    for (let x = 0; x < C.W; x++) {
      const surf = surface[x] || C.SEA;
      for (let y = 0; y < C.H; y++) {
        const id = tiles[y * C.W + x];
        let c;
        if (id === B.AIR) {
          if (y <= surf) {
            const t = U.clamp(y / Math.max(1, surf), 0, 1);
            c = [U.lerp(skyTop[0], skyBot[0], t), U.lerp(skyTop[1], skyBot[1], t), U.lerp(skyTop[2], skyBot[2], t)];
          } else {
            const d = U.clamp((y - surf) / 90, 0, 1);
            c = [U.lerp(34, 10, d), U.lerp(42, 13, d), U.lerp(60, 22, d)];
          }
        } else {
          c = MAP_COL[id] || [150, 150, 150];
          const depth = Math.max(0, y - surf);
          let k = U.clamp(1 - depth * 0.0042, 0.58, 1);
          // лёгкая вариация, чтобы карта не была плоской
          k *= 0.94 + U.hash2(x, y, seed + 5) * 0.12;
          if (id === B.WATER || id === B.LAVA || id === B.TORCH || id === B.CAMPFIRE || id === B.GOLD_ORE || id === B.CRYSTAL_ORE) k = 1;
          c = [c[0] * k, c[1] * k, c[2] * k];
        }
        const r = Math.max(0, Math.min(255, c[0] | 0)), g = Math.max(0, Math.min(255, c[1] | 0)), b = Math.max(0, Math.min(255, c[2] | 0));
        for (let dy = 0; dy < scale; dy++) {
          let o = ((y * scale + dy) * cw + x * scale) * 4;
          for (let dx = 0; dx < scale; dx++) {
            data[o] = r; data[o + 1] = g; data[o + 2] = b; data[o + 3] = 255; o += 4;
          }
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // Метка точки возрождения
    const sx = (world.spawnTX + 0.5) * scale, sy = Math.max(8, (world.surface[world.spawnTX] || C.SEA) * scale);
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(sx, sy - 8); ctx.lineTo(sx - 5, sy + 2); ctx.lineTo(sx + 5, sy + 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(10,15,28,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();

    // Метка игрока
    if (p) {
      const px = U.clamp(p.x / C.TS, 0, C.W - 1) * scale, py = U.clamp((p.y - 26) / C.TS, 0, C.H - 1) * scale;
      const pulse = 5 + Math.sin(game.time * 5) * 1.4;
      ctx.fillStyle = 'rgba(255,106,94,0.25)';
      ctx.beginPath(); ctx.arc(px, py, pulse + 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6a5e';
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = '700 12px "Segoe UI", Tahoma, sans-serif';
      ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,12,22,0.85)';
      ctx.strokeText('Вы', px, py - 11); ctx.fillStyle = '#fff3df'; ctx.fillText('Вы', px, py - 11);
    }
    ctx.restore();

    // Сводка
    const ptx = U.clamp(Math.floor(p.x / C.TS), 0, C.W - 1);
    const bio = world.biome[ptx] || 0;
    const bioName = bio === 1 ? 'Снежные вершины' : bio === 2 ? 'Пустыня' : 'Лес';
    const pty = Math.floor(p.y / C.TS);
    const surf = world.surface[ptx] || C.SEA;
    const depth = pty - surf;
    this.el['map-info'].textContent = `${bioName} · X: ${ptx} · глубина: ${depth > 4 ? depth : 0} · ${U.fmtTime(game.phase)}`;
  };
})();
