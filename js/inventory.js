/* Дикий Край — рюкзак: 40 слотов (первые 10 — быстрый доступ), стопки, крафт. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C;
  const SIZE = C.INV_SIZE, HOT = C.HOTBAR;

  class Inventory {
    constructor(game) {
      this.game = game;
      this.slots = new Array(SIZE).fill(null);
      this.selected = 0;
    }

    reset() {
      this.slots.fill(null);
      this.selected = 0;
      this.add('copper_pickaxe', 1);
      this.add('copper_axe', 1);
      this.add('copper_sword', 1);
      this.add('torch', 12);
      this.add('heal_potion', 2);
      this.add('planks', 24);
      this.add('dirt', 10);
    }

    selectedKey() {
      const s = this.slots[this.selected];
      return s && s.count > 0 ? s.key : null;
    }
    selectedItem() {
      const k = this.selectedKey();
      return k ? DK.items[k] : null;
    }
    select(i) {
      if (i < 0 || i >= HOT) return false;
      this.selected = i;
      return true;
    }

    count(key) {
      let n = 0;
      for (const s of this.slots) if (s && s.key === key) n += s.count;
      return n;
    }

    // Добавить предметы; возвращает остаток, не поместившийся в рюкзак
    add(key, n) {
      const def = DK.items[key];
      if (!def || !(n > 0)) return n | 0;
      const max = def.stack || 1;
      n = Math.floor(n);
      if (max > 1) {
        for (let i = 0; i < SIZE && n > 0; i++) {
          const s = this.slots[i];
          if (s && s.key === key && s.count < max) {
            const take = Math.min(max - s.count, n);
            s.count += take; n -= take;
          }
        }
      }
      for (let i = 0; i < SIZE && n > 0; i++) {
        if (!this.slots[i]) {
          const take = Math.min(max, n);
          this.slots[i] = { key, count: take };
          n -= take;
        }
      }
      return n;
    }

    // Можно ли полностью вместить n предметов key (без изменения состояния)
    canFit(key, n) {
      const def = DK.items[key];
      if (!def) return false;
      const max = def.stack || 1;
      let free = 0;
      for (const s of this.slots) {
        if (!s) free += max;
        else if (s.key === key && s.count < max) free += max - s.count;
        if (free >= n) return true;
      }
      return free >= n;
    }

    remove(key, n) {
      if (this.count(key) < n) return false;
      for (let i = SIZE - 1; i >= 0 && n > 0; i--) {
        const s = this.slots[i];
        if (!s || s.key !== key) continue;
        const take = Math.min(s.count, n);
        s.count -= take; n -= take;
        if (s.count <= 0) this.slots[i] = null;
      }
      return true;
    }

    hasAll(need) {
      for (const r of need) if (this.count(r.item) < r.count) return false;
      return true;
    }
    consume(need) {
      if (!this.hasAll(need)) return false;
      for (const r of need) this.remove(r.item, r.count);
      return true;
    }

    // Обмен двух слотов (с объединением одинаковых стопок)
    swap(a, b) {
      if (a === b || a < 0 || b < 0 || a >= SIZE || b >= SIZE) return false;
      const A = this.slots[a], B = this.slots[b];
      if (A && B && A.key === B.key) {
        const max = DK.items[A.key].stack || 1;
        if (max > 1) {
          const move = Math.min(B.count, max - A.count);
          if (move > 0) {
            A.count += move; B.count -= move;
            if (B.count <= 0) this.slots[b] = null;
            return true;
          }
        }
      }
      this.slots[a] = B; this.slots[b] = A;
      return true;
    }

    serialize() {
      return {
        selected: this.selected,
        slots: this.slots.map(s => s && s.count > 0 ? [s.key, s.count] : null)
      };
    }
    load(data) {
      if (!data || !Array.isArray(data.slots)) return false;
      this.slots = new Array(SIZE).fill(null);
      for (let i = 0; i < SIZE; i++) {
        const s = data.slots[i];
        if (Array.isArray(s) && DK.items[s[0]] && s[1] > 0) {
          this.slots[i] = { key: s[0], count: Math.min(s[1] | 0, DK.items[s[0]].stack || 1) };
        }
      }
      this.selected = Math.max(0, Math.min(HOT - 1, data.selected | 0));
      return true;
    }
  }

  Inventory.SIZE = SIZE;
  Inventory.HOT = HOT;
  DK.Inventory = Inventory;
})();
