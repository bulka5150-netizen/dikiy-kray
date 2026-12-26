/* Дикий Край — существа: слизни, зомби и пещерные мыши. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C, U = DK.U, B = DK.B;
  const TS = C.TS, W = C.W, H = C.H;

  const SLIME_LOOKS = {
    green:  { c1: '#6fcf4f', c2: '#3f8f35', hp: 22, dmg: 8,  name: 'Зелёный слизень' },
    blue:   { c1: '#58a9ef', c2: '#2c62b3', hp: 32, dmg: 11, name: 'Синий слизень' },
    snow:   { c1: '#bfe8fb', c2: '#6ea8d3', hp: 24, dmg: 9,  name: 'Снежный слизень' },
    desert: { c1: '#f0b25a', c2: '#b9742e', hp: 26, dmg: 10, name: 'Песчаный слизень' },
    purple: { c1: '#b278ef', c2: '#6739ad', hp: 42, dmg: 14, name: 'Аметистовый слизень' }
  };

  function makeSlime(x, y, look) {
    const l = SLIME_LOOKS[look] || SLIME_LOOKS.green;
    return {
      type: 'slime', look, name: l.name, x, y, vx: 0, vy: 0, w: 27, h: 21,
      hp: l.hp, maxHp: l.hp, dmg: l.dmg, dir: Math.random() < 0.5 ? -1 : 1,
      onGround: false, dead: false, deathT: 0, hurtT: 0, squash: 1, anim: Math.random() * 9,
      jumpT: 0.6 + Math.random() * 1.0, spawnT: 0.35, hitWall: false
    };
  }
  function makeZombie(x, y) {
    return {
      type: 'zombie', name: 'Зомби', x, y, vx: 0, vy: 0, w: 24, h: 54,
      hp: 48, maxHp: 48, dmg: 13, dir: Math.random() < 0.5 ? -1 : 1,
      onGround: false, dead: false, deathT: 0, hurtT: 0, anim: Math.random() * 9,
      jumpT: 0.5, groanT: 2 + Math.random() * 5, spawnT: 0.4, hitWall: false, burnT: 0
    };
  }
  function makeBat(x, y) {
    return {
      type: 'bat', name: 'Пещерная мышь', x, y, vx: 0, vy: 0, w: 20, h: 16,
      hp: 16, maxHp: 16, dmg: 8, dir: 1,
      onGround: false, dead: false, deathT: 0, hurtT: 0, anim: Math.random() * 9,
      spawnT: 0.35, phase: Math.random() * 6.28, buzzT: 0, hitWall: false
    };
  }

  class Enemies {
    constructor(game) {
      this.game = game;
      this.list = [];
      this.spawnT = 2.2;
      this.caveT = 2.0;
    }
    reset() { this.list.length = 0; this.spawnT = 2.0; this.caveT = 1.5; }

    count(type, aliveOnly) {
      let n = 0;
      for (const e of this.list) if ((!type || e.type === type) && (!aliveOnly || !e.dead)) n++;
      return n;
    }

    // ---- Физика существ ----
    _move(e, dt, gravity) {
      const world = this.game.world;
      e.vy += gravity * dt;
      if (e.vy > 860) e.vy = 860;
      const hw = e.w / 2, h = e.h;
      // X
      e.hitWall = false;
      e.x += e.vx * dt;
      let l = e.x - hw, r = e.x + hw, t = e.y - h, btm = e.y - 0.01;
      let tx0 = Math.floor(l / TS), tx1 = Math.floor((r - 0.001) / TS);
      let ty0 = Math.floor(t / TS), ty1 = Math.floor(btm / TS);
      outerX: for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        if (DK.blocks[world.get(tx, ty)].solid) {
          if (e.vx > 0) e.x = tx * TS - hw - 0.01;
          else if (e.vx < 0) e.x = (tx + 1) * TS + hw + 0.01;
          e.vx = 0; e.hitWall = true;
          break outerX;
        }
      }
      // Границы
      if (e.x < 3 * TS) { e.x = 3 * TS; e.vx = 0; e.hitWall = true; }
      if (e.x > (W - 3) * TS) { e.x = (W - 3) * TS; e.vx = 0; e.hitWall = true; }
      // Y
      const prevBottom = e.y;
      e.y += e.vy * dt;
      l = e.x - hw + 1; r = e.x + hw - 1; t = e.y - h; btm = e.y;
      tx0 = Math.floor(l / TS); tx1 = Math.floor(r / TS);
      ty0 = Math.floor(t / TS); ty1 = Math.floor((btm - 0.001) / TS);
      e.onGround = false;
      if (e.vy >= 0) {
        let landY = Infinity;
        for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
          if (DK.blocks[world.get(tx, ty)].solid) {
            const top = ty * TS;
            if (top >= prevBottom - Math.max(3, Math.abs(e.vy * dt) + 1) - 1) landY = Math.min(landY, top);
          }
        }
        if (landY < Infinity) { e.y = landY; e.vy = 0; e.onGround = true; }
      } else {
        let ceilY = -Infinity;
        for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
          if (DK.blocks[world.get(tx, ty)].solid) ceilY = Math.max(ceilY, (ty + 1) * TS);
        }
        if (ceilY > -Infinity) { e.y = ceilY + h + 0.01; e.vy = 0; }
      }
    }

    // ---- Спавн ----
    _findSurface(tx) {
      const world = this.game.world;
      if (tx < 8 || tx > W - 9) return null;
      for (let y = 4; y < H - 6; y++) {
        const id = world.get(tx, y);
        if (id === B.WOOD || id === B.CACTUS || id === B.LEAVES || id === B.PINE_LEAVES) return null;
        if (id === B.WATER || id === B.LAVA) return null;
        if (DK.blocks[id].solid) {
          if (y < 10) return null;
          if (world.get(tx, y - 1) !== B.AIR || world.get(tx, y - 2) !== B.AIR) return null;
          return { x: (tx + 0.5) * TS, y: y * TS };
        }
      }
      return null;
    }

    _trySurfaceSpawn(night, daylight) {
      const g = this.game, world = g.world, p = g.player;
      const half = g.view ? g.view.halfW : 20;
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = Math.ceil(half) + 5 + Math.floor(Math.random() * 10);
      const tx = Math.floor(p.x / TS) + side * off;
      const sp = this._findSurface(tx);
      if (!sp) return false;
      const bio = world.biome[tx] || 0;
      const roll = Math.random();
      if (night) {
        if (roll < 0.66) this.list.push(makeZombie(sp.x, sp.y));
        else {
          const look = bio === 1 ? 'snow' : bio === 2 ? 'desert' : (Math.random() < 0.5 ? 'blue' : 'green');
          this.list.push(makeSlime(sp.x, sp.y, look));
        }
      } else {
        // Днём изредка выползают слизни
        const look = bio === 1 ? 'snow' : bio === 2 ? 'desert' : 'green';
        this.list.push(makeSlime(sp.x, sp.y, look));
      }
      return true;
    }

    _tryCaveSpawn() {
      const g = this.game, world = g.world, p = g.player;
      const ptx = Math.floor(p.x / TS), pty = Math.floor(p.y / TS);
      for (let attempt = 0; attempt < 16; attempt++) {
        const dx = (Math.random() < 0.5 ? -1 : 1) * (13 + Math.floor(Math.random() * 16));
        const tx = ptx + dx;
        if (tx < 8 || tx > W - 9) continue;
        const ty = pty + Math.floor((Math.random() - 0.35) * 28);
        if (ty < SEA + 8 || ty > H - 22) continue;
        if (ty <= world.surface[tx] + 8) continue;
        if (world.get(tx, ty) !== B.AIR || world.get(tx, ty - 1) !== B.AIR) continue;
        if (world.get(tx, ty - 2) !== B.AIR) continue;
        const floor = world.get(tx, ty + 1);
        const roll = Math.random();
        if (roll < 0.5) {
          // Мышь — в любом воздушном кармане
          this.list.push(makeBat((tx + 0.5) * TS, (ty + 1) * TS - 4));
          return true;
        }
        if (DK.blocks[floor].solid && roll < 0.86) {
          this.list.push(makeSlime((tx + 0.5) * TS, (ty + 1) * TS, 'purple'));
          return true;
        }
      }
      return false;
    }

    // ---- Урон существу ----
    hit(e, dmg, fromX, knock, game) {
      if (!e || e.dead) return false;
      e.hp -= dmg; e.hurtT = 0.22;
      const dir = e.x >= fromX ? 1 : -1;
      const k = e.type === 'zombie' ? 0.72 : e.type === 'bat' ? 1.15 : 0.95;
      e.vx = dir * knock * k; e.vy = e.type === 'bat' ? -70 : -235; e.onGround = false;
      e.dir = -dir;
      if (game.fx) game.fx.hitSpark(e.x, e.y - e.h * 0.55, '#ffe9a8');
      if (e.hp <= 0) this._kill(e, game);
      return true;
    }

    _kill(e, game) {
      if (e.dead) return;
      e.dead = true; e.deathT = 0.42; e.hp = 0;
      const fx = game.fx;
      game.audio('hit');
      if (fx) {
        const col = e.type === 'slime' ? (SLIME_LOOKS[e.look] || SLIME_LOOKS.green).c1 : e.type === 'bat' ? '#6d5a8f' : '#6f9a58';
        fx.burst(e.x, e.y - e.h * 0.5, 14, col, 140);
        game.addFloat(e.name + ' побеждён!', e.x, e.y - e.h - 8, '#ffe08a');
      }
      game.stats.kills++;
      // Добыча
      if (e.type === 'slime') {
        const n = e.look === 'purple' ? 2 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2);
        game.giveItem('gel', n, e.x, e.y - e.h);
      } else if (e.type === 'zombie') {
        if (Math.random() < 0.38) game.giveItem('iron_ore', 1, e.x, e.y - e.h);
        if (Math.random() < 0.25) game.giveItem('torch', 1, e.x, e.y - e.h);
        if (Math.random() < 0.12) game.giveItem('mushroom', 1, e.x, e.y - e.h);
      } else if (e.type === 'bat') {
        if (Math.random() < 0.22) game.giveItem('mushroom', 1, e.x, e.y - e.h);
      }
    }

    // ---- Обновление ----
    update(dt, game) {
      const world = game.world, p = game.player;
      const night = game.isNight;
      const px = p.x, py = p.y - 28;

      // Спавн
      const totalAlive = this.count(null, true);
      if (!p.dead && totalAlive < 9) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          this.spawnT = night ? 1.1 + Math.random() * 1.3 : 2.6 + Math.random() * 2.0;
          const ptx = Math.floor(p.x / TS), pty = Math.floor(p.y / TS);
          const underground = pty > (world.surface[ptx] || 64) + 9;
          const surfaceAlive = this.list.filter(e => !e.dead && e.type !== 'bat' && e.y < (world.surface[Math.floor(U.clamp(e.x / TS, 0, W - 1))] || 64) * TS + 14 * TS).length;
          if (underground) {
            if (this.count('bat', true) < 4 && Math.random() < 0.7) this._tryCaveSpawn();
          } else if (surfaceAlive < 5) {
            if (night) this._trySurfaceSpawn(true, game.daylight);
            else if (Math.random() < 0.45) this._trySurfaceSpawn(false, game.daylight);
          }
        }
        // Пещерные существа могут появиться и когда игрок у поверхности, но рядом с входом
        if (totalAlive < 8) {
          this.caveT -= dt;
          if (this.caveT <= 0) {
            this.caveT = 3.0 + Math.random() * 2.5;
            const pty2 = Math.floor(p.y / TS);
            if (pty2 > (world.surface[Math.floor(p.x / TS)] || 64) + 4 && this.count('bat', true) < 4) {
              if (Math.random() < 0.6) this._tryCaveSpawn();
            }
          }
        }
      }

      // Обновление и контактный урон
      for (let i = this.list.length - 1; i >= 0; i--) {
        const e = this.list[i];
        e.anim += dt;
        if (e.hurtT > 0) e.hurtT -= dt;
        if (e.spawnT > 0) e.spawnT = Math.max(0, e.spawnT - dt);

        // Удаление мёртвых / далёких
        if (e.dead) {
          e.deathT -= dt;
          e.vx *= Math.max(0, 1 - 5 * dt);
          if (e.type !== 'bat') this._move(e, dt, 1600);
          if (e.deathT <= 0) { this.list.splice(i, 1); continue; }
          continue;
        }
        const dx = px - e.x, dy = py - (e.y - e.h * 0.5);
        const dist = Math.hypot(dx, dy);
        if (dist > 62 * TS) { this.list.splice(i, 1); continue; }
        e.dir = dx >= 0 ? 1 : -1;

        if (e.type === 'slime') {
          this._updateSlime(e, dt, game, dx, dy, dist);
        } else if (e.type === 'zombie') {
          this._updateZombie(e, dt, game, dx, dy, dist);
        } else if (e.type === 'bat') {
          this._updateBat(e, dt, game, dx, dy, dist);
        }

        // Контактный урон
        if (!e.dead && e.spawnT <= 0) {
          const b = p.box;
          const el = e.x - e.w * 0.42, er = e.x + e.w * 0.42;
          const et = e.y - e.h * 0.92, eb = e.y - 1;
          if (b.r > el && b.l < er && b.b > et && b.t < eb) {
            if (p.hurt(e.dmg, e.x < p.x ? 1 : -1, game)) {
              if (e.type === 'bat') { e.vx = (e.x < p.x ? -1 : 1) * 130; e.vy = -40; }
            }
          }
        }
      }
    }

    _updateSlime(e, dt, game, dx, dy, dist) {
      const world = game.world;
      if (e.onGround) {
        e.squash += (1 - e.squash) * Math.min(1, dt * 11);
        e.vx *= Math.max(0, 1 - 9 * dt);
        e.jumpT -= dt;
        if (e.jumpT <= 0) {
          e.jumpT = 0.9 + Math.random() * 1.1;
          if (dist < 20 * TS) {
            const dir = dx >= 0 ? 1 : -1;
            const sp = 74 + Math.random() * 34;
            e.vx = dir * sp; e.vy = -(300 + Math.random() * 70);
            e.squash = 0.76; e.onGround = false;
          } else if (Math.random() < 0.5) {
            e.vx = (Math.random() < 0.5 ? -1 : 1) * 55; e.vy = -280; e.squash = 0.8; e.onGround = false;
          }
        }
      } else {
        // в полёте слегка подруливает к игроку
        if (dist < 22 * TS && Math.abs(dx) > 12) e.vx += Math.sign(dx) * 26 * dt;
        if (e.vy < 0) e.squash += (1.16 - e.squash) * Math.min(1, dt * 8);
      }
      const wasGround = e.onGround;
      this._move(e, dt, 1850);
      if (!wasGround && e.onGround && e.vy === 0) { e.squash = 0.78; }
      if (e.y > H * TS + 200) e.dead = true;
      void world;
    }

    _updateZombie(e, dt, game, dx, dy, dist) {
      // Горят на солнце
      const tx = Math.floor(e.x / TS), headTY = Math.floor((e.y - e.h * 0.9) / TS);
      const exposed = game.daylight > 0.58 && headTY < (game.world.top[tx] || 0);
      if (exposed) {
        e.burnT += dt;
        if (game.fx && Math.random() < dt * 14) game.fx.smoke(e.x + (Math.random() - 0.5) * 14, e.y - e.h * (0.4 + Math.random() * 0.6), 1, '#ff9a3c');
        if (e.burnT > 0.3) { e.burnT = 0; e.hp -= 5; e.hurtT = 0.1; if (e.hp <= 0) { this._kill(e, game); return; } }
      }
      if (e.onGround) {
        const sp = 50 + (Math.random() < 0.01 ? 10 : 0);
        if (dist < 34 * TS) {
          e.vx = e.dir * sp;
          // прыжок через препятствие или к игроку выше
          e.jumpT -= dt;
          if (e.hitWall && e.jumpT <= 0) { e.vy = -440; e.jumpT = 0.7; e.onGround = false; }
          else if (dy < -50 && Math.abs(dx) < 42 && e.jumpT <= 0) { e.vy = -470; e.jumpT = 0.8; e.onGround = false; }
        } else {
          e.vx *= Math.max(0, 1 - 6 * dt);
        }
        e.groanT -= dt;
        if (e.groanT <= 0) { e.groanT = 4 + Math.random() * 5; if (dist < 18 * TS) game.audio('zombie'); }
      }
      this._move(e, dt, 1800);
      if (e.y > H * TS + 200) e.dead = true;
    }

    _updateBat(e, dt, game, dx, dy, dist) {
      e.phase += dt * 5;
      if (dist < 26 * TS) {
        const d = Math.max(24, dist);
        const targetVx = dx / d * 92, targetVy = dy / d * 92;
        e.vx += (targetVx - e.vx) * Math.min(1, dt * 1.8);
        e.vy += (targetVy - e.vy + Math.sin(e.phase) * 48 - e.vy) * Math.min(1, dt * 1.8);
      } else {
        e.vx += Math.sin(e.phase * 0.5) * 30 * dt;
        e.vy += Math.cos(e.phase * 0.7) * 30 * dt;
      }
      const sp = Math.hypot(e.vx, e.vy);
      if (sp > 105) { e.vx *= 105 / sp; e.vy *= 105 / sp; }
      // Полёт без гравитации: _move добавляет гравитацию, компенсируем
      const g = 0;
      this._move(e, dt, g);
      if (e.hitWall) { e.vx = -e.vx * 0.6 + (Math.random() - 0.5) * 40; e.vy += (Math.random() - 0.5) * 70; }
      e.buzzT -= dt;
      if (e.buzzT <= 0) { e.buzzT = 0.5 + Math.random() * 1.4; if (dist < 14 * TS) game.audio('bat'); }
      if (e.y > H * TS + 100 || e.y < -100) e.dead = true;
    }
  }

  Enemies.SLIME_LOOKS = SLIME_LOOKS;
  DK.Enemies = Enemies;
})();
