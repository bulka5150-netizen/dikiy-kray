/* Дикий Край — процедурный звук и лёгкая фоновая музыка (WebAudio, без файлов). */
(function () {
  'use strict';
  const DK = window.DK = window.DK || {};

  let ctx = null, master = null, musicGain = null, sfxGain = null, noiseBuf = null;
  let muted = false, musicTimer = null, step = 0, stepTime = 0.34, nightMood = false, playing = false;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
      // Буфер белого шума
      const len = Math.floor(ctx.sampleRate * 1.2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
  }

  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.6, ctx.currentTime, 0.03);
  }
  function isMuted() { return muted; }

  function envGain(vol, attack, dur, delay) {
    const t = ctx.currentTime + (delay || 0);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return { g, t };
  }

  function tone(freq, dur, type, vol, opt) {
    if (!ctx) return;
    opt = opt || {};
    const { g, t } = envGain(vol, opt.attack || 0.008, dur, opt.delay);
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t + dur);
    if (opt.vibrato) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = opt.vibrato; lg.gain.value = opt.vibDepth || 12;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    const dest = opt.music ? musicGain : sfxGain;
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.06);
  }

  function noise(dur, vol, filterFreq, filterType, delay, q) {
    if (!ctx || !noiseBuf) return;
    const { g, t } = envGain(vol, 0.004, dur, delay);
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType || 'bandpass';
    f.frequency.setValueAtTime(filterFreq || 800, t);
    if (q) f.Q.value = q;
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.05);
  }

  const sfx = {
    jump() { tone(300, 0.14, 'triangle', 0.09, { to: 520 }); },
    land() { noise(0.08, 0.08, 220, 'lowpass'); },
    step() { noise(0.045, 0.035, 500 + Math.random() * 300, 'bandpass'); },
    select() { tone(620, 0.05, 'triangle', 0.05, { to: 700 }); },
    open() { tone(420, 0.09, 'triangle', 0.06, { to: 620 }); },
    close() { tone(560, 0.09, 'triangle', 0.05, { to: 360 }); },
    error() { tone(170, 0.13, 'square', 0.035, { to: 120 }); },
    place() { noise(0.07, 0.1, 420, 'lowpass'); tone(150, 0.07, 'triangle', 0.07, { to: 95 }); },
    breakBlock(mat) {
      const f = mat === 'wood' ? 520 : mat === 'soft' ? 400 : 900;
      noise(0.16, 0.16, f, 'bandpass', 0, 1.2);
      tone(mat === 'wood' ? 180 : 120, 0.13, 'triangle', 0.08, { to: 70 });
    },
    hitBlock(mat) {
      const f = mat === 'wood' ? 480 : mat === 'soft' ? 300 : 1100;
      noise(0.05, 0.07, f, 'bandpass', 0, 1.5);
      tone(mat === 'wood' ? 160 : 110, 0.05, 'square', 0.025, { to: 80 });
    },
    pickup() { tone(760, 0.07, 'sine', 0.06, { to: 1020 }); tone(1120, 0.08, 'sine', 0.04, { delay: 0.05 }); },
    craft() { [520, 660, 880].forEach((f, i) => tone(f, 0.11, 'triangle', 0.06, { delay: i * 0.055 })); },
    swing() { noise(0.1, 0.09, 1500, 'bandpass', 0, 0.9); tone(260, 0.09, 'sine', 0.025, { to: 420 }); },
    hit() { noise(0.09, 0.14, 700, 'bandpass', 0, 1); tone(140, 0.1, 'square', 0.06, { to: 70 }); },
    hurt() { tone(240, 0.22, 'sawtooth', 0.08, { to: 110 }); noise(0.12, 0.08, 500, 'lowpass'); },
    death() { [330, 262, 208, 156].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, { delay: i * 0.16, to: f * 0.8 })); },
    heal() { [440, 554, 660, 880].forEach((f, i) => tone(f, 0.2, 'sine', 0.07, { delay: i * 0.07 })); },
    slime() { tone(190, 0.13, 'sine', 0.055, { to: 320, vibrato: 22, vibDepth: 35 }); noise(0.06, 0.03, 800, 'bandpass'); },
    bat() { tone(900, 0.06, 'sawtooth', 0.018, { to: 1400 }); },
    zombie() { tone(95, 0.42, 'sawtooth', 0.03, { to: 70, vibrato: 7, vibDepth: 8 }); noise(0.25, 0.025, 220, 'lowpass'); },
    splash() { noise(0.22, 0.1, 900, 'bandpass', 0, 0.7); tone(300, 0.15, 'sine', 0.03, { to: 160 }); },
    splashIn() { noise(0.3, 0.15, 700, 'lowpass'); },
    sizzle() { noise(0.3, 0.08, 2600, 'highpass'); }
  };

  function play(name, arg) {
    if (!ctx || muted) return;
    try { if (sfx[name]) sfx[name](arg); } catch (e) {}
  }

  // ---- Фоновая музыка: спокойные пентатонические переборы ----
  const dayMelody = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66,
    261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0, 329.63, 293.66, 261.63, 246.94, 261.63, 329.63];
  const nightMelody = [220.0, 261.63, 293.66, 329.63, 293.66, 261.63, 220.0, 196.0, 220.0, 261.63, 329.63, 392.0, 329.63, 293.66, 261.63, 220.0,
    196.0, 220.0, 261.63, 293.66, 329.63, 293.66, 261.63, 246.94, 220.0, 196.0, 174.61, 196.0, 220.0, 261.63, 220.0, 196.0];
  const bassDay = [130.81, 110.0, 146.83, 130.81];
  const bassNight = [110.0, 98.0, 87.31, 98.0];

  function musicTick() {
    if (!ctx || muted || !playing) return;
    step++;
    const mel = nightMood ? nightMelody : dayMelody;
    const note = mel[step % mel.length];
    // Мелодия: мягкий колокольчик
    tone(note * (nightMood ? 0.5 : 0.5), 0.75, 'sine', 0.075, { attack: 0.015, music: true, delay: 0.01 });
    tone(note, 0.5, 'triangle', 0.022, { attack: 0.02, music: true });
    if (step % 8 === 0) {
      const bass = nightMood ? bassNight[(step / 8) % 4] : bassDay[(step / 8) % 4];
      tone(bass, 2.6, 'sine', 0.085, { attack: 0.5, music: true });
      tone(bass * 1.5, 2.2, 'sine', 0.028, { attack: 0.7, music: true });
    }
    if (step % 16 === 4 && !nightMood) {
      // редкий высокий отголосок
      tone(note * 2, 0.4, 'sine', 0.018, { attack: 0.02, music: true, delay: 0.17 });
    }
  }

  function startMusic() {
    if (!ctx) return;
    playing = true;
    if (!musicTimer) musicTimer = setInterval(musicTick, stepTime * 1000);
  }
  function stopMusic() { playing = false; }
  function setNightMood(v) { nightMood = !!v; }

  DK.Audio = { init, play, setMuted, isMuted, startMusic, stopMusic, setNightMood };
})();
