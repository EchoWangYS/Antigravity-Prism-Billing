// Antigravity-Prism-Billing v1.3.2 — Photorealistic Interactive 4-Season Atmosphere Engine
// 1) Heavy Rain: true flattened glass droplets + dynamically carved evaporating trails + misty cat-paw click print + rain/thunder SFX
// 2) Heavy Snow: brisk irregular snow clumps + DOM-aware 54px bottom snowdrift + click footprint & "咯吱" crunch SFX
// 3) Starry Night: bright golden stars & meteors + click any star to launch a shooting star (respawns after 4.5s) + night SFX
// 4) Spring Sakura: 3D porcelain petals + occasional large foreground petals + click petal to flick away in reverse + breeze/wind-chime SFX
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G || typeof document === 'undefined') return;
  const W = typeof window !== 'undefined' ? window : G;
  const D = document;
  const PREFS_KEY = 'agPrism.atmosphere.v1';
  const CANVAS_ID = 'ag-prism-atmosphere-canvas';
  const MODES = ['off', 'rain', 'snow', 'firefly', 'sakura'];

  if (W.__agPrismAtmosphere?.destroy) {
    try { W.__agPrismAtmosphere.destroy(); } catch {}
  }

  const DEFAULT_PREFS = {
    mode: 'off',
    intensity: 75,
    edgeOnly: true,
    pauseOnBlur: true,
    sound: false,
    volume: 42,
  };

  let prefs = loadPrefs();
  let canvas = null;
  let ctx = null;
  let trailCv = null;
  let trailCtx = null;
  let rafId = 0;
  let lastTs = 0;
  let w = 0, h = 0, dpr = 1;
  let blurred = false;
  let destroyed = false;

  // Rain pools (zero pre-drawn fake lines; real rolling drops carve trails onto trailCv!)
  let rainStreaks = [];
  let rollingDrops = [];
  let staticDrops = [];
  let rainSplats = [];
  let pawPrints = [];

  // Snow pools & DOM-aware bottom snowdrift
  let flakes = [];
  const SNOW_BINS = 128;
  const MAX_SNOW_OPEN = 54;
  let snowH = new Float32Array(SNOW_BINS);
  let snowMax = new Float32Array(SNOW_BINS);
  let lastCeilTs = 0;
  let snowSparkles = [];
  let crunchPuffs = [];

  // Starry night + shooting stars
  let stars = [];
  let meteors = [];
  let meteorSparks = [];
  let nextMeteorTs = 0;

  // Sakura pool + pollen sparks
  let petals = [];
  let petalSparks = [];

  // Web Audio procedural soundscape
  let audioCtx = null;
  let masterGain = null;
  let noiseNode = null;
  let noiseNode2 = null;
  let filterA = null;
  let filterB = null;
  let filterHigh = null;
  let highGain = null;
  let lfoOsc = null;
  let lfoGain = null;
  let sfxTimer = null;
  let activeAudioMode = '';

  const clamp = (v, lo, hi) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
  };

  function loadPrefs() {
    try {
      const raw = JSON.parse(W.localStorage?.getItem?.(PREFS_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        return {
          mode: MODES.includes(raw.mode) ? raw.mode : 'off',
          intensity: clamp(raw.intensity ?? 75, 20, 100),
          edgeOnly: raw.edgeOnly !== false,
          pauseOnBlur: raw.pauseOnBlur !== false,
          sound: raw.sound === true,
          volume: clamp(raw.volume ?? 42, 5, 100),
        };
      }
    } catch {}
    return { ...DEFAULT_PREFS };
  }

  function savePrefs(patch) {
    const prevMode = prefs.mode;
    const prevInt = prefs.intensity;
    const prevEdge = prefs.edgeOnly;
    prefs = { ...prefs, ...(patch && typeof patch === 'object' ? patch : {}) };
    if (!MODES.includes(prefs.mode)) prefs.mode = 'off';
    prefs.intensity = clamp(prefs.intensity, 20, 100);
    prefs.volume = clamp(prefs.volume, 5, 100);
    prefs.edgeOnly = prefs.edgeOnly !== false;
    prefs.pauseOnBlur = prefs.pauseOnBlur !== false;
    prefs.sound = prefs.sound === true;
    try { W.localStorage?.setItem?.(PREFS_KEY, JSON.stringify(prefs)); } catch {}
    if (prevMode !== prefs.mode || prevInt !== prefs.intensity || prevEdge !== prefs.edgeOnly) {
      rebuildPools(prevMode !== prefs.mode);
    }
    syncLifecycle();
    syncAudio();
    try { W.dispatchEvent?.(new W.CustomEvent('ag-prism:atmosphere-changed', { detail: { ...prefs } })); } catch {}
    return { ...prefs };
  }

  const isLight = () => D.documentElement?.getAttribute?.('data-ag-cs-theme') === 'light';

  function pickX(edgeBiased) {
    if (!edgeBiased) return Math.random() * w;
    const r = Math.random();
    if (r < 0.30) return Math.pow(Math.random(), 1.1) * w * 0.28;
    if (r < 0.60) return w - Math.pow(Math.random(), 1.1) * w * 0.28;
    return w * (0.12 + Math.random() * 0.76);
  }

  function centerFade(x, y) {
    if (!prefs.edgeOnly || w <= 0) return 1;
    const nx = Math.abs(x / w - 0.5) * 2;
    const ny = y / Math.max(1, h);
    if (ny < 0.14 || ny > 0.88) return 0.82 + 0.18 * nx;
    return 0.50 + nx * 0.50;
  }

  function ensureCanvas() {
    if (canvas && canvas.isConnected) return canvas;
    let c = D.getElementById(CANVAS_ID);
    if (!c) {
      c = D.createElement('canvas');
      c.id = CANVAS_ID;
      c.setAttribute('data-ag-owned', '1');
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = 'position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;pointer-events:none!important;z-index:2147481500!important;display:block!important;';
      (D.body || D.documentElement).appendChild(c);
    }
    canvas = c;
    ctx = c.getContext('2d', { alpha: true });
    if (!trailCv) {
      trailCv = D.createElement('canvas');
      trailCtx = trailCv.getContext('2d', { alpha: true });
    }
    resizeCanvas();
    return canvas;
  }

  function removeCanvas() {
    if (rafId) { W.cancelAnimationFrame?.(rafId); rafId = 0; }
    if (canvas) { try { canvas.remove(); } catch {} canvas = null; ctx = null; }
    trailCv = null; trailCtx = null;
  }

  function resizeCanvas() {
    if (!canvas) return;
    dpr = Math.min(1.5, Number(W.devicePixelRatio) || 1);
    w = Math.max(320, W.innerWidth || D.documentElement?.clientWidth || 1280);
    h = Math.max(240, W.innerHeight || D.documentElement?.clientHeight || 800);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (trailCv && trailCtx) {
      const tw = Math.max(240, Math.round(w * 0.75));
      const th = Math.max(180, Math.round(h * 0.75));
      if (trailCv.width !== tw || trailCv.height !== th) {
        trailCv.width = tw;
        trailCv.height = th;
      }
      trailCtx.setTransform(tw / w, 0, 0, th / h, 0, 0);
    }
  }

  function updateSnowCeiling(force = false) {
    const now = performance.now();
    if (!force && now - lastCeilTs < 1500) return;
    lastCeilTs = now;
    if (!w || !h) return;

    const rawMax = new Float32Array(SNOW_BINS);
    for (let i = 0; i < SNOW_BINS; i++) {
      rawMax[i] = MAX_SNOW_OPEN - 4 + Math.sin(i * 0.14) * 4;
    }

    const protectRect = (r, padX, extraClear) => {
      if (!r || r.width < 16 || r.height < 12) return;
      if (r.bottom < h - MAX_SNOW_OPEN - 20) return;
      const clearance = clamp(h - r.bottom - (extraClear || 2), 6, MAX_SNOW_OPEN);
      const b0 = clamp(Math.floor(((r.left - padX) / w) * SNOW_BINS), 0, SNOW_BINS - 1);
      const b1 = clamp(Math.ceil(((r.right + padX) / w) * SNOW_BINS), 0, SNOW_BINS - 1);
      for (let i = b0; i <= b1; i++) {
        if (clearance < rawMax[i]) rawMax[i] = clearance;
      }
    };

    try {
      for (const el of D.querySelectorAll('.surface-composer-card,[data-testid="agent-input-box"]')) {
        const r = el.getBoundingClientRect();
        if (r.width > 120 && r.height > 40) protectRect(r, 10, 3);
      }
      for (const el of D.querySelectorAll('aside button,aside a,[data-testid*="settings"],button[aria-label*="设置"],button[aria-label*="Settings"]')) {
        const r = el.getBoundingClientRect();
        if (r.bottom > h - 75 && r.top < h && r.width > 16 && r.width < 320) {
          protectRect(r, 12, 3);
        }
      }
    } catch {}

    for (let i = 0; i < SNOW_BINS; i++) {
      let sum = 0, cnt = 0;
      for (let d = -3; d <= 3; d++) {
        const j = i + d;
        if (j < 0 || j >= SNOW_BINS) continue;
        const wt = 4 - Math.abs(d);
        sum += rawMax[j] * wt;
        cnt += wt;
      }
      snowMax[i] = Math.min(rawMax[i] + 3, sum / Math.max(1, cnt));
      if (snowH[i] > snowMax[i]) snowH[i] = snowMax[i];
    }
  }

  function spawnRollingDrop(isMajor, randomY, customX, customY) {
    return {
      major: !!isMajor,
      x: customX !== undefined ? customX : pickX(prefs.edgeOnly),
      y: customY !== undefined ? customY : (randomY ? Math.random() * h : -10 - Math.random() * 90),
      r: isMajor ? (2.6 + Math.random() * 2.8) : (1.2 + Math.random() * 1.5),
      vx: 0,
      vy: isMajor ? (0.8 + Math.random() * 1.8) : (0.28 + Math.random() * 0.7),
      mass: isMajor ? (0.8 + Math.random() * 0.8) : (0.35 + Math.random() * 0.45),
      stall: Math.random() * (isMajor ? 26 : 55),
      seed: Math.random() * 100,
      drift: (Math.random() - 0.5) * 0.6,
      flatness: 0.78 + Math.random() * 0.24, // gravity-sagged flattened glass blob, NEVER pointy teardrop!
    };
  }

  function spawnSnowFlake(randomY) {
    const u = Math.random();
    const plane = u < 0.45 ? 0 : (u < 0.90 ? 1 : 2);
    const r = plane === 0 ? (0.9 + Math.random() * 1.4)
      : plane === 1 ? (2.2 + Math.random() * 3.0)
        : (6.5 + Math.random() * 8.5);
    const lobes = plane === 1 ? [
      [0, 0, 1],
      [(Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 0.72],
      [(Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 0.58],
    ] : null;
    return {
      plane,
      x: Math.random() * (w + 160) - 80,
      y: randomY ? Math.random() * h : -12 - Math.random() * 40,
      r,
      lobes,
      vy: plane === 0 ? (1.2 + Math.random() * 1.4) : plane === 1 ? (2.2 + Math.random() * 2.1) : (3.6 + Math.random() * 2.6),
      vx: 0.4 + Math.random() * (plane === 2 ? 1.8 : 1.0),
      phase: Math.random() * Math.PI * 2,
      sway: plane === 0 ? 0.35 : plane === 1 ? 0.75 : 1.3,
      a: plane === 0 ? (0.48 + Math.random() * 0.36) : plane === 1 ? (0.62 + Math.random() * 0.32) : (0.16 + Math.random() * 0.16),
    };
  }

  function rebuildPools(modeChanged = false) {
    rainStreaks = []; rollingDrops = []; staticDrops = []; rainSplats = []; pawPrints = [];
    flakes = []; crunchPuffs = []; snowSparkles = [];
    stars = []; meteors = []; meteorSparks = [];
    petals = []; petalSparks = [];
    if (!w || !h) resizeCanvas();
    if (trailCtx && trailCv) trailCtx.clearRect(0, 0, w, h);
    if (modeChanged) {
      snowH.fill(0);
      if (prefs.mode === 'snow') {
        updateSnowCeiling(true);
        for (let i = 0; i < SNOW_BINS; i++) {
          snowH[i] = Math.min(snowMax[i], 4.5 + Math.sin(i * 0.22) * 2.0 + Math.random() * 1.8);
        }
      }
    }
    if (prefs.mode === 'off') return;
    const scale = prefs.intensity / 65;

    if (prefs.mode === 'rain') {
      const nStr = Math.round(135 * scale);
      for (let i = 0; i < nStr; i++) {
        const d = Math.random();
        rainStreaks.push({
          x: Math.random() * (w + 260),
          y: Math.random() * h,
          len: 44 + d * 105,
          vy: 26 + d * 28,
          vx: -2.8 - d * 3.8,
          lw: 0.55 + d * 0.80,
          a: 0.14 + d * 0.28,
        });
      }
      // Real rolling water blobs (heavy streams + tiny sluggish trickles) carving actual tracks!
      const nMajor = Math.max(8, Math.round(13 * scale));
      const nMinor = Math.max(12, Math.round(20 * scale));
      for (let i = 0; i < nMajor; i++) rollingDrops.push(spawnRollingDrop(true, true));
      for (let i = 0; i < nMinor; i++) rollingDrops.push(spawnRollingDrop(false, true));

      // Varied flattened static condensation droplets across glass (NEVER pointy teardrops!)
      const nStatic = Math.round(240 * scale);
      for (let i = 0; i < nStatic; i++) {
        const u = Math.random();
        const r = u > 0.92 ? (2.8 + Math.random() * 2.0) : u > 0.68 ? (1.5 + Math.random() * 1.3) : (0.65 + Math.random() * 0.95);
        staticDrops.push({
          x: pickX(prefs.edgeOnly),
          y: Math.random() * h,
          r,
          sx: 0.88 + Math.random() * 0.34,
          sy: 0.78 + Math.random() * 0.26, // slightly flattened horizontally by gravity!
          life: Math.random(),
          spd: 0.0006 + Math.random() * 0.0018,
        });
      }
    } else if (prefs.mode === 'snow') {
      updateSnowCeiling(true);
      const nFlakes = Math.round(245 * scale);
      for (let i = 0; i < nFlakes; i++) flakes.push(spawnSnowFlake(true));
      for (let i = 0; i < 32; i++) {
        snowSparkles.push({ x: Math.random(), p: Math.random() * Math.PI * 2, s: 0.04 + Math.random() * 0.06 });
      }
    } else if (prefs.mode === 'firefly') {
      const nStars = Math.round(64 * scale);
      const tones = [[255, 250, 205], [254, 240, 138], [253, 224, 71], [250, 204, 21]];
      for (let i = 0; i < nStars; i++) {
        const kind = Math.random() < 0.48 ? 'star' : (Math.random() < 0.75 ? 'firefly' : 'bokeh');
        const sx = pickX(prefs.edgeOnly && kind === 'bokeh');
        const sy = kind === 'star' ? Math.random() * h * 0.84 : Math.random() * h;
        stars.push({
          kind,
          x: sx, y: sy,
          homeX: sx, homeY: sy,
          r: kind === 'star' ? (1.4 + Math.random() * 2.2) : kind === 'firefly' ? (2.5 + Math.random() * 3.4) : (7.0 + Math.random() * 9.0),
          vx: kind === 'star' ? (Math.random() - 0.5) * 0.05 : (Math.random() - 0.5) * 0.45,
          vy: kind === 'star' ? (Math.random() - 0.5) * 0.04 : (-0.18 - Math.random() * 0.34),
          phase: Math.random() * Math.PI * 2,
          spd: kind === 'star' ? (0.025 + Math.random() * 0.05) : (0.016 + Math.random() * 0.028),
          drift: Math.random() * Math.PI * 2,
          flare: kind === 'star' && Math.random() > 0.55,
          respawnAt: 0,
          fadeIn: 1,
          rgb: tones[i % tones.length],
        });
      }
      nextMeteorTs = performance.now() + 2000;
    } else if (prefs.mode === 'sakura') {
      const nPetals = Math.round(44 * scale);
      for (let i = 0; i < nPetals; i++) {
        const isLarge = Math.random() < 0.14;
        const depth = isLarge ? (1.0 + Math.random() * 0.5) : Math.random();
        const bvx = isLarge ? (1.05 + Math.random() * 1.05) : (0.45 + depth * 0.95);
        const bvy = isLarge ? (1.05 + Math.random() * 0.85) : (0.55 + depth * 1.05);
        petals.push({
          large: isLarge,
          x: pickX(prefs.edgeOnly && !isLarge),
          y: Math.random() * h,
          s: isLarge ? (17 + Math.random() * 13) : (6.5 + depth * 8.5),
          baseVx: bvx, baseVy: bvy,
          vx: bvx, vy: bvy,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * (isLarge ? 0.024 : 0.038),
          pitch: Math.random() * Math.PI * 2,
          vPitch: isLarge ? (0.016 + Math.random() * 0.02) : (0.022 + Math.random() * 0.032),
          roll: Math.random() * Math.PI * 2,
          vRoll: 0.018 + Math.random() * 0.025,
          a: isLarge ? (0.58 + Math.random() * 0.28) : (0.46 + depth * 0.42),
        });
      }
    }
  }

  // True realistic flattened/rounded glass droplet — NO pointed teardrop icon shape!
  function drawFlatGlassDrop(target, x, y, r, alpha, lightMode, sx, sy) {
    if (alpha <= 0.02 || r < 0.45) return;
    target.save();
    target.translate(x, y);
    target.scale(sx || 1, sy || 1);

    // 1) Soft offset dark bottom meniscus shadow
    const shA = lightMode ? alpha * 0.30 : alpha * 0.52;
    const shG = target.createRadialGradient(r * 0.12, r * 0.34, r * 0.1, r * 0.12, r * 0.34, r * 1.18);
    shG.addColorStop(0, `rgba(10,16,26,${shA.toFixed(3)})`);
    shG.addColorStop(0.7, `rgba(10,16,26,${(shA * 0.28).toFixed(3)})`);
    shG.addColorStop(1, 'rgba(10,16,26,0)');
    target.fillStyle = shG;
    target.beginPath();
    target.arc(r * 0.12, r * 0.34, r * 1.18, 0, Math.PI * 2);
    target.fill();

    // 2) Flattened organic gravity-sagged droplet body (rounded top, subtly flatter fuller belly!)
    const g = target.createLinearGradient(0, -r, 0, r);
    if (lightMode) {
      g.addColorStop(0, `rgba(32,44,62,${(alpha * 0.36).toFixed(3)})`);
      g.addColorStop(0.42, `rgba(180,192,206,${(alpha * 0.12).toFixed(3)})`);
      g.addColorStop(0.84, `rgba(255,255,255,${Math.min(0.92, alpha * 0.78).toFixed(3)})`);
      g.addColorStop(1, `rgba(210,222,235,${(alpha * 0.34).toFixed(3)})`);
    } else {
      g.addColorStop(0, `rgba(6,10,18,${(alpha * 0.62).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(160,180,202,${(alpha * 0.14).toFixed(3)})`);
      g.addColorStop(0.84, `rgba(242,248,255,${Math.min(0.88, alpha * 0.62).toFixed(3)})`);
      g.addColorStop(1, `rgba(195,212,232,${(alpha * 0.26).toFixed(3)})`);
    }
    target.fillStyle = g;
    target.beginPath();
    target.moveTo(-r, 0);
    target.bezierCurveTo(-r, -r * 0.92, r, -r * 0.92, r, 0);
    target.bezierCurveTo(r * 1.04, r * 0.86, r * 0.55, r * 1.02, 0, r * 1.02);
    target.bezierCurveTo(-r * 0.55, r * 1.02, -r * 1.04, r * 0.86, -r, 0);
    target.closePath();
    target.fill();

    // 3) Subtle crisp specular catchlight on upper-left curve
    if (r >= 1.35) {
      target.fillStyle = `rgba(255,255,255,${Math.min(0.95, alpha * 0.88).toFixed(3)})`;
      target.beginPath();
      target.ellipse(-r * 0.28, -r * 0.24, Math.max(0.55, r * 0.22), Math.max(0.4, r * 0.14), -0.45, 0, Math.PI * 2);
      target.fill();
    }
    target.restore();
  }

  // Realistic misty breath-glass cat paw print (frosted warm fog halo + translucent wiped paw pads!)
  function drawMistyPawPrint(p, lightMode) {
    const env = p.life < 0.12 ? (p.life / 0.12) : (p.life > 0.72 ? (1 - (p.life - 0.72) / 0.28) : 1);
    const a = clamp(env, 0, 1);
    if (a <= 0.02) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    const s = p.size;

    // 1) Soft warm breath-condensation fog halo surrounding the paw print
    const fog = ctx.createRadialGradient(0, 0, s * 0.3, 0, 0, s * 1.65);
    if (lightMode) {
      fog.addColorStop(0, `rgba(255,255,255,${(a * 0.42).toFixed(3)})`);
      fog.addColorStop(0.55, `rgba(226,236,248,${(a * 0.26).toFixed(3)})`);
      fog.addColorStop(1, 'rgba(226,236,248,0)');
    } else {
      fog.addColorStop(0, `rgba(226,240,255,${(a * 0.24).toFixed(3)})`);
      fog.addColorStop(0.55, `rgba(186,214,242,${(a * 0.14).toFixed(3)})`);
      fog.addColorStop(1, 'rgba(186,214,242,0)');
    }
    ctx.fillStyle = fog;
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Helper for translucent wiped-glass paw pad (soft dark condensation rim + clearer glass center)
    const pad = (px, py, rx, ry, rot) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      // Soft wet edge ring
      ctx.fillStyle = lightMode
        ? `rgba(71,94,126,${(a * 0.22).toFixed(3)})`
        : `rgba(226,242,255,${(a * 0.26).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // Subtle wiped specular rim
      ctx.strokeStyle = `rgba(255,255,255,${(a * (lightMode ? 0.52 : 0.36)).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.88, ry * 0.88, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    // Main palm pad (soft rounded trilobe)
    pad(0, s * 0.22, s * 0.42, s * 0.32, 0);
    pad(-s * 0.16, s * 0.34, s * 0.22, s * 0.18, -0.2);
    pad(s * 0.16, s * 0.34, s * 0.22, s * 0.18, 0.2);
    // 4 delicate toe beans arched above palm
    pad(-s * 0.48, -s * 0.12, s * 0.17, s * 0.22, -0.35);
    pad(-s * 0.18, -s * 0.36, s * 0.17, s * 0.24, -0.12);
    pad(s * 0.18, -s * 0.36, s * 0.17, s * 0.24, 0.12);
    pad(s * 0.48, -s * 0.12, s * 0.17, s * 0.22, 0.35);

    ctx.restore();
  }

  function stepRain(lightMode) {
    const intMul = 0.70 + (prefs.intensity / 100) * 0.45;

    // Stormy cool glass edge haze
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, lightMode
      ? `rgba(48,62,80,${(0.14 * intMul).toFixed(3)})`
      : `rgba(8,14,26,${(0.28 * intMul).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // 1) Heavy pouring angled rain curtains outside the window
    ctx.lineCap = 'round';
    for (let i = 0; i < rainStreaks.length; i++) {
      const s = rainStreaks[i];
      s.x += s.vx;
      s.y += s.vy;
      if (s.y > h + 80 || s.x < -60) {
        s.x = Math.random() * (w + 260);
        s.y = -s.len - Math.random() * 90;
      }
      const a = Math.min(0.52, s.a * intMul * centerFade(s.x, s.y));
      if (a <= 0.02) continue;
      const x0 = s.x - s.vx * 2.6, y0 = s.y - s.len;
      const g = ctx.createLinearGradient(x0, y0, s.x, s.y);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.72, lightMode ? `rgba(62,78,98,${(a * 0.85).toFixed(3)})` : `rgba(215,228,242,${(a * 0.85).toFixed(3)})`);
      g.addColorStop(1, `rgba(255,255,255,${(a * 0.90).toFixed(3)})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = s.lw;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }

    // 2) Gently evaporate real carved wet trails on persistent offscreen trailCv
    if (trailCtx && trailCv) {
      trailCtx.save();
      trailCtx.globalCompositeOperation = 'destination-out';
      trailCtx.fillStyle = 'rgba(0,0,0,0.015)';
      trailCtx.fillRect(0, 0, w, h);
      trailCtx.restore();
    }

    // 3) Static flattened glass condensation beads
    for (let i = 0; i < staticDrops.length; i++) {
      const m = staticDrops[i];
      m.life += m.spd;
      if (m.life > 1) {
        m.life = 0;
        m.x = pickX(prefs.edgeOnly);
        m.y = Math.random() * h;
      }
      const a = Math.sin(m.life * Math.PI) * 0.72 * intMul * centerFade(m.x, m.y);
      drawFlatGlassDrop(ctx, m.x, m.y, m.r, a, lightMode, m.sx, m.sy);
    }

    // 4) Real gravity rolling water blobs carving uneven organic tracks behind them (ZERO fake pre-drawn lines!)
    for (let i = 0; i < rollingDrops.length; i++) {
      const d = rollingDrops[i];
      const prevX = d.x, prevY = d.y;
      if (d.stall > 0) {
        d.stall -= 1;
        d.y += 0.03;
      } else {
        d.seed += 0.19;
        // Real glass friction: sudden surges alternating with sluggish crawl
        const surge = Math.sin(d.seed * 0.62) > 0.22 ? (d.major ? 2.4 : 1.5) : 0.32;
        const stepY = d.vy * surge * (0.65 + d.mass * 0.55);
        // Erratic surface-tension sideways deflection
        if (Math.random() < 0.14) d.drift = (Math.random() - 0.5) * (d.major ? 2.2 : 1.1);
        d.vx = d.vx * 0.68 + d.drift * 0.32;
        d.x += d.vx;
        d.y += stepY;
        if (Math.random() < (d.major ? 0.028 : 0.05)) d.stall = (d.major ? 8 : 16) + Math.random() * 28;

        // Physically absorb static drops along path -> grows larger & heavier!
        for (let j = 0; j < staticDrops.length; j++) {
          const sd = staticDrops[j];
          const dx = sd.x - d.x, dy = sd.y - d.y;
          const rr = d.r + sd.r + 2.5;
          if (dx * dx + dy * dy < rr * rr) {
            d.r = Math.min(d.major ? 6.0 : 3.2, Math.hypot(d.r, sd.r * 0.42));
            d.mass = Math.min(2.0, d.mass + 0.10);
            sd.life = 0;
            sd.x = pickX(prefs.edgeOnly);
            sd.y = Math.random() * h;
          }
        }

        // Carve natural irregular wet ribbon + tiny residual flat beads onto trailCv!
        if (trailCtx && Math.abs(d.y - prevY) > 0.35) {
          const cf = centerFade(d.x, d.y);
          const tw = Math.max(0.7, d.r * (0.42 + Math.random() * 0.26));
          trailCtx.lineCap = 'round';
          // Faint dark refractive edge shadow
          trailCtx.strokeStyle = lightMode
            ? `rgba(28,40,58,${(0.20 * intMul * cf).toFixed(3)})`
            : `rgba(4,10,18,${(0.32 * intMul * cf).toFixed(3)})`;
          trailCtx.lineWidth = tw * 1.15;
          trailCtx.beginPath();
          trailCtx.moveTo(prevX + tw * 0.28, prevY);
          trailCtx.lineTo(d.x + tw * 0.28, d.y);
          trailCtx.stroke();

          // Intermittent bright liquid meniscus glint (broken, never a continuous fake wire!)
          if (Math.random() < 0.48) {
            trailCtx.strokeStyle = `rgba(255,255,255,${(0.34 * intMul * cf).toFixed(3)})`;
            trailCtx.lineWidth = Math.max(0.55, tw * 0.34);
            trailCtx.beginPath();
            trailCtx.moveTo(prevX - tw * 0.22, prevY);
            trailCtx.lineTo(d.x - tw * 0.22, d.y);
            trailCtx.stroke();
          }

          // Leave tiny irregular residual water beads behind as it sheds volume
          if (Math.random() < (d.major ? 0.42 : 0.24)) {
            const br = Math.max(0.65, d.r * (0.20 + Math.random() * 0.22));
            drawFlatGlassDrop(trailCtx, prevX + (Math.random() - 0.5) * 1.8, prevY, br, 0.62 * intMul * cf, lightMode, 0.95, 0.85);
            d.r = Math.max(d.major ? 1.8 : 1.0, d.r - 0.015);
          }
        }
      }

      if (d.y > h + 24) {
        rollingDrops[i] = spawnRollingDrop(d.major, false);
        continue;
      }

      // Moving blob elongates slightly into a rounded capsule (still rounded on top, NOT a pointed teardrop!)
      const moving = d.stall <= 0;
      const sx = moving ? 0.84 : 1.04;
      const sy = moving ? 1.16 : d.flatness;
      drawFlatGlassDrop(ctx, d.x, d.y, d.r, Math.min(0.96, 0.88 * intMul * centerFade(d.x, d.y)), lightMode, sx, sy);
    }

    if (trailCv) ctx.drawImage(trailCv, 0, 0, w, h);

    // 5) Raindrop glass splat impacts
    if (Math.random() < 0.14 * intMul && rainSplats.length < 12) {
      rainSplats.push({ x: pickX(prefs.edgeOnly), y: Math.random() * h, r: 1.4, maxR: 5.5 + Math.random() * 6, a: 0.58 * intMul });
    }
    for (let i = rainSplats.length - 1; i >= 0; i--) {
      const sp = rainSplats[i];
      sp.r += 1.3; sp.a -= 0.11;
      if (sp.a <= 0.02 || sp.r >= sp.maxR) { rainSplats.splice(i, 1); continue; }
      const cf = centerFade(sp.x, sp.y);
      ctx.strokeStyle = `rgba(255,255,255,${(sp.a * cf).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 6) Interactive misty-glass Cat Paw Prints (fade naturally over ~5.5s!)
    for (let i = pawPrints.length - 1; i >= 0; i--) {
      const p = pawPrints[i];
      p.life += 0.006;
      if (p.life >= 1) { pawPrints.splice(i, 1); continue; }
      drawMistyPawPrint(p, lightMode);
    }
  }

  function depositSnow(x, amount) {
    if (w <= 0) return;
    const idx = Math.floor((x / w) * SNOW_BINS);
    for (let d = -2; d <= 2; d++) {
      const j = idx + d;
      if (j < 0 || j >= SNOW_BINS) continue;
      const weight = d === 0 ? 1 : (Math.abs(d) === 1 ? 0.58 : 0.24);
      const cap = snowMax[j] || MAX_SNOW_OPEN;
      if (snowH[j] < cap) snowH[j] = Math.min(cap, snowH[j] + amount * weight);
    }
  }

  function stepSnow(lightMode) {
    updateSnowCeiling(false);
    const intMul = 0.75 + (prefs.intensity / 100) * 0.40;
    const windGust = Math.sin(performance.now() * 0.00055) * 0.7;

    if (lightMode) {
      const wg = ctx.createRadialGradient(w * 0.5, h * 0.55, Math.min(w, h) * 0.36, w * 0.5, h * 0.5, Math.max(w, h) * 0.80);
      wg.addColorStop(0, 'rgba(0,0,0,0)');
      wg.addColorStop(1, `rgba(60,80,108,${(0.11 * intMul).toFixed(3)})`);
      ctx.fillStyle = wg;
      ctx.fillRect(0, 0, w, h);
    }

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.phase += 0.03 + f.plane * 0.01;
      f.y += f.vy * (0.8 + prefs.intensity / 160);
      f.x += f.vx + windGust + Math.sin(f.phase) * f.sway;

      const bin = clamp(Math.floor((f.x / Math.max(1, w)) * SNOW_BINS), 0, SNOW_BINS - 1);
      const groundY = h - snowH[bin];
      if (f.y >= groundY) {
        depositSnow(f.x, f.plane === 0 ? 0.045 : f.plane === 1 ? 0.11 : 0.15);
        flakes[i] = spawnSnowFlake(false);
        continue;
      }
      if (f.x < -80) f.x = w + 60;
      if (f.x > w + 80) f.x = -60;

      const a = Math.min(0.95, f.a * intMul * centerFade(f.x, f.y));
      if (a <= 0.02) continue;

      if (f.plane === 1 && f.lobes) {
        for (let l = 0; l < f.lobes.length; l++) {
          const lb = f.lobes[l];
          const lx = f.x + lb[0] * f.r;
          const ly = f.y + lb[1] * f.r;
          const lr = f.r * lb[2];
          if (lightMode && l === 0) {
            ctx.fillStyle = `rgba(65,88,120,${(a * 0.22).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(lx + 0.5, ly + 0.9, lr * 1.05, 0, Math.PI * 2);
            ctx.fill();
          }
          const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
          g.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
          g.addColorStop(0.62, `rgba(242,248,255,${(a * 0.72).toFixed(3)})`);
          g.addColorStop(1, 'rgba(240,248,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(lx, ly, lr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        g.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
        g.addColorStop(0.55, lightMode ? `rgba(218,232,248,${(a * 0.58).toFixed(3)})` : `rgba(232,244,255,${(a * 0.52).toFixed(3)})`);
        g.addColorStop(1, 'rgba(232,244,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const stepX = w / (SNOW_BINS - 1);
    for (let i = 1; i < SNOW_BINS - 1; i++) {
      const avg = (snowH[i - 1] + snowH[i + 1]) * 0.5;
      if (snowH[i] - avg > 3.0) snowH[i] -= 0.08;
      if (snowH[i] > snowMax[i]) snowH[i] = snowMax[i];
    }

    const sg = ctx.createLinearGradient(0, h - MAX_SNOW_OPEN - 4, 0, h);
    if (lightMode) {
      sg.addColorStop(0, 'rgba(255,255,255,0.97)');
      sg.addColorStop(0.45, 'rgba(238,245,254,0.94)');
      sg.addColorStop(1, 'rgba(196,214,235,0.90)');
    } else {
      sg.addColorStop(0, 'rgba(250,253,255,0.94)');
      sg.addColorStop(0.45, 'rgba(212,228,246,0.86)');
      sg.addColorStop(1, 'rgba(148,172,202,0.78)');
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - snowH[0]);
    for (let i = 1; i < SNOW_BINS; i++) {
      const px = (i - 1) * stepX, py = h - snowH[i - 1];
      const cx = i * stepX, cy = h - snowH[i];
      ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cy) * 0.5);
    }
    ctx.lineTo(w, h - snowH[SNOW_BINS - 1]);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = sg;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h - snowH[0] * 0.45);
    for (let i = 1; i < SNOW_BINS; i++) {
      const px = (i - 1) * stepX, py = h - snowH[i - 1] * 0.45;
      const cx = i * stepX, cy = h - snowH[i] * 0.45;
      ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cy) * 0.5);
    }
    ctx.lineTo(w, h - snowH[SNOW_BINS - 1] * 0.45);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = lightMode ? 'rgba(168,194,224,0.22)' : 'rgba(110,142,182,0.24)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, h - snowH[0]);
    for (let i = 1; i < SNOW_BINS; i++) {
      const px = (i - 1) * stepX, py = h - snowH[i - 1];
      const cx = i * stepX, cy = h - snowH[i];
      ctx.quadraticCurveTo(px, py, (px + cx) * 0.5, (py + cy) * 0.5);
    }
    ctx.strokeStyle = lightMode ? 'rgba(120,152,192,0.36)' : 'rgba(255,255,255,0.78)';
    ctx.lineWidth = 1.35;
    ctx.stroke();

    for (let i = 0; i < snowSparkles.length; i++) {
      const sp = snowSparkles[i];
      sp.p += sp.s;
      const sx = sp.x * w;
      const bin = clamp(Math.floor(sp.x * SNOW_BINS), 0, SNOW_BINS - 1);
      if (snowH[bin] < 6) continue;
      const gl = Math.pow(Math.max(0, Math.sin(sp.p)), 6);
      if (gl < 0.15) continue;
      ctx.fillStyle = `rgba(255,255,255,${gl.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, h - snowH[bin] * (0.20 + (i % 5) * 0.16), 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    for (let i = crunchPuffs.length - 1; i >= 0; i--) {
      const p = crunchPuffs[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.18; p.a -= 0.032;
      if (p.a <= 0.02 || p.y > h + 8) { crunchPuffs.splice(i, 1); continue; }
      ctx.fillStyle = lightMode ? `rgba(255,255,255,${p.a.toFixed(2)})` : `rgba(240,248,255,${p.a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function spawnMeteor(customX, customY, forceChime = false) {
    const fromLeft = customX !== undefined ? (customX < w * 0.65) : (Math.random() > 0.35);
    const x = customX !== undefined ? customX : (fromLeft ? (w * (0.05 + Math.random() * 0.55)) : (w * (0.40 + Math.random() * 0.55)));
    const y = customY !== undefined ? customY : (h * (0.04 + Math.random() * 0.28));
    const spd = 17 + Math.random() * 11;
    const ang = fromLeft ? (0.34 + Math.random() * 0.28) : (Math.PI - 0.34 - Math.random() * 0.28);
    meteors.push({
      x, y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      len: 110 + Math.random() * 95,
      life: 1.0,
      decay: 0.022 + Math.random() * 0.015,
    });
    if (prefs.sound || forceChime) playMeteorChime(forceChime);
  }

  function stepFirefly(lightMode) {
    const intMul = 0.78 + (prefs.intensity / 100) * 0.42;
    const now = performance.now();

    for (let i = 0; i < stars.length; i++) {
      const m = stars[i];
      if (m.respawnAt > 0) {
        if (now < m.respawnAt) continue;
        m.respawnAt = 0;
        m.x = m.homeX; m.y = m.homeY;
        m.fadeIn = 0.02;
      }
      if (m.fadeIn < 1) m.fadeIn = Math.min(1, m.fadeIn + 0.025);

      m.phase += m.spd;
      m.drift += 0.016;
      m.x += m.vx + (m.kind === 'star' ? 0 : Math.sin(m.drift) * 0.42);
      m.y += m.vy + (m.kind === 'star' ? 0 : Math.cos(m.drift * 0.8) * 0.14);
      if (m.y < -26) { m.y = h + 20; m.x = pickX(prefs.edgeOnly); }
      if (m.y > h + 26) m.y = -20;
      if (m.x < -26) m.x = w + 20;
      if (m.x > w + 26) m.x = -20;

      const pulse = 0.22 + 0.78 * Math.pow(0.5 + 0.5 * Math.sin(m.phase), 2.0);
      const baseA = m.kind === 'bokeh' ? (lightMode ? 0.44 : 0.50) : 0.96;
      const a = Math.min(1, pulse * baseA * intMul * m.fadeIn * centerFade(m.x, m.y));
      if (a <= 0.02) continue;

      const [r, g0, b] = m.rgb;
      const rad = m.r * (m.kind === 'bokeh' ? 1.85 : (2.6 + pulse * 1.1));
      const gr = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, rad);
      if (m.kind === 'bokeh') {
        gr.addColorStop(0, `rgba(${r},${g0},${b},${(a * 0.86).toFixed(3)})`);
        gr.addColorStop(0.62, `rgba(${r},${g0},${b},${(a * 0.45).toFixed(3)})`);
        gr.addColorStop(1, `rgba(${r},${g0},${b},0)`);
      } else {
        gr.addColorStop(0, `rgba(255,255,244,${a.toFixed(3)})`);
        gr.addColorStop(0.24, `rgba(${r},${g0},${b},${(a * 0.96).toFixed(3)})`);
        gr.addColorStop(0.58, `rgba(245,158,11,${(a * 0.34).toFixed(3)})`);
        gr.addColorStop(1, `rgba(245,158,11,0)`);
      }
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(m.x, m.y, rad, 0, Math.PI * 2);
      ctx.fill();

      if (m.flare && pulse > 0.55) {
        const fl = m.r * (3.2 + pulse * 2.4);
        ctx.strokeStyle = `rgba(255,251,210,${(a * 0.78).toFixed(3)})`;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(m.x - fl, m.y); ctx.lineTo(m.x + fl, m.y);
        ctx.moveTo(m.x, m.y - fl); ctx.lineTo(m.x, m.y + fl);
        ctx.stroke();
      }
    }

    if (now >= nextMeteorTs) {
      spawnMeteor();
      nextMeteorTs = now + 3500 + Math.random() * 5200;
    }
    ctx.lineCap = 'round';
    for (let i = meteors.length - 1; i >= 0; i--) {
      const mt = meteors[i];
      mt.x += mt.vx; mt.y += mt.vy; mt.life -= mt.decay;
      if (mt.life <= 0 || mt.x < -200 || mt.x > w + 200 || mt.y > h + 120) {
        meteors.splice(i, 1);
        continue;
      }
      const mag = Math.hypot(mt.vx, mt.vy) || 1;
      const tx = mt.x - (mt.vx / mag) * mt.len * mt.life;
      const ty = mt.y - (mt.vy / mag) * mt.len * mt.life;
      const mg = ctx.createLinearGradient(tx, ty, mt.x, mt.y);
      mg.addColorStop(0, 'rgba(254,240,138,0)');
      mg.addColorStop(0.65, `rgba(253,224,71,${(mt.life * 0.65).toFixed(3)})`);
      mg.addColorStop(1, `rgba(255,255,245,${Math.min(1, mt.life * 1.15).toFixed(3)})`);
      ctx.strokeStyle = mg;
      ctx.lineWidth = 2.1 * mt.life;
      ctx.beginPath();
      ctx.moveTo(tx, ty); ctx.lineTo(mt.x, mt.y);
      ctx.stroke();

      const hg = ctx.createRadialGradient(mt.x, mt.y, 0, mt.x, mt.y, 7 * mt.life);
      hg.addColorStop(0, `rgba(255,255,255,${mt.life.toFixed(2)})`);
      hg.addColorStop(0.45, `rgba(253,224,71,${(mt.life * 0.7).toFixed(2)})`);
      hg.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(mt.x, mt.y, 7 * mt.life, 0, Math.PI * 2);
      ctx.fill();

      if (Math.random() < 0.65 && meteorSparks.length < 50) {
        meteorSparks.push({ x: mt.x, y: mt.y, vx: (Math.random() - 0.5) * 0.9, vy: (Math.random() - 0.5) * 0.9, a: mt.life * 0.88, r: 1.0 + Math.random() * 1.3 });
      }
    }
    for (let i = meteorSparks.length - 1; i >= 0; i--) {
      const sp = meteorSparks[i];
      sp.x += sp.vx; sp.y += sp.vy; sp.a -= 0.04;
      if (sp.a <= 0.02) { meteorSparks.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(254,240,138,${sp.a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function stepSakura(lightMode) {
    const intMul = 0.72 + (prefs.intensity / 100) * 0.42;
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      // Ease velocity & spin gently back toward natural spring breeze after a playful click flick!
      p.vx += (p.baseVx - p.vx) * 0.035;
      p.vy += (p.baseVy - p.vy) * 0.035;
      if (Math.abs(p.vRot) > 0.05) p.vRot *= 0.96;

      p.rot += p.vRot;
      p.pitch += p.vPitch;
      p.roll += p.vRoll;
      p.x += p.vx + Math.sin(p.pitch) * (p.large ? 1.15 : 0.85);
      p.y += p.vy + Math.sin(p.roll) * 0.25;
      if (p.y > h + 45 || p.x > w + 45 || p.x < -70 || p.y < -70) {
        p.y = -28;
        p.x = pickX(prefs.edgeOnly && !p.large) - 80;
        p.vx = p.baseVx; p.vy = p.baseVy;
      }
      const a = Math.min(0.92, p.a * intMul * centerFade(p.x, p.y));
      if (a <= 0.02) continue;

      const cosP = Math.cos(p.pitch);
      const scaleY = 0.28 + 0.72 * Math.abs(cosP);
      const lit = 0.5 + 0.5 * cosP;
      const s = p.s;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(0.88 + 0.18 * Math.sin(p.roll), scaleY);

      if (lightMode) {
        ctx.fillStyle = `rgba(120,72,92,${(a * (p.large ? 0.16 : 0.13)).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(1.0, 1.8, s * 0.46, s * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const pg = ctx.createLinearGradient(0, -s * 0.72, 0, s * 0.72);
      const rTop = Math.round(255 - (1 - lit) * 18);
      const gTop = Math.round(244 - (1 - lit) * 26);
      const bTop = Math.round(248 - (1 - lit) * 20);
      const rBot = Math.round(244 - (1 - lit) * 24);
      const gBot = Math.round(196 - (1 - lit) * 30);
      const bBot = Math.round(212 - (1 - lit) * 22);
      pg.addColorStop(0, `rgba(${rTop},${gTop},${bTop},${(a * 0.94).toFixed(3)})`);
      pg.addColorStop(0.68, `rgba(${rBot},${gBot},${bBot},${(a * 0.88).toFixed(3)})`);
      pg.addColorStop(1, `rgba(225,152,178,${(a * 0.82).toFixed(3)})`);
      ctx.fillStyle = pg;

      ctx.beginPath();
      ctx.moveTo(0, s * 0.68);
      ctx.bezierCurveTo(s * 0.44, s * 0.36, s * 0.54, -s * 0.32, s * 0.16, -s * 0.66);
      ctx.lineTo(0, -s * 0.48);
      ctx.lineTo(-s * 0.18, -s * 0.64);
      ctx.bezierCurveTo(-s * 0.52, -s * 0.28, -s * 0.40, s * 0.38, 0, s * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (let i = petalSparks.length - 1; i >= 0; i--) {
      const sp = petalSparks[i];
      sp.x += sp.vx; sp.y += sp.vy; sp.a -= 0.035;
      if (sp.a <= 0.02) { petalSparks.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(252,207,232,${sp.a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function tick(ts) {
    rafId = 0;
    if (destroyed || prefs.mode === 'off') return;
    if (D.hidden || (prefs.pauseOnBlur && blurred)) return;
    rafId = W.requestAnimationFrame(tick);
    if (ts - lastTs < 33) return;
    lastTs = ts;
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, w, h);
    const lm = isLight();
    if (prefs.mode === 'rain') stepRain(lm);
    else if (prefs.mode === 'snow') stepSnow(lm);
    else if (prefs.mode === 'firefly') stepFirefly(lm);
    else if (prefs.mode === 'sakura') stepSakura(lm);
  }

  function syncLifecycle() {
    if (destroyed || prefs.mode === 'off') {
      removeCanvas();
      return;
    }
    ensureCanvas();
    if (D.hidden || (prefs.pauseOnBlur && blurred)) {
      if (rafId) { W.cancelAnimationFrame?.(rafId); rafId = 0; }
      return;
    }
    if (!rafId) {
      lastTs = 0;
      rafId = W.requestAnimationFrame(tick);
    }
  }

  // ---- Interactive & 4-Scene Procedural Web Audio Engine ----
  function ensureAudioCtx() {
    const AC = W.AudioContext || W.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playSnowCrunch() {
    try {
      const ac = ensureAudioCtx();
      if (!ac) return;
      const vol = prefs.sound ? (prefs.volume / 100) * 0.45 : 0.20;
      const sr = ac.sampleRate || 44100;
      const dur = 0.22;
      const len = Math.floor(sr * dur);
      const buf = ac.createBuffer(1, len, sr);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env1 = t < 0.35 ? Math.sin((t / 0.35) * Math.PI) : 0;
        const env2 = t > 0.28 ? Math.sin(((t - 0.28) / 0.72) * Math.PI) * 0.85 : 0;
        const grit = Math.random() > 0.62 ? (Math.random() * 2 - 1) : (Math.random() * 2 - 1) * 0.25;
        ch[i] = grit * Math.max(env1, env2);
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, ac.currentTime);
      bp.frequency.exponentialRampToValueAtTime(1450, ac.currentTime + dur);
      bp.Q.value = 1.6;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 950;
      const g = ac.createGain();
      g.gain.setValueAtTime(vol, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(ac.destination);
      src.start();
    } catch {}
  }

  function playGlassPat() {
    try {
      const ac = ensureAudioCtx();
      if (!ac) return;
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(160, t + 0.065);
      const v = prefs.sound ? (prefs.volume / 100) * 0.08 : 0.04;
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(g); g.connect(ac.destination);
      osc.start(t); osc.stop(t + 0.08);
    } catch {}
  }

  function playMeteorChime(force = false) {
    try {
      const ac = force ? ensureAudioCtx() : audioCtx;
      if (!ac || ac.state !== 'running' || D.hidden) return;
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1760, t);
      osc.frequency.exponentialRampToValueAtTime(1174.66, t + 0.45);
      const v = (prefs.sound ? (prefs.volume / 100) : 0.45) * 0.032;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(g); g.connect(ac.destination);
      osc.start(t); osc.stop(t + 0.58);
    } catch {}
  }

  function playWindChime(force = false) {
    try {
      const ac = force ? ensureAudioCtx() : audioCtx;
      if (!ac || ac.state !== 'running' || D.hidden) return;
      const notes = [1046.5, 1174.66, 1318.5, 1567.98, 1760.0];
      const f = notes[Math.floor(Math.random() * notes.length)];
      const t = ac.currentTime;
      const osc = ac.createOscillator();
      const osc2 = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine'; osc.frequency.value = f;
      osc2.type = 'sine'; osc2.frequency.value = f * 2.01;
      const v = (prefs.sound ? (prefs.volume / 100) : 0.35) * 0.028;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
      osc.connect(g); osc2.connect(g); g.connect(ac.destination);
      osc.start(t); osc2.start(t); osc.stop(t + 1.2); osc2.stop(t + 1.2);
    } catch {}
  }

  function playCricketPulse() {
    try {
      if (!audioCtx || audioCtx.state !== 'running' || D.hidden) return;
      const t = audioCtx.currentTime;
      const baseF = 4150 + Math.random() * 250;
      const v = (prefs.volume / 100) * 0.012;
      for (let k = 0; k < 3; k++) {
        const st = t + k * 0.075;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine'; osc.frequency.value = baseF;
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(v, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.055);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(st); osc.stop(st + 0.06);
      }
    } catch {}
  }

  function playSoftThunder() {
    try {
      if (!audioCtx || audioCtx.state !== 'running' || D.hidden) return;
      const sr = audioCtx.sampleRate || 44100;
      const dur = 2.6;
      const buf = audioCtx.createBuffer(1, Math.floor(sr * dur), sr);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < ch.length; i++) {
        last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04;
        const t = i / ch.length;
        ch[i] = last * Math.sin(Math.pow(t, 0.55) * Math.PI) * 2.4;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 115;
      const g = audioCtx.createGain();
      g.gain.value = (prefs.volume / 100) * 0.32;
      src.connect(lp); lp.connect(g); g.connect(audioCtx.destination);
      src.start();
    } catch {}
  }

  function stopAudio(immediate) {
    if (sfxTimer) { clearInterval(sfxTimer); sfxTimer = null; }
    activeAudioMode = '';
    if (!audioCtx || !masterGain) return;
    try {
      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      if (immediate) {
        masterGain.gain.setValueAtTime(0, now);
        try { noiseNode?.stop?.(); noiseNode2?.stop?.(); lfoOsc?.stop?.(); } catch {}
        try { audioCtx.close?.(); } catch {}
        audioCtx = null; masterGain = null; noiseNode = null; noiseNode2 = null; lfoOsc = null;
      } else {
        masterGain.gain.setTargetAtTime(0.0001, now, 0.14);
        const oldCtx = audioCtx;
        setTimeout(() => {
          if (audioCtx === oldCtx && (!prefs.sound || prefs.mode === 'off')) {
            try { noiseNode?.stop?.(); noiseNode2?.stop?.(); lfoOsc?.stop?.(); } catch {}
            noiseNode = null; noiseNode2 = null; lfoOsc = null; masterGain = null;
          }
        }, 650);
      }
    } catch {}
  }

  function syncAudio() {
    if (destroyed || !prefs.sound || prefs.mode === 'off') {
      stopAudio(false);
      return;
    }
    const ac = ensureAudioCtx();
    if (!ac) return;
    const m = prefs.mode;
    const volMul = m === 'rain' ? 0.34 : m === 'snow' ? 0.22 : m === 'sakura' ? 0.16 : 0.12;
    const targetVol = (prefs.volume / 100) * volMul;

    try {
      if (!noiseNode) {
        const sr = ac.sampleRate || 44100;
        const len = sr * 3;
        const buf = ac.createBuffer(2, len, sr);
        for (let ch = 0; ch < 2; ch++) {
          const out = buf.getChannelData(ch);
          let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
          for (let i = 0; i < len; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
            b6 = white * 0.115926;
          }
        }
        noiseNode = ac.createBufferSource();
        noiseNode.buffer = buf; noiseNode.loop = true;
        noiseNode2 = ac.createBufferSource();
        noiseNode2.buffer = buf; noiseNode2.loop = true;

        filterA = ac.createBiquadFilter();
        filterB = ac.createBiquadFilter();
        filterHigh = ac.createBiquadFilter();
        filterHigh.type = 'bandpass'; filterHigh.frequency.value = 3200; filterHigh.Q.value = 0.8;
        highGain = ac.createGain(); highGain.gain.value = 0;

        masterGain = ac.createGain();
        masterGain.gain.setValueAtTime(0.0001, ac.currentTime);

        lfoOsc = ac.createOscillator();
        lfoGain = ac.createGain();
        lfoOsc.connect(lfoGain);
        lfoGain.connect(filterB.frequency);

        noiseNode.connect(filterA); filterA.connect(filterB); filterB.connect(masterGain);
        noiseNode2.connect(filterHigh); filterHigh.connect(highGain); highGain.connect(masterGain);
        masterGain.connect(ac.destination);
        noiseNode.start(); noiseNode2.start(); lfoOsc.start();
      }

      const now = ac.currentTime;
      if (activeAudioMode !== m) {
        activeAudioMode = m;
        if (m === 'rain') {
          filterA.type = 'highpass'; filterA.frequency.setTargetAtTime(180, now, 0.2);
          filterB.type = 'lowpass'; filterB.frequency.setTargetAtTime(2200, now, 0.2); filterB.Q.value = 0.65;
          highGain.gain.setTargetAtTime(0.32, now, 0.2);
          lfoOsc.frequency.setTargetAtTime(0.14, now, 0.2); lfoGain.gain.setTargetAtTime(180, now, 0.2);
        } else if (m === 'snow') {
          filterA.type = 'highpass'; filterA.frequency.setTargetAtTime(120, now, 0.2);
          filterB.type = 'bandpass'; filterB.frequency.setTargetAtTime(420, now, 0.2); filterB.Q.value = 2.4;
          highGain.gain.setTargetAtTime(0.03, now, 0.2);
          lfoOsc.frequency.setTargetAtTime(0.09, now, 0.2); lfoGain.gain.setTargetAtTime(150, now, 0.2);
        } else if (m === 'sakura') {
          filterA.type = 'highpass'; filterA.frequency.setTargetAtTime(180, now, 0.2);
          filterB.type = 'lowpass'; filterB.frequency.setTargetAtTime(680, now, 0.2); filterB.Q.value = 0.9;
          highGain.gain.setTargetAtTime(0.04, now, 0.2);
          lfoOsc.frequency.setTargetAtTime(0.12, now, 0.2); lfoGain.gain.setTargetAtTime(120, now, 0.2);
        } else {
          filterA.type = 'highpass'; filterA.frequency.setTargetAtTime(100, now, 0.2);
          filterB.type = 'lowpass'; filterB.frequency.setTargetAtTime(360, now, 0.2); filterB.Q.value = 1.0;
          highGain.gain.setTargetAtTime(0, now, 0.2);
          lfoOsc.frequency.setTargetAtTime(0.08, now, 0.2); lfoGain.gain.setTargetAtTime(60, now, 0.2);
        }
      }
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(targetVol, now, 0.25);

      if (sfxTimer) { clearInterval(sfxTimer); sfxTimer = null; }
      if (m === 'rain') {
        sfxTimer = setInterval(() => {
          if (!audioCtx || audioCtx.state !== 'running' || !prefs.sound || prefs.mode !== 'rain' || D.hidden) return;
          if (Math.random() < 0.035) playSoftThunder();
          if (Math.random() > 0.65) return;
          try {
            const t = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const g = audioCtx.createGain();
            osc.type = 'sine';
            const f0 = 800 + Math.random() * 1600;
            osc.frequency.setValueAtTime(f0, t);
            osc.frequency.exponentialRampToValueAtTime(f0 * 1.42, t + 0.045);
            const dv = (prefs.volume / 100) * (0.012 + Math.random() * 0.018);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(dv, t + 0.005);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
            osc.connect(g); g.connect(audioCtx.destination);
            osc.start(t); osc.stop(t + 0.06);
          } catch {}
        }, 280);
      } else if (m === 'firefly') {
        sfxTimer = setInterval(() => {
          if (prefs.sound && prefs.mode === 'firefly' && Math.random() < 0.42) playCricketPulse();
        }, 2600);
      } else if (m === 'sakura') {
        sfxTimer = setInterval(() => {
          if (prefs.sound && prefs.mode === 'sakura' && Math.random() < 0.38) playWindChime(false);
        }, 3400);
      }
    } catch {}
  }

  // ---- 4-Scene Passive Interactive Easter Eggs (never blocks buttons/text!) ----
  const isUiTarget = (el) => Boolean(el && el.closest && el.closest('button,a,input,textarea,select,[role="button"],[role="menuitem"],[contenteditable="true"],[data-testid="ag-prism-dock-host"]'));

  const onPointerDown = (e) => {
    if (destroyed || prefs.mode === 'off' || !h || !w) return;
    if (isUiTarget(e.target)) return;
    const x = e.clientX, y = e.clientY;

    if (prefs.mode === 'snow') {
      const bin = clamp(Math.floor((x / w) * SNOW_BINS), 0, SNOW_BINS - 1);
      const localH = snowH[bin];
      if (y < h - Math.max(26, localH + 10)) return;
      for (let d = -5; d <= 5; d++) {
        const j = bin + d;
        if (j < 0 || j >= SNOW_BINS) continue;
        if (Math.abs(d) <= 3) {
          const dent = (1 - Math.abs(d) * 0.24) * Math.min(localH * 0.68, 24);
          snowH[j] = Math.max(2.0, snowH[j] - dent);
        } else {
          const cap = snowMax[j] || MAX_SNOW_OPEN;
          snowH[j] = Math.min(cap, snowH[j] + 3.2);
        }
      }
      for (let k = 0; k < 22; k++) {
        const ang = -Math.PI * (0.12 + Math.random() * 0.76);
        const spd = 2.0 + Math.random() * 4.2;
        crunchPuffs.push({
          x: x + (Math.random() - 0.5) * 24,
          y: h - Math.max(4, localH * 0.65),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.5 + Math.random() * 2.8,
          a: 0.94,
        });
      }
      playSnowCrunch();
    } else if (prefs.mode === 'sakura') {
      // Flick clicked petal (and nearby petals) gracefully in the reverse direction!
      let hit = false;
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        const dist = Math.hypot(p.x - x, p.y - y);
        const hitR = Math.max(28, p.s * 2.2);
        if (dist <= hitR) {
          hit = true;
          p.vx = -(p.baseVx * 2.2 + 1.6 + Math.random() * 1.8);
          p.vy = -(1.6 + Math.random() * 1.8);
          p.vRot = (p.vRot >= 0 ? -1 : 1) * (0.14 + Math.random() * 0.12);
          for (let k = 0; k < 5; k++) {
            petalSparks.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.8) * 2.0, r: 1.2 + Math.random() * 1.4, a: 0.85 });
          }
        }
      }
      if (hit) playWindChime(true);
    } else if (prefs.mode === 'firefly') {
      // Click any star/firefly -> launches into a dazzling shooting star, then respawns at its home after 4.5s!
      const now = performance.now();
      let best = null, bestD = 32;
      for (let i = 0; i < stars.length; i++) {
        const m = stars[i];
        if (m.respawnAt > 0 && now < m.respawnAt) continue;
        const d = Math.hypot(m.x - x, m.y - y);
        if (d < bestD) { bestD = d; best = m; }
      }
      if (best) {
        spawnMeteor(best.x, best.y, true);
        best.respawnAt = now + 4500;
        best.fadeIn = 0;
      }
    } else if (prefs.mode === 'rain') {
      // Only press misty cat-paw print on empty glass background (never on selectable text elements!)
      const tag = String(e.target?.tagName || '').toUpperCase();
      if (['P', 'SPAN', 'CODE', 'PRE', 'LI', 'H1', 'H2', 'H3', 'H4', 'IMG', 'SVG', 'PATH', 'STRONG', 'EM'].includes(tag)) return;
      if (pawPrints.length >= 6) pawPrints.shift();
      pawPrints.push({
        x, y,
        size: 24 + Math.random() * 8,
        rot: (Math.random() - 0.5) * 0.65,
        life: 0,
      });
      // Knock loose 2 real sliding drops from the bottom edge of the paw print!
      for (let k = 0; k < 2; k++) {
        if (rollingDrops.length < 48) {
          rollingDrops.push(spawnRollingDrop(false, false, x + (Math.random() - 0.5) * 24, y + 12 + Math.random() * 8));
        }
      }
      playGlassPat();
    }
  };

  const onResize = () => { if (prefs.mode !== 'off') { resizeCanvas(); if (prefs.mode === 'snow') updateSnowCeiling(true); } };
  const onBlur = () => { blurred = true; if (prefs.pauseOnBlur) syncLifecycle(); };
  const onFocus = () => { blurred = false; syncLifecycle(); };
  const onVis = () => syncLifecycle();

  W.addEventListener('resize', onResize, { passive: true });
  W.addEventListener('blur', onBlur);
  W.addEventListener('focus', onFocus);
  W.addEventListener('pointerdown', onPointerDown, { passive: true });
  D.addEventListener('visibilitychange', onVis);

  if (prefs.mode !== 'off') {
    rebuildPools(true);
    syncLifecycle();
    if (prefs.sound) {
      const unlock = () => { syncAudio(); W.removeEventListener('pointerdown', unlock, true); };
      W.addEventListener('pointerdown', unlock, true);
    }
  }

  const api = {
    getPrefs: () => ({ ...prefs }),
    setPrefs: savePrefs,
    destroy: () => {
      destroyed = true;
      removeCanvas();
      stopAudio(true);
      W.removeEventListener('resize', onResize);
      W.removeEventListener('blur', onBlur);
      W.removeEventListener('focus', onFocus);
      W.removeEventListener('pointerdown', onPointerDown);
      D.removeEventListener('visibilitychange', onVis);
      try { delete W.__agPrismAtmosphere; delete G.__agPrismAtmosphere; } catch {}
    },
  };
  W.__agPrismAtmosphere = G.__agPrismAtmosphere = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
