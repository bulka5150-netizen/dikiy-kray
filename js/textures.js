/* Дикий Край — процедурные пиксель-арт текстуры блоков, стен, трещин и иконок. */
(function () {
  'use strict';
  const DK = window.DK;
  const B = DK.B, C = DK.C;
  const TS = C.TS;

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w || TS; c.height = h || TS;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return { c, x };
  }
  function px(x, X, Y, W, H, col) { x.fillStyle = col; x.fillRect(X | 0, Y | 0, W | 0, H | 0); }
  function rng(seed) { return DK.U.mulberry32(seed); }
  function speckle(x, r, colors, count, minS, maxS) {
    for (let i = 0; i < count; i++) {
      const s = minS + Math.floor(r() * (maxS - minS + 1));
      px(x, Math.floor(r() * TS), Math.floor(r() * TS), s, s, colors[Math.floor(r() * colors.length)]);
    }
  }

  const tile = {};   // tile[blockId] = [canvas, ...]
  const wall = {};   // wall[biome] = [canvas x4]; wall.deep = [...]
  let crackTex = [];

  // ================= БЛОКИ =================

  function texDirt(x, r) {
    px(x, 0, 0, TS, TS, '#7b5236');
    speckle(x, r, ['#6b452c', '#86593b', '#734b30'], 46, 2, 5);
    speckle(x, r, ['#9b7452', '#5d3c26'], 16, 1, 3);
    for (let i = 0; i < 5; i++) {
      const gx = 2 + Math.floor(r() * 26), gy = 2 + Math.floor(r() * 26);
      px(x, gx, gy, 3, 2, '#a38668'); px(x, gx, gy, 2, 1, '#b79b7c');
    }
  }
  function texGrass(x, r) {
    px(x, 0, 0, TS, TS, '#7b5236');
    speckle(x, r, ['#6b452c', '#86593b', '#734b30'], 40, 2, 5);
    // Травяная шапка с неровным краем
    const edge = [];
    for (let i = 0; i < 16; i++) edge.push(7 + Math.floor(r() * 4));
    for (let i = 0; i < 16; i++) {
      const h = edge[i];
      px(x, i * 2, 0, 2, h, '#4c8f37');
      px(x, i * 2, 0, 2, Math.max(2, h - 3), '#64ad45');
      if (r() < 0.45) px(x, i * 2, 0, 2, 2, '#86c95a');
    }
    // Травинки
    for (let i = 0; i < 7; i++) {
      const gx = 1 + Math.floor(r() * 29), gh = 3 + Math.floor(r() * 3);
      px(x, gx, Math.max(0, edge[Math.floor(gx / 2)] - gh), 1, gh, '#7cc24f');
    }
    px(x, 0, 11, TS, 2, '#5a3b27');
    speckle(x, r, ['#6b452c', '#86593b'], 12, 2, 4);
  }
  function texStone(x, r, base) {
    base = base || '#7e858e';
    px(x, 0, 0, TS, TS, base);
    speckle(x, r, ['#707781', '#8b929b', '#777e88'], 34, 3, 8);
    // Грани-сколы
    for (let i = 0; i < 4; i++) {
      const gx = Math.floor(r() * 24), gy = Math.floor(r() * 24);
      px(x, gx, gy, 6 + Math.floor(r() * 5), 2, '#969da6');
      px(x, gx, gy + 2, 4 + Math.floor(r() * 4), 2, '#646b75');
    }
    // Трещинки
    for (let i = 0; i < 2; i++) {
      let cx = Math.floor(r() * 30), cy = Math.floor(r() * 30);
      const len = 3 + Math.floor(r() * 4);
      for (let k = 0; k < len; k++) { px(x, cx, cy, 2, 2, '#5a616b'); cx += Math.floor(r() * 5) - 2; cy += 2 + Math.floor(r() * 2); }
    }
    speckle(x, r, ['#9aa1aa', '#606771'], 12, 1, 2);
  }
  function texOreMake(baseFn, colorMain, colorLight, colorDark, seedOff) {
    return function (x, r) {
      baseFn(x, r);
      const clusters = 5;
      for (let i = 0; i < clusters; i++) {
        const cx = 4 + Math.floor(r() * 22), cy = 4 + Math.floor(r() * 22);
        const w = 4 + Math.floor(r() * 5), h = 3 + Math.floor(r() * 4);
        px(x, cx - 1, cy + 1, w + 2, h, colorDark);
        px(x, cx, cy, w, h, colorMain);
        px(x, cx + 1, cy + 1, Math.max(2, w - 3), Math.max(2, h - 2), colorLight);
        px(x, cx + 2, cy, 2, 2, '#ffffff55');
      }
    };
  }
  function texCrystal(x, r) {
    texStone(x, r, '#6f7482');
    const cols = ['#b07cf2', '#7de3ff', '#e3c4ff', '#8a5fe0'];
    for (let i = 0; i < 5; i++) {
      const cx = 5 + Math.floor(r() * 20), cy = 5 + Math.floor(r() * 20), s = 4 + Math.floor(r() * 4);
      px(x, cx, cy + 2, s, s, cols[3]);
      px(x, cx + 2, cy, s - 2, s + 2, cols[0]);
      px(x, cx + 3, cy + 1, 2, s - 2, cols[1]);
      px(x, cx + 3, cy + 2, 2, 2, '#ffffff');
      px(x, cx - 2, cy + 3, 2, 2, cols[2]);
      px(x, cx + s, cy + 3, 2, 2, cols[2]);
    }
  }
  function texWood(x, r) {
    px(x, 0, 0, TS, TS, '#7a5232');
    // Вертикальная кора
    for (let i = 0; i < 16; i++) {
      const gx = i * 2, c = ['#6b4629', '#845a37', '#5d3d24', '#8f6540', '#734c2e'][Math.floor(r() * 5)];
      px(x, gx, 0, 2, TS, c);
    }
    for (let i = 0; i < 7; i++) {
      const gx = 1 + Math.floor(r() * 29), gy = Math.floor(r() * 20), gh = 5 + Math.floor(r() * 8);
      px(x, gx, gy, 2, gh, '#4f331e');
      px(x, gx + 2, gy + 1, 1, gh - 2, '#9a704a');
    }
    px(x, 0, 0, TS, 2, '#8d6440'); px(x, 0, TS - 2, TS, 2, '#5a3a22');
  }
  function texLeaf(x, r, palette, snowy) {
    x.clearRect(0, 0, TS, TS);
    // Несколько крон-кластеров, заходящих за края для связности
    const blobs = [];
    for (let i = 0; i < 7; i++) blobs.push([r() * 32, r() * 32, 6 + r() * 6]);
    for (let gy = 0; gy < 16; gy++) for (let gx = 0; gx < 16; gx++) {
      const X = gx * 2 + 1, Y = gy * 2 + 1;
      let d = 99;
      for (const b of blobs) {
        let dx = Math.abs(X - b[0]); if (dx > 16) dx = 32 - dx;
        let dy = Math.abs(Y - b[1]); if (dy > 16) dy = 32 - dy;
        d = Math.min(d, Math.sqrt(dx * dx + dy * dy) - b[2]);
      }
      const n = (r() - 0.5) * 4;
      if (d < n + 0.4) {
        const shade = d < -4 ? 0 : d < -1.5 ? 1 : d < 1 ? 2 : 3;
        px(x, gx * 2, gy * 2, 2, 2, palette[Math.min(3, shade)]);
        if (r() < 0.16) px(x, gx * 2, gy * 2, 2, 1, palette[3]);
      }
    }
    if (snowy) {
      for (let i = 0; i < 26; i++) {
        const gx = Math.floor(r() * 16) * 2, gy = Math.floor(r() * 9) * 2;
        px(x, gx, gy, 2, 2, r() < 0.5 ? '#eef6fb' : '#cfe2ee');
      }
    }
  }
  function texSand(x, r) {
    px(x, 0, 0, TS, TS, '#dfc88b');
    for (let i = 0; i < 5; i++) {
      const y = 3 + i * 6 + Math.floor(r() * 3);
      px(x, 0, y, TS, 2, '#d2b979');
      for (let k = 0; k < 8; k++) px(x, Math.floor(r() * 32), y - 1, 3, 1, '#ecd79f');
    }
    speckle(x, r, ['#c9ae6f', '#eddaa6', '#b89c5e', '#f2e2b4'], 42, 1, 2);
  }
  function texSandstone(x, r) {
    px(x, 0, 0, TS, TS, '#c6a76e');
    px(x, 0, 12, TS, 2, '#a98b57'); px(x, 0, 25, TS, 2, '#a98b57');
    for (let i = 0; i < 4; i++) {
      const gx = 2 + Math.floor(r() * 24), gy = 1 + Math.floor(r() * 28);
      px(x, gx, gy, 6 + Math.floor(r() * 5), 3, '#d6b980');
    }
    speckle(x, r, ['#b3925c', '#dcc18a', '#9c7f4e'], 26, 1, 3);
  }
  function texSnow(x, r) {
    px(x, 0, 0, TS, TS, '#eef5fb');
    speckle(x, r, ['#dbe9f4', '#ffffff', '#cfe1ee', '#e3eff8'], 44, 2, 5);
    px(x, 0, 0, TS, 2, '#ffffff'); px(x, 0, TS - 3, TS, 3, '#c5d9e8');
    for (let i = 0; i < 3; i++) px(x, Math.floor(r() * 28), 6 + Math.floor(r() * 22), 3, 1, '#bcd3e3');
  }
  function texIce(x, r) {
    px(x, 0, 0, TS, TS, '#9fd4ee');
    for (let i = 0; i < 5; i++) {
      const gx = Math.floor(r() * 20), gy = Math.floor(r() * 24), s = 6 + Math.floor(r() * 6);
      x.save(); x.globalAlpha = 0.55;
      px(x, gx, gy, s, 3, '#d4f0fb'); px(x, gx + 3, gy + 3, 3, s, '#c4e8f8');
      x.restore();
    }
    px(x, 0, 0, TS, 2, '#d9f2fc'); px(x, 0, TS - 2, TS, 2, '#7fbfe0');
    for (let i = 0; i < 3; i++) {
      let cx = Math.floor(r() * 28), cy = Math.floor(r() * 20);
      for (let k = 0; k < 4; k++) { px(x, cx, cy, 2, 3, '#e9f8ff'); cx += 3; cy += 2; }
    }
  }
  function texWaterFrame(x, r, f) {
    x.clearRect(0, 0, TS, TS);
    px(x, 0, 0, TS, TS, '#2f7fc4');
    x.save(); x.globalAlpha = 0.5;
    for (let y = 0; y < TS; y += 4) px(x, 0, y, TS, 2, '#3d94d8');
    x.restore();
    // Бегущие волны
    for (let w = 0; w < 3; w++) {
      const yy = (w * 11 + f * 3) % 32;
      for (let gx = 0; gx < 32; gx += 4) {
        const off = Math.round(Math.sin((gx + f * 8 + w * 9) * 0.26) * 2);
        px(x, gx, (yy + off + 32) % 32, 4, 2, 'rgba(165,225,255,0.55)');
      }
    }
    for (let i = 0; i < 4; i++) px(x, (i * 9 + f * 4) % 32, (i * 11 + f * 5) % 32, 3, 2, 'rgba(225,248,255,0.35)');
  }
  function texLavaFrame(x, r, f) {
    px(x, 0, 0, TS, TS, '#e2571a');
    for (let i = 0; i < 6; i++) {
      const cx = (Math.floor(r() * 26) + f * 3) % 28, cy = (Math.floor(r() * 26) + f * 5) % 28;
      px(x, cx, cy, 5, 4, '#ff9a2e'); px(x, cx + 1, cy + 1, 3, 2, '#ffd35a');
    }
    for (let i = 0; i < 5; i++) {
      const cx = (Math.floor(r() * 28)), cy = (Math.floor(r() * 28) + f * 4) % 28;
      px(x, cx, cy, 3, 3, '#9d2d0d');
    }
    px(x, 0, 0, TS, 2, '#ffb238');
  }
  function texBedrock(x, r) {
    px(x, 0, 0, TS, TS, '#2a2c35');
    for (let i = 0; i < 12; i++) {
      const gx = Math.floor(r() * 26), gy = Math.floor(r() * 26), s = 4 + Math.floor(r() * 6);
      px(x, gx, gy, s, s - 1, ['#3d404c', '#1c1e25', '#494d5a', '#15171c'][Math.floor(r() * 4)]);
    }
  }
  function texPlanks(x, r) {
    px(x, 0, 0, TS, TS, '#b98552');
    for (let b = 0; b < 4; b++) {
      const y = b * 8;
      px(x, 0, y, TS, 8, b % 2 ? '#b17d4b' : '#bd8955');
      px(x, 0, y, TS, 2, '#cf9d68');
      px(x, 0, y + 7, TS, 1, '#7d532d');
      const seam = Math.floor(r() * 24) + 4;
      px(x, seam, y, 2, 7, '#7d532d');
      px(x, seam + 2, y + 2, 4, 1, '#d5a672');
    }
    for (let i = 0; i < 5; i++) px(x, 2 + Math.floor(r() * 26), 2 + Math.floor(r() * 4) * 8, 2, 2, '#6b4525');
  }
  function texBricks(x, r) {
    px(x, 0, 0, TS, TS, '#565c66');
    const cols = ['#8a9099', '#7e848d', '#959ba4'];
    for (let row = 0; row < 4; row++) {
      const y = row * 8, off = row % 2 ? -8 : 0;
      for (let col = 0; col < 3; col++) {
        const bx = col * 16 + off + 1, by = y + 1;
        px(x, bx, by, 14, 6, cols[Math.floor(r() * cols.length)]);
        px(x, bx, by, 14, 2, '#a4aab2');
        px(x, bx, by + 5, 14, 1, '#6a717b');
      }
    }
    speckle(x, r, ['#6f7680', '#aab0b8'], 16, 1, 2);
  }
  function texTorch(x) {
    x.clearRect(0, 0, TS, TS);
    // палочка
    px(x, 14, 15, 4, 16, '#7b5230'); px(x, 14, 15, 1, 16, '#5a3a22'); px(x, 16, 15, 1, 16, '#9a6c41');
    px(x, 13, 14, 6, 3, '#4a3322');
    // пламя
    const f = [
      [13, 10, 6, 5, '#ff8a2a'], [12, 8, 8, 4, '#ff9d33'], [14, 5, 4, 5, '#ffc04d'],
      [13, 3, 3, 4, '#ff7a1f'], [15, 2, 2, 3, '#ffd766'], [15, 8, 2, 5, '#fff3b0']
    ];
    for (const p of f) px(x, p[0], p[1], p[2], p[3], p[4]);
  }
  function texWorkbench(x) {
    x.clearRect(0, 0, TS, TS);
    // столешница
    px(x, 1, 11, 30, 6, '#b98552'); px(x, 1, 11, 30, 2, '#d7a671'); px(x, 1, 16, 30, 2, '#7d532d');
    // ножки
    px(x, 4, 18, 4, 14, '#94643a'); px(x, 4, 18, 1, 14, '#714a29');
    px(x, 24, 18, 4, 14, '#94643a'); px(x, 27, 18, 1, 14, '#714a29');
    px(x, 8, 24, 16, 3, '#855a34'); px(x, 8, 24, 16, 1, '#a67448');
    // инструменты на столе
    px(x, 6, 7, 2, 5, '#8f663d'); px(x, 4, 6, 6, 2, '#c9ced6'); px(x, 8, 8, 2, 2, '#9aa1aa');
    px(x, 21, 8, 7, 2, '#c9ced6'); px(x, 23, 6, 2, 6, '#f0f3f7');
    // верстачные детали
    px(x, 0, 26, 32, 1, 'rgba(0,0,0,0.18)');
  }
  function texPlatform(x) {
    x.clearRect(0, 0, TS, TS);
    px(x, 0, 0, TS, 6, '#bd8955'); px(x, 0, 0, TS, 2, '#dbaa75'); px(x, 0, 5, TS, 1, '#7d532d');
    px(x, 4, 2, 2, 3, '#8d5e34'); px(x, 16, 2, 2, 3, '#8d5e34'); px(x, 27, 2, 2, 3, '#8d5e34');
    px(x, 14, 1, 4, 1, '#e2b783');
  }
  function texCactus(x, r) {
    x.clearRect(0, 0, TS, TS);
    px(x, 5, 0, 22, TS, '#3f8f4c');
    px(x, 5, 0, 4, TS, '#2e7040'); px(x, 22, 0, 5, TS, '#2e7040');
    px(x, 12, 0, 3, TS, '#58ab61'); px(x, 18, 0, 2, TS, '#4a9c55');
    for (let i = 0; i < 10; i++) {
      const sy = Math.floor(r() * 15) * 2;
      px(x, 7, sy, 2, 2, '#d8e8a8'); px(x, 23, sy, 2, 2, '#d8e8a8');
      if (i % 3 === 0) px(x, 15, sy, 2, 2, '#d8e8a8');
    }
    px(x, 5, 0, 22, 2, '#66b86b'); px(x, 5, TS - 2, 22, 2, '#2a6338');
  }
  function texFlower(x, r) {
    x.clearRect(0, 0, TS, TS);
    const palette = ['#ff6f7d', '#ffd35a', '#7fb5ff', '#ff9a4d', '#e58cff'];
    const col = palette[Math.floor(r() * palette.length)];
    // стебель и листья
    px(x, 15, 16, 2, 16, '#4f8f3a'); px(x, 11, 22, 4, 2, '#6fbf4f'); px(x, 17, 25, 4, 2, '#5aa844');
    px(x, 13, 19, 2, 2, '#6fbf4f');
    // цветок
    px(x, 13, 9, 6, 6, col); px(x, 10, 11, 4, 4, col); px(x, 18, 11, 4, 4, col);
    px(x, 12, 7, 4, 2, col); px(x, 16, 7, 4, 2, col); px(x, 12, 14, 4, 2, '#c94f61');
    px(x, 15, 11, 2, 2, '#ffe58a'); px(x, 13, 7, 2, 1, '#ffffffaa');
  }
  function texTallGrass(x, r) {
    x.clearRect(0, 0, TS, TS);
    const cols = ['#5a9d3f', '#6fb54b', '#4a8634', '#82c75b'];
    for (let i = 0; i < 7; i++) {
      const bx = 2 + Math.floor(r() * 26), h = 9 + Math.floor(r() * 16), bend = Math.floor(r() * 5) - 2;
      for (let k = 0; k < h; k++) {
        const yy = 31 - k, width = k < h * 0.6 ? 2 : 1;
        const b = Math.round(Math.sin((k / h) * 1.8) * 3);
        px(x, bx + b + (bend * k / h | 0), yy, width, 1, cols[(i + (k > h * 0.7 ? 1 : 0)) % cols.length]);
      }
    }
  }
  function texMushroom(x, r) {
    x.clearRect(0, 0, TS, TS);
    const cap = r() < 0.55 ? '#d96a5a' : '#c9985b';
    px(x, 13, 18, 6, 14, '#e6d8c4'); px(x, 13, 18, 2, 14, '#c8b79c'); px(x, 17, 24, 6, 2, '#e6d8c4');
    px(x, 8, 12, 16, 7, cap); px(x, 6, 14, 20, 4, cap); px(x, 10, 10, 12, 3, cap);
    px(x, 9, 16, 14, 3, '#b55247');
    if (cap === '#d96a5a') { px(x, 10, 12, 3, 3, '#f7ead9'); px(x, 17, 11, 3, 2, '#f7ead9'); px(x, 20, 15, 2, 2, '#f7ead9'); px(x, 13, 15, 2, 2, '#f7ead9'); }
    else { px(x, 11, 13, 4, 2, '#ecd6a2'); px(x, 18, 14, 3, 2, '#ecd6a2'); }
  }
  function texSapling(x) {
    x.clearRect(0, 0, TS, TS);
    px(x, 15, 17, 2, 15, '#6b4a2d'); px(x, 11, 27, 5, 3, '#6a452b'); px(x, 16, 27, 5, 3, '#6a452b');
    px(x, 11, 11, 5, 5, '#4f9a3d'); px(x, 16, 9, 5, 6, '#63b24a'); px(x, 14, 14, 4, 4, '#3f8233');
    px(x, 12, 12, 2, 2, '#86cf5c'); px(x, 17, 10, 2, 2, '#8fd462');
  }
  function texCampfire(x) {
    x.clearRect(0, 0, TS, TS);
    // брёвна
    px(x, 3, 24, 26, 5, '#6b4529'); px(x, 3, 24, 26, 2, '#8c5f3b');
    px(x, 5, 27, 22, 3, '#4f331e');
    px(x, 9, 21, 5, 11, '#754c2c'); px(x, 18, 21, 5, 11, '#694427');
    px(x, 11, 22, 2, 8, '#96673e'); px(x, 20, 22, 2, 8, '#87603b');
    // пламя
    px(x, 11, 13, 10, 12, '#ff7a1f'); px(x, 9, 16, 14, 7, '#ff8f2b');
    px(x, 13, 8, 6, 9, '#ffb238'); px(x, 15, 4, 3, 7, '#ff8a2a');
    px(x, 14, 13, 5, 7, '#ffd35a'); px(x, 15, 10, 3, 5, '#fff0a8');
    // искры
    px(x, 8, 7, 2, 2, '#ffcf5a'); px(x, 23, 9, 2, 2, '#ff9d33'); px(x, 20, 3, 2, 2, '#ffd35a');
  }
  function texGlass(x) {
    x.clearRect(0, 0, TS, TS);
    px(x, 0, 0, TS, TS, 'rgba(176,224,244,0.32)');
    px(x, 0, 0, TS, 2, '#d9f1fb'); px(x, 0, 0, 2, TS, '#d9f1fb');
    px(x, 0, TS - 2, TS, 2, '#7fb7d2'); px(x, TS - 2, 0, 2, TS, '#7fb7d2');
    px(x, 5, 6, 2, 13, 'rgba(255,255,255,0.6)'); px(x, 8, 4, 2, 6, 'rgba(255,255,255,0.5)');
    px(x, 21, 13, 2, 12, 'rgba(255,255,255,0.35)'); px(x, 24, 10, 2, 4, 'rgba(255,255,255,0.3)');
    px(x, 2, 2, 4, 4, 'rgba(255,255,255,0.45)'); px(x, 25, 25, 4, 4, 'rgba(255,255,255,0.25)');
  }

  function buildTile(x, r, id) {
    switch (id) {
      case B.GRASS: texGrass(x, r); break;
      case B.DIRT: texDirt(x, r); break;
      case B.STONE: texStone(x, r); break;
      case B.WOOD: texWood(x, r); break;
      case B.LEAVES: texLeaf(x, r, ['#356e2e', '#438637', '#57a045', '#74bd56'], false); break;
      case B.PINE_LEAVES: texLeaf(x, r, ['#234f45', '#2e6457', '#3d7b6a', '#579684'], true); break;
      case B.SAND: texSand(x, r); break;
      case B.SANDSTONE: texSandstone(x, r); break;
      case B.SNOW: texSnow(x, r); break;
      case B.ICE: texIce(x, r); break;
      case B.COAL_ORE: texOreMake(texStone, '#2b2c33', '#4a4c57', '#17181d')(x, r); break;
      case B.COPPER_ORE: texOreMake(texStone, '#cf7a3f', '#f0a56b', '#8f4c25')(x, r); break;
      case B.IRON_ORE: texOreMake(texStone, '#c9a58d', '#eccdb8', '#8f6a55')(x, r); break;
      case B.GOLD_ORE: texOreMake(texStone, '#f2c33c', '#ffe88a', '#b5861e')(x, r); break;
      case B.CRYSTAL_ORE: texCrystal(x, r); break;
      case B.TORCH: texTorch(x); break;
      case B.WORKBENCH: texWorkbench(x); break;
      case B.PLANKS: texPlanks(x, r); break;
      case B.STONE_BRICKS: texBricks(x, r); break;
      case B.PLATFORM: texPlatform(x); break;
      case B.CACTUS: texCactus(x, r); break;
      case B.FLOWER: texFlower(x, r); break;
      case B.TALL_GRASS: texTallGrass(x, r); break;
      case B.MUSHROOM: texMushroom(x, r); break;
      case B.SAPLING: texSapling(x); break;
      case B.BEDROCK: texBedrock(x, r); break;
      case B.CAMPFIRE: texCampfire(x); break;
      case B.GLASS: texGlass(x); break;
      default: texDirt(x, r);
    }
  }

  // ================= СТЕНЫ ПЕЩЕР =================
  function makeWall(base, dark, light, seed, style) {
    const arr = [];
    for (let v = 0; v < 4; v++) {
      const { c, x } = mk(); const r = rng(seed + v * 977);
      px(x, 0, 0, TS, TS, base);
      if (style === 'rock') {
        for (let i = 0; i < 7; i++) {
          const gx = Math.floor(r() * 24), gy = Math.floor(r() * 24), w = 6 + Math.floor(r() * 8), h = 4 + Math.floor(r() * 6);
          px(x, gx, gy, w, h, r() < 0.5 ? dark : light);
          px(x, gx, gy, w, 1, r() < 0.5 ? light : dark);
        }
        speckle(x, r, [dark, light], 20, 1, 2);
        if (r() < 0.4) { let cx = Math.floor(r() * 26), cy = 2; for (let k = 0; k < 6; k++) { px(x, cx, cy, 2, 3, '#14161c'); cx += Math.floor(r() * 5) - 2; cy += 4; } }
      } else {
        for (let i = 0; i < 10; i++) {
          const gx = Math.floor(r() * 26), gy = Math.floor(r() * 26), s = 3 + Math.floor(r() * 5);
          px(x, gx, gy, s, s - 1, r() < 0.5 ? dark : light);
        }
        speckle(x, r, [dark, light, base], 24, 1, 3);
      }
      arr.push(c);
    }
    return arr;
  }

  // ================= ТРЕЩИНЫ =================
  function buildCracks() {
    crackTex = [];
    const segs = [
      [[16, 15], [13, 10]], [[13, 10], [9, 8]], [[16, 15], [21, 12]], [[21, 12], [26, 13]],
      [[16, 15], [18, 21]], [[18, 21], [15, 27]], [[16, 15], [11, 20]], [[11, 20], [6, 25]],
      [[13, 10], [14, 4]], [[21, 12], [22, 6]], [[18, 21], [24, 25]], [[9, 8], [4, 9]], [[26, 13], [30, 18]]
    ];
    for (let stage = 0; stage < 4; stage++) {
      const { c, x } = mk();
      const count = 3 + stage * 3;
      for (let i = 0; i < Math.min(count, segs.length); i++) {
        const [a, b] = segs[i];
        const steps = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
        for (let k = 0; k <= steps; k++) {
          const X = Math.round(a[0] + (b[0] - a[0]) * k / steps), Y = Math.round(a[1] + (b[1] - a[1]) * k / steps);
          px(x, X, Y, 2, 2, 'rgba(15,12,10,0.78)');
          px(x, X + 2, Y, 1, 1, 'rgba(255,255,255,0.22)');
        }
      }
      crackTex.push(c);
    }
  }

  // ================= ИКОНКИ ПРЕДМЕТОВ =================
  const icons = {};
  const toolMatrices = {
    sword: [
      '................',
      '.............Bb.',
      '............BBb.',
      '...........BBb..',
      '..........BBb...',
      '.........BBb....',
      '........BBb.....',
      '.......BBb......',
      '......BBb.......',
      '.....BBb........',
      '....GGG.........',
      '...HGG..........',
      '..HH............',
      '.HH.............',
      '.D..............',
      '................'
    ],
    pick: [
      '................',
      '....BBBBBBB.....',
      '...BBbbbbbBB....',
      '..BB.......BB...',
      '..B.........Bb..',
      '...........HBb..',
      '..........HB....',
      '.........HB.....',
      '........HB......',
      '.......HB.......',
      '......HB........',
      '.....HB.........',
      '....HB..........',
      '...HH...........',
      '..H.............',
      '................'
    ],
    axe: [
      '................',
      '.....BBBBB......',
      '....BBBBBBBB....',
      '...BBBBBBBBBB...',
      '...BBBBBBBBBB...',
      '....BBBBBBBB....',
      '.....BBBBBH.....',
      '........HB......',
      '.......HB.......',
      '......HB........',
      '.....HB.........',
      '....HB..........',
      '...HB...........',
      '..HB............',
      '.HH.............',
      '................'
    ]
  };
  const toolPalettes = {
    copper: { B: '#e59c5f', b: '#a55f30', G: '#92552c', H: '#8a5a36', D: '#5a3a22' },
    iron:   { B: '#dfe5ec', b: '#8f98a4', G: '#77736f', H: '#8a5a36', D: '#5a3a22' },
    gold:   { B: '#ffd552', b: '#c18a24', G: '#a57522', H: '#8a5a36', D: '#5a3a22' },
    crystal:{ B: '#e1c4ff', b: '#8b5fe0', G: '#5d3fa6', H: '#6a5a8a', D: '#3e325c' }
  };

  function drawMatrixIcon(mat, pal, glow) {
    const { c, x } = mk(48, 48);
    if (glow) {
      const grd = x.createRadialGradient(24, 24, 2, 24, 24, 24);
      grd.addColorStop(0, 'rgba(185,135,255,0.45)'); grd.addColorStop(1, 'rgba(185,135,255,0)');
      x.fillStyle = grd; x.fillRect(0, 0, 48, 48);
    }
    for (let y = 0; y < 16; y++) for (let X = 0; X < 16; X++) {
      const ch = mat[y] ? mat[y][X] : '.';
      if (ch === '.' || !pal[ch]) continue;
      px(x, X * 3, y * 3, 3, 3, pal[ch]);
      if (ch === 'B' && (X + y) % 4 === 0) px(x, X * 3, y * 3, 3, 1, '#ffffff88');
    }
    // Тёмная обводка-тень под предметом
    return c;
  }

  function makeIcon(key) {
    const it = DK.items[key];
    const { c, x } = mk(48, 48);
    if (!it) return c;
    if (it.type === 'tool' && it.kind) {
      let metal = 'copper';
      if (key.startsWith('iron')) metal = 'iron';
      else if (key.startsWith('gold')) metal = 'gold';
      else if (key.startsWith('crystal')) metal = 'crystal';
      const mat = toolMatrices[it.kind];
      const pal = toolPalettes[metal];
      const icon = drawMatrixIcon(mat, pal, metal === 'crystal');
      x.drawImage(icon, 0, 0);
      return c;
    }
    if (key === 'heal_potion') {
      // Колба с красным отваром
      px(x, 20, 4, 8, 5, '#8a5a36'); px(x, 21, 5, 6, 2, '#b07a4c');
      px(x, 19, 9, 10, 5, '#d7ecf2'); px(x, 19, 9, 10, 2, '#ffffff');
      px(x, 13, 14, 22, 8, '#cfe8ef'); px(x, 10, 20, 28, 18, '#cfe8ef'); px(x, 12, 36, 24, 6, '#b8d7e0');
      px(x, 12, 22, 24, 15, '#e0484f'); px(x, 14, 20, 20, 4, '#f26a70'); px(x, 10, 27, 28, 9, '#e85b62');
      px(x, 14, 24, 4, 9, '#ff9aa0'); px(x, 28, 31, 6, 3, '#b7323d');
      px(x, 20, 13, 8, 2, '#f0f9fb');
      px(x, 12, 22, 24, 2, '#ffb3b8');
      return c;
    }
    if (key === 'wood') {
      // Бревно
      px(x, 8, 17, 32, 15, '#8a5d38'); px(x, 8, 17, 32, 3, '#a9784c'); px(x, 8, 29, 32, 3, '#6b4527');
      px(x, 14, 20, 10, 2, '#6b4527'); px(x, 26, 26, 9, 2, '#5f3d22');
      x.fillStyle = '#d9b07c'; x.beginPath(); x.ellipse(39, 24.5, 5, 7.5, 0, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#a97b4a'; x.lineWidth = 1.5; x.beginPath(); x.ellipse(39, 24.5, 3, 4.8, 0, 0, Math.PI * 2); x.stroke();
      px(x, 38, 23, 2, 3, '#a97b4a');
      return c;
    }
    if (key === 'gel') {
      const grd = x.createRadialGradient(20, 17, 2, 24, 25, 20);
      grd.addColorStop(0, 'rgba(160,245,220,0.95)'); grd.addColorStop(1, 'rgba(60,170,160,0.85)');
      x.fillStyle = grd; x.beginPath(); x.ellipse(24, 27, 16, 13, 0, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(25, 19, 8, 9, 0, 0, Math.PI * 2); x.fill();
      px(x, 17, 15, 5, 4, '#ffffffcc'); px(x, 14, 20, 2, 3, '#ffffff88');
      px(x, 30, 33, 6, 3, '#2f8e88');
      return c;
    }
    if (key === 'coal') {
      px(x, 10, 22, 15, 13, '#26272d'); px(x, 13, 18, 11, 6, '#33343c'); px(x, 22, 26, 16, 12, '#1b1c21'); px(x, 26, 19, 12, 9, '#2b2c33');
      px(x, 14, 20, 4, 2, '#555866'); px(x, 28, 21, 4, 2, '#4a4d59'); px(x, 30, 31, 4, 2, '#3d404b');
      return c;
    }
    if (key === 'copper_ore' || key === 'iron_ore' || key === 'gold_ore') {
      const cols = { copper_ore: ['#cf7a3f', '#f0a56b', '#8f4c25'], iron_ore: ['#c9a58d', '#eccdb8', '#8f6a55'], gold_ore: ['#f2c33c', '#ffe88a', '#b5861e'] }[key];
      px(x, 8, 18, 24, 22, '#727983'); px(x, 11, 14, 18, 6, '#8b929c'); px(x, 14, 38, 22, 4, '#5b626c');
      px(x, 30, 22, 12, 18, '#646b75'); px(x, 33, 19, 8, 4, '#858c96');
      const r = rng(77 + key.length * 13);
      for (let i = 0; i < 6; i++) {
        const gx = 11 + Math.floor(r() * 24), gy = 19 + Math.floor(r() * 16);
        px(x, gx, gy, 6, 5, cols[2]); px(x, gx + 1, gy, 5, 4, cols[0]); px(x, gx + 2, gy + 1, 2, 2, cols[1]);
      }
      return c;
    }
    if (key === 'crystal') {
      const grd = x.createRadialGradient(24, 24, 2, 24, 24, 23);
      grd.addColorStop(0, 'rgba(170,120,255,0.35)'); grd.addColorStop(1, 'rgba(170,120,255,0)');
      x.fillStyle = grd; x.fillRect(0, 0, 48, 48);
      const shard = (pts, c1, c2) => {
        x.fillStyle = c1; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill();
        x.fillStyle = c2; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); x.lineTo(pts[1][0], pts[1][1]); x.lineTo(pts[1][0] - 4, pts[1][1] + 12); x.closePath(); x.fill();
      };
      shard([[14, 42], [8, 26], [17, 16], [22, 30], [19, 42]], '#8e5fe0', '#d9b8ff');
      shard([[34, 42], [27, 24], [32, 10], [42, 24], [39, 42]], '#a678f0', '#f0e2ff');
      shard([[22, 42], [18, 28], [26, 4], [32, 24], [29, 42]], '#b98cff', '#ffffff');
      px(x, 25, 10, 2, 10, '#ffffffcc'); px(x, 33, 17, 2, 9, '#ffffff99');
      return c;
    }
    // Блоки и растения: из текстуры тайла
    const tex = tile[it.place];
    if (tex && tex.length) {
      const use = it.place === B.FLOWER ? tex[1] : tex[0];
      x.imageSmoothingEnabled = false;
      if (it.place === B.TORCH || it.place === B.CAMPFIRE || it.place === B.WORKBENCH || it.place === B.PLATFORM ||
          it.place === B.SAPLING || it.place === B.MUSHROOM || it.place === B.FLOWER || it.place === B.CACTUS ||
          it.place === B.TALL_GRASS || it.place === B.GLASS) {
        x.drawImage(use, 0, 0, TS, TS, 0, 0, 48, 48);
      } else {
        x.drawImage(use, 0, 0, TS, TS, 4, 4, 40, 40);
        // тонкая рамка
        x.strokeStyle = 'rgba(20,16,12,0.35)'; x.lineWidth = 2; x.strokeRect(4, 4, 40, 40);
        px(x, 4, 4, 40, 2, 'rgba(255,255,255,0.14)');
      }
    }
    return c;
  }

  function build() {
    const ids = Object.keys(DK.blocks).map(Number);
    for (const id of ids) {
      if (id === B.AIR) continue;
      tile[id] = [];
      if (id === B.WATER || id === B.LAVA) {
        for (let f = 0; f < 4; f++) {
          const { c, x } = mk(); const r = rng(3000 + id * 97 + f * 13);
          if (id === B.WATER) texWaterFrame(x, r, f); else texLavaFrame(x, r, f);
          tile[id].push(c);
        }
        continue;
      }
      const n = (id === B.FLOWER || id === B.TALL_GRASS || id === B.MUSHROOM) ? 5 : 4;
      for (let v = 0; v < n; v++) {
        const { c, x } = mk();
        const r = rng(id * 7919 + v * 104729 + 55);
        buildTile(x, r, id);
        tile[id].push(c);
      }
    }
    wall.dirt = makeWall('#2c1f17', '#221711', '#38281d', 101, 'soil');
    wall.stone = makeWall('#232831', '#1a1e26', '#303742', 202, 'rock');
    wall.snow = makeWall('#2b3a46', '#21303b', '#3a4d5b', 303, 'soil');
    wall.desert = makeWall('#3a2d1e', '#2b2116', '#4b3b28', 404, 'rock');
    wall.deep = makeWall('#1a1626', '#120f1c', '#28213a', 505, 'rock');
    buildCracks();
    for (const key of Object.keys(DK.items)) icons[key] = makeIcon(key);
  }

  const iconUrlCache = {};
  function iconURL(key) {
    if (iconUrlCache[key] === undefined) {
      const cv = icons[key];
      let url = '';
      if (cv) { try { url = cv.toDataURL('image/png'); } catch (e) { url = ''; } }
      iconUrlCache[key] = url;
    }
    return iconUrlCache[key];
  }

  DK.Tex = {
    build, tile, wall, icons, iconURL,
    cracks: () => crackTex,
    tileFor(id, variant) {
      const arr = tile[id];
      if (!arr || !arr.length) return null;
      return arr[(variant >>> 0) % arr.length];
    }
  };
})();
