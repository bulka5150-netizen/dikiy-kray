/* Дикий Край — фон: небо, солнце, луна, звёзды, облака и далёкие холмы. */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C, U = DK.U;

  const SKY = [
    { p: 0.00, top: '#35598f', mid: '#dd8b65', bot: '#ffd49a' },
    { p: 0.075, top: '#3b80c6', mid: '#80bde6', bot: '#c9ecfa' },
    { p: 0.25, top: '#2b7fd3', mid: '#6db7ee', bot: '#b6e7fb' },
    { p: 0.42, top: '#3b86c8', mid: '#8cc3e5', bot: '#d3eef8' },
    { p: 0.50, top: '#4c5090', mid: '#e0795f', bot: '#ffc37b' },
    { p: 0.575, top: '#1d2551', mid: '#4b3f74', bot: '#8b567a' },
    { p: 0.66, top: '#080f29', mid: '#0e1b3e', bot: '#1a3058' },
    { p: 0.87, top: '#060b20', mid: '#0a1534', bot: '#15284a' },
    { p: 0.945, top: '#182954', mid: '#3c3d71', bot: '#805a80' },
    { p: 1.00, top: '#35598f', mid: '#dd8b65', bot: '#ffd49a' }
  ];

  function skyAt(phase) {
    phase = ((phase % 1) + 1) % 1;
    let a = SKY[0], b = SKY[SKY.length - 1];
    for (let i = 0; i < SKY.length - 1; i++) {
      if (phase >= SKY[i].p && phase <= SKY[i + 1].p) { a = SKY[i]; b = SKY[i + 1]; break; }
    }
    const t = b.p === a.p ? 0 : (phase - a.p) / (b.p - a.p);
    return { top: U.mixColor(a.top, b.top, t), mid: U.mixColor(a.mid, b.mid, t), bot: U.mixColor(a.bot, b.bot, t) };
  }
  function rgb(c) { return U.rgbStr(c[0], c[1], c[2]); }

  // ---- Звёзды ----
  const stars = [];
  {
    const r = U.mulberry32(7741);
    for (let i = 0; i < 130; i++) stars.push({ x: r(), y: Math.pow(r(), 1.25) * 0.86, s: r() < 0.12 ? 3 : (r() < 0.45 ? 2 : 1), tw: r() * 6.28, sp: 0.5 + r() * 1.8 });
  }
  // ---- Облака ----
  const clouds = [];
  {
    const r = U.mulberry32(9923);
    for (let i = 0; i < 10; i++) clouds.push({ x: r() * 2600, y: 0.08 + r() * 0.62, s: 0.75 + r() * 0.75, speed: 5 + r() * 11, z: 0.55 + r() * 0.6, seed: r() });
  }

  function drawSun(ctx, x, y, elev, time) {
    const warm = U.clamp(1 - elev * 2.2, 0, 1);
    ctx.save();
    ctx.translate(x, y);
    // сияние
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(0, 0, 6, 0, 0, 120);
    gr.addColorStop(0, `rgba(255,226,150,${0.5 + warm * 0.1})`);
    gr.addColorStop(0.35, `rgba(255,180,110,${0.22 + warm * 0.12})`);
    gr.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = gr; ctx.fillRect(-130, -130, 260, 260);
    ctx.globalCompositeOperation = 'source-over';
    // лучи (пиксельные)
    ctx.fillStyle = `rgba(255,228,150,${0.22 + warm * 0.12})`;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + time * 0.08;
      ctx.save(); ctx.rotate(a); ctx.fillRect(27, -2, 12 + (i % 2) * 7, 4); ctx.restore();
    }
    const core = U.mixColor('#fff4b8', '#ffd070', warm);
    const edge = U.mixColor('#ffd35a', '#ff9c45', warm);
    ctx.fillStyle = rgb(edge);
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgb(core);
    ctx.fillRect(-15, -15, 30, 30); ctx.fillRect(-19, -9, 38, 18); ctx.fillRect(-9, -19, 18, 38);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(-9, -11, 10, 6); ctx.fillRect(-12, -8, 4, 5);
    ctx.restore();
  }

  function drawMoon(ctx, x, y, elev, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(0, 0, 4, 0, 0, 100);
    gr.addColorStop(0, 'rgba(200,220,255,0.32)'); gr.addColorStop(1, 'rgba(150,190,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(-110, -110, 220, 220);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#dfe8fb';
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6f9ff';
    ctx.beginPath(); ctx.arc(-2, -2, 16, 0, Math.PI * 2); ctx.fill();
    // кратеры
    ctx.fillStyle = '#c3d0ea';
    ctx.beginPath(); ctx.arc(-7, -5, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(6, 4, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(2, -10, 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-8, 8, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-8 - Math.sin(time * 0.2) * 2, -7, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    void elev;
  }

  function drawCloud(ctx, x, y, s, col, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y, 66 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 34 * s, y - 8 * s, 30 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 6 * s, y - 18 * s, 36 * s, 25 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 44 * s, y - 8 * s, 27 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 62 * s, y + 2 * s, 22 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // нижняя тень
    ctx.globalAlpha = alpha * 0.24;
    ctx.fillStyle = '#20324f';
    ctx.beginPath(); ctx.ellipse(x, y + 7 * s, 58 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function draw(ctx, game, o) {
    const vw = o.vw, vh = o.vh, horizonY = o.horizonY, phase = o.phase, daylight = o.daylight, time = o.time, cam = o.cam, scale = o.scale;
    const sky = skyAt(phase);
    const topS = rgb(sky.top), midS = rgb(sky.mid), botS = rgb(sky.bot);

    // Небо
    const hy = Math.max(20, horizonY);
    const gr = ctx.createLinearGradient(0, 0, 0, Math.max(hy, 1));
    gr.addColorStop(0, topS); gr.addColorStop(0.58, midS); gr.addColorStop(1, botS);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, vw, vh);
    if (hy < vh) {
      const below = U.mixColor(sky.bot, [20, 32, 52], 0.35);
      ctx.fillStyle = rgb(below); ctx.fillRect(0, hy, vw, vh - hy);
    }

    // Звёзды
    const starA = U.clamp(1 - daylight * 1.9, 0, 1);
    if (starA > 0.02) {
      const lim = Math.max(40, Math.min(hy, vh) * 0.9);
      for (const st of stars) {
        const sx = ((st.x * (vw + 120) - cam.x * 0.015 * st.sp + time * 1.5) % (vw + 120) + (vw + 120)) % (vw + 120) - 60;
        const sy = st.y * lim;
        if (sy > hy) continue;
        const a = starA * (0.5 + 0.5 * Math.sin(time * 1.4 * st.sp + st.tw));
        if (a <= 0.04) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = st.s > 2 ? '#fff7d6' : '#e9f1ff';
        ctx.fillRect(sx, sy, st.s, st.s);
        if (st.s > 2) { ctx.globalAlpha = a * 0.35; ctx.fillRect(sx - 2, sy + 1, 7, 1); ctx.fillRect(sx + 1, sy - 2, 1, 7); }
      }
      ctx.globalAlpha = 1;
    }

    // Солнце и луна
    const ang = phase * Math.PI * 2;
    const arcR = Math.min(vw * 0.43, 780);
    const horizonClamped = Math.max(80, Math.min(Math.max(horizonY, 80), vh * 0.92));
    const arcH = Math.min(horizonClamped * 0.62, vh * 0.34);
    const sunElev = Math.sin(ang);
    if (sunElev > -0.16) drawSun(ctx, vw / 2 + Math.cos(ang) * arcR, horizonY - sunElev * arcH, sunElev, time);
    const moonElev = -sunElev;
    if (moonElev > -0.16) {
      const mfade = U.smoothstep(-0.16, 0.05, moonElev);
      ctx.save(); ctx.globalAlpha = mfade;
      drawMoon(ctx, vw / 2 - Math.cos(ang) * arcR, horizonY - moonElev * arcH, moonElev, time);
      ctx.restore();
    }

    // Облака
    const cloudA = U.lerp(0.2, 0.82, daylight);
    const cloudCol = rgb(U.mixColor(U.mixColor('#ffffff', sky.bot, 0.32), sky.mid, 0.18 * (1 - daylight)));
    const span = vw + 560;
    for (const c of clouds) {
      let cx = (c.x + time * c.speed - cam.x * 0.03 * c.z) % span;
      if (cx < 0) cx += span;
      cx -= 280;
      const cy = 26 + c.y * Math.max(60, Math.min(horizonY, vh) * 0.72);
      if (cy > horizonY - 14) continue;
      drawCloud(ctx, cx, cy, c.s * Math.min(1.25, vw / 1500 + 0.55), cloudCol, cloudA * (0.75 + c.z * 0.25));
    }

    // Далёкие горы (два слоя параллакса)
    const tx = U.clamp(Math.floor(cam.x / C.TS), 0, C.W - 1);
    const bio = game.world ? (game.world.biome[tx] || 0) : 0;
    const pal = bio === 1 ? ['#86a2c0', '#506f8e'] : bio === 2 ? ['#cba27c', '#9b7052'] : ['#7397b0', '#3e6e5d'];
    const nightMix = (1 - daylight);
    const farC = U.mixColor(U.mixColor(pal[0], sky.mid, 0.42 + nightMix * 0.15), '#0e1730', nightMix * 0.38);
    const nearC = U.mixColor(U.mixColor(pal[1], sky.mid, 0.2 + nightMix * 0.12), '#0b1428', nightMix * 0.42);
    const layers = [
      { fac: 0.2, freq: 0.013, amp: 9.5, base: 1.2, seed: 411, col: farC, shift: 3.1 },
      { fac: 0.38, freq: 0.024, amp: 4.8, base: 0.3, seed: 733, col: nearC, shift: 17.4 }
    ];
    for (const L of layers) {
      ctx.beginPath();
      ctx.moveTo(-20, vh + 10);
      const step = 14;
      for (let sx = -20; sx <= vw + 20; sx += step) {
        const wx = (cam.x * L.fac + (sx - vw / 2) / scale) / C.TS;
        const n = U.fbm1(wx * L.freq + L.shift, L.seed, 4, 0.5);
        const ridge = L.base + Math.pow(U.clamp(n, 0, 1), 2.0) * L.amp;
        const y = horizonY + 8 * scale - ridge * scale * 0.95;
        ctx.lineTo(sx, y);
      }
      ctx.lineTo(vw + 20, vh + 10); ctx.closePath();
      ctx.fillStyle = rgb(L.col); ctx.fill();
    }
  }

  DK.Background = { draw, skyAt };
})();
