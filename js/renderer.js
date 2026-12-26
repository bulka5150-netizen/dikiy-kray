/* Дикий Край — рендер мира: фон, стены, тайлы, существа, свет, частицы и подсветка курсора. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C, U = DK.U, B = DK.B;
  const TS = C.TS, W = C.W, H = C.H;

  class Renderer {
    constructor(canvas, game) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.game = game;
      this.time = 0;
      this.shake = { x: 0, y: 0 };
      this.lightCanvas = document.createElement('canvas');
      this.lightCtx = this.lightCanvas.getContext('2d');
      this.light = new Float32Array(0);
      this.lw = 0; this.lh = 0;
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      const vw = Math.max(320, window.innerWidth), vh = Math.max(240, window.innerHeight);
      this.vw = vw; this.vh = vh;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(vw * this.dpr);
      this.canvas.height = Math.round(vh * this.dpr);
      this.scale = U.clamp(Math.min(vh / 560, vw / 860), 1, 3.2);
      this.tileStep = TS * this.scale;
    }

    sx(wx, camX, shx) { return (wx - camX) * this.scale + this.vw / 2 + (shx || 0); }
    sy(wy, camY, shy) { return (wy - camY) * this.scale + this.vh / 2 + (shy || 0); }

    render(dt) {
      const game = this.game, ctx = this.ctx;
      const vw = this.vw, vh = this.vh, scale = this.scale;
      this.time += dt || 0;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      if (!game.world) { ctx.fillStyle = '#0a1020'; ctx.fillRect(0, 0, vw, vh); return; }

      const world = game.world;
      const cam = game.camera;
      const sh = game.shake > 0.15 ? { x: Math.sin(game.time * 83) * game.shake, y: Math.cos(game.time * 97) * game.shake * 0.7 } : { x: 0, y: 0 };
      this.shake = sh;
      const camX = cam.x, camY = cam.y, shx = sh.x, shy = sh.y;
      const halfW = vw / (2 * scale * TS), halfH = vh / (2 * scale * TS);
      const vx0 = camX / TS - halfW - 1.5, vx1 = camX / TS + halfW + 1.5;
      const vy0 = camY / TS - halfH - 1.5, vy1 = camY / TS + halfH + 1.5;
      const x0 = Math.max(0, Math.floor(vx0)), x1 = Math.min(W - 1, Math.ceil(vx1));
      const y0 = Math.max(0, Math.floor(vy0)), y1 = Math.min(H - 1, Math.ceil(vy1));
      const halfWt = vw / (2 * scale * TS), halfHt = vh / (2 * scale * TS);
      game.view = { x0, x1, y0, y1, halfW: halfWt, halfH: halfHt, scale, vw, vh };

      const horizonY = this.sy(C.SEA * TS, camY, shy);

      // 1. Фон
      DK.Background.draw(ctx, game, {
        vw, vh, horizonY, phase: game.phase, daylight: game.daylight,
        time: game.time, cam: { x: camX, y: camY }, scale
      });

      // 2. Свет (сначала считаем, потом рисуем)
      this._computeLight(game, camX, camY, shx, shy, x0, y0, x1, y1);

      // 3. Стены пещер
      const tileStep = this.tileStep;
      const drawSize = Math.ceil(tileStep) + 1;
      for (let y = y0; y <= y1; y++) {
        const sy0 = Math.round((y * TS - camY) * scale + vh / 2 + shy);
        for (let x = x0; x <= x1; x++) {
          const id = world.get(x, y);
          if (DK.blocks[id].opaque) continue;
          if (y <= world.surface[x] + 1) continue;
          const depth = y - world.surface[x];
          let wset;
          if (depth > 72) wset = DK.Tex.wall.deep;
          else if (depth > 22) wset = DK.Tex.wall.stone;
          else wset = world.biome[x] === 1 ? DK.Tex.wall.snow : world.biome[x] === 2 ? DK.Tex.wall.desert : DK.Tex.wall.dirt;
          const tex = wset[Math.floor(U.hash2(x, y, world.seed + 777) * wset.length) % wset.length];
          ctx.drawImage(tex, Math.round((x * TS - camX) * scale + vw / 2 + shx), sy0, drawSize, drawSize);
        }
      }

      // 4. Тайлы
      const tiles = world.tiles, BL = DK.blocks;
      for (let y = y0; y <= y1; y++) {
        const sy0 = Math.round((y * TS - camY) * scale + vh / 2 + shy);
        for (let x = x0; x <= x1; x++) {
          const id = tiles[y * W + x];
          if (id === B.AIR) continue;
          const sx0 = Math.round((x * TS - camX) * scale + vw / 2 + shx);
          const arr = DK.Tex.tile[id];
          if (!arr) continue;
          let tex;
          if (id === B.WATER) tex = arr[Math.floor(game.time * 4.5 + x * 0.37 + y * 0.23) & 3];
          else if (id === B.LAVA) tex = arr[Math.floor(game.time * 2.8 + x * 0.31 + y * 0.19) & 3];
          else tex = arr[Math.floor(U.hash2(x, y, world.seed + id * 131) * arr.length) % arr.length];
          if (id === B.WATER) ctx.globalAlpha = 0.9;
          ctx.drawImage(tex, sx0, sy0, drawSize, drawSize);
          ctx.globalAlpha = 1;
          if (id === B.WATER && world.get(x, y - 1) !== B.WATER) {
            // блик на поверхности воды
            const pulse = 0.35 + 0.2 * Math.sin(game.time * 2.4 + x * 0.7);
            ctx.fillStyle = `rgba(214,246,255,${pulse})`;
            ctx.fillRect(sx0, sy0 + Math.round(2 * scale), drawSize, Math.max(1, Math.round(2 * scale)));
          }
          // трещины при добыче
          if (game.mining && game.mining.x === x && game.mining.y === y && game.mining.progress > 0.015) {
            const stage = Math.min(3, Math.floor(game.mining.progress * 4));
            ctx.drawImage(DK.Tex.cracks()[stage], sx0, sy0, drawSize, drawSize);
          }
        }
      }

      // 5. Существа
      const enemies = game.enemies.list;
      for (const e of enemies) {
        if (e.x < camX - 900 || e.x > camX + 900) continue;
        const esx = this.sx(e.x, camX, shx), esy = this.sy(e.y, camY, shy);
        if (e.type === 'slime') DK.Sprites.drawSlime(ctx, e, esx, esy, scale, game.time);
        else if (e.type === 'zombie') DK.Sprites.drawZombie(ctx, e, esx, esy, scale, game.time);
        else if (e.type === 'bat') DK.Sprites.drawBat(ctx, e, esx, esy, scale, game.time);
      }
      // Игрок
      const p = game.player;
      if (p) DK.Sprites.drawPlayer(ctx, p, this.sx(p.x, camX, shx), this.sy(p.y, camY, shy), scale, game.time, game);

      // 6. Частицы (обычные)
      this._drawParticles(ctx, game, camX, camY, shx, shy, false);

      // 7. Затемнение (плавное освещение)
      if (this.lw > 0) {
        ctx.imageSmoothingEnabled = true;
        const ox = this.sx((this.lx0 + 0.5) * TS, camX, shx) - tileStep / 2;
        const oy = this.sy((this.ly0 + 0.5) * TS, camY, shy) - tileStep / 2;
        ctx.drawImage(this.lightCanvas, ox, oy, this.lw * tileStep, this.lh * tileStep);
        ctx.imageSmoothingEnabled = false;
      }

      // 8. Свечение источников и светящиеся частицы
      this._drawGlows(ctx, game, camX, camY, shx, shy, x0, y0, x1, y1);
      this._drawParticles(ctx, game, camX, camY, shx, shy, true);

      // 9. Полоски здоровья существ, всплывающий текст, взмах меча
      this._drawEnemyBars(ctx, game, camX, camY, shx, shy);
      this._drawSwordArc(ctx, game, camX, camY, shx, shy);
      this._drawFloats(ctx, game, camX, camY, shx, shy);

      // 10. Подсветка цели и призрак блока
      this._drawCursor(ctx, game, camX, camY, shx, shy);

      // Экранные эффекты (низкое здоровье / лечение) — лёгкая рамка
      if (p && !p.dead && p.hp <= 25) {
        const a = 0.16 + 0.08 * Math.sin(game.time * 5);
        const gr = ctx.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.32, vw / 2, vh / 2, Math.max(vw, vh) * 0.72);
        gr.addColorStop(0, 'rgba(190,20,20,0)'); gr.addColorStop(1, `rgba(190,20,20,${a})`);
        ctx.fillStyle = gr; ctx.fillRect(0, 0, vw, vh);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }

    // ================= СВЕТ =================
    _computeLight(game, camX, camY, shx, shy, x0, y0, x1, y1) {
      const world = game.world, tiles = world.tiles, BL = DK.blocks, TOP = world.top;
      const M = 9;
      const lx0 = Math.max(0, x0 - M), lx1 = Math.min(W - 1, x1 + M);
      const ly0 = Math.max(0, y0 - M), ly1 = Math.min(H - 1, y1 + M);
      const rw = lx1 - lx0 + 1, rh = ly1 - ly0 + 1, n = rw * rh;
      if (this.light.length < n) this.light = new Float32Array(n + 512);
      const light = this.light;
      light.fill(0, 0, n);
      const queue = [];
      const skyLevel = 1.35 + game.daylight * 13.65;

      // Небесный свет: всё выше первого непрозрачного блока
      for (let x = lx0; x <= lx1; x++) {
        const col = x - lx0;
        const lim = Math.min(TOP[x], ly1 + 1);
        for (let y = ly0; y < lim; y++) {
          const idx = (y - ly0) * rw + col;
          light[idx] = skyLevel;
          queue.push(idx);
        }
      }
      // Собственные источники
      for (let iy = 0; iy < rh; iy++) {
        const wy = ly0 + iy, row = wy * W;
        for (let ix = 0; ix < rw; ix++) {
          const em = BL[tiles[row + lx0 + ix]].light;
          if (em > 0) {
            const idx = iy * rw + ix;
            if (em > light[idx]) { light[idx] = em; queue.push(idx); }
          }
        }
      }
      // Кристальный клинок освещает вокруг игрока
      const p = game.player;
      if (p && !p.dead && game.inventory && game.inventory.selectedKey() === 'crystal_sword') {
        const ptx = Math.floor(p.x / TS) - lx0, pty = Math.floor((p.y - 28) / TS) - ly0;
        if (ptx >= 0 && ptx < rw && pty >= 0 && pty < rh) {
          const idx = pty * rw + ptx;
          if (light[idx] < 8.5) { light[idx] = 8.5; queue.push(idx); }
        }
      }

      // Волновое распространение (BFS с затуханием)
      let head = 0;
      while (head < queue.length) {
        const idx = queue[head++];
        const v = light[idx];
        if (v <= 1.05) continue;
        const ix = idx % rw, iy = (idx - ix) / rw;
        // 4 соседа
        for (let k = 0; k < 4; k++) {
          let nx = ix, ny = iy;
          if (k === 0) nx--; else if (k === 1) nx++; else if (k === 2) ny--; else ny++;
          if (nx < 0 || nx >= rw || ny < 0 || ny >= rh) continue;
          const nidx = ny * rw + nx;
          const b = BL[tiles[(ly0 + ny) * W + (lx0 + nx)]];
          if (b.opaque) {
            const nv = v - 1.7;
            if (nv > light[nidx]) light[nidx] = nv;
          } else {
            const op = b.opacity || 0;
            const cost = 1 + (op >= 2 ? 1.75 : 0);
            const nv = v - cost;
            if (nv > light[nidx] + 0.01) { light[nidx] = nv; queue.push(nidx); }
          }
        }
      }

      // В изображение затемнения
      if (this.lightCanvas.width !== rw || this.lightCanvas.height !== rh) {
        this.lightCanvas.width = rw; this.lightCanvas.height = rh;
        this.lightImg = this.lightCtx.createImageData(rw, rh);
      }
      if (!this.lightImg || this.lightImg.width !== rw || this.lightImg.height !== rh) this.lightImg = this.lightCtx.createImageData(rw, rh);
      const data = this.lightImg.data;
      for (let i = 0; i < n; i++) {
        let l = light[i]; if (l > 15) l = 15; if (l < 0) l = 0;
        const d = 1 - l / 15;
        let a = Math.pow(d, 1.55) * 0.975;
        if (a > 0.956) a = 0.956; // в пещерах почти черно, но силуэты текстур угадываются
        const j = i * 4;
        data[j] = 7; data[j + 1] = 10; data[j + 2] = 23; data[j + 3] = Math.round(a * 255);
      }
      this.lightCtx.putImageData(this.lightImg, 0, 0);
      this.lw = rw; this.lh = rh; this.lx0 = lx0; this.ly0 = ly0;
    }

    _drawGlows(ctx, game, camX, camY, shx, shy, x0, y0, x1, y1) {
      const world = game.world, scale = this.scale, tileStep = this.tileStep, time = game.time;
      const dim = 1 - game.daylight * 0.62;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const id = world.get(x, y);
        if (id !== B.TORCH && id !== B.CAMPFIRE) continue;
        const flick = 0.9 + 0.1 * Math.sin(time * 7.3 + x * 3.1 + y * 5.7) + 0.04 * Math.sin(time * 17 + x);
        const gx = this.sx((x + 0.5) * TS, camX, shx);
        const gy = this.sy((y + 0.45) * TS, camY, shy);
        const R = (id === B.CAMPFIRE ? 4.6 : 3.15) * tileStep * flick * Math.min(1.5, Math.max(0.85, scale));
        const a = (id === B.CAMPFIRE ? 0.3 : 0.22) * dim * flick;
        const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
        gr.addColorStop(0, `rgba(255,190,95,${a})`);
        gr.addColorStop(0.45, `rgba(255,140,55,${a * 0.42})`);
        gr.addColorStop(1, 'rgba(255,110,40,0)');
        ctx.fillStyle = gr;
        ctx.fillRect(gx - R, gy - R, R * 2, R * 2);
      }
      const p = game.player;
      if (p && !p.dead && game.inventory.selectedKey() === 'crystal_sword') {
        const gx = this.sx(p.x, camX, shx), gy = this.sy(p.y - 28, camY, shy);
        const R = 2.7 * tileStep;
        const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
        gr.addColorStop(0, 'rgba(160,115,255,0.22)'); gr.addColorStop(0.5, 'rgba(110,200,255,0.09)'); gr.addColorStop(1, 'rgba(110,200,255,0)');
        ctx.fillStyle = gr; ctx.fillRect(gx - R, gy - R, R * 2, R * 2);
      }
      ctx.restore();
    }

    // ================= ЧАСТИЦЫ =================
    _drawParticles(ctx, game, camX, camY, shx, shy, glowPass) {
      const fx = game.fx, parts = fx.parts, scale = this.scale, vw = this.vw, vh = this.vh;
      ctx.save();
      if (glowPass) ctx.globalCompositeOperation = 'lighter';
      for (const p of parts) {
        const isGlow = p.kind === 'glow' || p.kind === 'firefly';
        if (isGlow !== glowPass) continue;
        const sx = this.sx(p.x, camX, shx), sy = this.sy(p.y, camY, shy);
        if (sx < -40 || sx > vw + 40 || sy < -40 || sy > vh + 40) continue;
        const k = U.clamp(p.life / p.max, 0, 1);
        const sz = p.size * scale;
        if (p.kind === 'square') {
          ctx.globalAlpha = Math.min(1, k * 2.4);
          ctx.fillStyle = p.color;
          ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        } else if (p.kind === 'smoke') {
          ctx.globalAlpha = (p.alpha || 0.5) * Math.min(1, k * 2.2);
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(1, sz * 0.65), 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'leaf') {
          ctx.globalAlpha = (p.alpha !== undefined ? p.alpha : Math.min(1, k * 2.2));
          ctx.fillStyle = p.color;
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.life * 2.2 + (p.sway || 0));
          ctx.beginPath(); ctx.ellipse(0, 0, sz * 1.25, sz * 0.65, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else if (p.kind === 'bubble') {
          ctx.globalAlpha = Math.min(1, k * 2) * 0.85;
          ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, 1.2 * scale);
          ctx.beginPath(); ctx.arc(sx, sy, sz * 0.55, 0, Math.PI * 2); ctx.stroke();
        } else if (p.kind === 'ring') {
          ctx.globalAlpha = k * 0.7;
          ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, scale);
          ctx.beginPath(); ctx.arc(sx, sy, sz * 0.7, 0, Math.PI * 2); ctx.stroke();
        } else if (p.kind === 'glow') {
          ctx.globalAlpha = Math.min(1, k * 2.4) * 0.9;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(sx, sy, sz * 0.5, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha *= 0.28;
          ctx.beginPath(); ctx.arc(sx, sy, sz * 1.5, 0, Math.PI * 2); ctx.fill();
        } else if (p.kind === 'firefly') {
          const pulse = 0.45 + 0.55 * Math.abs(Math.sin(p.life * 3.2 + (p.sway || 0)));
          ctx.globalAlpha = Math.min(1, k * 2.5) * pulse;
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(sx, sy, sz * 0.5, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha *= 0.25;
          ctx.beginPath(); ctx.arc(sx, sy, sz * 2.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawEnemyBars(ctx, game, camX, camY, shx, shy) {
      const scale = this.scale;
      for (const e of game.enemies.list) {
        if (e.dead || e.hp >= e.maxHp) continue;
        const sx = this.sx(e.x, camX, shx), sy = this.sy(e.y - e.h, camY, shy) - 10 * Math.max(1, scale * 0.75);
        if (sx < -50 || sx > this.vw + 50) continue;
        const w = Math.max(30, Math.round(e.w * scale * 0.95)), h = 5;
        ctx.fillStyle = 'rgba(8,10,18,0.8)';
        ctx.fillRect(sx - w / 2 - 1, sy - 1, w + 2, h + 2);
        const frac = U.clamp(e.hp / e.maxHp, 0, 1);
        ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#f2c33c' : '#e0584a';
        ctx.fillRect(sx - w / 2, sy, w * frac, h);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(sx - w / 2, sy, w * frac, 1.5);
      }
    }

    _drawSwordArc(ctx, game, camX, camY, shx, shy) {
      const p = game.player;
      if (!p || p.swing <= 0 || p.swingKind !== 'sword') return;
      const key = game.inventory.selectedKey();
      const it = key && DK.items[key];
      if (!it || it.kind !== 'sword') return;
      const prog = U.clamp(1 - p.swing / p.swingMax, 0, 1);
      const k = 1 - prog;
      const cx = this.sx(p.x, camX, shx), cy = this.sy(p.y - 36, camY, shy);
      const R = (it.reach || 2) * TS * 0.86 * this.scale;
      const cur = p.swingAngle - 1.15 + (1 - Math.pow(1 - prog, 2.2)) * 2.25;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        ctx.globalAlpha = k * (i === 0 ? 0.72 : 0.38);
        ctx.strokeStyle = i === 0 ? '#fff2c4' : '#bfe9ff';
        ctx.lineWidth = (i === 0 ? 7 : 12) * Math.max(1, this.scale * 0.7) * (0.6 + k * 0.5);
        ctx.beginPath();
        ctx.arc(cx, cy, R * (i === 0 ? 0.92 : 0.8), cur - 0.72, cur + 0.1);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawFloats(ctx, game, camX, camY, shx, shy) {
      const floats = game.fx.floats, vw = this.vw;
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const f of floats) {
        const sx = U.clamp(this.sx(f.x, camX, shx), 90, vw - 90);
        const sy = this.sy(f.y, camY, shy);
        const k = U.clamp(f.life / f.max, 0, 1);
        ctx.globalAlpha = Math.min(1, k * 2.2);
        ctx.font = `700 ${f.size + 1}px "Segoe UI", Tahoma, sans-serif`;
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,10,18,0.85)';
        ctx.strokeText(f.text, sx, sy);
        ctx.fillStyle = f.color; ctx.fillText(f.text, sx, sy);
      }
      ctx.restore();
    }

    _drawCursor(ctx, game, camX, camY, shx, shy) {
      const cur = game.cursorInfo;
      if (!cur || !cur.active || game.state !== 'play' || game.player.dead) return;
      const x = cur.tx, y = cur.ty;
      if (x < 0 || x >= W || y < 0 || y >= H) return;
      const sx = this.sx(x * TS, camX, shx), sy = this.sy(y * TS, camY, shy);
      const s = this.tileStep;
      // призрак блока
      if (cur.ghostId != null) {
        const arr = DK.Tex.tile[cur.ghostId];
        if (arr) {
          ctx.save(); ctx.globalAlpha = 0.45;
          ctx.drawImage(arr[0], sx, sy, Math.ceil(s) + 1, Math.ceil(s) + 1);
          ctx.restore();
        }
      }
      ctx.save();
      ctx.lineWidth = 2;
      if (cur.inReach) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(sx, sy, s, s);
        ctx.strokeStyle = 'rgba(8,12,20,0.65)'; ctx.strokeRect(sx - 0.5, sy - 0.5, s + 1, s + 1);
        ctx.strokeStyle = cur.blocked ? 'rgba(255,120,110,0.9)' : 'rgba(255,255,255,0.88)';
        ctx.strokeRect(sx + 1, sy + 1, s - 2, s - 2);
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(sx + 1, sy + 1, s - 2, s - 2);
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  DK.Renderer = Renderer;
})();
