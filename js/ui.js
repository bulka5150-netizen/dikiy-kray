/* Дикий Край — интерфейс: HUD, слоты, рюкзак, ремесло, подсказки, экраны и карта. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C, U = DK.U;
  const $ = id => document.getElementById(id);
  const HOT = C.HOTBAR;
  const KEY_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

  const TYPE_LABEL = {
    tool: 'Инструмент', sword: 'Оружие', block: 'Блок', material: 'Материал', potion: 'Расходник'
  };
  const MAT_LABEL = { wood: 'дерево', stone: 'камень', soft: 'мягкий грунт' };

  class UI {
    constructor(game) {
      this.game = game;
      this.el = {};
      this.throttle = 0;
      this.heartEls = [];
      this.slotEls = [];
      this.tooltipKey = null;
      this.mapInfo = null;
      this._cache();
      this._buildHearts();
      this._buildHotbar();
      this._bind();
    }

    _cache() {
      const ids = ['hud', 'chip-time', 'clock-ico', 'day-label', 'time-label', 'chip-place', 'biome-ico', 'biome-label',
        'depth-label', 'chip-buff', 'hp-wrap', 'hearts', 'hp-num', 'btn-mute', 'toasts', 'save-indicator', 'hotbar',
        'screen-start', 'screen-inventory', 'screen-pause', 'screen-death', 'screen-map', 'overlay-root',
        'bench-status', 'inv-hotbar', 'inv-backpack', 'craft-list', 'death-text', 'death-stats', 'btn-respawn',
        'map-canvas', 'map-info', 'tooltip', 'btn-continue', 'btn-new', 'seed-input', 'save-meta', 'btn-save',
        'btn-map-from-pause', 'btn-to-menu', 'game-root', 'damage-flash', 'rotate'];
      for (const id of ids) this.el[id] = $(id);
      this.screens = {
        start: this.el['screen-start'], inventory: this.el['screen-inventory'], pause: this.el['screen-pause'],
        death: this.el['screen-death'], map: this.el['screen-map']
      };
    }

    _buildHearts() {
      const host = this.el.hearts;
      host.innerHTML = '';
      this.heartEls = [];
      const total = Math.ceil(C.MAX_HP / 10);
      for (let i = 0; i < total; i++) {
        const h = document.createElement('span');
        h.className = 'heart';
        h.innerHTML = '♥<span class="fill">♥</span>';
        host.appendChild(h);
        this.heartEls.push(h);
      }
    }

    _makeSlot(index, keyLabel, cls) {
      const s = document.createElement('div');
      s.className = 'slot empty' + (cls ? ' ' + cls : '');
      s.dataset.slot = String(index);
      s.innerHTML = `<span class="key">${keyLabel}</span><img class="icon" alt="" draggable="false"><span class="count one"></span>`;
      return s;
    }

    _buildHotbar() {
      const host = this.el.hotbar;
      host.innerHTML = '';
      for (let i = 0; i < HOT; i++) {
        const s = this._makeSlot(i, KEY_LABELS[i], 'hot');
        s.addEventListener('click', () => this.game.selectSlot(i));
        host.appendChild(s);
      }
    }

    _fillSlot(el, slot, selected) {
      const icon = el.querySelector('img.icon');
      const cnt = el.querySelector('.count');
      if (slot && slot.count > 0 && DK.items[slot.key]) {
        el.classList.remove('empty');
        const url = DK.Tex.iconURL(slot.key);
        if (icon) {
          if (icon.dataset.key !== slot.key || !icon.getAttribute('src')) {
            if (url) icon.src = url;
            icon.dataset.key = slot.key;
          }
        }
        if (cnt) {
          cnt.textContent = slot.count > 1 ? String(slot.count) : '';
          cnt.classList.toggle('one', slot.count <= 1);
        }
      } else {
        el.classList.add('empty');
        if (icon) { icon.removeAttribute('src'); delete icon.dataset.key; }
        if (cnt) { cnt.textContent = ''; cnt.classList.add('one'); }
      }
      if (selected !== undefined) el.classList.toggle('sel', !!selected);
    }

    refreshHotbar() {
      const inv = this.game.inventory;
      const els = this.el.hotbar.children;
      for (let i = 0; i < els.length; i++) this._fillSlot(els[i], inv.slots[i], i === inv.selected);
      if (this.el['screen-inventory'].classList.contains('hidden')) return;
      this.refreshInventory();
    }

    refreshInventory() {
      const g = this.game, inv = g.inventory;
      // Быстрый доступ
      const hb = this.el['inv-hotbar'];
      hb.innerHTML = '';
      for (let i = 0; i < HOT; i++) {
        const s = this._makeSlot(i, KEY_LABELS[i]);
        this._fillSlot(s, inv.slots[i], i === inv.selected);
        s.addEventListener('click', () => { g.selectSlot(i); g.audio('select'); });
        this._bindTooltip(s, () => inv.slots[i]);
        hb.appendChild(s);
      }
      // Рюкзак
      const bp = this.el['inv-backpack'];
      bp.innerHTML = '';
      for (let i = HOT; i < C.INV_SIZE; i++) {
        const s = this._makeSlot(i, '');
        this._fillSlot(s, inv.slots[i], false);
        s.addEventListener('click', () => { g.invClickBackpack(i); });
        this._bindTooltip(s, () => inv.slots[i]);
        bp.appendChild(s);
      }
      const bench = g.campfireNear !== undefined && g.benchNear;
      const badge = this.el['bench-status'];
      badge.textContent = bench ? 'Верстак рядом' : 'Верстак не рядом';
      badge.classList.toggle('ok', !!bench);
      this.renderCraft();
    }

    renderCraft() {
      const g = this.game, inv = g.inventory, host = this.el['craft-list'];
      host.innerHTML = '';
      for (const r of DK.recipes) {
        const out = DK.items[r.out.item];
        const canStation = !r.station || g.benchNear;
        const affordable = inv.hasAll(r.need) && inv.canFit(r.out.item, r.out.count);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'recipe';
        btn.disabled = !(canStation && affordable);
        btn.dataset.recipe = r.id;

        const iconSrc = DK.Tex.iconURL(r.out.item) || '';
        let needHtml = '';
        for (const n of r.need) {
          const have = inv.count(n.item);
          const cls = have >= n.count ? 'ok' : 'no';
          needHtml += `<span class="ing ${cls}">${DK.items[n.item].name} ${have}/${n.count}</span>`;
        }
        let stationHtml = '';
        if (r.station) {
          stationHtml = `<span class="r-station ${g.benchNear ? 'ok' : 'no'}">Нужен верстак</span>`;
        }
        btn.innerHTML =
          `<span class="r-icon"><img src="${iconSrc}" alt="" draggable="false"></span>` +
          `<span class="r-main"><span class="r-name">${out.name}${r.out.count > 1 ? ' <em>×' + r.out.count + '</em>' : ''}</span>` +
          `<span class="r-need">${needHtml}</span></span>` +
          (stationHtml || `<span class="r-station ${g.benchNear ? 'owned' : 'owned'}">${r.station ? 'Верстак' : 'Руками'}</span>`);
        btn.addEventListener('click', () => g.craft(r));
        this._bindTooltip(btn, () => ({ key: r.out.item, count: r.out.count }));
        host.appendChild(btn);
      }
    }

    // ---------- Подсказки ----------
    _bindTooltip(el, getter) {
      el.addEventListener('mouseenter', () => this._showTooltip(el, getter()));
      el.addEventListener('mouseleave', () => this.hideTooltip());
      el.addEventListener('mousedown', () => this.hideTooltip());
    }

    _showTooltip(anchor, slot) {
      const tip = this.el.tooltip;
      if (!slot || !slot.key || !DK.items[slot.key]) { this.hideTooltip(); return; }
      const it = DK.items[slot.key];
      let type = TYPE_LABEL[it.type] || 'Предмет';
      const stats = [];
      if (it.type === 'tool') {
        type = it.kind === 'sword' ? TYPE_LABEL.sword : (it.kind === 'axe' ? 'Топор' : 'Кирка');
        stats.push(`Урон: ${it.damage}`);
        stats.push(`Сила: ${it.power.toFixed(2)}×`);
        stats.push(it.tier === 3 ? 'Уровень: золото/кристалл' : it.tier === 2 ? 'Уровень: железо' : 'Уровень: медь');
        if (it.kind === 'sword') stats.push(`Дальность: ${it.reach}`);
      } else if (it.type === 'potion') {
        stats.push(`Лечит: +${it.heal} HP`);
      } else if (it.type === 'block') {
        const blk = DK.blocks[it.place];
        if (blk) {
          if (blk.hardness < 0) stats.push('Неразрушимый');
          else stats.push(`Прочность: ${blk.hardness.toFixed(1)}`);
          if (blk.light > 0) stats.push(`Свет: +${blk.light}`);
          if (blk.oneWay) stats.push('Можно спрыгнуть (S)');
        }
      }
      if (slot.count > 1) stats.push(`В стопке: ${slot.count}`);
      tip.innerHTML =
        `<div class="tt-name">${it.name}</div>` +
        `<div class="tt-type">${type}</div>` +
        (stats.length ? `<div class="tt-stats">${stats.join(' · ')}</div>` : '') +
        `<div class="tt-desc">${it.desc || ''}</div>` +
        `<div class="tt-foot">${this._useHint(it)}</div>`;
      tip.classList.remove('hidden');
      this._placeTooltip(anchor);
      this.tooltipKey = slot.key;
    }

    _useHint(it) {
      if (it.type === 'tool') {
        if (it.kind === 'sword') return 'ЛКМ — удар в сторону курсора';
        if (it.kind === 'axe') return 'ЛКМ — рубить деревья и деревянные блоки';
        return 'ЛКМ — копать землю, камень и руду';
      }
      if (it.type === 'block') return 'ЛКМ — поставить блок';
      if (it.type === 'potion') return 'ЛКМ или H — выпить';
      return 'Материал для ремесла';
    }

    _placeTooltip(anchor) {
      const tip = this.el.tooltip;
      const r = anchor.getBoundingClientRect();
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      let x = r.left + r.width / 2 - tw / 2;
      let y = r.top - th - 10;
      if (y < 8) y = r.bottom + 10;
      x = U.clamp(x, 8, window.innerWidth - tw - 8);
      y = U.clamp(y, 8, window.innerHeight - th - 8);
      tip.style.left = Math.round(x) + 'px';
      tip.style.top = Math.round(y) + 'px';
    }

    hideTooltip() { this.el.tooltip.classList.add('hidden'); this.tooltipKey = null; }

    // ---------- Уведомления и эффекты ----------
    toast(text, kind) {
      const host = this.el.toasts;
      const t = document.createElement('div');
      t.className = 'toast' + (kind ? ' ' + kind : '');
      t.textContent = text;
      host.appendChild(t);
      while (host.children.length > 4) host.removeChild(host.firstChild);
      setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 340); }, 2900);
    }

    damageFlash() {
      const f = this.el['damage-flash'];
      f.classList.remove('hit');
      void f.offsetWidth;
      f.classList.add('hit');
    }

    saveFlash() {
      const s = this.el['save-indicator'];
      s.classList.add('show');
      clearTimeout(this._saveT);
      this._saveT = setTimeout(() => s.classList.remove('show'), 1900);
    }

    setMute(muted) {
      const b = this.el['btn-mute'];
      b.textContent = muted ? '🔇' : '🔊';
      b.classList.toggle('muted', !!muted);
      b.title = muted ? 'Звук выключен (N)' : 'Звук включён (N)';
    }

    // ---------- Экраны ----------
    hideScreens() {
      for (const k in this.screens) this.screens[k].classList.add('hidden');
    }
    showScreen(name) {
      this.hideScreens();
      if (name && this.screens[name]) this.screens[name].classList.remove('hidden');
      this.hideTooltip();
    }
    setHudVisible(v) { this.el.hud.classList.toggle('hidden', !v); }
    setPlaying(on) {
      this.el['game-root'].classList.toggle('playing', !!on);
      const rot = this.el.rotate;
      if (rot) rot.style.zIndex = 999; // экран поворота управляется CSS
    }

    showStart(hasSave, meta) {
      this.showScreen('start');
      const cont = this.el['btn-continue'], sm = this.el['save-meta'];
      cont.classList.toggle('hidden', !hasSave);
      const btnNew = this.el['btn-new'];
      if (hasSave && meta) {
        cont.textContent = 'Продолжить путешествие';
        sm.classList.remove('hidden');
        sm.textContent = `Сохранение: день ${meta.day}, побед ${meta.kills || 0} · ${meta.when}`;
        btnNew.textContent = 'Новый мир';
      } else {
        sm.classList.add('hidden');
        btnNew.textContent = 'Начать путешествие';
      }
    }

    showDeath(info) {
      this.showScreen('death');
      this.el['death-text'].textContent = info.text;
      const stats = info.stats || [];
      this.el['death-stats'].innerHTML = stats.map(s => `<span>${s}</span>`).join('');
      setTimeout(() => { try { this.el['btn-respawn'].focus({ preventScroll: true }); } catch (e) {} }, 30);
    }

    clearDeath() { this.showScreen(null); }

    _bind() {
      const g = this.game, el = this.el;
      document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => g.closeScreen(btn.dataset.close));
      });
      el['btn-save'].addEventListener('click', () => g.saveWorld(true));
      el['btn-map-from-pause'].addEventListener('click', () => g.openMapFromPause());
      el['btn-to-menu'].addEventListener('click', () => g.toMenu());
      el['btn-respawn'].addEventListener('click', () => g.respawn());
      el['btn-mute'].addEventListener('click', () => g.toggleMute());
      el['btn-continue'].addEventListener('click', () => g.continueGame());
      el['btn-new'].addEventListener('click', () => g.startNewWorld(el['seed-input'].value));
      el['seed-input'].addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); g.startNewWorld(el['seed-input'].value); }
      });
      // Слоты инвентаря: не даём изображениям перетаскиваться
      document.addEventListener('dragstart', e => e.preventDefault());
    }

    // ---------- Обновление HUD ----------
    updateHUD(game, dt) {
      const p = game.player, world = game.world, inv = game.inventory;
      if (!p || !world) return;
      // Здоровье (каждый кадр, дёшево)
      const hp = Math.max(0, p.hp);
      const total = this.heartEls.length;
      for (let i = 0; i < total; i++) {
        const frac = U.clamp((hp - i * 10) / 10, 0, 1);
        this.heartEls[i].style.setProperty('--f', (frac * 100).toFixed(1) + '%');
      }
      this.el['hp-num'].textContent = Math.ceil(hp) + ' / ' + C.MAX_HP;
      this.el['hp-wrap'].classList.toggle('low', hp <= 25);

      this.throttle -= dt;
      if (this.throttle > 0) return;
      this.throttle = 0.18;

      // Время и день
      const phase = game.phase;
      const hours = (phase * 24 + 6) % 24;
      const dayN = Math.floor(world.clock / C.DAY_LENGTH) + 1;
      this.el['day-label'].textContent = 'День ' + dayN;
      this.el['time-label'].textContent = U.fmtTime(phase) + (game.isNight ? ' · ночь' : ' · день');
      const ico = this.el['clock-ico'];
      const isDay = !game.isNight;
      const icoTxt = isDay ? '☀' : '☾';
      if (ico.textContent !== icoTxt) ico.textContent = icoTxt;

      // Место
      const ptx = U.clamp(Math.floor(p.x / C.TS), 0, C.W - 1);
      const bio = world.biome[ptx] || 0;
      const surfH = world.surface[ptx] || C.SEA;
      const pty = Math.floor(p.y / C.TS);
      const depth = pty - surfH;
      let place = 'Лес', bIco = '🌲';
      if (depth > 26) { place = 'Глубокие пещеры'; bIco = '🕳'; }
      else if (depth > 7) { place = 'Пещера'; bIco = '⛰'; }
      else if (bio === 1) { place = 'Снежные вершины'; bIco = '❄'; }
      else if (bio === 2) { place = 'Пустыня'; bIco = '🏜'; }
      else if (pty > (world.surface[ptx] || 64) + 2) { place = 'Землянка'; bIco = '⛏'; }
      this.el['biome-label'].textContent = place;
      if (this.el['biome-ico'].textContent !== bIco) this.el['biome-ico'].textContent = bIco;
      const rel = Math.round((world.surface[ptx] || C.SEA) - pty);
      this.el['depth-label'].textContent = (depth > 6 ? `Глубина: ${Math.round(depth * 2)} м` : `Высота: +${Math.max(0, rel)}`) + (p.headInWater ? ' · под водой' : '');
      this.el['chip-buff'].classList.toggle('hidden', !game.campfireNear);

      // Выбранный слот мог измениться (например, после крафта/подбора)
      this.refreshHotbar();
      void inv;
    }
  }

  DK.UI = UI;
  UI.KEY_LABELS = KEY_LABELS;
})();
