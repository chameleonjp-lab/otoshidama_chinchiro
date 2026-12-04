import { createDiceAudio } from './dice-audio.js';

const melody = [0, 4, 7, 9, 7, 12, 11, 7, 4, 2, 7, 12];
const endings = [[7, 12, 12], [4, 7, 12], [2, 7, 12], [9, 7, 12]];
const hz = semitones => 261.6256 * 2 ** (semitones / 12);

export function fanfareScore(index) {
  if (index < 0) {
    return {
      duration: 0.66,
      layers: 1,
      brilliance: 0,
      events: [
        { at: 0, length: 0.23, note: 7, voice: 'flute' },
        { at: 0.26, length: 0.40, note: 0, voice: 'flute' }
      ]
    };
  }
  const rank = Math.min(121, index);
  const duration = rank < 10 ? 0.88 + 0.10 * rank :
    rank < 18 ? 1.94 + 0.15 * (rank - 10) :
    rank < 23 ? 3.16 + 0.22 * (rank - 18) : 4.26 + 0.038 * (rank - 23);
  const layers = rank < 4 ? 1 : rank < 10 ? 2 : rank < 18 ? 3 : rank < 23 ? 4 : rank < 65 ? 5 : 6;
  const notes = rank < 3 ? 3 : rank < 10 ? 5 : rank < 18 ? 8 : rank < 23 ? 12 : 15 + Math.floor((rank - 23) / 10);
  const stride = duration / (notes + .35);
  const events = [];
  for (let i = 0; i < notes; i++) {
    const tail = i >= notes - 3;
    const degree = tail ? endings[rank % endings.length][i - (notes - 3)] : melody[(i + Math.floor(rank / 3)) % melody.length];
    const at = i * stride, last = i === notes - 1;
    const push = (voice, note, length, delay = 0) => events.push({ voice, note, at: at + delay, length: Math.min(duration - at - delay, length) });
    push('lead', degree, last ? duration - at : stride * .72);
    if (layers >= 2 && (i % 2 === 0 || last)) push('bell', degree + 12, stride * .91);
    if (layers >= 3 && (i % 3 === 0 || last)) push('bass', i % 2 && !last ? -5 : -12, stride * 1.35);
    if (layers >= 4 && (tail || i % 3 === 1)) push('harmony', [0, 4, 7][i % 3], stride * .87);
    if (layers >= 5 && (i % 2 === 0 || last)) push('drum', -20, stride * .58);
    if (layers >= 6 && (tail || i % 3 === 0)) push('spark', degree + 19, stride * .48, stride * .24);
  }
  const brilliance = (rank + 1) / 122;
  if (rank === 121) {
    for (const note of [0, 4, 7, 12]) events.push({ voice: 'bell', note: note + 12, at: duration - .68, length: .68 });
  }
  return { duration, layers, brilliance, events };
}

const voiceSettings = {
  lead: ['triangle', .22], flute: ['sine', .18], bell: ['sine', .12],
  bass: ['triangle', .15], harmony: ['triangle', .11], drum: ['sine', .22], spark: ['sine', .07]
};

export function createSound() {
  let context, master, bgmGain, fanfareBus, muted = false, diceAudio;
  let pendingResume, generation = 0;
  let pressureTimer = null;
  let bgmTimer = null, bgmStep = 0, bgmRestoreTimer = null;
  let bgmAudioEl = null, bgmMediaNode = null, bgmBuffer = null, bgmBufferSrc = null, bgmStartTime = 0, bgmOffset = 0, bgmFileLoaded = false, bgmAutoTried = false;
  let plusChain = 0, lastPlusAt = 0;
  const playing = new Set();

  try { muted = localStorage.getItem('otoshidama.sound') === 'off'; } catch {}

  function ensureContext() {
    if (muted) return null;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return null;
      if (!context || context.state === 'closed') {
        context = new Audio();
        master = context.createGain();
        master.gain.value = .88;
        bgmGain = context.createGain();
        bgmGain.gain.value = .15;
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -12;
        limiter.ratio.value = 5;
        master.connect(limiter);
        bgmGain.connect(limiter);
        limiter.connect(context.destination);
        diceAudio = createDiceAudio(context, master, playing);
      }
      return context;
    } catch { return null; }
  }

  function unlockBuffer(ctx) {
    try {
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
    } catch {}
  }

  // Subtle festive shamisen/arcade BGM loop so DUCK / MUTE_CUT / FREEZE_SILENCE are immediately felt!
  const BGM_NOTES = [0, 3, 5, 7, 10, 7, 5, 3, 0, 5, 7, 12, 10, 7, 5, 2];
  function stopBgmBuffer(saveOffset = true) {
    if (bgmBufferSrc) {
      if (saveOffset && context && bgmBuffer && bgmBuffer.duration > 0) {
        bgmOffset = (bgmOffset + (context.currentTime - bgmStartTime)) % bgmBuffer.duration;
      }
      try { bgmBufferSrc.stop(); bgmBufferSrc.disconnect(); } catch {}
      bgmBufferSrc = null;
    }
  }

  function playBgmBuffer() {
    if (!context || !bgmGain || !bgmBuffer || muted || context.state !== 'running') return;
    if (bgmBufferSrc) return;
    const src = context.createBufferSource();
    src.buffer = bgmBuffer;
    src.loop = true;
    src.connect(bgmGain);
    bgmStartTime = context.currentTime;
    src.start(0, bgmOffset % Math.max(.01, bgmBuffer.duration));
    bgmBufferSrc = src;
  }

  async function decodeAndStartBgm(arrayBuffer) {
    const ctx = ensureContext();
    if (!ctx || !bgmGain) return false;
    try {
      bgmBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      bgmFileLoaded = true;
      if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
      bgmGain.gain.setTargetAtTime(.38, ctx.currentTime, .08);
      if (!muted && ctx.state === 'running') playBgmBuffer();
      const st = typeof document !== 'undefined' ? document.getElementById('bgmStatus') : null;
      if (st) st.textContent = '再生中：ドーパミン爆発.mp3（0.7倍音量・常時再生）';
      return true;
    } catch { return false; }
  }

  function connectBgmElement(url) {
    fetch(url).then(r => r.ok ? r.arrayBuffer() : null).then(buf => {
      if (buf) void decodeAndStartBgm(buf);
    }).catch(() => {});
    return true;
  }

  function loadBgmFile(file) {
    if (!file) return false;
    activate().then(() => file.arrayBuffer()).then(buf => {
      stopBgmBuffer(false);
      bgmOffset = 0;
      void decodeAndStartBgm(buf);
    }).catch(() => {});
    return true;
  }

  function tryAutoLoadBgm() {
    if (bgmAutoTried || bgmFileLoaded) return;
    bgmAutoTried = true;
    if (typeof window !== 'undefined' && window.__EMBEDDED_BGM_B64__) {
      try {
        const bin = atob(window.__EMBEDDED_BGM_B64__);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        void decodeAndStartBgm(bytes.buffer);
        return;
      } catch {}
    }
    if (typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:')) {
      connectBgmElement('./assets/audio/bgm.mp3');
    }
  }

  function startBgmLoop() {
    tryAutoLoadBgm();
    if (bgmFileLoaded) {
      playBgmBuffer();
      return;
    }
    if (bgmTimer || muted) return;
    bgmTimer = setInterval(() => {
      if (bgmFileLoaded || muted || !context || context.state !== 'running' || !bgmGain) return;
      if (bgmGain.gain.value < 0.01) return;
      const t = context.currentTime + .01;
      const deg = BGM_NOTES[bgmStep % BGM_NOTES.length];
      tone(bgmGain, t, .16, hz(deg), 'triangle', .18, .99);
      if (bgmStep % 4 === 0) tone(bgmGain, t, .22, hz(-12), 'sine', .22, .65);
      bgmStep++;
    }, 240);
  }

  function setBgmMode() {
    // BGM plays continuously at steady volume without ducking or muting during gameplay.
    if (!context || !bgmGain || muted) return;
    const normalVol = bgmFileLoaded ? .38 : .15;
    bgmGain.gain.setTargetAtTime(normalVol, context.currentTime, .08);
    if (bgmFileLoaded) playBgmBuffer();
  }

  function activate() {
    if (muted) return Promise.resolve(false);
    const ctx = ensureContext();
    if (!ctx) return Promise.resolve(false);
    unlockBuffer(ctx);
    if (ctx.state === 'running') { startBgmLoop(); return Promise.resolve(true); }
    if (!pendingResume) {
      pendingResume = ctx.resume()
        .then(() => { unlockBuffer(ctx); if (ctx.state === 'running') startBgmLoop(); return ctx.state === 'running'; })
        .catch(() => false)
        .finally(() => { pendingResume = null; });
    }
    return pendingResume;
  }

  function runWhenReady(fn) {
    if (muted) return;
    const ctx = ensureContext();
    if (!ctx) return;
    if (ctx.state === 'running') { startBgmLoop(); fn(ctx); return; }
    activate().then(ok => { if (ok && !muted) fn(ctx); });
  }

  function tone(bus, at, len, freq, type, level, slide = 1, color = null) {
    if (!context || !bus) return;
    const osc = context.createOscillator(), env = context.createGain();
    if (color) osc.setPeriodicWave(color); else osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freq), at);
    if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(Math.max(24, freq * slide), at + len * .88);
    env.gain.setValueAtTime(.0001, at);
    env.gain.exponentialRampToValueAtTime(Math.max(.0002, level), at + Math.min(.012, len * .22));
    env.gain.exponentialRampToValueAtTime(.0001, at + len);
    osc.connect(env); env.connect(bus); playing.add(osc);
    osc.onended = () => { osc.disconnect(); env.disconnect(); playing.delete(osc); };
    osc.start(at); osc.stop(at + len + .015);
  }

  function noiseBurst(bus, at, len, freq, q, level) {
    if (!context || !bus) return;
    const size = Math.max(1, Math.ceil(len * context.sampleRate));
    const buf = context.createBuffer(1, size, context.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < size; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (size * .42));
    const src = context.createBufferSource();
    src.buffer = buf;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, at);
    filter.Q.value = q;
    const env = context.createGain();
    env.gain.setValueAtTime(level, at);
    env.gain.exponentialRampToValueAtTime(.0001, at + len);
    src.connect(filter); filter.connect(env); env.connect(bus);
    playing.add(src);
    src.onended = () => { src.disconnect(); filter.disconnect(); env.disconnect(); playing.delete(src); };
    src.start(at);
  }

  function playPachinko(ctx, id, opts = {}) {
    if (muted || !ctx) return false;
    const fx = typeof window !== 'undefined' ? window.PachinkoFX : null;
    if (!fx || typeof fx.schedule !== 'function') return false;
    try {
      fx.schedule(ctx, id, { volume: 68, power: 84, echo: 24, ...opts }, ctx.currentTime + .01);
      return true;
    } catch { return false; }
  }

  function stopPressure() {
    if (pressureTimer) { clearInterval(pressureTimer); pressureTimer = null; }
  }

  function startPressure(fast = false) {
    stopPressure();
    runWhenReady(ctx => {
      setBgmMode('DUCK');
      const beat = () => {
        if (muted || ctx.state !== 'running') { stopPressure(); return; }
        const t = ctx.currentTime + .01;
        tone(master, t, .13, 66, 'sine', .30, .54);
        tone(master, t + .17, .16, 54, 'sine', .22, .58);
      };
      beat();
      pressureTimer = setInterval(beat, fast ? 600 : 800);
    });
  }

  function stop() {
    generation++;
    stopPressure();
    if (fanfareBus) { fanfareBus.disconnect(); fanfareBus = null; }
    for (const n of playing) { try { n.stop(); } catch {} }
    playing.clear();
  }

  function toggle() {
    muted = !muted;
    if (muted) {
      if (master) master.gain.value = 0;
      if (bgmGain) bgmGain.gain.value = 0;
      stopBgmBuffer(true);
      stop();
    } else {
      activate().then(() => {
        if (master) master.gain.value = .88;
        if (bgmGain) bgmGain.gain.value = bgmFileLoaded ? .38 : .15;
        if (bgmFileLoaded) playBgmBuffer();
        ui('toggleOn');
      });
    }
    try { localStorage.setItem('otoshidama.sound', muted ? 'off' : 'on'); } catch {}
    return muted;
  }

  function impact(strength, kind, pan, time) {
    if (muted) return;
    if (context && context.state === 'running' && diceAudio) {
      diceAudio.strike(strength, kind, pan, time);
    }
  }

  function ui(kind, meta = {}) {
    runWhenReady(ctx => {
      const t = ctx.currentTime + .005;
      if (kind === 'plus') {
        const now = performance.now();
        plusChain = (now - lastPlusAt < 520) ? Math.min(10, plusChain + 1) : 0;
        lastPlusAt = now;
        const base = hz(7 + plusChain * 0.8);
        tone(master, t, .08, base * 2, 'triangle', .18, 1.08);
        tone(master, t + .018, .07, base * 3, 'sine', .12);
        return;
      }
      if (kind === 'minus') {
        plusChain = 0;
        tone(master, t, .08, hz(5) * 1.5, 'triangle', .16, .84);
        return;
      }
      if (kind === 'allin') {
        setBgmMode('MUTE_CUT', 500);
        tone(master, t, .34, 90, 'sine', .34, .42);
        noiseBurst(master, t, .14, 1400, 1.5, .24);
        playPachinko(ctx, 'sakibare', { volume: 68, speed: 115, power: 88 });
        return;
      }
      if (kind === 'error') {
        tone(master, t, .10, 210, 'square', .11, .82);
        tone(master, t + .08, .12, 165, 'square', .11, .82);
        return;
      }
      if (kind === 'act') {
        const rate = meta.rateTier || 'low';
        const boost = rate === 'allin' || rate === 'vip' ? 1.3 : rate === 'high' ? 1.15 : 1;
        noiseBurst(master, t, .08, 2600, 2.8, .26 * boost);
        tone(master, t, .09, 1380, 'triangle', .20 * boost, .94);
        if (rate === 'allin' || rate === 'vip') {
          tone(master, t, .26, 86, 'sine', .28, .50);
          playPachinko(ctx, 'cutin', { volume: 56, speed: 118 });
        }
        return;
      }
      if (kind === 'next') {
        tone(master, t, .08, hz(12) * 1.2, 'triangle', .16, 1.15);
        tone(master, t + .045, .09, hz(16) * 1.2, 'sine', .13);
        return;
      }
      if (kind === 'finish') {
        [12, 16, 19].forEach((n, i) => tone(master, t + i * .04, .14, hz(n + 12), 'sine', .14));
        return;
      }
      if (kind === 'toggleOn') {
        tone(master, t, .16, hz(19 + 12), 'sine', .15, 1.02);
        tone(master, t + .05, .18, hz(24 + 12), 'sine', .12);
        return;
      }
      if (kind === 'modalOpen') {
        noiseBurst(master, t, .10, 1100, 1.2, .12);
        tone(master, t, .09, 440, 'sine', .11, 1.35);
        return;
      }
      if (kind === 'modalClose') {
        noiseBurst(master, t, .09, 820, 1.2, .10);
        tone(master, t, .09, 520, 'sine', .10, .74);
        return;
      }
      if (kind === 'tick') {
        tone(master, t, .04, meta.up ? 1560 : 620, 'sine', .08, meta.up ? 1.08 : .92);
      }
    });
  }

  function effect(kind, value = 0, meta = {}) {
    if (kind === 'throw') {
      diceAudio?.beginThrow();
      return;
    }
    runWhenReady(ctx => {
      const t = ctx.currentTime + .01;
      if (kind === 'sakibare') {
        setBgmMode('MUTE_CUT', 520);
        playPachinko(ctx, 'pokyuun', { volume: 72, speed: 112 });
        return;
      }
      if (kind === 'levaburu') {
        setBgmMode('DUCK', 1100);
        try { navigator.vibrate?.([110, 40, 160, 40, 220]); } catch {}
        for (let i = 0; i < 6; i++) tone(master, t + i * .11, .09, 58, 'sawtooth', .20, .82);
        playPachinko(ctx, 'super', { volume: 54, speed: 145 });
        return;
      }
      if (kind === 'air') {
        setBgmMode('MUTE_CUT', 700);
        noiseBurst(master, t, .58, 3200, .7, .32);
        noiseBurst(master, t + .12, .46, 5200, 1.0, .20);
        return;
      }
      if (kind === 'koban_herd') {
        for (let i = 0; i < 12; i++) tone(master, t + i * .055, .10, hz(16 + (i % 5) * 3), 'sine', .12, 1.05);
        return;
      }
      if (kind === 'dokkun') {
        setBgmMode('MUTE_CUT', 650);
        tone(master, t, .16, 62, 'sine', .36, .48);
        tone(master, t + .20, .20, 50, 'sine', .30, .45);
        return;
      }
      if (kind === 'upgrade_step') {
        const step = Number(value) || 1;
        playPachinko(ctx, step >= 3 ? 'kyuiin' : step === 2 ? 'pikiiin' : 'chance', { volume: 70, speed: 118 });
        tone(master, t, .24, 92 * step, 'triangle', .22, 1.15);
        return;
      }
      if (kind === 'slowmo') {
        setBgmMode('DUCK', 800);
        tone(master, t, .55, 72, 'sine', .28, .65);
        tone(master, t + .04, .52, 180, 'triangle', .11, 2.2);
        playPachinko(ctx, 'reach', { volume: 52, speed: 140 });
        return;
      }
      if (kind === 'blackout') {
        setBgmMode('MUTE_CUT', 450);
        tone(master, t, .18, 120, 'sine', .30, .28);
        return;
      }
      if (kind === 'invalid') {
        tone(master, t, .20, 480, 'sine', .20, .50);
        tone(master, t + .14, .16, 640, 'triangle', .16, 1.28);
        return;
      }
      if (kind === 'miss') {
        const count = Number(value) || 1;
        tone(master, t, .13, 290, 'triangle', .18, .74);
        if (count >= 2) {
          tone(master, t + .06, .26, 108, 'sawtooth', .12, .70);
          playPachinko(ctx, 'sakiyomi', { volume: 58, speed: 125 });
        }
        return;
      }
      if (kind === 'menashi') {
        [4, 2, 0, -4].forEach((n, i) => tone(master, t + i * .085, .20, hz(n), 'triangle', .17, .92));
        playPachinko(ctx, 'miss', { volume: 62, speed: 118 });
        return;
      }
      if (kind === 'role') {
        if (value === 30) {
          setBgmMode('MUTE_CUT', 1600);
          playPachinko(ctx, 'kyuiin', { volume: 78, speed: 102, power: 92 });
          tone(master, t, .44, 78, 'sine', .36, .42);
          [7, 12, 16, 19, 24].forEach((n, i) => tone(master, t + i * .058, .34, hz(n + 12), 'triangle', .20));
        } else if (value >= 22) {
          setBgmMode('DUCK', 1300);
          playPachinko(ctx, 'seven', { volume: 70, speed: 112, pitch: (value - 22) });
          tone(master, t, .30, 94, 'sine', .30, .50);
          [4, 7, 12, 16].forEach((n, i) => tone(master, t + i * .055, .25, hz(n + 12), 'triangle', .18));
        } else if (value === 15) {
          playPachinko(ctx, 'chance', { volume: 66, speed: 118 });
          [4, 7, 11, 14].forEach((n, i) => tone(master, t + i * .055, .22, hz(n + 12), 'sine', .17));
        } else if (value < 0) {
          setBgmMode('MUTE_CUT', 1100);
          playPachinko(ctx, 'miss', { volume: 70, speed: 100, pitch: -3 });
          tone(master, t, .46, 72, 'sawtooth', .24, .44);
          noiseBurst(master, t, .28, 420, .8, .26);
          [3, 0, -4].forEach((n, i) => tone(master, t + i * .09, .26, hz(n), 'sawtooth', .14));
        } else {
          playPachinko(ctx, 'nyusho', { volume: 54, pitch: value - 3 });
          const base = 2 + Math.max(1, Math.min(6, value)) * 2;
          tone(master, t, .15, hz(base + 12), 'triangle', .16);
          tone(master, t + .055, .19, hz(base + 16), 'sine', .17);
          if (value === 6) playPachinko(ctx, 'pokyuun', { volume: 58, speed: 122 });
        }
        return;
      }
      if (kind === 'debt') {
        const lvl = Math.max(1, Math.min(7, Number(value) || 1));
        try { navigator.vibrate?.(lvl >= 5 ? [160, 50, 220, 50, 320] : [120, 40, 180]); } catch {}
        playPachinko(ctx, 'miss', { volume: Math.min(82, 62 + lvl * 3), speed: Math.max(76, 108 - lvl * 4), pitch: -Math.min(6, lvl) });
        // Heavy comic gong + low sub-drop
        tone(master, t, .55 + lvl * .06, Math.max(42, 76 - lvl * 4), 'sawtooth', .26, .38);
        tone(master, t, .48 + lvl * .05, Math.max(36, 58 - lvl * 3), 'sine', .34, .45);
        noiseBurst(master, t, .32 + lvl * .03, 380, .9, .28);
        // Descending doom brass scaled by debt tier (D1-D7)
        const steps = lvl >= 5 ? [6, 3, 0, -3, -6, -12] : lvl >= 3 ? [5, 2, -1, -5, -9] : [4, 1, -2, -6];
        steps.forEach((n, i) => tone(master, t + .06 + i * .10, .28, hz(n), 'sawtooth', .15 + lvl * .01, .90));
        if (lvl >= 5) {
          // Stamp slam + thunder crack for 1M+ DEBT HELL
          noiseBurst(master, t + .38, .36, 1200, .7, .30);
          tone(master, t + .40, .62, 40, 'triangle', .32, .52);
        }
        return;
      }
      if (kind === 'round') {
        const mult = meta.multiplier ?? 1;
        const streak = meta.streak ?? 0;
        if (value > 0) {
          const notes = mult >= 5 ? [0, 4, 7, 12, 16, 19] : mult >= 2 || streak >= 3 ? [4, 7, 12, 16] : [4, 7, 12];
          notes.forEach((n, i) => tone(master, t + i * .07, .24, hz(n + 12), 'triangle', .19));
          [19, 24, 28].forEach((n, i) => tone(master, t + .04 + i * .042, .14, hz(n + 12), 'sine', .11));
          if (mult >= 3 || streak >= 5) playPachinko(ctx, 'hatsurei', { volume: 68, speed: 120 });
          else if (mult >= 2 || streak >= 2) playPachinko(ctx, 'continue', { volume: 62, speed: 125 });
          else playPachinko(ctx, 'chance', { volume: 56, speed: 130 });
        } else if (value < 0) {
          const notes = mult >= 2 ? [7, 3, 0, -5] : [5, 2, -2];
          notes.forEach((n, i) => tone(master, t + i * .095, .22, hz(n), 'sawtooth', .15, .94));
          playPachinko(ctx, 'miss', { volume: 58, speed: 120 });
        } else {
          noiseBurst(master, t, .10, 3400, 4.5, .20);
          tone(master, t, .20, 980, 'triangle', .16, 1.03);
          tone(master, t + .03, .18, 1015, 'triangle', .15, .97);
        }
      }
    });
  }

  async function finale(index, meta = {}) {
    stop();
    setBgmMode('MUTE_CUT');
    const ticket = generation;
    const ok = await activate();
    if (!ok || ticket !== generation || muted || !context) return;
    if (meta.bankrupt) {
      playPachinko(context, 'rainbow', { volume: 74, speed: 100, power: 92 });
    } else if (meta.debtLevel && meta.debtLevel > 0) {
      const lvl = Math.min(7, meta.debtLevel);
      playPachinko(context, 'miss', { volume: Math.min(80, 62 + lvl * 2), speed: Math.max(78, 102 - lvl * 3), pitch: -Math.min(6, lvl) });
    } else if (meta.bust) {
      playPachinko(context, 'miss', { volume: 60, speed: 92, pitch: -2 });
    }
    const effectiveIndex = meta.bankrupt ? 121 : (meta.bust || (meta.debtLevel && meta.debtLevel > 0)) ? -1 : index;
    const { events, brilliance } = fanfareScore(effectiveIndex);
    const t = context.currentTime + .045;
    const partials = Float32Array.from([0, 1, .045 + .26 * brilliance, .09 + .18 * brilliance, .02 + .13 * brilliance, .01 + .08 * brilliance, .04 * brilliance]);
    const brass = context.createPeriodicWave(new Float32Array(partials.length), partials);
    fanfareBus = context.createGain();
    fanfareBus.connect(master);
    for (const item of events) {
      const [wave, level] = voiceSettings[item.voice];
      tone(fanfareBus, t + item.at, item.length, hz(item.note), wave, level, item.voice === 'drum' ? .43 : 1, item.voice === 'lead' ? brass : null);
    }
  }

  return {
    activate, toggle, stop, impact, ui, effect, setBgmMode, loadBgmFile, startPressure, stopPressure, finale,
    get muted() { return muted; }
  };
}
