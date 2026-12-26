/* Дикий Край — ядро игры: запуск, ввод, взаимодействия, день/ночь, сохранение. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C, U = DK.U, B = DK.B;
  const TS = C.TS, W = C.W, H = C.H;

  const clamp = U.clamp;
  const STATS_DEFAULT = () => ({ kills: 0, blocksMined: 0, blocksPlaced: 0, crafted: 0, deaths: 0 });

  const game = {
    state: 'menu',
    world: null, player: null, enemies: null, fx: null, ui: null, renderer: null, inventory: null,
    camera: { x: 0, y: 0 },
    time: 0, phase: 0.2, daylight: 1, isNight: false,
    view: null, cursorInfo: null, mining: null,
    shake: 0, campfireNear: false, benchNear: false,
    stats: STATS_DEFAULT(),
    input: { keys: {} },
    mouse: { x: 0, y: 0, left: false },
    saveTimer: 0, nearTimer: 0, emitTimer: 0, hintAt: {},
    mapReturn: 'play', _muted: false, _camReady: false,
    audio(name, arg) { DK.Audio.play(name, arg); },

    // ================= Запуск =================
    boot() {
      DK.Tex.build();
      this.inventory = new DK.Inventory(this);
      this.enemies = new DK.Enemies(this);
      this.fx = new DK.Fx(this);
      this.renderer = new DK.Renderer(document.getElementById('game'), this);
      this.ui = new DK.UI(this);
      this.mouse.x = Math.round(window.innerWidth * 0.58);
      this.mouse.y = Math.round(window.innerHeight * 0.5);

      // Настройки звука
      const rawSet = U.safeGet(C.SETTINGS_KEY);
      if (rawSet) { try { const s = JSON.parse(rawSet); this._muted = !!s.muted; } catch (e) {} }
      DK.Audio.setMuted(this._muted);
      this.ui.setMute(this._muted);

      this._bindInput();
      this._setupPreview();
      this.ui.showStart(this._hasSave(), this._saveMeta());
      this.ui.setHudVisible(false);

      window.addEventListener('pagehide', () => { if (this.state !== 'menu' && this.world) this.saveWorld(false, true); });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { this.input.keys = {}; this.mouse.left = false; if (this.state === 'play') this.saveWorld(false, true); }
      });

      let last = performance.now();
      const frame = now => {
        let dt = (now - last) / 1000;
        last = now;
        if (!(dt > 0)) dt = 0.016;
        if (dt > 0.05) dt = 0.05;
        try { this.frame(dt); } catch (err) { console.error(err); }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },

    _seedFromString(str) {
      str = String(str == null ? '' : str).trim();
      if (!str) return (Math.floor(Math.random() * 0xfffffffe) + 1) >>> 0;
      if (/^\d+$/.test(str)) return (parseInt(str, 10) >>> 0) || 1;
      let h = 2166136261;
      for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (h >>> 0) || 1;
    },

    _readSave() {
      const raw = U.safeGet(C.SAVE_KEY);
      if (!raw) return null;
      try { const d = JSON.parse(raw); return d && d.world ? d : null; } catch (e) { return null; }
    },
    _hasSave() { return !!this._readSave(); },
    _saveMeta() {
      const d = this._readSave();
      if (!d) return null;
      let when = '';
      try {
        const dt = new Date(d.ts || Date.now());
        when = dt.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + ' ' +
          dt.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      } catch (e) { when = ''; }
      const day = Math.max(1, Math.floor((+(d.world && d.world.clock) || 0) / C.DAY_LENGTH) + 1);
      return { day, kills: (d.stats && d.stats.kills) || 0, when };
    },

    _setupPreview() {
      const saved = this._readSave();
      const seed = saved && saved.world && saved.world.seed ? (saved.world.seed >>> 0) : this._seedFromString('dikiy-kray-2026');
      const w = new DK.World(seed);
      w.generate();
      w.clock = 0.19 * C.DAY_LENGTH;
      this.world = w;
      this._hookWorld(w);
      this.inventory.reset();
      if (!this.player) this.player = new DK.Player(this);
      this.player.reset(w.spawn.x, w.spawn.y);
      this.player.facing = 1;
      this.enemies.reset();
      this.fx.clear();
      this.state = 'menu';
      this.mining = null;
      this.cursorInfo = null;
      this.campfireNear = false; this.benchNear = false;
      this.phase = 0.19; this.daylight = 1; this.isNight = false;
      this.camera.x = w.spawn.x + 120; this.camera.y = w.spawn.y - 100;
      this._camReady = false;
      DK.Audio.setNightMood(false);
    },

    _hookWorld(w) {
      w.onTreeGrown = (tx, ty) => {
        this.fx.burst((tx + 0.5) * TS, (ty - 2) * TS, 14, '#8cc75e', 110);
        const p = this.player;
        if (p && Math.abs(p.x - (tx + 0.5) * TS) < 26 * TS) this.addFloat('Дерево выросло!', (tx + 0.5) * TS, (ty - 3) * TS, '#b9ef96');
      };
    },

    // ================= Переходы состояний =================
    startNewWorld(seedStr) {
      DK.Audio.init();
      let world;
      try {
        const seed = this._seedFromString(seedStr);
        world = new DK.World(seed);
        world.generate();
      } catch (err) {
        console.error(err);
        this.ui.toast('Не удалось создать мир. Попробуйте ещё раз.', 'bad');
        return;
      }
      this.world = world;
      this._hookWorld(world);
      this.inventory.reset();
      this.stats = STATS_DEFAULT();
      this.enemies.reset();
      this.fx.clear();
      this.mining = null;
      this.player.reset(world.spawn.x, world.spawn.y);
      this.player.hp = C.MAX_HP;
      this._enterPlay();
      this.ui.toast(`Мир создан (сид ${world.seed}). Удачной охоты за рудой!`, 'good');
      this.saveWorld(false);
    },

    continueGame() {
      DK.Audio.init();
      const data = this._readSave();
      if (!data) { this.ui.toast('Сохранение не найдено — создайте новый мир.', 'warn'); return; }
      let world = null;
      try { world = DK.World.deserialize(data.world); } catch (e) { world = null; }
      if (!world) {
        this.ui.toast('Сохранение повреждено. Начните новый мир.', 'bad');
        this.ui.showStart(false, null);
        return;
      }
      world.clock = +data.world.clock || 0;
      this.world = world;
      this._hookWorld(world);
      this.inventory.reset();
      if (data.inv) this.inventory.load(data.inv);
      this.stats = Object.assign(STATS_DEFAULT(), data.stats || {});
      this.enemies.reset();
      this.fx.clear();
      this.mining = null;
      const sp = world.spawn;
      let px = sp.x, py = sp.y, hp = C.MAX_HP;
      if (data.player) {
        px = +data.player.x || sp.x; py = +data.player.y || sp.y;
        hp = clamp(+data.player.hp || C.MAX_HP, 1, C.MAX_HP);
      }
      // Проверка, что игрок не застрял в блоках
      const tx = Math.floor(px / TS), ty = Math.floor((py - 24) / TS);
      if (tx < 2 || tx > W - 3 || ty < 1 || ty > H - 2 || DK.blocks[world.get(tx, ty)].solid || DK.blocks[world.get(tx, Math.floor((py - 6) / TS))].solid) {
        px = sp.x; py = sp.y;
      }
      this.player.reset(px, py);
      this.player.hp = hp;
      this._enterPlay();
      this.ui.toast('Путешествие продолжается. Мир ждал вас!', 'good');
    },

    _enterPlay() {
      this.state = 'play';
      this.ui.showScreen(null);
      this.ui.setHudVisible(true);
      this.ui.setPlaying(true);
      this.ui.hideTooltip();
      this._camReady = false;
      this.mouse.left = false;
      this.input.keys = {};
      this.saveTimer = 0; this.nearTimer = 0;
      this.shake = 0;
      DK.Audio.startMusic();
      this.ui.refreshHotbar();
      this._syncAudioMood(true);
    },

    toMenu() {
      if (this.world && this.state !== 'menu') this.saveWorld(true);
      DK.Audio.setMuted(this._muted);
      this.ui.setHudVisible(false);
      this.ui.setPlaying(false);
      this._setupPreview();
      this.ui.showStart(this._hasSave(), this._saveMeta());
      this.ui.toast('Прогресс сохранён. До новой встречи!', 'good');
    },

    openInventory() {
      if (this.state !== 'play' || this.player.dead) return;
      this.state = 'inventory';
      this.mouse.left = false;
      this.ui.showScreen('inventory');
      this.ui.refreshInventory();
      this.audio('open');
    },

    openPause() {
      if (this.state !== 'play') return;
      this.state = 'pause';
      this.mouse.left = false;
      this.input.keys = {};
      this.ui.showScreen('pause');
      this.audio('open');
    },

    openMap() {
      if (this.state !== 'play' || this.player.dead) return;
      this.state = 'map';
      this.mapReturn = 'play';
      this.mouse.left = false;
      this.ui.showMap(this);
      this.ui.showScreen('map');
      this.audio('open');
    },

    openMapFromPause() {
      if (this.state !== 'pause') return;
      this.state = 'map';
      this.mapReturn = 'pause';
      this.ui.showMap(this);
      this.ui.showScreen('map');
      this.audio('open');
    },

    closeScreen(name) {
      if (name === 'inventory') {
        if (this.state !== 'inventory') return;
        this.state = 'play';
        this.ui.showScreen(null);
        this.ui.setHudVisible(true);
        this.audio('close');
      } else if (name === 'pause') {
        if (this.state !== 'pause') return;
        this.state = 'play';
        this.ui.showScreen(null);
        this.ui.setHudVisible(true);
        this.audio('close');
        this.saveWorld(false);
      } else if (name === 'map') {
        if (this.state !== 'map') return;
        if (this.mapReturn === 'pause') {
          this.state = 'pause';
          this.ui.showScreen('pause');
        } else {
          this.state = 'play';
          this.ui.showScreen(null);
          this.ui.setHudVisible(true);
        }
        this.audio('close');
      }
    },

    toggleMute() {
      this._muted = !this._muted;
      if (!this._muted) DK.Audio.init();
      DK.Audio.setMuted(this._muted);
      this.ui.setMute(this._muted);
      U.safeSet(C.SETTINGS_KEY, JSON.stringify({ muted: this._muted }));
      this.ui.toast(this._muted ? 'Звук выключен' : 'Звук включён');
    },

    // ================= Сохранение =================
    saveWorld(manual, respawnData) {
      if (!this.world || !this.player) return false;
      if (this.state === 'menu') { if (manual) this.ui.toast('Сначала начните игру', 'warn'); return false; }
      let playerData;
      if (respawnData || this.player.dead) {
        playerData = { x: this.world.spawn.x, y: this.world.spawn.y, hp: C.MAX_HP };
      } else {
        playerData = { x: this.player.x, y: this.player.y, hp: this.player.hp };
      }
      try {
        const payload = {
          v: 1, ts: Date.now(), world: this.world.serialize(), inv: this.inventory.serialize(),
          player: playerData, stats: this.stats
        };
        const ok = U.safeSet(C.SAVE_KEY, JSON.stringify(payload));
        if (!ok) {
          this._hint('Не удалось сохранить мир (хранилище недоступно)', 'savefail');
          return false;
        }
        this.saveTimer = 0;
        this.ui.saveFlash();
        if (manual) this.ui.toast('Мир сохранён', 'good');
        return true;
      } catch (err) {
        console.error('save error', err);
        if (manual) this.ui.toast('Ошибка сохранения мира', 'bad');
        return false;
      }
    },

    // ================= Ввод =================
    _bindInput() {
      const canvas = document.getElementById('game');
      window.addEventListener('keydown', e => this._onKeyDown(e));
      window.addEventListener('keyup', e => { this.input.keys[e.code] = false; });
      window.addEventListener('blur', () => { this.input.keys = {}; this.mouse.left = false; });
      window.addEventListener('mousemove', e => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
      canvas.addEventListener('mousedown', e => {
        if (e.button === 0) {
          if (this.state === 'play' && !this.player.dead) this.mouse.left = true;
        }
        if (e.button === 2) {
          // ПКМ — быстрое использование отвара
          if (this.state === 'play' && !this.player.dead) this.usePotionKey();
        }
        e.preventDefault();
      });
      window.addEventListener('mouseup', e => { if (e.button === 0) this.mouse.left = false; });
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      canvas.addEventListener('mouseleave', () => { this.mouse.left = false; });
      canvas.addEventListener('wheel', e => {
        if (this.state === 'play') {
          e.preventDefault();
          const dir = e.deltaY > 0 ? 1 : -1;
          const next = (this.inventory.selected + dir + C.HOTBAR) % C.HOTBAR;
          this.selectSlot(next);
        }
      }, { passive: false });
      // Клик по канвасу в меню не должен терять фокус
      canvas.addEventListener('click', () => { if (this.state === 'menu') { /* меню перекрывает экран */ } });
    },

    _typing(e) {
      const t = e.target;
      return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA');
    },

    _onKeyDown(e) {
      if (this._typing(e)) return;
      const code = e.code;
      const keys = this.input.keys;
      const first = !keys[code];
      keys[code] = true;

      // Прокрутка/пробел не должны двигать страницу
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) e.preventDefault();

      if (code === 'KeyN' && first) { this.toggleMute(); return; }

      if (this.state === 'menu') {
        if (code === 'Enter' && first) {
          e.preventDefault();
          if (this._hasSave()) this.continueGame();
          else this.startNewWorld(document.getElementById('seed-input').value);
        }
        return;
      }
      if (this.state === 'dead') {
        if ((code === 'KeyR' || code === 'Enter' || code === 'Space') && first) { e.preventDefault(); this.respawn(); }
        return;
      }
      if (code === 'Escape' && first) {
        e.preventDefault();
        if (this.state === 'play') this.openPause();
        else if (this.state === 'inventory' || this.state === 'pause' || this.state === 'map') this.closeScreen(this.state);
        return;
      }
      if ((code === 'KeyE' || code === 'Tab') && first) {
        e.preventDefault();
        if (this.state === 'play') this.openInventory();
        else if (this.state === 'inventory') this.closeScreen('inventory');
        return;
      }
      if (code === 'KeyM' && first) {
        e.preventDefault();
        if (this.state === 'play') this.openMap();
        else if (this.state === 'map') this.closeScreen('map');
        return;
      }
      if (this.state !== 'play') return;

      if (code === 'KeyH' && first) { this.usePotionKey(); return; }
      const digitIdx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].indexOf(code);
      if (digitIdx >= 0 && first) { this.selectSlot(digitIdx); return; }
      if ((code === 'Space' || code === 'KeyW' || code === 'ArrowUp') && first) {
        this.player.jumpBuf = 0.14;
      }
    },

    selectSlot(i) {
      if (i < 0 || i >= C.HOTBAR) return;
      if (this.inventory.selected !== i) {
        this.inventory.selected = i;
        this.audio('select');
        this.mining = null;
      }
      this.ui.refreshHotbar();
    },

    invClickBackpack(i) {
      this.inventory.swap(this.inventory.selected, i);
      this.audio('select');
      this.ui.refreshInventory();
      this.ui.refreshHotbar();
    },

    // ================= Сообщения =================
    _hint(msg, key) {
      const now = this.time;
      if (key && this.hintAt[key] && now - this.hintAt[key] < 1.6) return;
      if (key) this.hintAt[key] = now;
      this.ui.toast(msg, 'warn');
      this.audio('error');
    },

    addFloat(text, x, y, color) { this.fx.float(text, x, y, color); },

    giveItem(item, n, x, y) {
      if (!DK.items[item] || !(n > 0)) return 0;
      const left = this.inventory.add(item, n);
      const added = n - left;
      if (added > 0) {
        this.fx.float(`+${added} ${DK.items[item].name}`, x, y, '#ffe9b0', { size: 12 });
        this.audio('pickup');
        this.ui.refreshHotbar();
      }
      if (left > 0) this._hint('Рюкзак полон — часть добычи потеряна!', 'full');
      return added;
    },

    // ================= Кадр =================
    frame(dt) {
      this.time += dt;
      if (this.state === 'menu') {
        const w = this.world, t = this.time;
        this.phase = 0.19; this.daylight = 1; this.isNight = false;
        this.camera.x = w.spawn.x + Math.sin(t * 0.07) * 150 + 70;
        this.camera.y = w.spawn.y - 84 - Math.sin(t * 0.05) * 12;
        this.cursorInfo = null;
        this.renderer.render(dt);
        return;
      }
      this._updateTime();
      if (this.state === 'play') this.updatePlay(dt);
      else if (this.state === 'dead') this.fx.update(dt, this.camera, this.view);
      this.shake = Math.max(0, this.shake - dt * 34);
      this.renderer.render(dt);
      this.ui.updateHUD(this, dt);
    },

    _updateTime() {
      const w = this.world;
      const phase = (((w.clock % C.DAY_LENGTH) + C.DAY_LENGTH) % C.DAY_LENGTH) / C.DAY_LENGTH;
      this.phase = phase;
      const elev = Math.sin(phase * Math.PI * 2);
      this.daylight = clamp(U.smoothstep(-0.12, 0.3, elev), 0, 1);
      this.isNight = elev < 0.03;
      this._syncAudioMood(false);
    },

    _syncAudioMood(force) {
      const night = this.isNight;
      if (force || night !== this._lastMood) {
        this._lastMood = night;
        DK.Audio.setNightMood(night);
      }
    },

    _updateNearby(dt) {
      this.nearTimer -= dt;
      if (this.nearTimer > 0) return;
      this.nearTimer = 0.22;
      const w = this.world, p = this.player;
      const ptx = Math.floor(p.x / TS), pty = Math.floor((p.y - 18) / TS);
      let bench = false, fire = false;
      const R = 5;
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          if (dx * dx + dy * dy > R * R + 1) continue;
          const id = w.get(ptx + dx, pty + dy);
          if (id === B.WORKBENCH) bench = true;
          else if (id === B.CAMPFIRE) fire = true;
        }
      }
      if (bench !== this.benchNear || fire !== this.campfireNear) {
        this.benchNear = bench; this.campfireNear = fire;
        if (this.state === 'inventory') this.ui.refreshInventory();
      }
      // Саженец не должен висеть в воздухе после разрушения опоры
      // (лёгкая проверка вокруг игрока не требуется — рост сам вернёт false и повторит попытку)
    },

    // ================= Игровой цикл =================
    updatePlay(dt) {
      const p = this.player, w = this.world, r = this.renderer, cam = this.camera;
      w.update(dt);
      this._updateNearby(dt);

      // Позиция курсора в мировых координатах
      const mwx = cam.x + (this.mouse.x - r.vw / 2) / r.scale;
      const mwy = cam.y + (this.mouse.y - r.vh / 2) / r.scale;
      this.mouseWorld = { x: mwx, y: mwy };
      if (!p.dead) p.facing = mwx >= p.x ? 1 : -1;
      p.aimAngle = Math.atan2(mwy - (p.y - 36), mwx - p.x);

      p.update(dt, this.input);
      if (this.state !== 'play') return;

      this._updateCursor(mwx, mwy);
      p.usingTool = false;
      this._handleUse(dt);
      if (this.state !== 'play') return;

      this.enemies.update(dt, this);
      if (this.state !== 'play') return;

      if (p.y > H * TS + 120) { p.die(this); return; }

      this.fx.update(dt, cam, this.view);
      this._emitAmbient(dt);
      this._updateCamera(dt);

      // Автосохранение
      this.saveTimer += dt;
      if (this.saveTimer > 30) this.saveWorld(false);
    },

    _updateCursor(mwx, mwy) {
      const p = this.player, w = this.world;
      const tx = Math.floor(mwx / TS), ty = Math.floor(mwy / TS);
      const cx = p.x, cy = p.y - 34;
      const dist = Math.hypot((tx + 0.5) * TS - cx, (ty + 0.5) * TS - cy);
      const inReach = dist <= C.REACH * TS;
      const key = this.inventory.selectedKey();
      const it = key ? DK.items[key] : null;
      const id = w.inBounds(tx, ty) ? w.get(tx, ty) : B.AIR;
      let ghostId = null, blocked = false, reason = '';
      if (it && it.type === 'block') {
        ghostId = it.place;
        if (inReach) {
          const v = this._canPlaceAt(tx, ty, it);
          blocked = !v.ok; reason = v.reason || '';
        } else { blocked = true; reason = 'reach'; }
      } else if (!inReach) { blocked = true; reason = 'reach'; }
      else if (id !== B.AIR) {
        const blk = DK.blocks[id];
        if (blk.hardness < 0) { blocked = true; reason = 'hard'; }
        else if (!this._canMine(id, it)) { blocked = true; reason = 'tool'; }
      }
      this.cursorInfo = { active: true, tx, ty, inReach, ghostId, blocked, reason, dist };
      this.cursorTile = { tx, ty, inReach, id, reason, key, it };
    },

    _canMine(id, item) {
      const blk = DK.blocks[id];
      if (!blk || id === B.AIR || blk.hardness < 0 || blk.liquid) return false;
      if (!item) return blk.hardness <= 0.45;
      if (item.type === 'tool') {
        if (item.kind === 'sword') return false;
        if (item.kind === 'pick' && blk.tool === 'axe') return false;
        if (item.kind === 'axe' && blk.tool === 'pick') return false;
        if (blk.tier && item.tier < blk.tier) return false;
        return true;
      }
      if (item.type === 'block' || item.type === 'potion' || item.type === 'material') return blk.hardness <= 0.45;
      return false;
    },

    _canPlaceAt(tx, ty, item) {
      const w = this.world, id = item.place;
      if (!w.inBounds(tx, ty) || tx < 3 || tx > W - 4 || ty < 3 || ty > H - 4) return { ok: false, reason: 'outside' };
      const cur = w.get(tx, ty);
      if (cur !== B.AIR && !DK.blocks[cur].replaceable) return { ok: false, reason: 'occupied' };
      const blk = DK.blocks[id];
      if (blk.solid) {
        const b = this.player.box;
        const l = tx * TS, rr = l + TS, t = ty * TS, btm = t + TS;
        if (rr > b.l + 1 && l < b.r - 1 && btm > b.t + 1 && t < b.b - 1) return { ok: false, reason: 'player' };
      }
      if (id === B.SAPLING || blk.support === 'soil') {
        const below = w.get(tx, ty + 1);
        if (below !== B.GRASS && below !== B.DIRT) return { ok: false, reason: 'soil' };
      } else if (id === B.CAMPFIRE || id === B.WORKBENCH) {
        if (!DK.blocks[w.get(tx, ty + 1)].solid) return { ok: false, reason: 'support' };
      } else {
        const s = DK.blocks[w.get(tx - 1, ty)].solid || DK.blocks[w.get(tx + 1, ty)].solid ||
          DK.blocks[w.get(tx, ty - 1)].solid || DK.blocks[w.get(tx, ty + 1)].solid;
        if (!s) return { ok: false, reason: 'support' };
      }
      return { ok: true };
    },

    _updateCamera(dt) {
      const p = this.player, cam = this.camera;
      const halfW = this.renderer.vw / (2 * this.renderer.scale);
      const halfH = this.renderer.vh / (2 * this.renderer.scale);
      const mw = this.mouseWorld || { x: p.x, y: p.y };
      const minX = halfW, maxX = Math.max(halfW, W * TS - halfW);
      const minY = 30 + halfH * 0.25, maxY = Math.max(minY, H * TS - halfH);
      let tx = p.x + clamp((mw.x - p.x) * 0.17, -115, 115);
      let ty = p.y - 46 + clamp((mw.y - (p.y - 46)) * 0.11, -64, 64);
      tx = clamp(tx, minX, maxX); ty = clamp(ty, minY, maxY);
      if (!this._camReady) {
        cam.x = tx; cam.y = ty; this._camReady = true;
        return;
      }
      const k = 1 - Math.exp(-dt * 6.5);
      cam.x += (tx - cam.x) * k;
      cam.y += (ty - cam.y) * k;
    },

    _emitAmbient(dt) {
      this.emitTimer -= dt;
      if (this.emitTimer > 0) return;
      this.emitTimer = 0.085;
      const v = this.view;
      if (!v) return;
      const w = this.world, fx = this.fx;
      const x0 = Math.max(0, v.x0), x1 = Math.min(W - 1, v.x1);
      const y0 = Math.max(0, v.y0), y1 = Math.min(H - 1, v.y1);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const id = w.get(x, y);
          if (id === B.TORCH) {
            if (Math.random() < 0.055) fx.ember((x + 0.5) * TS + (Math.random() - 0.5) * 7, y * TS + 7, Math.random() < 0.5 ? '#ffcf5a' : '#ff9a3c');
          } else if (id === B.CAMPFIRE) {
            if (Math.random() < 0.24) fx.ember((x + 0.5) * TS + (Math.random() - 0.5) * 15, y * TS + 12, Math.random() < 0.55 ? '#ffcf5a' : '#ff8a2a');
            if (Math.random() < 0.03) fx.smoke((x + 0.5) * TS, y * TS + 2, 1, '#8d8d95');
            if (Math.random() < 0.05) fx.ember((x + 0.5) * TS + (Math.random() - 0.5) * 10, y * TS + 15, '#fff0a8');
          } else if (id === B.LAVA) {
            if (w.get(x, y - 1) === B.AIR && Math.random() < 0.02) fx.ember((x + 0.5) * TS, y * TS + 8, '#ffb238');
          } else if (id === B.CRYSTAL_ORE) {
            if (Math.random() < 0.022) fx.add({
              x: (x + 0.5) * TS + (Math.random() - 0.5) * 16, y: (y + 0.5) * TS + (Math.random() - 0.5) * 16,
              vx: 0, vy: -9, g: 0, life: 0.5 + Math.random() * 0.45, size: 2 + Math.random() * 2.2,
              color: Math.random() < 0.5 ? '#d9b3ff' : '#8fe6ff', kind: 'glow', drag: 0.99
            });
          } else if (id === B.MUSHROOM) {
            if (Math.random() < 0.01) fx.add({
              x: (x + 0.5) * TS + (Math.random() - 0.5) * 12, y: (y + 0.3) * TS, vx: 0, vy: -6, g: 0,
              life: 0.7, size: 2, color: '#ffb0a0', kind: 'glow', drag: 0.99
            });
          }
        }
      }
    },

    // ================= Взаимодействие =================
    _handleUse(dt) {
      const p = this.player, inv = this.inventory;
      const cur = this.cursorInfo;
      const key = inv.selectedKey();
      const it = key ? DK.items[key] : null;
      if (!this.mouse.left) { this.mining = null; p.usingTool = false; return; }
      if (!cur || p.dead) { this.mining = null; return; }

      // --- Меч ---
      if (it && it.type === 'tool' && it.kind === 'sword') {
        this.mining = null;
        if (p.useCd <= 0) {
          p.useCd = it.cooldown;
          const dur = Math.min(0.28, it.cooldown * 0.8);
          p.swing = dur; p.swingMax = dur; p.swingKind = 'sword'; p.swingAngle = p.aimAngle;
          this.audio('swing');
          this._doSwordHit(it);
        }
        return;
      }

      // --- Отвар в руке ---
      if (it && it.type === 'potion') {
        this.mining = null;
        if (p.useCd <= 0) { p.useCd = 0.35; this.usePotionKey(); }
        return;
      }

      // --- Установка блока ---
      if (it && it.type === 'block') {
        this.mining = null;
        if (p.useCd <= 0 && cur.inReach) {
          const chk = this._canPlaceAt(cur.tx, cur.ty, it);
          if (chk.ok) {
            this._placeBlock(cur.tx, cur.ty, key, it);
            p.useCd = 0.16;
            p.swing = 0.2; p.swingMax = 0.2; p.swingKind = 'tool'; p.swingAngle = p.aimAngle;
          } else {
            p.useCd = 0.28;
            const msg = chk.reason === 'support' ? 'Блоку нужна опора'
              : chk.reason === 'soil' ? 'Саженец сажают только на землю или траву'
              : chk.reason === 'player' ? 'Здесь стоите вы'
              : chk.reason === 'occupied' ? 'Место занято'
              : 'Слишком далеко';
            this._hint(msg, 'place_' + chk.reason);
          }
        }
        return;
      }

      // --- Добыча блока (инструмент или рука) ---
      if (!cur.inReach) { this.mining = null; return; }
      const tx = cur.tx, ty = cur.ty, w = this.world;
      const id = w.get(tx, ty);
      if (id === B.AIR) { this.mining = null; return; }
      const blk = DK.blocks[id];
      if (blk.hardness < 0) { this.mining = null; this._hint('Такой камень не поддаётся никакому инструменту', 'bedrock'); return; }
      if (blk.liquid) { this.mining = null; return; }
      if (!this._canMine(id, it)) {
        this.mining = null;
        if (it && it.type === 'tool') {
          if (it.kind === 'pick' && blk.tool === 'axe') this._hint('Для дерева нужен топор', 'need_axe');
          else if (it.kind === 'axe' && blk.tool === 'pick') this._hint('Для камня и земли нужна кирка', 'need_pick');
          else if (blk.tier && it.tier < blk.tier) this._hint(blk.tier >= 3 ? 'Кристаллы поддаются только золотой кирке' : 'Нужна кирка не хуже железной', 'need_tier');
          else this._hint('Этот блок не разбить выбранным предметом', 'cant');
        } else {
          this._hint(it && it.type === 'block' ? 'Блок в руке не инструмент — возьмите кирку или топор' : 'Голыми руками такое не разбить', 'hand_soft');
        }
        return;
      }

      if (!this.mining || this.mining.x !== tx || this.mining.y !== ty || this.mining.id !== id) {
        this.mining = { x: tx, y: ty, id, progress: 0, soundT: 0, fxT: 0 };
      }
      const m = this.mining;
      const isTool = it && it.type === 'tool';
      const power = isTool ? it.power : 0.4;
      const speed = power * (isTool ? 1 : 0.85);
      m.progress += dt * speed / Math.max(0.05, blk.hardness);
      p.usingTool = true;
      const mat = (blk.group === 'wood' || blk.group === 'furniture') ? 'wood' : (blk.hardness < 0.75 ? 'soft' : 'stone');

      m.soundT -= dt; m.fxT -= dt;
      if (m.soundT <= 0) {
        m.soundT = 0.24 / Math.max(0.7, power);
        this.audio('hitBlock', mat);
        p.swing = 0.22; p.swingMax = 0.22; p.swingKind = 'tool'; p.swingAngle = p.aimAngle;
      }
      if (m.fxT <= 0) {
        m.fxT = 0.17;
        this.fx.hitBlock(tx, ty, id);
      }
      if (m.progress >= 1) {
        this._breakBlock(tx, ty, id);
        this.mining = { x: tx, y: ty, id: this.world.get(tx, ty), progress: 0, soundT: 0.14, fxT: 0.05 };
      }
    },

    _breakBlock(tx, ty, id) {
      const w = this.world, blk = DK.blocks[id];
      const cx = (tx + 0.5) * TS, cy = (ty + 0.5) * TS;
      const mat = (blk.group === 'wood' || blk.group === 'furniture') ? 'wood' : (blk.hardness < 0.75 ? 'soft' : 'stone');

      // Дерево валится целиком
      if (id === B.WOOD) {
        const res = w.fellTree(tx, ty);
        w.refreshAllTop();
        let woodN = 0, sapN = 0;
        for (const [wx, wy] of res.wood) {
          woodN += 1 + (Math.random() < 0.22 ? 1 : 0);
          if (Math.random() < 0.45) this.fx.blockBreak(wx, wy, B.WOOD);
        }
        for (const [lx, ly, lid] of res.leaves) {
          if (Math.random() < 0.07) sapN++;
          if (Math.random() < 0.09) this.fx.blockBreak(lx, ly, lid);
        }
        if (res.wood.length) this.giveItem('wood', woodN, cx, cy - 10);
        if (sapN > 0) this.giveItem('sapling', sapN, cx, cy - 28);
        this.fx.burst(cx, cy - 20, 12, '#6aa64a', 120);
        this.stats.blocksMined += res.wood.length;
        this.audio('breakBlock', 'wood');
        this.shake = Math.max(this.shake, 2.2);
        this.ui.refreshHotbar();
        return;
      }

      w.set(tx, ty, B.AIR);
      this._flowLiquid(tx, ty);
      this.fx.blockBreak(tx, ty, id);
      this.audio('breakBlock', mat);
      this.stats.blocksMined++;
      for (const d of blk.drops) {
        const chance = d.chance === undefined ? 1 : d.chance;
        if (Math.random() > chance) continue;
        const n = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
        if (n > 0) this.giveItem(d.item, n, cx, cy - 6);
      }
      // Если над блоком висел предмет без опоры (факел/цветок/саженец), он выпадает
      const above = w.get(tx, ty - 1);
      if (above === B.TORCH || above === B.FLOWER || above === B.TALL_GRASS || above === B.MUSHROOM || above === B.SAPLING) {
        const ab = DK.blocks[above];
        if (above === B.TORCH) this._flowLiquid(tx, ty);
        w.set(tx, ty - 1, B.AIR);
        this.fx.blockBreak(tx, ty - 1, above);
        for (const d of ab.drops || []) {
          const chance = d.chance === undefined ? 1 : d.chance;
          if (Math.random() > chance) continue;
          const n = d.min + Math.floor(Math.random() * (d.max - d.min + 1));
          if (n > 0) this.giveItem(d.item, n, cx, cy - 30);
        }
      }
    },

    _flowLiquid(tx, ty) {
      const w = this.world;
      if (w.get(tx, ty) !== B.AIR) return;
      const n = [[0, -1], [-1, 0], [1, 0], [0, 1]];
      for (const [dx, dy] of n) {
        const id = w.get(tx + dx, ty + dy);
        if (id === B.WATER || id === B.LAVA) {
          w.set(tx, ty, id);
          if (id === B.WATER) this.fx.splash((tx + 0.5) * TS, (ty + 0.5) * TS, 4, 0.5);
          else this.fx.smoke((tx + 0.5) * TS, (ty + 0.5) * TS, 3, '#ff9a3c');
          return;
        }
      }
    },

    _doSwordHit(it) {
      const p = this.player;
      const reachPx = it.reach * TS + it.reach * TS * 0.25 + 16;
      const facing = p.facing;
      let hits = 0;
      for (const e of this.enemies.list) {
        if (e.dead) continue;
        const ex = e.x, ey = e.y - e.h * 0.5;
        const dx = ex - p.x, dy = ey - (p.y - 32);
        if (Math.abs(dx) > reachPx + e.w * 0.5) continue;
        if (dx * facing < -20) continue;
        if (dy < -86 - e.h * 0.3 || dy > 78 + e.h * 0.3) continue;
        const dmg = Math.max(1, Math.round(it.damage + (Math.random() - 0.3) * 3));
        this.enemies.hit(e, dmg, p.x, it.knockback, this);
        if (!e.dead) this.fx.float(String(dmg), ex, e.y - e.h - 6, '#fff2c4', { size: 12 });
        hits++;
      }
      if (hits) this.shake = Math.max(this.shake, 2.8);
    },

    _placeBlock(tx, ty, key, it) {
      const w = this.world, blk = DK.blocks[it.place];
      w.set(tx, ty, it.place);
      const slot = this.inventory.slots[this.inventory.selected];
      if (slot && slot.key === key) {
        slot.count--;
        if (slot.count <= 0) this.inventory.slots[this.inventory.selected] = null;
      }
      this.stats.blocksPlaced++;
      this.audio('place');
      this.fx.dust((tx + 0.5) * TS, (ty + 1) * TS, 3, blk.colors[0] || '#ccc');
      if (it.place === B.CAMPFIRE) this.fx.ember((tx + 0.5) * TS, ty * TS + 12, '#ffcf5a');
      this.ui.refreshHotbar();
    },

    usePotionKey() {
      const p = this.player;
      if (this.state !== 'play' || p.dead) return;
      if (p.potionCd > 0) return;
      if (this.inventory.count('heal_potion') <= 0) { this._hint('В рюкзаке нет лечебного отвара', 'no_potion'); return; }
      if (p.hp >= C.MAX_HP - 0.5) { this._hint('Здоровье уже полное', 'hp_full'); return; }
      p.potionCd = 1.0;
      this.inventory.remove('heal_potion', 1);
      const healed = p.heal(45, this);
      this.fx.float(`+${Math.round(healed)}`, p.x, p.y - 62, '#8ef08a', { size: 14 });
      this.fx.burst(p.x, p.y - 34, 12, '#9df29a', 90);
      this.fx.add({ x: p.x, y: p.y - 34, vx: 0, vy: -20, g: 0, life: 0.6, size: 10, color: '#a8ffa0', kind: 'ring', drag: 0.98 });
      this.ui.refreshHotbar();
    },

    // ================= Ремесло =================
    _canCraftFit(recipe) {
      const inv = this.inventory;
      const slots = inv.slots.map(s => s ? { key: s.key, count: s.count } : null);
      for (const n of recipe.need) {
        let need = n.count;
        for (let i = slots.length - 1; i >= 0 && need > 0; i--) {
          const s = slots[i];
          if (s && s.key === n.item) {
            const t = Math.min(s.count, need);
            s.count -= t; need -= t;
            if (s.count <= 0) slots[i] = null;
          }
        }
      }
      const def = DK.items[recipe.out.item];
      const max = def.stack || 1;
      let free = 0;
      for (const s of slots) {
        if (!s) free += max;
        else if (s.key === recipe.out.item && s.count < max) free += max - s.count;
      }
      return free >= recipe.out.count;
    },

    craft(recipe) {
      if (this.state !== 'inventory' || !recipe) return;
      if (recipe.station === 'workbench' && !this.benchNear) {
        this._hint('Для этого рецепта нужен верстак поблизости', 'craft_station');
        return;
      }
      if (!this.inventory.hasAll(recipe.need)) {
        this._hint('Не хватает материалов', 'craft_need');
        this.ui.refreshInventory();
        return;
      }
      if (!this._canCraftFit(recipe)) {
        this._hint('В рюкзаке нет места для результата', 'craft_space');
        return;
      }
      this.inventory.consume(recipe.need);
      const left = this.inventory.add(recipe.out.item, recipe.out.count);
      const made = recipe.out.count - left;
      this.stats.crafted += made;
      this.audio('craft');
      const p = this.player;
      this.fx.float(`+${made} ${DK.items[recipe.out.item].name}`, p.x, p.y - 68, '#ffe08a', { size: 12 });
      this.ui.refreshInventory();
      this.ui.refreshHotbar();
    },

    // ================= Смерть и возрождение =================
    onPlayerDeath() {
      if (this.state === 'dead') return;
      this.state = 'dead';
      this.mouse.left = false;
      this.input.keys = {};
      this.mining = null;
      this.stats.deaths++;
      const p = this.player;
      this.fx.burst(p.x, p.y - 30, 16, '#e8d6c0', 130);
      this.saveWorld(false, true);

      const texts = [
        'Даже лучшие искатели иногда падают в лаву.',
        'Тьма пещер не прощает неосторожности.',
        'В следующий раз возьмите побольше факелов и отвара.'
      ];
      let text = texts[Math.floor(Math.random() * texts.length)];
      if (p.inLava) text = 'Лава не прощает торопливости. В следующий раз обойдите её стороной.';
      else if (p.hp <= 0 && p.headInWater) text = 'Вода не даёт дышать. Следите за запасом воздуха и выбирайтесь на поверхность.';
      const day = Math.floor(this.world.clock / C.DAY_LENGTH) + 1;
      const s = this.stats;
      this.ui.showDeath({
        text,
        stats: [
          `<b>День:</b> ${day}`, `<b>Побед:</b> ${s.kills}`, `<b>Добыто блоков:</b> ${s.blocksMined}`,
          `<b>Построено:</b> ${s.blocksPlaced}`, `<b>Создано:</b> ${s.crafted}`
        ]
      });
    },

    respawn() {
      if (this.state !== 'dead') return;
      const w = this.world, sp = w.spawn;
      this.player.reset(sp.x, sp.y);
      this.player.hp = C.MAX_HP;
      this.player.invuln = 2.0;
      this.enemies.reset();
      this.fx.clear();
      this.state = 'play';
      this.ui.showScreen(null);
      this.ui.hideTooltip();
      this.ui.setHudVisible(true);
      this.ui.setPlaying(true);
      this._camReady = false;
      this.mouse.left = false;
      this.input.keys = {};
      this.nearTimer = 0;
      this.mining = null;
      this.audio('select');
      this.ui.toast('Вы возродились у точки входа. Берегите себя!', 'good');
    },
  };

  DK.game = game;
  window.addEventListener('DOMContentLoaded', () => { if (!game._booted) { game._booted = true; game.boot(); } });
  if (document.readyState !== 'loading' && !game._booted) { game._booted = true; game.boot(); }
})();
