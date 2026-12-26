/* Дикий Край — отрисовка персонажа, существ и их анимаций (пиксельный стиль). */
(function () {
  'use strict';
  const DK = window.DK;
  const C = DK.C;

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function rect(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }
  function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function ellipse(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }

  // ================= ИГРОК =================
  function drawPlayer(ctx, p, sx, sy, scale, time, game) {
    const U = DK.U;
    ctx.save();
    ctx.translate(sx, sy);

    // Тень под ногами
    if (!p.headInWater) {
      ctx.save();
      ctx.globalAlpha = 0.26 * (p.onGround ? 1 : 0.55);
      ctx.fillStyle = '#000';
      ctx.beginPath(); ctx.ellipse(0, 1.5 * scale, 15 * scale, 4.2 * scale, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Мигание при неуязвимости
    if (p.invuln > 0 && p.hurtFlash > 0.05 && Math.floor(time * 22) % 2 === 0) ctx.globalAlpha = 0.55;
    if (p.healFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.healFlash) * 0.55;
      const gr = ctx.createRadialGradient(0, -30 * scale, 4, 0, -30 * scale, 44 * scale);
      gr.addColorStop(0, 'rgba(150,255,170,0.8)'); gr.addColorStop(1, 'rgba(150,255,170,0)');
      ctx.fillStyle = gr; ctx.fillRect(-48 * scale, -80 * scale, 96 * scale, 96 * scale);
      ctx.restore();
    }

    ctx.scale(p.facing * scale, scale);
    const sq = p.squash || 1;
    ctx.scale(1 + (1 - sq) * 0.55, sq);

    const keys = game.input.keys;
    const moving = p.onGround && Math.abs(p.vx) > 28;
    const run = U.clamp(Math.abs(p.vx) / 160, 0, 1);
    const phase = p.walkDist * 0.057;
    const bob = (p.onGround ? -Math.abs(Math.sin(phase)) * 1.7 * run : 0) + Math.sin(time * 2.1) * 0.5;
    const air = !p.onGround && !p.inWater;
    const legSwing = p.onGround ? Math.sin(phase) * 0.68 * run : (air ? 0.42 : Math.sin(time * 8) * 0.3);

    // --- Ноги ---
    const hipY = -19 + bob * 0.4;
    function drawLeg(angle, back) {
      ctx.save();
      ctx.translate(0, hipY);
      ctx.rotate(angle);
      rect(ctx, -4, 0, 8, 15, back ? '#2c4466' : '#3b5a86');
      rect(ctx, -4, 0, 2.5, 15, back ? '#243954' : '#2f4a70');
      rect(ctx, -4.5, 14, 9, 6, back ? '#452c1b' : '#5d3c25');
      rect(ctx, -4.5, 14, 9, 2, back ? '#5a3a25' : '#765035');
      rect(ctx, 1.5, 18, 4, 1.5, back ? '#2c1c11' : '#3a2618');
      ctx.restore();
    }
    // Дальняя нога (сзади) и ближняя
    ctx.save(); ctx.translate(-3.5, 0); drawLeg(legSwing, true); ctx.restore();
    ctx.save(); ctx.translate(3.5, 0); drawLeg(-legSwing, false); ctx.restore();

    // --- Задняя рука (за корпусом) ---
    ctx.save();
    ctx.translate(-6, -36 + bob);
    ctx.rotate((p.onGround ? -Math.sin(phase) * 0.55 * run : 0.25) + 0.12);
    rect(ctx, -3.2, 0, 6.4, 9, '#246f6b');
    rect(ctx, -2.8, 8, 5.6, 8, '#d9a27a');
    ctx.restore();

    // --- Торс ---
    ctx.save();
    ctx.translate(0, bob);
    // куртка/туника
    rr(ctx, -10.5, -41, 21, 24, 5); ctx.fillStyle = '#2e8a84'; ctx.fill();
    rect(ctx, -10.5, -27, 21, 9, '#277973');
    rect(ctx, 4.5, -40, 4.5, 22, '#25746f');
    // блик на плече
    rect(ctx, -8, -39, 6, 2, '#48a9a1');
    // ремень через грудь
    ctx.save(); ctx.strokeStyle = '#7c4e2d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(7, -40); ctx.lineTo(-7, -24); ctx.stroke(); ctx.restore();
    // пояс
    rect(ctx, -10.5, -24, 21, 4.5, '#5e3d24');
    rect(ctx, -10.5, -24, 21, 1.3, '#825a38');
    rect(ctx, 1, -24.5, 5, 5.5, '#f1c24a');
    rect(ctx, 2.3, -23.2, 2.4, 3, '#8f6a22');
    // низ туники
    rect(ctx, -9, -19, 18, 2.5, '#1f6460');
    ctx.restore();

    // --- Шарф (хвост развевается) ---
    ctx.save();
    const wav = Math.sin(time * 6 + phase) * 2.2;
    ctx.translate(-8, -41 + bob);
    ctx.fillStyle = '#e2733a';
    ctx.beginPath();
    ctx.moveTo(2, 0); ctx.lineTo(-9, -1 + wav * 0.6); ctx.lineTo(-13, 5 + wav); ctx.lineTo(-7, 6 + wav * 0.8); ctx.lineTo(-1, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f08c4f'; ctx.fillRect(-7, 0, 6, 2);
    // обмотка вокруг шеи
    rr(ctx, -2, -43, 16, 6.5, 3); ctx.fillStyle = '#e2733a'; ctx.fill();
    rect(ctx, 0, -41.5, 11, 1.6, '#f5a163');
    ctx.restore();

    // --- Голова ---
    ctx.save();
    ctx.translate(0.5, bob * 0.8);
    // шея
    rect(ctx, -2, -43, 6, 4, '#d49c73');
    // лицо
    rr(ctx, -8, -58, 20, 16.5, 6); ctx.fillStyle = '#f0bd92'; ctx.fill();
    rect(ctx, -8, -46, 20, 2.2, '#dba27a');
    // ухо
    rr(ctx, -10, -50, 4, 6, 2); ctx.fillStyle = '#e3ab81'; ctx.fill();
    // волосы: затылок
    rr(ctx, -11.5, -60, 9, 15, 4); ctx.fillStyle = '#5b3a24'; ctx.fill();
    // волосы: шапка
    rr(ctx, -11, -62, 24, 10, 5.5); ctx.fillStyle = '#6b452b'; ctx.fill();
    rect(ctx, -9, -61, 15, 2, '#855a39');
    // чёлка
    ctx.fillStyle = '#6b452b';
    ctx.beginPath(); ctx.moveTo(0, -56); ctx.lineTo(12, -55); ctx.lineTo(11, -50.5); ctx.lineTo(7.5, -52.5); ctx.lineTo(5, -48.8); ctx.lineTo(2.3, -52); ctx.lineTo(-1, -52.5); ctx.closePath(); ctx.fill();
    // торчащая прядь
    ctx.beginPath(); ctx.moveTo(-4, -61); ctx.lineTo(-1, -66); ctx.lineTo(3, -61); ctx.closePath(); ctx.fill();
    // глазки
    rect(ctx, 0.5, -49.6, 2.6, 4, '#2a1c16');
    rect(ctx, 7, -49.6, 2.6, 4, '#2a1c16');
    rect(ctx, 1.1, -49, 1, 1.3, '#ffffff');
    rect(ctx, 7.6, -49, 1, 1.3, '#ffffff');
    // брови
    rect(ctx, 0, -52, 4, 1, '#4b2f1d'); rect(ctx, 6.5, -52, 4, 1, '#4b2f1d');
    // румянец и нос
    ctx.globalAlpha = 0.35; rect(ctx, -4, -46.5, 3, 2, '#e07a6a'); rect(ctx, 10, -46.5, 3, 2, '#e07a6a'); ctx.globalAlpha = 1;
    rect(ctx, 5, -46.2, 2, 2, '#d99a70');
    // рот
    rect(ctx, 3.2, -43.2, 5, 1.2, '#8a4b3a');
    ctx.restore();

    // --- Передняя рука и предмет ---
    const itemKey = game.inventory.selectedKey();
    const item = itemKey ? DK.items[itemKey] : null;
    const shoulderX = 6.5, shoulderY = -36.5 + bob;
    let localAim = 1.15 + (p.onGround ? -Math.sin(phase) * 0.45 * run : 0.15);
    if (item) {
      const a = (typeof p.aimAngle === 'number') ? p.aimAngle : 0;
      localAim = p.facing === 1 ? a : Math.PI - a;
      if (p.swing > 0) {
        const prog = 1 - p.swing / p.swingMax;
        const ease = 1 - Math.pow(1 - prog, 2.2);
        localAim += -1.15 + ease * 2.15;
      } else if (p.usingTool) {
        localAim += Math.sin(time * 17) * 0.42;
      } else if (item.kind === 'sword') {
        localAim += 0.15 + Math.sin(time * 2.4) * 0.035;
      } else if (item.kind === 'pick' || item.kind === 'axe') {
        localAim += 0.1 + Math.sin(time * 2.0) * 0.03;
      }
    }
    ctx.save();
    ctx.translate(shoulderX, shoulderY);
    ctx.rotate(localAim - Math.PI / 2);
    // рукав
    rr(ctx, -3.7, -1, 7.4, 10, 2.5); ctx.fillStyle = '#32958e'; ctx.fill();
    rect(ctx, -3.7, 5, 7.4, 4, '#277973');
    // предплечье и кисть
    rect(ctx, -3, 8, 6, 8, '#edb88c');
    rect(ctx, -3, 8, 2, 8, '#d9a27a');
    circ(ctx, 0, 16, 3.4); ctx.fillStyle = '#f0bd92'; ctx.fill();
    ctx.restore();

    if (item) {
      const hx = shoulderX + Math.cos(localAim) * 15.5;
      const hy = shoulderY + Math.sin(localAim) * 15.5;
      const icon = DK.Tex.icons[itemKey];
      if (icon) {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.imageSmoothingEnabled = false;
        if (item.type === 'tool' && item.kind) {
          // инструменты и оружие направлены от кисти по прицелу
          ctx.rotate(localAim + Math.PI / 4);
          ctx.translate(8, 0);
          ctx.drawImage(icon, -19, -19, 38, 38);
        } else if (item.type === 'potion') {
          ctx.rotate(0.2);
          ctx.drawImage(icon, -9, -16, 24, 24);
        } else {
          // блоки и факелы чуть впереди кисти
          ctx.translate(Math.cos(localAim) * 5, Math.sin(localAim) * 5);
          ctx.rotate(Math.sin(time * 2.2) * 0.04);
          ctx.drawImage(icon, -11, -11, 22, 22);
        }
        ctx.restore();
      }
    }

    ctx.restore();
  }

  // ================= СЛИЗЕНЬ =================
  function drawSlime(ctx, e, sx, sy, scale, time) {
    const L = DK.Enemies.SLIME_LOOKS[e.look] || DK.Enemies.SLIME_LOOKS.green;
    const deadA = e.dead ? Math.max(0, e.deathT / 0.42) : 1;
    const spawnA = e.spawnT > 0 ? Math.max(0.25, 1 - e.spawnT / 0.35) : 1;
    ctx.save();
    ctx.translate(sx, sy);
    // тень
    ctx.globalAlpha = 0.25 * deadA;
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(0, 1.2 * scale, 14 * scale * (e.onGround ? 1 : 0.65), 4 * scale, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.globalAlpha = deadA * (e.spawnT > 0 ? spawnA : 1);
    ctx.scale(scale * (0.9 + 0.1 * spawnA), scale * (0.9 + 0.1 * spawnA));
    const sq = e.squash;
    ctx.scale(1 + (1 - sq) * 0.75, sq);
    if (e.hurtT > 0 && Math.floor(time * 30) % 2 === 0) ctx.globalAlpha *= 0.6;

    // тело
    ctx.fillStyle = L.c2;
    ctx.beginPath();
    ctx.moveTo(-15, -1);
    ctx.bezierCurveTo(-16.5, -12, -11, -22.5, 0, -22.5);
    ctx.bezierCurveTo(11, -22.5, 16.5, -12, 15, -1);
    ctx.quadraticCurveTo(0, 2.2, -15, -1);
    ctx.closePath(); ctx.fill();
    // основная заливка
    ctx.fillStyle = L.c1;
    ctx.beginPath();
    ctx.moveTo(-13, -1.5);
    ctx.bezierCurveTo(-14.2, -11, -9.5, -20.5, 0, -20.5);
    ctx.bezierCurveTo(9.5, -20.5, 14.2, -11, 13, -1.5);
    ctx.quadraticCurveTo(0, 1, -13, -1.5);
    ctx.closePath(); ctx.fill();
    // нижняя тень
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(0, -3.5, 11, 4.5, 0, 0, Math.PI); ctx.fill();
    // блик
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-6, -15, 4.2, 2.6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.ellipse(-7.5, -16, 1.5, 1, -0.5, 0, Math.PI * 2); ctx.fill();
    // ядро-пузырёк
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.ellipse(6, -6, 4, 2.5, 0, 0, Math.PI * 2); ctx.fill();

    // лицо (смотрит в сторону игрока)
    const dir = e.dir || 1;
    ctx.save();
    ctx.translate(dir * 1.5, 0);
    ctx.fillStyle = '#1c2329';
    ctx.beginPath(); ctx.ellipse(-4.8, -10, 2.1, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.8, -10, 2.1, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-5.5, -11.8, 1.5, 1.6); ctx.fillRect(4.1, -11.8, 1.5, 1.6);
    // улыбка
    ctx.strokeStyle = '#1c2329'; ctx.lineWidth = 1.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, -6.8, 3, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    // румянец
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.ellipse(-8.2, -7, 2, 1.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(8.2, -7, 2, 1.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  // ================= ЗОМБИ =================
  function drawZombie(ctx, e, sx, sy, scale, time) {
    const deadA = e.dead ? Math.max(0, e.deathT / 0.42) : 1;
    const spawnA = e.spawnT > 0 ? Math.max(0.3, 1 - e.spawnT / 0.4) : 1;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = 0.26 * deadA; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(0, 1.5 * scale, 14 * scale, 4 * scale, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.globalAlpha = deadA * spawnA;
    ctx.scale((e.dir || 1) * scale, scale);
    if (e.hurtT > 0 && Math.floor(time * 30) % 2 === 0) ctx.globalAlpha *= 0.62;

    const t = e.anim;
    const walking = Math.abs(e.vx) > 6 && e.onGround;
    const ph = t * 7.5;
    const sw = walking ? Math.sin(ph) * 0.48 : 0;
    const bob = walking ? -Math.abs(Math.sin(ph)) * 1.4 : Math.sin(t * 2) * 0.6;

    // ноги
    function leg(angle, back) {
      ctx.save(); ctx.translate(0, -22 + bob * 0.3); ctx.rotate(angle);
      rect(ctx, -4.2, 0, 8.4, 17, back ? '#3a3042' : '#4a3d55');
      rect(ctx, -4.2, 15, 8.6, 5, back ? '#3f5a3c' : '#547a4d');
      rect(ctx, 1, 19, 4, 2, '#2d422b');
      ctx.restore();
    }
    ctx.save(); ctx.translate(-3.5, 0); leg(sw, true); ctx.restore();
    ctx.save(); ctx.translate(3.5, 0); leg(-sw, false); ctx.restore();

    // Задняя рука (вытянута вперёд, качается)
    ctx.save();
    ctx.translate(-4, -43 + bob);
    const armBob = Math.sin(t * 3.1) * 0.08;
    ctx.rotate(-1.25 + armBob);
    rect(ctx, -4, -3, 8, 9, '#4e586b'); // рваный рукав
    rect(ctx, -3.2, 5, 6.4, 14, '#7b9a6a');
    rect(ctx, -3.6, 16, 7.2, 6, '#8fad7b');
    ctx.restore();

    // Торс (сутулый)
    ctx.save();
    ctx.translate(0, bob);
    ctx.rotate(0.07);
    rr(ctx, -10, -45, 20, 25, 4); ctx.fillStyle = '#5c6880'; ctx.fill();
    rect(ctx, 4, -44, 6, 23, '#4d5870');
    // прорехи и заплатки
    rect(ctx, -9, -27, 7, 4, '#465268'); rect(ctx, -2, -37, 4, 3, '#7b9a6a'); rect(ctx, 5, -30, 4, 6, '#6b7a94');
    rect(ctx, -10, -22, 20, 3, '#3e475b');
    ctx.restore();

    // Голова
    ctx.save();
    ctx.translate(1.5, -53 + bob);
    ctx.rotate(0.06);
    // шея
    rect(ctx, -3, 7, 6, 5, '#6d8c5e');
    // лицо
    rr(ctx, -9, -10, 20, 18, 6); ctx.fillStyle = '#7fa76d'; ctx.fill();
    rect(ctx, -9, 2, 20, 3, '#678b58');
    // волосы клочьями
    ctx.fillStyle = '#2f3a35';
    ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(-8, -14); ctx.lineTo(-3, -11); ctx.lineTo(1, -15); ctx.lineTo(5, -11); ctx.lineTo(9, -13); ctx.lineTo(11, -7); ctx.lineTo(8, -4); ctx.lineTo(4, -7); ctx.lineTo(0, -4); ctx.lineTo(-4, -7); ctx.lineTo(-7, -4); ctx.closePath(); ctx.fill();
    // глаза (светятся)
    ctx.fillStyle = '#2a1f1f'; rr(ctx, -2, -3, 6, 5, 2); ctx.fill(); rr(ctx, 5, -3, 6, 5, 2); ctx.fill();
    ctx.fillStyle = '#ffd45a'; ctx.fillRect(0, -2, 2.4, 2.6); ctx.fillRect(7, -2, 2.4, 2.6);
    // рот
    rect(ctx, -1, 6, 9, 2.4, '#3a2b2a'); rect(ctx, 0, 5, 2, 2, '#d9d2a8'); rect(ctx, 5, 6.2, 2, 2.2, '#d9d2a8');
    // шрам
    rect(ctx, 10, -6, 1.4, 5, '#58784d');
    ctx.restore();

    // Передняя рука (тянется к игроку)
    ctx.save();
    ctx.translate(5, -42 + bob);
    ctx.rotate(-1.42 - armBob + Math.sin(t * 2.2) * 0.07);
    rect(ctx, -4.2, -3, 8.4, 8, '#5c6880');
    rect(ctx, -3.4, 4, 6.8, 15, '#86a873');
    rect(ctx, -3.8, 16, 7.6, 6.5, '#9cbb86');
    rect(ctx, -3.8, 16, 7.6, 1.5, '#b5d19d');
    // пальцы
    rect(ctx, -4, 22, 2, 3, '#86a873'); rect(ctx, 0, 22, 2, 3.4, '#86a873'); rect(ctx, 3, 22, 1.8, 2.5, '#86a873');
    ctx.restore();

    ctx.restore();
  }

  // ================= МЫШЬ =================
  function drawBat(ctx, e, sx, sy, scale, time) {
    const deadA = e.dead ? Math.max(0, e.deathT / 0.42) : 1;
    const spawnA = e.spawnT > 0 ? Math.max(0.25, 1 - e.spawnT / 0.35) : 1;
    ctx.save();
    ctx.translate(sx, sy - e.h * 0.55 * scale);
    ctx.globalAlpha = deadA * spawnA;
    ctx.scale((e.dir || 1) * scale, scale);
    if (e.hurtT > 0 && Math.floor(time * 30) % 2 === 0) ctx.globalAlpha *= 0.55;

    const flap = Math.sin(e.anim * 19 + e.phase);
    const wingY = -1 + flap * 7;

    // Крылья
    ctx.fillStyle = '#3b2d57';
    // дальнее крыло
    ctx.beginPath();
    ctx.moveTo(-2, -2); ctx.quadraticCurveTo(-13, -10 + wingY * 0.35, -23, -1 + wingY * 0.7);
    ctx.quadraticCurveTo(-18, 2 + wingY * 0.25, -16, 5 + wingY * 0.25);
    ctx.quadraticCurveTo(-12, 2, -9, 6 + wingY * 0.15);
    ctx.quadraticCurveTo(-5, 2, -2, 3); ctx.closePath(); ctx.fill();
    // ближнее крыло
    ctx.fillStyle = '#523f78';
    ctx.beginPath();
    ctx.moveTo(3, -2); ctx.quadraticCurveTo(12, -12 + wingY * 0.4, 25, -2 + wingY * 0.8);
    ctx.quadraticCurveTo(20, 1 + wingY * 0.3, 18, 4 + wingY * 0.3);
    ctx.quadraticCurveTo(14, 1, 11, 5.5 + wingY * 0.2);
    ctx.quadraticCurveTo(7, 1.5, 3, 3); ctx.closePath(); ctx.fill();
    // прожилки
    ctx.strokeStyle = '#2a1f42'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(4, -1); ctx.lineTo(22, -1 + wingY * 0.75); ctx.moveTo(6, 0); ctx.lineTo(17, 3 + wingY * 0.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, -1); ctx.lineTo(-20, -1 + wingY * 0.65); ctx.stroke();

    // Туловище
    ctx.fillStyle = '#2f2548';
    ctx.beginPath(); ctx.ellipse(0, 1, 7.5, 8.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#493a6e';
    ctx.beginPath(); ctx.ellipse(0.5, -1, 5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    // Ушки
    ctx.fillStyle = '#2f2548';
    ctx.beginPath(); ctx.moveTo(-5.5, -6); ctx.lineTo(-4, -13); ctx.lineTo(-0.5, -7.5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2.5, -7.5); ctx.lineTo(6, -13); ctx.lineTo(7, -5.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4c8f';
    ctx.beginPath(); ctx.moveTo(-4, -7.5); ctx.lineTo(-3.6, -11); ctx.lineTo(-1.6, -8); ctx.closePath(); ctx.fill();
    // Глаза
    ctx.fillStyle = '#ffd45a'; circ(ctx, -2.2, -2.5, 1.5); circ(ctx, 3.2, -2.5, 1.5);
    ctx.fillStyle = '#2a1f1f'; ctx.fillRect(-2.4, -3, 1.2, 1.6); ctx.fillRect(3, -3, 1.2, 1.6);
    // Клычки
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-1, 3.4); ctx.lineTo(0, 6); ctx.lineTo(1, 3.4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2, 3.4); ctx.lineTo(3, 5.7); ctx.lineTo(4, 3.4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  DK.Sprites = { drawPlayer, drawSlime, drawZombie, drawBat, rr };
})();
