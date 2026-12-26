/* Дикий Край — игрок: физика, вода, здоровье, анимационные состояния. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C, U = DK.U, B = DK.B;
  const TS = C.TS, W = C.W;
  const PW = C.PLAYER_W * TS, PH = C.PLAYER_H * TS;
  const WALK = 160, ACCEL_G = 1750, ACCEL_A = 1050, GRAV = C.GRAVITY;
  const JUMP_V = 590, MAX_FALL = 880, WATER_GRAV = 420, SWIM_V = 155;

  class Player {
    constructor(game) {
      this.game = game;
      this.x = 0; this.y = 0; this.vx = 0; this.vy = 0;
      this.hp = C.MAX_HP; this.invuln = 0; this.regenTimer = 0; this.hurtFlash = 0;
      this.dead = false;
      this.onGround = false; this.onPlatform = false;
      this.coyote = 0; this.jumpBuf = 0; this.jumpHeld = false; this.dropTimer = 0;
      this.inWater = false; this.headInWater = false; this.inLava = false;
      this.wasInWater = false; this.lavaTick = 0.25; this.stepTimer = 0.2;
      this.facing = 1; this.anim = 0; this.walkDist = 0; this.squash = 1; this.landAnim = 0;
      this.swing = 0; this.swingMax = 0.3; this.swingAngle = 0; this.swingKind = 'tool';
      this.useCd = 0; this.potionCd = 0; this.healFlash = 0;
      this.mining = 0;
    }

    get box() { return { l: this.x - PW / 2, r: this.x + PW / 2, t: this.y - PH, b: this.y }; }
    get centerY() { return this.y - PH * 0.55; }

    placeAt(x, y) {
      this.x = x; this.y = y; this.vx = 0; this.vy = 0;
      this.onGround = false; this.onPlatform = false; this.coyote = 0; this.jumpBuf = 0; this.dropTimer = 0;
    }

    reset(x, y) {
      this.placeAt(x, y);
      this.hp = C.MAX_HP; this.invuln = 1.2; this.regenTimer = 0; this.hurtFlash = 0;
      this.dead = false; this.swing = 0; this.useCd = 0; this.potionCd = 0; this.healFlash = 0;
      this.inWater = this.headInWater = this.inLava = false; this.wasInWater = false; this.lavaTick = 0.25;
    }

    _solidTilesOverlap(l, r, t, b) {
      const world = this.game.world;
      const x0 = Math.floor(l / TS), x1 = Math.floor((r - 0.001) / TS);
      const y0 = Math.floor(t / TS), y1 = Math.floor((b - 0.001) / TS);
      const res = [];
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (DK.blocks[world.get(tx, ty)].solid) res.push([tx, ty]);
      }
      return res;
    }

    _moveH(dx) {
      if (!dx) return;
      this.x += dx;
      const minX = 2 * TS + PW / 2, maxX = (W - 2) * TS - PW / 2;
      if (this.x < minX) { this.x = minX; this.vx = 0; }
      if (this.x > maxX) { this.x = maxX; this.vx = 0; }
      const b = this.box;
      const cols = this._solidTilesOverlap(b.l, b.r, b.t + 1, b.b - 1);
      if (!cols.length) return;
      if (dx > 0) {
        let edge = Infinity;
        for (const [tx] of cols) edge = Math.min(edge, tx * TS);
        this.x = edge - PW / 2 - 0.01;
      } else {
        let edge = -Infinity;
        for (const [tx] of cols) edge = Math.max(edge, (tx + 1) * TS);
        this.x = edge + PW / 2 + 0.01;
      }
      this.vx = 0;
    }

    _moveV(dy) {
      const g = this.game;
      if (dy > 0) {
        const prevBottom = this.y;
        this.y += dy;
        const b = this.box;
        let landY = Infinity, isPlat = false;
        const cols = this._solidTilesOverlap(b.l + 0.5, b.r - 0.5, b.t + 0.5, b.b);
        for (const [, ty] of cols) {
          const top = ty * TS;
          if (top >= prevBottom - 2.5) landY = Math.min(landY, top);
        }
        if (landY === Infinity && this.dropTimer <= 0) {
          const world = g.world;
          const x0 = Math.floor((b.l + 1.5) / TS), x1 = Math.floor((b.r - 1.5) / TS);
          const y1 = Math.floor(b.b / TS);
          for (let tx = x0; tx <= x1; tx++) {
            if (world.get(tx, y1) === B.PLATFORM) {
              const top = y1 * TS;
              if (prevBottom <= top + 1.5 && b.b >= top && top < landY) { landY = top; isPlat = true; }
            }
          }
        }
        if (landY < Infinity) {
          const impact = this.vy;
          this.y = landY; this.vy = 0; this.onGround = true; this.onPlatform = isPlat;
          if (impact > 290) {
            this.landAnim = 0.18;
            if (impact > 420) g.audio('land');
            if (impact > 560 && g.fx) g.fx.dust(this.x, this.y, impact > 760 ? 10 : 5, this._groundColor());
          }
        } else { this.onGround = false; this.onPlatform = false; }
      } else if (dy < 0) {
        const prevTop = this.y - PH;
        this.y += dy;
        const b = this.box;
        let ceilY = -Infinity;
        const cols = this._solidTilesOverlap(b.l + 0.5, b.r - 0.5, b.t, prevTop + 0.5);
        for (const [, ty] of cols) ceilY = Math.max(ceilY, (ty + 1) * TS);
        if (ceilY > -Infinity) { this.y = ceilY + PH + 0.01; this.vy = 0; }
        this.onGround = false; this.onPlatform = false;
      }
      // dy === 0: состояние опоры сохраняется
    }

    _groundColor() {
      const g = this.game;
      const tx = Math.floor(this.x / TS), ty = Math.floor((this.y + 4) / TS);
      const blk = DK.blocks[g.world.get(tx, ty)];
      return blk.colors[0] || '#b7a78a';
    }

    hurt(amount, dirX, game) {
      if (this.dead || this.invuln > 0) return false;
      this.hp = Math.max(0, this.hp - amount);
      this.invuln = 0.85; this.regenTimer = 0; this.hurtFlash = 0.35;
      this.vx = (dirX >= 0 ? 1 : -1) * 210; this.vy = -215;
      this.onGround = false; this.onPlatform = false;
      if (game) { game.shake = Math.max(game.shake, 8); game.ui.damageFlash(); game.audio('hurt'); }
      if (this.hp <= 0) this.die(game);
      return true;
    }

    heal(amount, game) {
      const before = this.hp;
      this.hp = Math.min(C.MAX_HP, this.hp + amount);
      this.healFlash = 0.8;
      if (this.hp > before && game) game.audio('heal');
      return this.hp - before;
    }

    die(game) {
      if (this.dead) return;
      this.dead = true; this.hp = 0;
      if (game) { game.audio('death'); game.shake = 18; game.onPlayerDeath(); }
    }

    update(dt, input) {
      const g = this.game, world = g.world, keys = input.keys;
      if (this.dead) return;

      this.invuln = Math.max(0, this.invuln - dt);
      this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      this.healFlash = Math.max(0, this.healFlash - dt);
      this.useCd = Math.max(0, this.useCd - dt);
      this.potionCd = Math.max(0, this.potionCd - dt);
      this.swing = Math.max(0, this.swing - dt);
      this.landAnim = Math.max(0, this.landAnim - dt);
      this.dropTimer = Math.max(0, this.dropTimer - dt);
      this.jumpBuf = Math.max(0, this.jumpBuf - dt);
      this.coyote = Math.max(0, this.coyote - dt);
      this.regenTimer += dt;

      // Жидкости
      const cx = this.x, cy = this.y - PH * 0.5;
      const feetId = world.get(Math.floor(cx / TS), Math.floor((this.y - 5) / TS));
      const midId = world.get(Math.floor(cx / TS), Math.floor(cy / TS));
      const headId = world.get(Math.floor(cx / TS), Math.floor((this.y - PH + 8) / TS));
      const inWater = feetId === B.WATER || midId === B.WATER || headId === B.WATER;
      this.headInWater = midId === B.WATER && headId === B.WATER;
      this.inWater = inWater;
      this.inLava = feetId === B.LAVA || midId === B.LAVA;
      if (inWater && !this.wasInWater && Math.abs(this.vy) > 180) {
        g.audio('splash');
        if (g.fx) g.fx.splash(this.x, this.y - 6, 10, 0.7);
      }
      this.wasInWater = inWater;

      // Лава
      if (this.inLava) {
        this.lavaTick += dt;
        if (this.lavaTick > 0.35) {
          this.lavaTick = 0;
          this.invuln = 0;
          this.hurt(15, this.vx > 0 ? -1 : 1, g);
          if (this.dead) return;
          this.vy = Math.min(this.vy, -240);
          if (g.fx) g.fx.smoke(this.x, this.y - 24, 3, '#ff9a3c');
          g.audio('sizzle');
        }
      } else this.lavaTick = 0.25;

      // Горизонтальное движение
      const left = keys.KeyA || keys.ArrowLeft, right = keys.KeyD || keys.ArrowRight;
      const down = keys.KeyS || keys.ArrowDown;
      this.jumpHeld = !!(keys.Space || keys.KeyW || keys.ArrowUp);
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      const speed = inWater || this.inLava ? WALK * 0.62 : WALK;
      const accel = (this.onGround ? ACCEL_G : ACCEL_A) * (inWater ? 0.65 : 1);
      const target = dir * speed;
      if (this.vx < target) this.vx = Math.min(target, this.vx + accel * dt);
      else if (this.vx > target) this.vx = Math.max(target, this.vx - accel * dt);
      if (dir === 0 && this.onGround) this.vx *= Math.max(0, 1 - 12 * dt);

      // Прыжок / плавание
      if (inWater || this.inLava) {
        this.onGround = false; this.onPlatform = false;
        if (this.jumpHeld) {
          const power = this.headInWater ? 900 : 1500;
          this.vy -= power * dt;
          const cap = this.headInWater ? -SWIM_V : -310;
          if (this.vy < cap) this.vy = cap;
          if (this.headInWater && Math.random() < dt * 4 && g.fx) g.fx.bubble(this.x + (Math.random() - 0.5) * 14, this.y - PH + 4);
        }
        this.vy += WATER_GRAV * dt;
        if (this.vy > 135) this.vy = 135;
      } else {
        if (this.onGround) this.coyote = 0.11;
        if (this.jumpBuf > 0 && this.coyote > 0) {
          this.vy = -JUMP_V; this.onGround = false; this.onPlatform = false; this.coyote = 0; this.jumpBuf = 0;
          this.squash = 0.8; this.landAnim = 0;
          g.audio('jump');
          if (g.fx) g.fx.dust(this.x, this.y, 4, this._groundColor());
        }
        let gr = GRAV;
        if (this.vy < 0 && this.jumpHeld) gr *= 0.58;
        this.vy += gr * dt;
        if (this.vy < -210 && !this.jumpHeld) this.vy = -210;
        if (this.vy > MAX_FALL) this.vy = MAX_FALL;
      }

      // Сброс с платформы
      if (down && this.onPlatform && !inWater) {
        this.dropTimer = 0.25; this.onPlatform = false; this.onGround = false; this.coyote = 0; this.y += 2.5;
      }

      // Движение с коллизиями (подшаги для надёжности)
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(this.vx * dt), Math.abs(this.vy * dt)) / 14));
      for (let i = 0; i < steps; i++) {
        this._moveH(this.vx * dt / steps);
        this._moveV(this.vy * dt / steps);
        if (this.vy !== 0 && i < steps - 1) {
          // если приземлились/ударились — оставшиеся подшаги по вертикали не нужны
          if (this.onGround) this.vy = 0;
        }
      }

      // Звук шагов
      if (this.onGround && Math.abs(this.vx) > 35) {
        this.walkDist += Math.abs(this.vx) * dt;
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          this.stepTimer = 0.29;
          g.audio('step');
          if (g.fx && Math.random() < 0.55) g.fx.dust(this.x - Math.sign(this.vx) * 6, this.y, 2, this._groundColor());
        }
      } else if (this.stepTimer > 0.1) this.stepTimer = 0.1;

      this.squash += (1 - this.squash) * Math.min(1, dt * 12);
      this.anim += dt;

      // Регенерация
      let regen = 0;
      if (this.regenTimer > 6) regen += 1.25;
      if (g.campfireNear) regen += 2.4;
      if (regen > 0 && this.hp < C.MAX_HP) this.hp = Math.min(C.MAX_HP, this.hp + regen * dt);
    }
  }

  Player.PW = PW; Player.PH = PH;
  DK.Player = Player;
})();
