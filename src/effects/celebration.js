export function advanceStreak(previous, outcome) {
  return outcome > 0 ? previous + 1 : 0;
}

export function celebrationFor(streak, multiplier = 1) {
  if (streak < 1 && multiplier <= 1) return null;
  const eff = Math.max(streak, multiplier >= 5 ? 6 : multiplier >= 3 ? 4 : multiplier >= 2 ? 2 : 1);
  return {
    count: Math.min(220, 80 + 22 * eff + (multiplier > 1 ? 26 * multiplier : 0)),
    duration: Math.min(3.8, 1.95 + .26 * eff),
    stars: true,
    streamers: true,
    gold: eff >= 3 || multiplier >= 2,
    fireworks: true
  };
}

export function litDice(faces, hand) {
  if (!faces || !hand || hand.value === 0) return [];
  if (hand.value < 0 || hand.value >= 15) return [0, 1, 2];
  return faces.map((val, i) => faces.filter(v => v === val).length === 2 ? i : -1).filter(i => i >= 0);
}

// 126 distinct role presentations (42 x 3) — each maps to a unique visual style combination
export const ROLE_PATTERNS = Object.freeze({
  pinzoro: [
    'gold_tornado', 'rainbow_kyuiin', 'koban_squall', 'gold_screen', 'thunder_god', 'aurora_pillars', 'triple_fireworks', 'kaleidoscope_gold',
    'supernova_burst', 'heavenly_pillars', 'imperial_koban_cannon', 'prism_vortex', 'god_lightning_cross', 'dragon_star_shower', 'comic_jackpot_rings', 'meteor_gold_rain',
    'galaxy_sunburst', 'royal_bill_cyclone', 'diamond_halo_blast', 'rainbow_shockwaves', 'cosmic_firework_web', 'golden_slash_x', 'legend_spotlight_sweep', 'phoenix_feather_burst'
  ],
  zorome: [
    'flame_rings', 'gold_swipe', 'sakura_gold', 'tristar_beams', 'taiko_ripple', 'gold_spotlights', 'blade_slash', 'lucky_aura',
    'triple_shock_rings', 'twin_cannon_stars', 'diagonal_blade_storm', 'vortex_flame_spin', 'rising_pillar_trio', 'comic_lightning_zap', 'diamond_prism_pop', 'fountain_gold_sparks',
    'cross_searchlight', 'halftone_nova', 'crimson_meteor_sweep', 'star_spiral_burst', 'shutter_flash_rays', 'neon_ring_cascade', 'koban_side_blast', 'golden_v_slash'
  ],
  shigoro: [
    'rising_dragon', 'step_pillars', 'hyoshigi_flash', 'ribbon_slash', 'speed_lines', 'sunrise_burst',
    'ascending_456_rings', 'diagonal_comic_cut', 'twin_spotlight_x', 'fountain_confetti', 'halftone_wave', 'side_star_barrage',
    'diamond_spin_flash', 'sunrise_firework', 'vortex_cyan_gold', 'lightning_step_up', 'koban_diagonal_sweep', 'triple_ribbon_pop'
  ],
  normal: [
    'platinum_spot', 'star_pop', 'calm_ripple', 'brush_circle', 'cross_sparkle', 'six_aura',
    'comic_burst_cyan', 'diagonal_pop_lines', 'ring_wave_double', 'side_spark_burst', 'diamond_flash_sm', 'fountain_stars_sm',
    'spotlight_twin_sm', 'halftone_ring_pop', 'vortex_quick_spin', 'cross_beam_sm', 'meteor_streak_sm', 'ribbon_wave_sm'
  ],
  hifumi: [
    'purple_crack', 'horror_lines', 'freeze_shatter', 'grandma_shadow', 'tilt_mono', 'sweat_vortex',
    'crimson_spider_crack', 'purple_lightning_strike', 'dark_vortex_pull', 'shatter_glass_rain', 'hazard_slash_x', 'doom_shock_rings',
    'abyss_pillar_drop', 'crimson_halftone_pulse', 'shadow_spotlight', 'venom_spiral', 'broken_diamond_fall', 'thunder_curse_web'
  ],
  menashi: [
    'sepia_drop', 'autumn_leaves', 'bowl_shadow', 'vertical_drop',
    'fading_rings', 'grey_diagonal_rain', 'dust_vortex_slow', 'empty_frame_crack',
    'dim_spotlight_fade', 'mono_halftone_sink', 'quiet_shard_fall', 'sepia_cross_wipe'
  ],
  invalid: [
    'comic_bounce', 'rewind_ring', 'rim_warning', 'wobble_banner',
    'yellow_hazard_slash', 'bounce_rings_double', 'spiral_rewind_fx', 'zigzag_warning_zap',
    'side_caution_sparks', 'comic_diamond_alert', 'spotlight_retry', 'halftone_bounce_pop'
  ]
});

// 30 distinct win presentations (10 x 3)
export const WIN_PATTERNS = Object.freeze([
  'koban_fountain', 'red_white_shower', 'otoshidama_rain', 'kusudama_pop', 'bill_hurricane',
  'fireworks_show', 'ribbon_cannon', 'star_wave', 'sunburst_halo', 'grand_jackpot',
  'twin_koban_cannons', 'golden_pillar_rush', 'victory_v_slash', 'rainbow_firework_finale', 'diamond_star_vortex',
  'otoshidama_tornado', 'comic_lightning_win', 'bill_fountain_volcano', 'spotlight_victory_x', 'halftone_gold_burst',
  'meteor_koban_shower', 'shockwave_gold_triple', 'bag_rain_festival', 'prism_sunburst_spin', 'star_cannon_cross',
  'celebration_aurora', 'gold_ribbon_spiral', 'double_kusudama_blast', 'super_bill_blizzard', 'legend_crown_burst'
]);

// 21 distinct debt crash presentations (7 debt tiers D1-D7 x 3 variations each)
export const DEBT_PATTERNS = Object.freeze({
  d1: ['debt_slip_stamp', 'minor_crack_rain', 'red_alert_slash'],
  d2: ['serious_hanko_slam', 'crimson_shock_rings', 'debt_slip_storm'],
  d3: ['chain_cross_drop', 'crimson_lightning_crack', 'vortex_debt_drain'],
  d4: ['heavy_shackle_slam', 'blood_pillar_collapse', 'shatter_bill_abyss'],
  d5: ['hell_purple_thunder', 'million_debt_vortex', 'demon_stamp_crater'],
  d6: ['cataclysm_crack_web', 'void_chain_hurricane', 'inferno_pillar_hell'],
  d7: ['galaxy_debt_collapse', 'abyss_supernova_doom', 'eternal_shackle_storm']
});

const BG_STYLES = ['sunburst', 'halftone_pulse', 'diagonal_slash', 'lightning_web', 'aurora_pillars', 'vortex_spiral', 'spotlight_cross', 'shatter_grid'];
const CENTER_STYLES = ['double_starburst', 'shock_rings', 'cross_beam', 'diamond_frame', 'fireworks_triple', 'thunder_strike', 'v_emblem', 'stamp_seal'];
const EMITTER_STYLES = ['explode_360', 'fountain_up', 'rain_down', 'side_cannons', 'tornado_swirl', 'diagonal_sweep'];

function hashName(name) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function visualSpecForPattern(name, kind = 'role') {
  const h = hashName(String(name || 'default'));
  const bg = BG_STYLES[h % BG_STYLES.length];
  const center = kind === 'debt'
    ? ['crack_spider', 'stamp_seal', 'chain_cross', 'thunder_strike', 'shock_rings'][h % 5]
    : kind === 'win'
    ? ['fireworks_triple', 'double_starburst', 'v_emblem', 'shock_rings', 'diamond_frame', 'cross_beam'][(h >>> 3) % 6]
    : CENTER_STYLES[(h >>> 3) % CENTER_STYLES.length];
  const emitter = EMITTER_STYLES[(h >>> 6) % EMITTER_STYLES.length];
  const spinDir = (h & 1) ? 1 : -1;
  return { name, bg, center, emitter, spinDir };
}

const recentFx = new Map();
function pickNonRepeating(key, list) {
  const used = recentFx.get(key) ?? [];
  const cap = Math.min(8, Math.max(1, list.length - 1));
  const pool = list.filter(item => !used.includes(item));
  const src = pool.length ? pool : list;
  const chosen = src[Math.floor(Math.random() * src.length)];
  used.push(chosen);
  if (used.length > cap) used.shift();
  recentFx.set(key, used);
  return chosen;
}

const COMIC_ZOROME = {
  22: ['#00c896', '#ffee00', '#ffffff', '#0a0a0a'],
  23: ['#ff2244', '#ffee00', '#ffffff', '#0a0a0a'],
  24: ['#00ccff', '#ffee00', '#ffffff', '#0a0a0a'],
  25: ['#6c1dff', '#ffee00', '#ffffff', '#0a0a0a'],
  26: ['#ff6d00', '#ff2244', '#ffee00', '#ffffff']
};

export function createCelebration(canvas, pageEl = null, flashEl = null) {
  const ctx = canvas?.getContext?.('2d');
  let frame = 0;

  function clearClasses() {
    if (pageEl) pageEl.classList.remove('fx-shake', 'fx-shake-heavy', 'fx-tilt', 'fx-sepia');
    if (flashEl) {
      flashEl.classList.remove('flash-gold', 'flash-rainbow', 'flash-red', 'flash-purple', 'flash-comic');
      flashEl.hidden = true;
    }
  }

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearClasses();
    if (canvas) {
      canvas.hidden = true;
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function reducedMotion() {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  function setupCanvas() {
    if (!ctx || !canvas) return null;
    canvas.hidden = false;
    const w = window.innerWidth || canvas.clientWidth || 800;
    const h = window.innerHeight || canvas.clientHeight || 600;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { w, h };
  }

  function shakeScreen(heavy = false) {
    if (!pageEl || reducedMotion()) return;
    const cls = heavy ? 'fx-shake-heavy' : 'fx-shake';
    pageEl.classList.remove('fx-shake', 'fx-shake-heavy');
    void pageEl.offsetWidth;
    pageEl.classList.add(cls);
    setTimeout(() => pageEl.classList.remove(cls), heavy ? 640 : 380);
  }

  function triggerFlash(kind = 'flash-gold', ms = 580) {
    if (!flashEl || reducedMotion()) return;
    flashEl.hidden = false;
    flashEl.classList.remove('flash-gold', 'flash-rainbow', 'flash-red', 'flash-purple', 'flash-comic');
    void flashEl.offsetWidth;
    flashEl.classList.add(kind);
    setTimeout(() => {
      flashEl.classList.remove(kind);
      flashEl.hidden = true;
    }, ms);
  }

  // --- Comic Primitive Drawing Helpers ---
  function drawComicStarburst(cx, cy, outerR, innerR, spikes, fill, rot = 0, alpha = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0a0a0a';
    ctx.stroke();
    ctx.restore();
  }

  function drawStar(c, r, fill) {
    c.beginPath();
    for (let n = 0; n < 10; n++) {
      const a = n * Math.PI / 5;
      const rad = r * (n % 2 ? .46 : 1.32);
      c[n ? 'lineTo' : 'moveTo'](Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = '#0a0a0a';
    c.stroke();
  }

  function drawDiamond(c, r, fill) {
    c.beginPath();
    c.moveTo(0, -r * 1.45);
    c.lineTo(r * 1.05, 0);
    c.lineTo(0, r * 1.45);
    c.lineTo(-r * 1.05, 0);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = 2.2;
    c.strokeStyle = '#0a0a0a';
    c.stroke();
  }

  function drawKoban(c, r) {
    c.beginPath();
    c.ellipse(0, 0, r * 1.15, r * 1.85, 0, 0, Math.PI * 2);
    c.fillStyle = '#ffee00';
    c.fill();
    c.lineWidth = 2.6;
    c.strokeStyle = '#0a0a0a';
    c.stroke();
    c.fillStyle = '#fff9db';
    c.fillRect(-r * .5, -r * .18, r * 1.0, r * .36);
  }

  function drawBill(c, r) {
    const bw = r * 2.9, bh = r * 1.45;
    c.fillStyle = '#fff8e1';
    c.fillRect(-bw / 2, -bh / 2, bw, bh);
    c.strokeStyle = '#0a0a0a';
    c.lineWidth = 2.4;
    c.strokeRect(-bw / 2, -bh / 2, bw, bh);
    c.fillStyle = '#ff2244';
    c.beginPath();
    c.arc(0, 0, bh * .3, 0, Math.PI * 2);
    c.fill();
  }

  function drawBag(c, r) {
    const bw = r * 2.0, bh = r * 2.7;
    c.fillStyle = '#fffdf5';
    c.fillRect(-bw / 2, -bh / 2, bw, bh);
    c.strokeStyle = '#0a0a0a';
    c.lineWidth = 2.4;
    c.strokeRect(-bw / 2, -bh / 2, bw, bh);
    c.fillStyle = '#ff2244';
    c.fillRect(-bw / 2, -bh * .12, bw, bh * .24);
    c.fillRect(-bw * .12, -bh / 2, bw * .24, bh);
  }

  function drawDebtSlip(c, r, hell = false) {
    const bw = r * 2.3, bh = r * 2.9;
    c.fillStyle = hell ? '#240046' : '#fff5f5';
    c.fillRect(-bw / 2, -bh / 2, bw, bh);
    c.strokeStyle = '#0a0a0a';
    c.lineWidth = 2.6;
    c.strokeRect(-bw / 2, -bh / 2, bw, bh);
    c.strokeStyle = hell ? '#ff2a6d' : '#ff2244';
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(0, 0, bw * .30, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = hell ? '#ffee00' : '#ff2244';
    c.fillRect(-bw * .32, -bh * .30, bw * .64, bh * .10);
    c.fillRect(-bw * .32, bh * .20, bw * .64, bh * .10);
  }

  function drawChainLink(c, r, color) {
    c.strokeStyle = '#0a0a0a';
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(0, 0, r * 1.4, r * .75, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 2.4;
    c.stroke();
  }

  // --- Distinct Background Choreography Engines (8 styles) ---
  function drawBackgroundStyle(style, w, h, elapsed, p, palette, spinDir = 1, alphaScale = 1) {
    const a = Math.max(0, (1 - p) * .56 * alphaScale);
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = a;

    if (style === 'sunburst' || style === 'vortex_spiral') {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(elapsed * (style === 'vortex_spiral' ? 2.4 : 1.15) * spinDir);
      const rays = style === 'vortex_spiral' ? 16 : 24;
      const radius = Math.hypot(w, h) * .8;
      for (let r = 0; r < rays; r++) {
        ctx.fillStyle = palette[r % palette.length];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const a0 = (r / rays) * Math.PI * 2;
        ctx.arc(0, 0, radius, a0, a0 + (Math.PI / rays) * .56);
        ctx.closePath();
        ctx.fill();
      }
    } else if (style === 'halftone_pulse') {
      const rings = 5;
      for (let r = 0; r < rings; r++) {
        const rad = ((p * 1.2 + r / rings) % 1) * Math.hypot(w, h) * .58;
        ctx.strokeStyle = palette[r % palette.length];
        ctx.lineWidth = 10;
        ctx.setLineDash([12, 12]);
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    } else if (style === 'diagonal_slash') {
      const stripes = 14;
      for (let i = 0; i < stripes; i++) {
        const offset = ((i / stripes + elapsed * .6 * spinDir) % 1 + 1) % 1;
        const x = offset * (w + h) - h * .5;
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 26, 0);
        ctx.lineTo(x - h * .45 + 26, h);
        ctx.lineTo(x - h * .45, h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (style === 'aurora_pillars') {
      const cols = 9;
      for (let i = 0; i < cols; i++) {
        const x = (i + .5) * (w / cols);
        const bw = (w / cols) * .52;
        const rise = Math.min(1, p * 3.2) * h;
        ctx.fillStyle = palette[i % palette.length];
        ctx.fillRect(x - bw / 2, h - rise, bw, rise);
      }
    } else if (style === 'spotlight_cross') {
      const sweep = Math.sin(elapsed * 4.5) * .35;
      for (const side of [0, 1]) {
        ctx.save();
        ctx.translate(side ? w : 0, h);
        ctx.rotate((side ? -1 : 1) * (.55 + sweep));
        ctx.fillStyle = palette[side % palette.length];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-w * .24, -h * 1.4);
        ctx.lineTo(w * .24, -h * 1.4);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (style === 'lightning_web') {
      for (let b = 0; b < 6; b++) {
        ctx.beginPath();
        let x = (b / 5) * w, y = 0;
        ctx.moveTo(x, y);
        for (let seg = 1; seg <= 6; seg++) {
          x += Math.sin(b * 3 + seg * 2 + elapsed * 14) * 34;
          y = (seg / 6) * h;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 8; ctx.stroke();
        ctx.strokeStyle = palette[b % palette.length]; ctx.lineWidth = 3.5; ctx.stroke();
      }
    } else if (style === 'shatter_grid') {
      const cells = 6;
      for (let i = 0; i < cells; i++) {
        const ang = (i / cells) * Math.PI * 2 + p * .4 * spinDir;
        const dist = Math.min(w, h) * (.18 + p * .45);
        ctx.save();
        ctx.translate(w / 2 + Math.cos(ang) * dist, h / 2 + Math.sin(ang) * dist);
        ctx.rotate(ang + elapsed * 2);
        ctx.fillStyle = palette[i % palette.length];
        ctx.beginPath();
        ctx.moveTo(0, -34); ctx.lineTo(28, 22); ctx.lineTo(-26, 18); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // --- Distinct Centerpiece Effects (10 styles) ---
  function drawFirework(cx, cy, progress, maxR, color) {
    if (progress <= 0 || progress >= 1) return;
    const sparks = 20;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress);
    for (let i = 0; i < sparks; i++) {
      const a = (i / sparks) * Math.PI * 2;
      const dist = maxR * Math.pow(progress, .6);
      const tail = maxR * Math.max(0, Math.pow(progress, .6) - .26);
      const x1 = cx + Math.cos(a) * tail;
      const y1 = cy + Math.sin(a) * tail + progress * progress * 24;
      const x2 = cx + Math.cos(a) * dist;
      const y2 = cy + Math.sin(a) * dist + progress * progress * 24;
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = Math.max(3, (1 - progress) * 8);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = i % 2 === 0 ? color : '#ffee00';
      ctx.lineWidth = Math.max(1.5, (1 - progress) * 4.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCracks(w, h, alpha, accent = '#e5dbff') {
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const branches = [
      [[.5, .5], [.36, .34], [.22, .18], [.05, .04]],
      [[.5, .5], [.65, .36], [.82, .22], [.96, .06]],
      [[.5, .5], [.38, .66], [.18, .82], [.04, .96]],
      [[.5, .5], [.66, .64], [.84, .82], [.96, .95]]
    ];
    for (const [col, lw] of [['#0a0a0a', 7], [accent, 3]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      for (const pts of branches) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * w, y * h));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCenterStyle(style, w, h, elapsed, p, palette, scaleMult = 1) {
    const cx = w / 2, cy = h / 2;
    const minD = Math.min(w, h);
    const fade = Math.min(1, (1 - p) * 2.5);
    if (fade <= 0) return;

    if (style === 'double_starburst') {
      const sc = Math.min(1, p * 4.8) * (1 + Math.sin(elapsed * 9) * .05);
      const r = minD * .46 * scaleMult * sc;
      drawComicStarburst(cx, cy, r, r * .60, 18, palette[0], elapsed * .45, fade);
      drawComicStarburst(cx, cy, r * .72, r * .42, 14, palette[1] || '#ffffff', -elapsed * .35, fade * .9);
    } else if (style === 'shock_rings') {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const rp = Math.max(0, p * 1.4 - i * .18);
        if (rp >= 1) continue;
        const rad = minD * .65 * scaleMult * rp;
        ctx.globalAlpha = (1 - rp) * .92;
        ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 14 * (1 - rp * .5);
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = palette[i % palette.length]; ctx.lineWidth = 7 * (1 - rp * .5);
        ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'cross_beam') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = fade * .88;
      const bw = 42 * scaleMult * Math.min(1, p * 5);
      for (const ang of [Math.PI / 4, -Math.PI / 4]) {
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = palette[0];
        ctx.fillRect(-w, -bw / 2, w * 2, bw);
        ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 5;
        ctx.strokeRect(-w, -bw / 2, w * 2, bw);
        ctx.restore();
      }
      ctx.restore();
    } else if (style === 'diamond_frame') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsed * 1.1);
      ctx.globalAlpha = fade;
      const sz = minD * .42 * scaleMult * Math.min(1, p * 4.2);
      drawDiamond(ctx, sz, palette[0]);
      ctx.rotate(-elapsed * 2.2);
      drawDiamond(ctx, sz * .66, palette[1] || '#ffffff');
      ctx.restore();
    } else if (style === 'fireworks_triple') {
      drawFirework(w * .24, h * .30, p * 1.35, minD * .38 * scaleMult, palette[0]);
      drawFirework(w * .76, h * .28, (p - .16) * 1.4, minD * .40 * scaleMult, palette[1] || '#ff2244');
      drawFirework(w * .50, h * .22, (p - .30) * 1.45, minD * .44 * scaleMult, palette[2] || '#00ccff');
    } else if (style === 'thunder_strike') {
      ctx.save();
      ctx.globalAlpha = fade;
      for (const bx of [w * .32, w * .5, w * .68]) {
        ctx.beginPath();
        let x = bx, y = 0;
        ctx.moveTo(x, y);
        for (let s = 1; s <= 7; s++) {
          x += (s % 2 ? 1 : -1) * 26;
          y = (s / 7) * h;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 11; ctx.stroke();
        ctx.strokeStyle = '#ffee00'; ctx.lineWidth = 5; ctx.stroke();
      }
      ctx.restore();
    } else if (style === 'v_emblem') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = fade;
      const sc = Math.min(1, p * 4.5) * scaleMult;
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.moveTo(-minD * .30, -minD * .26);
      ctx.lineTo(-minD * .12, -minD * .26);
      ctx.lineTo(0, minD * .08);
      ctx.lineTo(minD * .12, -minD * .26);
      ctx.lineTo(minD * .30, -minD * .26);
      ctx.lineTo(0, minD * .32);
      ctx.closePath();
      ctx.fillStyle = '#ffee00'; ctx.fill();
      ctx.lineWidth = 7; ctx.strokeStyle = '#0a0a0a'; ctx.stroke();
      ctx.restore();
    } else if (style === 'stamp_seal') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = fade;
      const sc = p < .18 ? 2.2 - (p / .18) * 1.2 : 1;
      ctx.scale(sc, sc);
      const rad = minD * .34 * scaleMult;
      ctx.strokeStyle = '#0a0a0a'; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = palette[0]; ctx.lineWidth = 8;
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, rad * .82, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    } else if (style === 'chain_cross') {
      ctx.save();
      ctx.globalAlpha = fade;
      for (const dir of [1, -1]) {
        for (let i = 0; i < 12; i++) {
          const t = i / 11;
          const x = dir > 0 ? t * w : (1 - t) * w;
          const y = t * h;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(dir > 0 ? .9 : -.9);
          drawChainLink(ctx, 18, palette[0]);
          ctx.restore();
        }
      }
      ctx.restore();
    } else if (style === 'crack_spider') {
      drawCracks(w, h, fade, palette[0]);
    }
  }

  // --- Particle Spawner Supporting 6 Distinct Trajectories ---
  function spawnParticles(count, w, h, emitter, shapes, palette, sizeBase = 9) {
    return Array.from({ length: count }, (_, i) => {
      let x = w * .5, y = h * .5, vx = 0, vy = 0;
      if (emitter === 'explode_360') {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - .5) * .35;
        const spd = .38 + Math.random() * .60;
        vx = Math.cos(ang) * spd * w;
        vy = Math.sin(ang) * spd * h - h * .14;
      } else if (emitter === 'fountain_up') {
        x = w * (.32 + Math.random() * .36);
        y = h * .96;
        vx = (Math.random() - .5) * .65 * w;
        vy = -(.72 + Math.random() * .55) * h;
      } else if (emitter === 'rain_down') {
        x = w * (.04 + Math.random() * .92);
        y = -24 - Math.random() * h * .45;
        vx = (Math.random() - .5) * .18 * w;
        vy = (.42 + Math.random() * .56) * h;
      } else if (emitter === 'side_cannons') {
        const left = i % 2 === 0;
        x = left ? -10 : w + 10;
        y = h * (.25 + Math.random() * .55);
        vx = (left ? 1 : -1) * (.55 + Math.random() * .55) * w;
        vy = -(.22 + Math.random() * .35) * h;
      } else if (emitter === 'tornado_swirl') {
        x = w * .5; y = h * .5;
        vx = (i / count) * Math.PI * 2; // store angle
        vy = .15 + (i % 7) * .08;      // store radius factor
      } else {
        // diagonal_sweep
        x = -30 + Math.random() * w * .7;
        y = -30 - Math.random() * h * .3;
        vx = (.55 + Math.random() * .45) * w;
        vy = (.55 + Math.random() * .45) * h;
      }
      return {
        x, y, vx, vy,
        delay: Math.random() * .20,
        size: sizeBase + Math.random() * 9,
        spin: (Math.random() - .5) * 14,
        shape: shapes[i % shapes.length],
        color: palette[i % palette.length]
      };
    });
  }

  function renderParticles(particles, emitter, w, h, elapsed, duration, gravity = .34, hell = false) {
    const p = elapsed / duration;
    for (const pt of particles) {
      const age = elapsed - pt.delay;
      if (age < 0) continue;
      const t = age / Math.max(.2, duration - pt.delay);
      ctx.save();
      let px, py;
      if (emitter === 'tornado_swirl') {
        const ang = pt.vx + age * 4.5;
        const rad = Math.min(w, h) * (pt.vy + t * .42);
        px = w * .5 + Math.cos(ang) * rad;
        py = h * .5 + Math.sin(ang) * rad;
      } else {
        px = pt.x + pt.vx * t * .95;
        py = pt.y + pt.vy * t * .95 + gravity * h * t * t;
      }
      ctx.translate(px, py);
      ctx.rotate(pt.spin * age);
      ctx.globalAlpha = Math.min(1, (1 - p) * 2.5);
      if (pt.shape === 'koban') drawKoban(ctx, pt.size * 1.1);
      else if (pt.shape === 'bill') drawBill(ctx, pt.size);
      else if (pt.shape === 'bag') drawBag(ctx, pt.size);
      else if (pt.shape === 'slip') drawDebtSlip(ctx, pt.size, hell);
      else if (pt.shape === 'chain') drawChainLink(ctx, pt.size, pt.color);
      else if (pt.shape === 'diamond') drawDiamond(ctx, pt.size, pt.color);
      else if (pt.shape === 'star') drawStar(ctx, pt.size, pt.color);
      else {
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size, -pt.size * .42, pt.size * 2.1, pt.size * .92);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#0a0a0a';
        ctx.strokeRect(-pt.size, -pt.size * .42, pt.size * 2.1, pt.size * .92);
      }
      ctx.restore();
    }
  }

  function pulseRing(color = '#ffee00', heavy = false) {
    if (reducedMotion()) return;
    const dims = setupCanvas();
    if (!dims) return;
    const { w, h } = dims;
    if (heavy) { triggerFlash('flash-red', 420); shakeScreen(true); }
    const start = performance.now();
    const dur = heavy ? 680 : 400;
    function draw(now) {
      const p = (now - start) / dur;
      ctx.clearRect(0, 0, w, h);
      if (p >= 1) { clear(); return; }
      drawComicStarburst(w / 2, h / 2, p * Math.min(w, h) * .62, p * Math.min(w, h) * .34, 14, color, p * .8, 1 - p);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function playRole(hand, { invalid = false } = {}) {
    clear();
    let cat = 'normal';
    if (invalid) cat = 'invalid';
    else if (!hand || hand.value === 0) cat = 'menashi';
    else if (hand.value === 30) cat = 'pinzoro';
    else if (hand.value >= 22) cat = 'zorome';
    else if (hand.value === 15) cat = 'shigoro';
    else if (hand.value < 0) cat = 'hifumi';

    const pattern = pickNonRepeating('role_' + cat, ROLE_PATTERNS[cat]);
    if (reducedMotion()) return pattern;
    const dims = setupCanvas();
    if (!dims) return pattern;
    const { w, h } = dims;
    const spec = visualSpecForPattern(pattern, 'role');

    if (cat === 'pinzoro') { triggerFlash('flash-rainbow', 920); shakeScreen(true); }
    else if (cat === 'zorome') { triggerFlash('flash-gold', 620); shakeScreen(true); }
    else if (cat === 'shigoro') { triggerFlash('flash-comic', 480); shakeScreen(false); }
    else if (cat === 'normal') { triggerFlash('flash-gold', 260); }
    else if (cat === 'hifumi') { triggerFlash('flash-purple', 680); shakeScreen(true); if (pageEl) { pageEl.classList.add('fx-tilt'); setTimeout(() => pageEl.classList.remove('fx-tilt'), 950); } }
    else if (cat === 'menashi') { if (pageEl) { pageEl.classList.add('fx-sepia'); setTimeout(() => pageEl.classList.remove('fx-sepia'), 820); } shakeScreen(false); }

    const duration = cat === 'pinzoro' ? 2.45 : cat === 'zorome' ? 1.75 : cat === 'shigoro' ? 1.35 : cat === 'hifumi' ? 1.45 : 0.90;
    const palette = cat === 'pinzoro' ? ['#ffee00', '#ff2244', '#00ccff', '#00e676', '#ffffff', '#ff9f1c']
      : cat === 'zorome' ? (COMIC_ZOROME[hand.value] ?? ['#ffee00', '#ff2244', '#00ccff'])
      : cat === 'shigoro' ? ['#ffee00', '#ff2244', '#00ccff', '#ffffff']
      : cat === 'hifumi' ? ['#6c1dff', '#ff2244', '#240046', '#ff2a6d']
      : cat === 'menashi' ? ['#8d7b68', '#a4907c', '#495057']
      : ['#ffee00', '#00ccff', '#ff2244', '#ffffff'];

    const shapes = cat === 'pinzoro' ? ['koban', 'bill', 'star', 'diamond']
      : cat === 'zorome' || cat === 'shigoro' ? ['star', 'diamond', 'koban', 'rect']
      : cat === 'hifumi' ? ['diamond', 'rect', 'chain']
      : ['star', 'diamond', 'rect'];
    const count = cat === 'pinzoro' ? 185 : cat === 'zorome' ? 125 : cat === 'shigoro' ? 95 : cat === 'hifumi' ? 85 : 58;
    const particles = spawnParticles(count, w, h, spec.emitter, shapes, palette, cat === 'pinzoro' ? 11 : 8);
    const scaleMult = cat === 'pinzoro' ? 1.28 : cat === 'zorome' ? 1.12 : cat === 'shigoro' ? 1.02 : .85;

    const start = performance.now();
    function draw(now) {
      const elapsed = (now - start) / 1000;
      const p = elapsed / duration;
      ctx.clearRect(0, 0, w, h);
      if (p >= 1) { clear(); return; }

      drawBackgroundStyle(spec.bg, w, h, elapsed, p, palette, spec.spinDir, cat === 'pinzoro' ? 1.25 : 1);
      drawCenterStyle(cat === 'hifumi' ? 'crack_spider' : spec.center, w, h, elapsed, p, palette, scaleMult);
      if (cat === 'pinzoro') drawFirework(w * .5, h * .24, p * 1.35, Math.min(w, h) * .45, '#ffee00');
      renderParticles(particles, spec.emitter, w, h, elapsed, duration, cat === 'hifumi' || cat === 'menashi' ? .46 : .28);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return pattern;
  }

  function playRound(outcome, { streak = 0, multiplier = 1, rateTier = 'low' } = {}) {
    clear();
    if (outcome > 0) {
      const pattern = pickNonRepeating('win_fx', WIN_PATTERNS);
      if (reducedMotion()) return pattern;
      const dims = setupCanvas();
      if (!dims) return pattern;
      const { w, h } = dims;
      const spec = celebrationFor(Math.max(1, streak), multiplier);
      const vis = visualSpecForPattern(pattern, 'win');
      triggerFlash(multiplier >= 5 || streak >= 5 ? 'flash-rainbow' : 'flash-gold', multiplier >= 3 ? 820 : 540);
      shakeScreen(multiplier >= 2 || streak >= 3);

      const palette = ['#ffee00', '#ff2244', '#00ccff', '#00e676', '#ffffff'];
      const shapes = (rateTier === 'high' || rateTier === 'vip' || rateTier === 'allin' || multiplier >= 3)
        ? ['koban', 'bill', 'bag', 'star', 'diamond']
        : ['koban', 'bag', 'star', 'rect'];
      const particles = spawnParticles(spec.count, w, h, vis.emitter, shapes, palette, 9);

      const start = performance.now();
      function draw(now) {
        const elapsed = (now - start) / 1000;
        const p = elapsed / spec.duration;
        ctx.clearRect(0, 0, w, h);
        if (p >= 1) { clear(); return; }

        drawBackgroundStyle(vis.bg, w, h, elapsed, p, palette, vis.spinDir, 1.05);
        drawCenterStyle(vis.center, w, h, elapsed, p, palette, multiplier >= 3 ? 1.2 : 1.0);
        renderParticles(particles, vis.emitter, w, h, elapsed, spec.duration, .36);
        frame = requestAnimationFrame(draw);
      }
      frame = requestAnimationFrame(draw);
      return pattern;
    }

    if (reducedMotion()) return outcome < 0 ? 'loss_drain' : 'draw_cross';
    const dims = setupCanvas();
    if (!dims) return outcome < 0 ? 'loss_drain' : 'draw_cross';
    const { w, h } = dims;

    if (outcome < 0) {
      triggerFlash('flash-red', 600);
      shakeScreen(true);
      const start = performance.now();
      function drawLoss(now) {
        const p = (now - start) / 1050;
        ctx.clearRect(0, 0, w, h);
        if (p >= 1) { clear(); return; }
        drawBackgroundStyle('sunburst', w, h, p, p, ['#0a0a0a', '#9b111e'], -1, .85);
        drawCracks(w, h, Math.max(0, (1 - p) * .68), '#ff99aa');
        frame = requestAnimationFrame(drawLoss);
      }
      frame = requestAnimationFrame(drawLoss);
      return 'loss_drain';
    }

    triggerFlash('flash-comic', 360);
    shakeScreen(false);
    const start = performance.now();
    function drawTie(now) {
      const p = (now - start) / 760;
      ctx.clearRect(0, 0, w, h);
      if (p >= 1) { clear(); return; }
      drawComicStarburst(w / 2, h / 2, Math.min(w, h) * .45 * (1 - p * .3), Math.min(w, h) * .24, 12, '#00ccff', p * 2, 1 - p);
      frame = requestAnimationFrame(drawTie);
    }
    frame = requestAnimationFrame(drawTie);
    return 'draw_cross';
  }

  function burst(streak, multiplier = 1) {
    return playRound(1, { streak, multiplier });
  }

  function playKobanHerd() {
    clear();
    if (reducedMotion()) return;
    const dims = setupCanvas();
    if (!dims) return;
    const { w, h } = dims;
    const coins = Array.from({ length: 48 }, (_, i) => ({
      x: -60 - (i % 12) * 55 - Math.random() * 40,
      y: h * (.12 + Math.random() * .76),
      vx: w * (1.25 + Math.random() * .55),
      size: 13 + Math.random() * 10,
      spin: (Math.random() - .5) * 14
    }));
    const start = performance.now();
    function draw(now) {
      const elapsed = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      if (elapsed >= 1.15) { clear(); return; }
      for (const c of coins) {
        ctx.save();
        ctx.translate(c.x + c.vx * elapsed, c.y + Math.sin(elapsed * 12 + c.size) * 12);
        ctx.rotate(c.spin * elapsed);
        drawKoban(ctx, c.size);
        ctx.restore();
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function playAirStreaks() {
    clear();
    if (reducedMotion()) return;
    const dims = setupCanvas();
    if (!dims) return;
    const { w, h } = dims;
    const lines = Array.from({ length: 28 }, (_, i) => ({
      y: (i / 28) * h + Math.random() * 20,
      speed: w * (1.8 + Math.random() * 1.1),
      len: 120 + Math.random() * 220
    }));
    const start = performance.now();
    function draw(now) {
      const elapsed = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      if (elapsed >= .95) { clear(); return; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - elapsed / .95);
      ctx.strokeStyle = '#90e0ef';
      ctx.lineWidth = 4;
      for (const l of lines) {
        const x = (elapsed * l.speed) % (w + l.len) - l.len;
        ctx.beginPath();
        ctx.moveTo(x, l.y);
        ctx.lineTo(x + l.len, l.y);
        ctx.stroke();
      }
      ctx.restore();
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function playDebtCrash(debtLevel = 1) {
    clear();
    const lvl = Math.max(1, Math.min(7, Number(debtLevel) || 1));
    const tierKey = 'd' + lvl;
    const pattern = pickNonRepeating('debt_' + tierKey, DEBT_PATTERNS[tierKey]);
    if (reducedMotion()) return pattern;
    const dims = setupCanvas();
    if (!dims) return pattern;
    const { w, h } = dims;
    const vis = visualSpecForPattern(pattern, 'debt');
    const isHell = lvl >= 5;

    triggerFlash(isHell ? 'flash-purple' : 'flash-red', isHell ? 920 : 680);
    shakeScreen(true);
    if (pageEl) {
      pageEl.classList.add('fx-tilt');
      setTimeout(() => pageEl.classList.remove('fx-tilt'), isHell ? 1250 : 880);
    }

    const duration = 1.45 + lvl * .16;
    const count = Math.min(185, 56 + lvl * 18);
    const palette = isHell
      ? ['#ff2a6d', '#6c1dff', '#ffee00', '#0a0a0a']
      : ['#ff2244', '#9b111e', '#ffee00', '#0a0a0a'];
    const shapes = lvl >= 3 ? ['slip', 'chain', 'diamond', 'rect'] : ['slip', 'star', 'rect'];
    const particles = spawnParticles(count, w, h, vis.emitter, shapes, palette, lvl >= 4 ? 11 : 9);

    const start = performance.now();
    function draw(now) {
      const elapsed = (now - start) / 1000;
      const p = elapsed / duration;
      ctx.clearRect(0, 0, w, h);
      if (p >= 1) { clear(); return; }

      drawBackgroundStyle(vis.bg, w, h, elapsed, p, palette, vis.spinDir, isHell ? 1.2 : .95);
      drawCenterStyle(vis.center, w, h, elapsed, p, palette, .95 + lvl * .06);
      drawCracks(w, h, Math.max(0, (1 - p) * (isHell ? 1.0 : .82)), isHell ? '#ff2a6d' : '#ffee00');
      renderParticles(particles, vis.emitter, w, h, elapsed, duration, .32, isHell);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return pattern;
  }

  return { burst, playRole, playRound, pulseRing, playKobanHerd, playAirStreaks, playDebtCrash, clear };
}
