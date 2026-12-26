/* Дикий Край — математика, шум, сохранение мира. */
(function () {
  'use strict';
  const DK = window.DK = window.DK || {};

  const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Детерминированный ГПСЧ
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Быстрый целочисленный хеш (для вариаций текстур и шума)
  function hash2(x, y, seed) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function hash1(x, seed) { return hash2(x, 7919, seed); }

  // Гладкий value-noise 2D
  function valueNoise2(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed);
    const c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function fbm2(x, y, seed, oct, lac, gain) {
    oct = oct || 4; lac = lac || 2; gain = gain || 0.5;
    let amp = 0.5, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += valueNoise2(x * freq, y * freq, seed + i * 1013) * amp;
      norm += amp; amp *= gain; freq *= lac;
    }
    return sum / norm;
  }
  // 1D шум (по координате x)
  function noise1(x, seed) { return valueNoise2(x, 0.37, seed); }
  function fbm1(x, seed, oct, gain) {
    oct = oct || 4; gain = gain || 0.5;
    let amp = 0.5, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += noise1(x * freq, seed + i * 7643) * amp;
      norm += amp; amp *= gain; freq *= 2;
    }
    return sum / norm;
  }

  // ---- Цвет ----
  function hexToRgb(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbStr(r, g, b, a) {
    r = clamp(Math.round(r), 0, 255); g = clamp(Math.round(g), 0, 255); b = clamp(Math.round(b), 0, 255);
    return a === undefined ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
  }
  function mixColor(c1, c2, t) {
    const a = Array.isArray(c1) ? c1 : hexToRgb(c1);
    const b = Array.isArray(c2) ? c2 : hexToRgb(c2);
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }
  function mixHex(c1, c2, t) {
    const c = mixColor(c1, c2, t);
    return rgbStr(c[0], c[1], c[2]);
  }
  function shade(hex, k) { // k<1 темнее, k>1 светлее
    const c = hexToRgb(hex);
    return rgbStr(c[0] * k, c[1] * k, c[2] * k);
  }
  function rgba(hex, a) { const c = hexToRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

  function fmtTime(phase) {
    // phase: 0 — рассвет, 0.25 — полдень, 0.5 — закат, 0.75 — полночь
    const hours = (phase * 24 + 6) % 24;
    const h = Math.floor(hours), m = Math.floor((hours - h) * 60);
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  // ---- Сериализация мира (RLE + base64) ----
  function encodeTiles(tiles) {
    const parts = [];
    let cur = tiles[0], count = 1;
    for (let i = 1; i < tiles.length; i++) {
      if (tiles[i] === cur && count < 60000) { count++; }
      else { parts.push(cur.toString(36) + ':' + count.toString(36)); cur = tiles[i]; count = 1; }
    }
    parts.push(cur.toString(36) + ':' + count.toString(36));
    const text = parts.join(',');
    // UTF-8 безопасно: строка только ASCII
    return btoa(text);
  }
  function decodeTiles(b64, expectedLen) {
    const text = atob(b64);
    const arr = new Uint8Array(expectedLen);
    let pos = 0;
    for (const part of text.split(',')) {
      const [v, c] = part.split(':');
      const val = parseInt(v, 36), cnt = parseInt(c, 36);
      arr.fill(val, pos, Math.min(pos + cnt, expectedLen));
      pos += cnt;
    }
    return arr;
  }

  function safeGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function safeSet(key, value) { try { localStorage.setItem(key, value); return true; } catch (e) { return false; } }
  function safeRemove(key) { try { localStorage.removeItem(key); } catch (e) {} }

  DK.U = {
    clamp, lerp, smoothstep, mulberry32, hash2, hash1, valueNoise2, fbm2, noise1, fbm1,
    hexToRgb, rgbStr, mixColor, mixHex, shade, rgba, fmtTime,
    encodeTiles, decodeTiles, safeGet, safeSet, safeRemove
  };
})();
