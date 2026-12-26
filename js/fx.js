/* Дикий Край — частицы, всплывающий текст и атмосферные эффекты. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C, U = DK.U, B = DK.B;
  const TS = C.TS;

  class Fx {
    constructor(game) {
      this.game = game;
      this.parts = [];
      this.floats = [];
      this.ambientT = 0;
    }
    clear() { this.parts.length = 0; this.floats.length = 0; }

    add(p) {
      if (this.parts.length > 900) this.parts.splice(0, 80);
      p.max = p.life;
      this.parts.push(p);
    }
    float(text, x, y, color, opt) {
      this.floats.push(Object.assign({ text, x, y, vy: -34, life: 1.05, max: 1.05, color: color || '#fff', pill: false, size: 13 }, opt || {}));
      if (this.floats.length > 30) this.floats.shift();
    }

    burst(x, y, n, color, speed) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = (speed || 130) * (0.35 + Math.random() * 0.8);
        this.add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, g: 620, life: 0.35 + Math.random() * 0.45, size: 2 + Math.random() * 3.5, color, drag: 0.98, kind: 'square' });
      }
    }
    blockBreak(tx, ty, id) {
      const blk = DK.blocks[id];
      const cols = blk.colors;
      const cx = (tx + 0.5) * TS, cy = (ty + 0.5) * TS;
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 150;
        this.add({
          x: cx + (Math.random() - 0.5) * 22, y: cy + (Math.random() - 0.5) * 22,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, g: 900,
          life: 0.35 + Math.random() * 0.45, size: 3 + Math.random() * 4.5,
          color: cols[Math.floor(Math.random() * cols.length)], drag: 0.99, kind: 'square'
        });
      }
    }
    hitBlock(tx, ty, id) {
      const blk = DK.blocks[id];
      const cx = (tx + 0.5) * TS, cy = (ty + 0.5) * TS;
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = 40 + Math.random() * 80;
        this.add({
          x: cx + (Math.random() - 0.5) * 16, y: cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 800,
          life: 0.25 + Math.random() * 0.25, size: 2.5 + Math.random() * 2.5,
          color: blk.colors[Math.floor(Math.random() * blk.colors.length)], kind: 'square'
        });
      }
    }
    hitSpark(x, y, color) {
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2, sp = 80 + Math.random() * 220;
        this.add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 300, life: 0.22 + Math.random() * 0.25, size: 2.5 + Math.random() * 3, color, drag: 0.94, kind: 'glow' });
      }
    }
    dust(x, y, n, color) {
      for (let i = 0; i < n; i++) {
        this.add({
          x: x + (Math.random() - 0.5) * 22, y: y - 3 + (Math.random() - 0.5) * 4,
          vx: (Math.random() - 0.5) * 70, vy: -15 - Math.random() * 55, g: 120,
          life: 0.32 + Math.random() * 0.3, size: 3 + Math.random() * 4, color: color || '#cbbf9f',
          drag: 0.93, kind: 'smoke', alpha: 0.5
        });
      }
    }
    splash(x, y, n, power) {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.8, sp = (90 + Math.random() * 200) * (power || 1);
        this.add({
          x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 4,
          vx: Math.cos(a) * sp * 0.8, vy: Math.sin(a) * sp, g: 760,
          life: 0.4 + Math.random() * 0.35, size: 2 + Math.random() * 3,
          color: Math.random() < 0.5 ? '#dff6ff' : '#8fd8ff', kind: 'bubble', drag: 0.99
        });
      }
      for (let i = 0; i < 4; i++) this.add({
        x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, g: 60,
        life: 0.5, size: 6 + Math.random() * 5, color: '#bfe9ff', kind: 'smoke', alpha: 0.45
      });
    }
    smoke(x, y, n, color) {
      for (let i = 0; i < n; i++) this.add({
        x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 26 + 8, vy: -28 - Math.random() * 34, g: -22,
        life: 0.7 + Math.random() * 0.7, size: 4 + Math.random() * 6, color: color || '#9a9a9a',
        kind: 'smoke', alpha: 0.42, drag: 0.99, grow: 1.6
      });
    }
    bubble(x, y) {
      this.add({ x: x + (Math.random() - 0.5) * 10, y, vx: (Math.random() - 0.5) * 18, vy: -36 - Math.random() * 30, g: -30, life: 0.6 + Math.random() * 0.5, size: 2.5 + Math.random() * 2.5, color: '#d6f4ff', kind: 'ring', drag: 0.99 });
    }
    ember(x, y, color) {
      this.add({ x: x + (Math.random() - 0.5) * 8, y, vx: (Math.random() - 0.5) * 26, vy: -26 - Math.random() * 42, g: -34, life: 0.55 + Math.random() * 0.7, size: 1.8 + Math.random() * 2.6, color: color || '#ffb238', kind: 'glow', drag: 0.985 });
    }
    leaf(x, y, col) {
      this.add({ x, y, vx: 14 + Math.random() * 26, vy: 10 + Math.random() * 20, g: 15, life: 3.5 + Math.random() * 2.5, size: 3 + Math.random() * 2.5, color: col, kind: 'leaf', drag: 0.995, sway: Math.random() * 6.28 });
    }
    firefly(x, y) {
      this.add({ x, y, vx: (Math.random() - 0.5) * 22, vy: (Math.random() - 0.5) * 16, g: 0, life: 3 + Math.random() * 3, size: 2.2 + Math.random() * 1.8, color: '#e8ff9a', kind: 'firefly', drag: 0.99, sway: Math.random() * 6.28 });
    }

    // Атмосфера вокруг камеры
    _ambient(dt, game) {
      const w = game.world, v = game.view;
      if (!v) return;
      this.ambientT -= dt;
      if (this.ambientT > 0) return;
      this.ambientT = 0.12;
      const x0 = v.x0, x1 = v.x1, y0 = v.y0, y1 = v.y1;
      const night = game.isNight;
      const surfMid = Math.floor((x0 + x1) / 2);
      const surfY = w.surface[U.clamp(surfMid, 0, C.W - 1)] || 64;
      const surfaceVisible = y1 > surfY - 16 && y0 < surfY + 12;
      if (!surfaceVisible) return;
      const tx = x0 + Math.floor(Math.random() * (x1 - x0));
      const bio = w.biome[U.clamp(tx, 0, C.W - 1)] || 0;
      const sy = (w.surface[U.clamp(tx, 0, C.W - 1)] || 64) * TS;
      const px = tx * TS + Math.random() * TS;
      if (night) {
        if (Math.random() < 0.55) this.firefly(px, sy - 30 - Math.random() * 130);
      } else if (bio === 0) {
        if (Math.random() < 0.45) {
          const cols = ['#6faa4a', '#8cc75e', '#c9a84a', '#e0b85a'];
          this.leaf(px, sy - 110 - Math.random() * 150, cols[Math.floor(Math.random() * cols.length)]);
        }
      } else if (bio === 2 && Math.random() < 0.12) {
        this.add({ x: px, y: sy - 30 - Math.random() * 50, vx: 40 + Math.random() * 30, vy: (Math.random() - 0.5) * 10, g: 0, life: 2.2, size: 2, color: '#e8cf9a', kind: 'smoke', alpha: 0.28 });
      }
    }

    update(dt, camera, view) {
      const cam = camera;
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.life -= dt;
        if (p.life <= 0) { this.parts.splice(i, 1); continue; }
        p.vy += (p.g || 0) * dt;
        if (p.drag) { const d = Math.pow(p.drag, dt * 60); p.vx *= d; p.vy *= d; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'leaf') { p.x += Math.sin(p.life * 3 + p.sway) * 16 * dt; }
        if (p.kind === 'firefly') { p.x += Math.sin(p.life * 1.7 + p.sway) * 14 * dt; p.y += Math.cos(p.life * 1.3 + p.sway) * 10 * dt; }
        if (p.kind === 'smoke' || p.kind === 'leaf') { if (p.grow) p.size += p.grow * dt; }
        if (p.kind === 'leaf' && p.life < 0.5) p.alpha = p.life / 0.5;
        // грубое удаление далёких частиц
        if (view && (p.x < cam.x - 1400 || p.x > cam.x + 1400 || p.y < cam.y - 1000 || p.y > cam.y + 1000)) {
          this.parts.splice(i, 1);
        }
      }
      for (let i = this.floats.length - 1; i >= 0; i--) {
        const f = this.floats[i];
        f.life -= dt; f.y += f.vy * dt; f.vy *= Math.pow(0.93, dt * 60);
        if (f.life <= 0) this.floats.splice(i, 1);
      }
      if (this.game.state === 'play' && view) this._ambient(dt, this.game);
      void B;
    }
  }

  DK.Fx = Fx;
})();
