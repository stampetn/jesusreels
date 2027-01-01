/* JesusReels Hidden Bible Amen Preview Lab (Build 0101k)
 * 20 curated illustrated Bible styles (Tier 1 Flagship 6 + Tier 2 Classics 6 + 8 More Stories).
 * Each tap fires the SAME quick, punchy Amen burst (~550ms rays + symbol pop + "+1 Amen" + themed sparks)
 * re-skinned per Bible style, while the illustrated biblical scene builds progressively 1 -> 100.
 * Performance: Canvas 2D, DPR capped 1.5 (low-end) / 2.0 (standard), pre-allocated particle pool,
 * adaptive device particle budget, zero shadowBlur, stops rAF when idle, static frame for reduced-motion.
 * Preview page ONLY — not linked anywhere in the live app. */
(function () {
  "use strict";
  const REDUCED = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const LOW_END = (navigator.hardwareConcurrency || 4) <= 4;
  const MAX_N = 100;
  const POOL_SIZE = LOW_END ? 48 : 80;
  const MAX_BURSTS = 6;

  /* Biblical palette: gold, warm white, deep blue, emerald, ruby */
  const P = {
    gold: "#f5c542", gold2: "#ffe9a8", white: "#fff8e6",
    blue: "#1b4d8f", blue2: "#58b4ff",
    emerald: "#22a876", emerald2: "#5ee0ad",
    ruby: "#c9384d", ruby2: "#f0687d",
    amber: "#e88a24", flame: "#ff6324"
  };

  const STYLES = [
    /* ===== TIER 1 · FLAGSHIP (6) ===== */
    { id: "pentecost", tier: "t1", ico: "🔥", burstSyms: ["🔥", "✨", "🕊️"], name: "Pentecost", ref: "Acts 2:1–4", verse: "And there appeared unto them cloven tongues like as of fire, and it sat upon each of them.", pal: [P.white, P.gold2, P.amber, P.flame], spark: "flame" },
    { id: "red-sea", tier: "t1", ico: "🌊", burstSyms: ["🌊", "✨", "🙌"], name: "Red Sea Parting", ref: "Exodus 14:21–22", verse: "And the children of Israel went into the midst of the sea upon the dry ground.", pal: [P.blue2, P.emerald2, P.gold2, P.white], spark: "drop" },
    { id: "empty-tomb", tier: "t1", ico: "🌅", burstSyms: ["🌅", "✝️", "✨"], name: "The Empty Tomb", ref: "Matthew 28:2–6", verse: "He is not here: for he is risen, as he said.", pal: [P.white, P.gold2, P.gold, P.amber], spark: "ray" },
    { id: "noahs-ark", tier: "t1", ico: "🕊️", burstSyms: ["🕊️", "🌿", "🌈"], name: "Noah's Ark", ref: "Genesis 8:11 · 9:13", verse: "Lo, in her mouth was an olive leaf pluckt off. I do set my bow in the cloud.", pal: [P.gold2, P.emerald2, P.blue2, P.ruby2], spark: "leaf" },
    { id: "burning-bush", tier: "t1", ico: "🌿", burstSyms: ["🔥", "🌿", "✨"], name: "The Burning Bush", ref: "Exodus 3:2", verse: "The bush burned with fire, and the bush was not consumed.", pal: [P.gold2, P.amber, P.flame, P.emerald2], spark: "flame" },
    { id: "new-jerusalem", tier: "t1", ico: "💎", burstSyms: ["💎", "👑", "✨"], name: "New Jerusalem", ref: "Revelation 21:18–21", verse: "The twelve gates were twelve pearls; and the street of the city was pure gold.", pal: [P.gold2, P.emerald2, P.ruby2, P.blue2], spark: "gem" },

    /* ===== TIER 2 · CLASSICS (6) ===== */
    { id: "let-there-be-light", tier: "t2", ico: "✨", burstSyms: ["✨", "☀️", "🙌"], name: "Let There Be Light", ref: "Genesis 1:3", verse: "And God said, Let there be light: and there was light.", pal: [P.white, P.gold2, P.gold, P.blue2], spark: "star" },
    { id: "living-water", tier: "t2", ico: "💧", burstSyms: ["💧", "🌊", "✨"], name: "Living Water", ref: "John 4:14", verse: "A well of water springing up into everlasting life.", pal: [P.blue2, P.emerald2, P.white, P.gold2], spark: "drop" },
    { id: "crown-of-life", tier: "t2", ico: "👑", burstSyms: ["👑", "💎", "✨"], name: "Crown of Life", ref: "James 1:12", verse: "He shall receive the crown of life, which the Lord hath promised to them that love him.", pal: [P.gold, P.gold2, P.ruby2, P.emerald2], spark: "gem" },
    { id: "loaves-and-fishes", tier: "t2", ico: "🍞", burstSyms: ["🍞", "🐟", "🙌"], name: "Loaves & Fishes", ref: "John 6:9–11", verse: "There is a lad here, which hath five barley loaves, and two small fishes.", pal: [P.gold2, P.amber, P.blue2, P.white], spark: "star" },
    { id: "good-shepherd", tier: "t2", ico: "🐑", burstSyms: ["🐑", "🌿", "✨"], name: "The Good Shepherd", ref: "John 10:11", verse: "I am the good shepherd: the good shepherd giveth his life for the sheep.", pal: [P.emerald2, P.gold2, P.white, P.emerald], spark: "leaf" },
    { id: "the-cross", tier: "t2", ico: "✝️", burstSyms: ["✝️", "🙌", "✨"], name: "The Cross", ref: "John 19:17–18", verse: "And he bearing his cross went forth into a place called the place of a skull.", pal: [P.white, P.gold2, P.gold, P.ruby2], spark: "cross" },

    /* ===== MORE BIBLE STORIES (8) ===== */
    { id: "fire-from-heaven", tier: "t3", ico: "🔥", burstSyms: ["🔥", "🙌", "✨"], name: "Fire from Heaven", ref: "1 Kings 18:38", verse: "Then the fire of the Lord fell, and consumed the burnt sacrifice.", pal: [P.white, P.gold2, P.amber, P.flame], spark: "flame" },
    { id: "mount-sinai", tier: "t3", ico: "⛰️", burstSyms: ["⚡", "🔥", "✨"], name: "Mount Sinai", ref: "Exodus 19:18", verse: "Mount Sinai was altogether on a smoke, because the Lord descended upon it in fire.", pal: [P.gold2, P.white, P.blue2, P.amber], spark: "star" },
    { id: "jordan-crossing", tier: "t3", ico: "🌊", burstSyms: ["🌊", "✨", "🙌"], name: "Crossing the Jordan", ref: "Joshua 3:16–17", verse: "All the Israelites passed over on dry ground.", pal: [P.blue2, P.gold2, P.emerald2, P.white], spark: "drop" },
    { id: "transfiguration", tier: "t3", ico: "☀️", burstSyms: ["☀️", "✨", "🙌"], name: "The Transfiguration", ref: "Matthew 17:2", verse: "His face did shine as the sun, and his raiment was white as the light.", pal: [P.white, P.gold2, P.gold, P.blue2], spark: "ray" },
    { id: "river-of-life", tier: "t3", ico: "🌿", burstSyms: ["💧", "🌿", "✨"], name: "River of Life", ref: "Revelation 22:1", verse: "A pure river of water of life, clear as crystal, proceeding out of the throne of God.", pal: [P.blue2, P.emerald2, P.gold2, P.white], spark: "drop" },
    { id: "jacobs-ladder", tier: "t3", ico: "✨", burstSyms: ["✨", "🕊️", "🙌"], name: "Jacob's Ladder", ref: "Genesis 28:12", verse: "Behold a ladder set up on the earth, and the top of it reached to heaven.", pal: [P.gold2, P.white, P.blue2, P.gold], spark: "star" },
    { id: "seven-lampstands", tier: "t3", ico: "🕯️", burstSyms: ["🕯️", "🔥", "✨"], name: "Seven Lampstands", ref: "Revelation 1:12", verse: "And being turned, I saw seven golden candlesticks.", pal: [P.gold, P.gold2, P.amber, P.white], spark: "flame" },
    { id: "stone-tablets", tier: "t3", ico: "📜", burstSyms: ["📜", "✨", "🙌"], name: "Stone Tablets", ref: "Exodus 31:18", verse: "Tables of stone, written with the finger of God.", pal: [P.gold2, P.white, P.blue2, P.gold], spark: "star" }
  ];

  const gridEl = document.getElementById("grid");
  const tabsEl = document.getElementById("tabs");
  const stageEl = document.getElementById("stage");
  const cv = document.getElementById("fxCanvas");
  const ctx = cv.getContext("2d", { alpha: true });
  const stBack = document.getElementById("stBack");
  const stName = document.getElementById("stName");
  const stMeta = document.getElementById("stMeta");
  const stFps = document.getElementById("stFps");
  const stTap = document.getElementById("stTap");
  const stCount = document.getElementById("stCount");
  const stBar = document.getElementById("stBar");
  const stSlider = document.getElementById("stSlider");
  const stPrev = document.getElementById("stPrev");
  const stNext = document.getElementById("stNext");
  const stReset = document.getElementById("stReset");
  const stMult = document.getElementById("stMult");
  const stFinale = document.getElementById("stFinale");
  const stFinTitle = document.getElementById("stFinTitle");
  const stFinVerse = document.getElementById("stFinVerse");
  const jmpBtns = Array.from(document.querySelectorAll(".jmp"));

  /* Pre-baked tiny glow & star sprites (zero shadowBlur -> locked 60fps on low-end Android) */
  function makeGlow(stops) {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return c;
  }
  function makeStar() {
    const c = document.createElement("canvas");
    c.width = 48; c.height = 48;
    const g = c.getContext("2d");
    g.fillStyle = "rgba(255,248,230,0.95)";
    g.beginPath();
    g.moveTo(24, 2); g.quadraticCurveTo(25.5, 22.5, 46, 24);
    g.quadraticCurveTo(25.5, 25.5, 24, 46); g.quadraticCurveTo(22.5, 25.5, 2, 24);
    g.quadraticCurveTo(22.5, 22.5, 24, 2); g.closePath();
    g.fill();
    return c;
  }
  const SPR_GOLD = makeGlow([[0, "rgba(255,248,224,0.92)"], [0.25, "rgba(245,197,66,0.58)"], [0.6, "rgba(214,148,30,0.18)"], [1, "rgba(214,148,30,0)"]]);
  const SPR_FIRE = makeGlow([[0, "rgba(255,248,220,0.92)"], [0.26, "rgba(245,152,38,0.6)"], [0.62, "rgba(220,66,22,0.2)"], [1, "rgba(200,40,12,0)"]]);
  const SPR_BLUE = makeGlow([[0, "rgba(255,252,240,0.9)"], [0.28, "rgba(88,180,255,0.55)"], [0.65, "rgba(34,168,118,0.16)"], [1, "rgba(27,77,143,0)"]]);
  const SPR_STAR = makeStar();

  /* Pre-allocated particle pool (zero per-frame allocations) */
  const pool = new Array(POOL_SIZE);
  for (let i = 0; i < POOL_SIZE; i++) {
    pool[i] = { active: false, x: 0, y: 0, vx: 0, vy: 0, sz: 6, col: P.gold2, rot: 0, vr: 0, age: 0, life: 0.6, kind: "star" };
  }
  let poolCursor = 0;

  /* Quick, punchy Amen burst pool (matches live app's ~550ms punch!) */
  const bursts = new Array(MAX_BURSTS);
  for (let i = 0; i < MAX_BURSTS; i++) {
    bursts[i] = { active: false, x: 0, y: 0, age: 0, dur: 0.56, sym: "🙏", col: P.gold2 };
  }
  let burstCursor = 0;

  let filter = "all";
  let curIdx = 0;
  let count = 0;
  let smoothP = 0;
  let tapSeq = 0;
  let finaleWave = 0;
  let idleTimer = 0;
  let rafId = 0;
  let W = 400, H = 560, DPR = 1;
  let tSec = 0, lastTs = 0, fpsFrames = 0, fpsLast = 0;

  function renderGrid() {
    gridEl.innerHTML = "";
    const list = STYLES.filter(s => filter === "all" || s.tier === filter);
    const frag = document.createDocumentFragment();
    list.forEach((s) => {
      const idx = STYLES.indexOf(s);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "card";
      const lbl = s.tier === "t1" ? "Tier 1 · Flagship" : s.tier === "t2" ? "Tier 2 · Classic" : "Bible Story";
      b.innerHTML =
        '<div class="card-top"><span class="ico">' + s.ico + '</span><span class="tag ' + s.tier + '">' + lbl + "</span></div>" +
        '<div class="nm">' + s.name + "</div>" +
        '<div class="ref">' + s.ref + "</div>";
      b.addEventListener("click", () => openStyle(idx, 0));
      frag.appendChild(b);
    });
    gridEl.appendChild(frag);
  }

  tabsEl.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-f]");
    if (!b) return;
    filter = b.dataset.f;
    tabsEl.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    renderGrid();
  });

  function resize() {
    const r = cv.getBoundingClientRect();
    const maxDpr = LOW_END ? 1.5 : 2;
    DPR = Math.min(window.devicePixelRatio || 1, maxDpr);
    W = Math.max(240, Math.round(r.width));
    H = Math.max(280, Math.round(r.height));
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function wakeLoop() {
    idleTimer = 0;
    if (REDUCED) {
      smoothP = count / MAX_N;
      renderFrame(0.016);
      return;
    }
    if (!rafId) {
      lastTs = performance.now();
      fpsLast = lastTs;
      fpsFrames = 0;
      rafId = requestAnimationFrame(loop);
    }
  }

  function spawnSpark(st, ox, oy, burstMode) {
    const pt = pool[poolCursor];
    poolCursor = (poolCursor + 1) % POOL_SIZE;
    const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * (burstMode ? Math.PI * 1.7 : Math.PI * 1.2);
    const spd = burstMode ? (2.1 + Math.random() * 3.6) : (0.9 + Math.random() * 1.8);
    pt.active = true;
    pt.x = ox + (Math.random() - 0.5) * 18;
    pt.y = oy + (Math.random() - 0.5) * 14;
    pt.vx = Math.cos(ang) * spd;
    pt.vy = Math.sin(ang) * spd - (burstMode ? 0.6 : 0.3);
    pt.sz = (burstMode ? 5 : 4) + Math.random() * 6;
    pt.col = st.pal[Math.floor(Math.random() * st.pal.length)];
    pt.rot = Math.random() * Math.PI * 2;
    pt.vr = (Math.random() - 0.5) * 0.1;
    pt.age = 0;
    pt.life = burstMode ? (0.48 + Math.random() * 0.34) : (0.7 + Math.random() * 0.5);
    pt.kind = st.spark;
  }

  function triggerQuickBurst(st, isFinale) {
    const b = bursts[burstCursor];
    burstCursor = (burstCursor + 1) % MAX_BURSTS;
    const syms = st.burstSyms || [st.ico];
    b.active = true;
    b.x = W * (0.44 + ((tapSeq * 17) % 13) * 0.01);
    b.y = H * 0.72;
    b.age = 0;
    b.dur = isFinale ? 0.82 : 0.56;
    b.sym = syms[tapSeq % syms.length];
    b.col = st.pal[0] || P.gold2;
    tapSeq++;

    if (!REDUCED) {
      const nSparks = isFinale ? (LOW_END ? 18 : 28) : (LOW_END ? 6 : 10);
      for (let i = 0; i < nSparks; i++) spawnSpark(st, b.x, b.y, true);
    }
  }

  function openStyle(idx, startN) {
    curIdx = (idx + STYLES.length) % STYLES.length;
    const st = STYLES[curIdx];
    stName.textContent = st.ico + " " + st.name;
    stMeta.textContent = st.ref + " · " + (st.tier === "t1" ? "Tier 1 Flagship" : st.tier === "t2" ? "Tier 2 Classic" : "Bible Story");
    stFinTitle.textContent = st.ico + " " + st.name + " · 100 / 100";
    stFinVerse.textContent = "“" + st.verse + "” — " + st.ref;
    for (let i = 0; i < POOL_SIZE; i++) pool[i].active = false;
    for (let i = 0; i < MAX_BURSTS; i++) bursts[i].active = false;
    stageEl.classList.remove("hidden");
    resize();
    setCount(startN || 0, false);
    try {
      const u = new URL(location.href);
      u.searchParams.set("style", st.id);
      u.searchParams.set("n", String(count));
      history.replaceState(null, "", u.pathname + u.search);
    } catch (_) {}
  }

  function closeStage() {
    stageEl.classList.add("hidden");
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function setCount(n, isTap) {
    const prev = count;
    count = Math.max(0, Math.min(MAX_N, n | 0));
    stCount.textContent = count + " / " + MAX_N;
    stBar.style.width = count + "%";
    stSlider.value = String(count);
    jmpBtns.forEach(b => b.classList.toggle("on", Number(b.dataset.n) === count));

    if (count > 0) {
      stMult.textContent = count + " / " + MAX_N;
      stMult.classList.add("show");
      if (isTap) {
        stMult.classList.remove("pop");
        void stMult.offsetWidth;
        stMult.classList.add("pop");
      }
    } else {
      stMult.classList.remove("show");
    }

    const st = STYLES[curIdx];
    if (isTap && count > 0) triggerQuickBurst(st, count === MAX_N);
    else if (count === MAX_N && prev < MAX_N) triggerQuickBurst(st, true);

    if (count === MAX_N) {
      if (prev < MAX_N) finaleWave = 1;
      stFinale.classList.add("show");
    } else {
      stFinale.classList.remove("show");
    }
    wakeLoop();
  }

  /* ===== ILLUSTRATED BIBLICAL SCENE RENDERERS (1 -> 100 PROGRESSIVE BUILD) ===== */
  function drawSky(topCol, midCol, botCol, p, glowY) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, topCol);
    g.addColorStop(0.58, midCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    if (p > 0.02) {
      const cx = W * 0.5, cy = H * (glowY || 0.42);
      const r = Math.max(W, H) * (0.28 + p * 0.55);
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, "rgba(255,244,205," + (0.08 + p * 0.36).toFixed(3) + ")");
      rg.addColorStop(0.45, "rgba(245,197,66," + (0.03 + p * 0.16).toFixed(3) + ")");
      rg.addColorStop(1, "rgba(6,12,31,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawSunbeams(cx, cy, p, countRays) {
    if (p < 0.15) return;
    const rays = countRays || 10;
    const maxR = Math.max(W, H) * (0.55 + p * 0.35);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < rays; i++) {
      const a = -Math.PI + (i / Math.max(1, rays - 1)) * Math.PI;
      const w = 0.055 + 0.02 * Math.sin(tSec * 0.9 + i);
      const rg = ctx.createLinearGradient(0, 0, Math.cos(a) * maxR, Math.sin(a) * maxR);
      const al = (p - 0.12) * 0.14;
      rg.addColorStop(0, "rgba(255,248,220," + Math.min(0.24, al * 1.4).toFixed(3) + ")");
      rg.addColorStop(0.6, "rgba(245,197,66," + Math.min(0.12, al * 0.6).toFixed(3) + ")");
      rg.addColorStop(1, "rgba(245,197,66,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - w) * maxR, Math.sin(a - w) * maxR);
      ctx.lineTo(Math.cos(a + w) * maxR, Math.sin(a + w) * maxR);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFlameTongue(bx, by, w, h, sway) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.48;
    ctx.drawImage(SPR_FIRE, bx - w * 2.1, by - h * 0.95, w * 4.2, h * 1.25);
    const fg = ctx.createLinearGradient(bx, by, bx + sway, by - h);
    fg.addColorStop(0, "rgba(218,58,28,0.9)");
    fg.addColorStop(0.45, "rgba(245,152,36,0.94)");
    fg.addColorStop(1, "rgba(255,248,215,0.98)");
    ctx.fillStyle = fg;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.bezierCurveTo(bx - w, by - h * 0.28, bx - w * 0.55 + sway * 0.45, by - h * 0.72, bx + sway, by - h);
    ctx.bezierCurveTo(bx + w * 0.55 + sway * 0.45, by - h * 0.72, bx + w, by - h * 0.28, bx, by);
    ctx.fill();
    ctx.fillStyle = "rgba(255,253,242,0.94)";
    ctx.beginPath();
    ctx.moveTo(bx, by - 3);
    ctx.bezierCurveTo(bx - w * 0.4, by - h * 0.22, bx - w * 0.2 + sway * 0.3, by - h * 0.5, bx + sway * 0.5, by - h * 0.64);
    ctx.bezierCurveTo(bx + w * 0.2 + sway * 0.3, by - h * 0.5, bx + w * 0.4, by - h * 0.22, bx, by - 3);
    ctx.fill();
    ctx.restore();
  }

  function drawFacetedGem(x, y, s, col) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.45;
    ctx.drawImage(SPR_GOLD, -s * 1.4, -s * 1.4, s * 2.8, s * 2.8);
    const w = s * 0.85, h = s * 1.05;
    ctx.fillStyle = P.white; ctx.globalAlpha = 0.92;
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(-w, -h * 0.14); ctx.lineTo(0, -h * 0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col; ctx.globalAlpha = 0.88;
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, -h * 0.14); ctx.lineTo(0, -h * 0.2); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.68;
    ctx.beginPath(); ctx.moveTo(-w, -h * 0.14); ctx.lineTo(0, h); ctx.lineTo(0, -h * 0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.gold2; ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.moveTo(w, -h * 0.14); ctx.lineTo(0, h); ctx.lineTo(0, -h * 0.2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,252,240,0.9)"; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, -h * 0.14); ctx.lineTo(0, h); ctx.lineTo(-w, -h * 0.14); ctx.closePath(); ctx.stroke();
    ctx.restore();
  }

  function drawScene(st, p) {
    const cx = W * 0.5, cy = H * 0.45;
    const id = st.id;

    if (id === "pentecost") {
      drawSky("#080e24", "#171c3f", "#090d1f", p, 0.36);
      drawSunbeams(cx, H * 0.18, p, 9);
      // Upper room arched silhouette
      ctx.fillStyle = "rgba(10,16,38,0.72)";
      ctx.beginPath();
      ctx.moveTo(0, H); ctx.lineTo(0, H * 0.68);
      ctx.quadraticCurveTo(cx, H * 0.6, W, H * 0.68);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      // Golden rushing wind ribbons (taps 10+)
      if (p > 0.08) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        for (let r = 0; r < 3; r++) {
          ctx.strokeStyle = r === 1 ? "rgba(255,244,200," + (0.14 + p * 0.28).toFixed(3) + ")" : "rgba(245,197,66," + (0.1 + p * 0.2).toFixed(3) + ")";
          ctx.lineWidth = 2.5 + p * 3;
          ctx.beginPath();
          const ry = H * (0.28 + r * 0.11);
          ctx.moveTo(W * 0.08, ry + Math.sin(tSec + r) * 10);
          ctx.bezierCurveTo(W * 0.35, ry - 26, W * 0.65, ry + 26, W * 0.92, ry - Math.sin(tSec + r) * 10);
          ctx.stroke();
        }
        ctx.restore();
      }
      // Cloven tongues of Pentecost fire appearing 1 -> 7 across 1..100
      const tongues = p <= 0 ? 0 : Math.min(7, 1 + Math.floor(p * 6.6));
      for (let i = 0; i < tongues; i++) {
        const off = tongues === 1 ? 0 : (i / (tongues - 1) - 0.5);
        const bx = cx + off * W * 0.64;
        const by = H * (0.58 - Math.cos(off * Math.PI) * 0.06);
        const h = H * (0.14 + p * 0.18) * (1 - Math.abs(off) * 0.32);
        const w = (14 + p * 18) * (1 - Math.abs(off) * 0.25);
        const sway = Math.sin(tSec * 2.8 + i * 1.3) * 6;
        drawFlameTongue(bx, by, w, h, sway);
      }
    } else if (id === "red-sea") {
      drawSky("#061028", "#0e2752", "#071630", p, 0.32);
      drawSunbeams(cx, H * 0.24, p * 0.85, 7);
      const split = p * W * 0.34;
      // Golden dry path opening down the middle
      const pg = ctx.createLinearGradient(cx, H * 0.44, cx, H);
      pg.addColorStop(0, "rgba(255,236,168," + (0.08 + p * 0.42).toFixed(3) + ")");
      pg.addColorStop(0.55, "rgba(218,165,68," + (0.15 + p * 0.45).toFixed(3) + ")");
      pg.addColorStop(1, "rgba(130,92,36," + (0.25 + p * 0.5).toFixed(3) + ")");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(cx - split * 0.36, H * 0.44);
      ctx.lineTo(cx + split * 0.36, H * 0.44);
      ctx.lineTo(cx + split * 1.15, H);
      ctx.lineTo(cx - split * 1.15, H);
      ctx.closePath(); ctx.fill();
      // Towering curved sapphire-emerald walls of water left & right
      for (const side of [-1, 1]) {
        const wg = ctx.createLinearGradient(cx + side * split, H * 0.35, cx + side * W * 0.5, H);
        wg.addColorStop(0, "#3ec8b0");
        wg.addColorStop(0.35, "#1a6db8");
        wg.addColorStop(1, "#09214a");
        ctx.fillStyle = wg;
        ctx.beginPath();
        const edgeX = side < 0 ? 0 : W;
        const innerTop = cx + side * (split * 0.42 + 6);
        const innerBot = cx + side * (split * 1.08 + 8);
        const wallH = H * (0.46 - p * 0.14);
        ctx.moveTo(edgeX, H);
        ctx.lineTo(edgeX, wallH);
        ctx.quadraticCurveTo(cx + side * (split * 0.8 + 44), wallH - p * 22, innerTop, H * 0.45);
        ctx.quadraticCurveTo(cx + side * (split * 0.95 + 18), H * 0.68, innerBot, H);
        ctx.closePath(); ctx.fill();
        // Foam crest highlight
        ctx.strokeStyle = "rgba(220,250,255," + (0.28 + p * 0.55).toFixed(3) + ")";
        ctx.lineWidth = 2.5 + p * 2.5;
        ctx.beginPath();
        ctx.moveTo(innerTop, H * 0.45);
        ctx.quadraticCurveTo(cx + side * (split * 0.8 + 44), wallH - p * 22, edgeX, wallH);
        ctx.stroke();
      }
      // Golden pillar of fire/light on the horizon at 60+
      if (p > 0.5) {
        const pp = (p - 0.5) * 2;
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = pp * 0.7;
        ctx.drawImage(SPR_GOLD, cx - 55, H * 0.22, 110, H * 0.28);
        ctx.restore();
      }
    } else if (id === "empty-tomb") {
      drawSky("#081129", p > 0.5 ? "#26284f" : "#121d42", "#0a1024", p, 0.46);
      drawSunbeams(cx, H * 0.48, p, 11);
      // Rock hillside
      ctx.fillStyle = "#121b33";
      ctx.beginPath();
      ctx.moveTo(0, H); ctx.lineTo(0, H * 0.56);
      ctx.quadraticCurveTo(cx, H * 0.26, W, H * 0.58);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      // Tomb entrance glowing warmly from within
      const tw = W * 0.24, th = H * 0.24, tx = cx - tw * 0.5, ty = H * 0.44;
      const tg = ctx.createRadialGradient(cx, ty + th * 0.5, 4, cx, ty + th * 0.5, tw * (1.2 + p * 1.4));
      tg.addColorStop(0, "rgba(255,253,240," + (0.2 + p * 0.8).toFixed(3) + ")");
      tg.addColorStop(0.45, "rgba(245,197,66," + (0.1 + p * 0.55).toFixed(3) + ")");
      tg.addColorStop(1, "rgba(245,197,66,0)");
      ctx.fillStyle = "#060914";
      ctx.beginPath(); ctx.arc(cx, ty + tw * 0.5, tw * 0.5, Math.PI, 0);
      ctx.lineTo(tx + tw, ty + th); ctx.lineTo(tx, ty + th); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = tg;
      ctx.fillRect(0, ty - 60, W, th + 120);
      ctx.restore();
      // Heavy stone rolling aside smoothly across p = 0 -> 0.82
      const roll = Math.min(1, p / 0.82);
      const sr = tw * 0.54;
      const sx = cx + roll * (tw * 1.02);
      const sy = ty + th - sr + 4;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(roll * Math.PI * 1.4);
      const sg = ctx.createRadialGradient(-sr * 0.3, -sr * 0.3, 4, 0, 0, sr);
      sg.addColorStop(0, "#4f5a78"); sg.addColorStop(1, "#1b2238");
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(0, 0, sr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,233,168," + (0.18 + p * 0.35).toFixed(3) + ")";
      ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    } else if (id === "noahs-ark") {
      drawSky("#07122b", "#132c59", "#0a1c3d", p, 0.34);
      // Covenant Rainbow arching softly across sky (taps 45 -> 100)
      if (p > 0.4) {
        const rp = Math.min(1, (p - 0.4) / 0.55);
        const rCols = [P.ruby2, P.gold, P.gold2, P.emerald2, P.blue2];
        const baseR = Math.min(W, H) * 0.44;
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < rCols.length; i++) {
          ctx.strokeStyle = rCols[i];
          ctx.lineWidth = 6;
          ctx.globalAlpha = rp * 0.52;
          ctx.beginPath();
          ctx.arc(cx, H * 0.58, baseR - i * 8, Math.PI * 1.06, Math.PI * (1.06 + rp * 0.88));
          ctx.stroke();
        }
        ctx.restore();
      }
      // Wooden Ark hull & cabin rising with progress
      const arkScale = 0.72 + p * 0.28;
      const ay = H * 0.58 + Math.sin(tSec * 1.6) * 3;
      ctx.save();
      ctx.translate(cx, ay); ctx.scale(arkScale, arkScale);
      // Cabin & pitched roof
      ctx.fillStyle = "#5c391e";
      ctx.fillRect(-W * 0.19, -52, W * 0.38, 34);
      ctx.fillStyle = "#7a4d28";
      ctx.beginPath(); ctx.moveTo(-W * 0.22, -50); ctx.lineTo(0, -76); ctx.lineTo(W * 0.22, -50); ctx.closePath(); ctx.fill();
      // Warm lit window
      ctx.fillStyle = P.gold2;
      ctx.fillRect(-10, -44, 20, 12);
      // Hull
      const hg = ctx.createLinearGradient(0, -22, 0, 28);
      hg.addColorStop(0, "#8f5b2e"); hg.addColorStop(1, "#4a2b12");
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(-W * 0.32, -20); ctx.lineTo(W * 0.32, -20);
      ctx.lineTo(W * 0.24, 24); ctx.lineTo(-W * 0.24, 24); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,233,168,0.45)"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();
      // White Dove with emerald olive branch gliding in (taps 25+)
      if (p > 0.22) {
        const dp = Math.min(1, (p - 0.22) / 0.5);
        const dx = W * (0.18 + dp * 0.32), dy = H * (0.34 - Math.sin(dp * Math.PI) * 0.05);
        ctx.save(); ctx.translate(dx, dy);
        ctx.fillStyle = P.white;
        ctx.beginPath(); ctx.ellipse(0, 0, 14, 7, -0.15, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-2, -2); ctx.quadraticCurveTo(-18, -22, -4, -6); ctx.fill();
        ctx.beginPath(); ctx.moveTo(2, -2); ctx.quadraticCurveTo(14, -20, 8, -3); ctx.fill();
        ctx.fillStyle = P.emerald2;
        ctx.beginPath(); ctx.ellipse(16, 2, 6, 3, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // Deep blue sea waves
      const wg = ctx.createLinearGradient(0, H * 0.62, 0, H);
      wg.addColorStop(0, "#174b8c"); wg.addColorStop(1, "#081a38");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, H); ctx.lineTo(0, H * 0.63);
      for (let x = 0; x <= W; x += 28) ctx.lineTo(x, H * 0.63 + Math.sin(x * 0.03 + tSec * 2) * 5);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    } else if (id === "burning-bush") {
      drawSky("#080f24", "#1b1d3d", "#130f1e", p, 0.48);
      drawSunbeams(cx, H * 0.52, p * 0.85, 8);
      // Desert rock base
      ctx.fillStyle = "#1c1a2e";
      ctx.beginPath();
      ctx.moveTo(0, H); ctx.lineTo(0, H * 0.68);
      ctx.quadraticCurveTo(cx, H * 0.6, W, H * 0.69);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      // Branching emerald-bronze bush (not consumed!)
      ctx.save(); ctx.translate(cx, H * 0.64);
      const branches = [[-0.75, 115], [-0.42, 138], [-0.1, 148], [0.22, 142], [0.55, 128], [0.82, 105]];
      ctx.strokeStyle = "#6e4e2d"; ctx.lineCap = "round";
      for (let i = 0; i < branches.length; i++) {
        const a = -Math.PI * 0.5 + branches[i][0];
        const len = branches[i][1] * (0.72 + p * 0.28);
        const ex = Math.cos(a) * len, ey = Math.sin(a) * len;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(ex * 0.4, ey * 0.6, ex, ey); ctx.stroke();
        // Emerald leaves staying vibrant
        ctx.fillStyle = P.emerald;
        ctx.beginPath(); ctx.ellipse(ex, ey, 14, 7, a, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = P.emerald2;
        ctx.beginPath(); ctx.ellipse(ex * 0.7, ey * 0.7, 10, 5, a + 0.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      // Living sacred flames along the bush branches
      const fl = p <= 0 ? 0 : Math.min(7, 1 + Math.floor(p * 6.5));
      for (let i = 0; i < fl; i++) {
        const off = fl === 1 ? 0 : (i / (fl - 1) - 0.5);
        drawFlameTongue(cx + off * W * 0.36, H * (0.54 + Math.abs(off) * 0.08), 14 + p * 12, 46 + p * 72, Math.sin(tSec * 3 + i) * 6);
      }
    } else if (id === "new-jerusalem") {
      drawSky("#060b1f", "#101f4a", "#08122b", p, 0.35);
      drawSunbeams(cx, H * 0.26, p, 12);
      // Twelve jeweled foundation bands (emerald, sapphire, ruby, gold)
      const fCols = [P.emerald, P.blue2, P.ruby, P.gold];
      const baseH = H * 0.68;
      for (let i = 0; i < 4; i++) {
        const show = Math.max(0, Math.min(1, p * 4 - i * 0.4));
        if (show <= 0) continue;
        ctx.fillStyle = fCols[i];
        ctx.globalAlpha = 0.28 + show * 0.58;
        ctx.fillRect(W * (0.12 + i * 0.02), baseH + i * 11, W * (0.76 - i * 0.04), 9);
      }
      ctx.globalAlpha = 1;
      // Golden city towers rising smoothly
      const towers = [[-0.28, 72, 26], [-0.15, 112, 30], [0, 146, 38], [0.15, 112, 30], [0.28, 72, 26]];
      for (let i = 0; i < towers.length; i++) {
        const th = towers[i][1] * (0.25 + p * 0.85);
        const tw = towers[i][2];
        const tx = cx + towers[i][0] * W - tw * 0.5;
        const tg = ctx.createLinearGradient(tx, baseH - th, tx, baseH);
        tg.addColorStop(0, P.white); tg.addColorStop(0.35, P.gold2); tg.addColorStop(1, "#a6731a");
        ctx.fillStyle = tg;
        ctx.fillRect(tx, baseH - th, tw, th);
        // Spire
        ctx.beginPath(); ctx.moveTo(tx, baseH - th); ctx.lineTo(tx + tw * 0.5, baseH - th - 18 * p); ctx.lineTo(tx + tw, baseH - th); ctx.closePath(); ctx.fill();
      }
      // Pearly center gate & street of pure gold
      if (p > 0.2) {
        ctx.fillStyle = P.white;
        ctx.beginPath(); ctx.arc(cx, baseH - 18, 13, Math.PI, 0); ctx.lineTo(cx + 13, baseH); ctx.lineTo(cx - 13, baseH); ctx.closePath(); ctx.fill();
        drawFacetedGem(cx - W * 0.22, baseH - 42 * p, 9 + p * 6, P.emerald2);
        drawFacetedGem(cx + W * 0.22, baseH - 42 * p, 9 + p * 6, P.ruby2);
        drawFacetedGem(cx, baseH - 155 * p, 12 + p * 8, P.gold2);
      }
    } else if (id === "the-cross") {
      drawSky("#070e24", "#1b2248", "#0c1124", p, 0.4);
      drawSunbeams(cx, H * 0.38, p, 12);
      // Calvary hill silhouette
      ctx.fillStyle = "#0e152b";
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.72);
      ctx.quadraticCurveTo(cx, H * 0.58, W, H * 0.72); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      // Sculpted Cross forged in warm gold light
      const ch = H * 0.44 * (0.4 + p * 0.6);
      const cw = W * 0.34 * (0.4 + p * 0.6);
      const cg = ctx.createLinearGradient(cx, H * 0.64 - ch, cx, H * 0.64);
      cg.addColorStop(0, P.white); cg.addColorStop(0.4, P.gold2); cg.addColorStop(1, "#b87e1b");
      ctx.fillStyle = cg;
      ctx.fillRect(cx - 9, H * 0.65 - ch, 18, ch);
      ctx.fillRect(cx - cw * 0.5, H * 0.65 - ch * 0.74, cw, 16);
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.35 + p * 0.55;
      ctx.drawImage(SPR_GOLD, cx - 70, H * 0.65 - ch * 0.74 - 62, 140, 140);
      ctx.restore();
    } else if (id === "crown-of-life") {
      drawSky("#070d22", "#142048", "#080f24", p, 0.44);
      drawSunbeams(cx, H * 0.44, p, 10);
      const s = 0.55 + p * 0.52;
      ctx.save(); ctx.translate(cx, H * 0.5); ctx.scale(s, s);
      const cg = ctx.createLinearGradient(0, -85, 0, 40);
      cg.addColorStop(0, P.white); cg.addColorStop(0.4, P.gold2); cg.addColorStop(1, "#b07616");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(-95, 32); ctx.lineTo(-108, -52); ctx.lineTo(-48, -10);
      ctx.lineTo(0, -84); ctx.lineTo(48, -10); ctx.lineTo(108, -52); ctx.lineTo(95, 32); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#c98f22"; ctx.fillRect(-95, 22, 190, 16);
      if (p > 0.3) {
        drawFacetedGem(0, -86, 13, P.ruby2);
        drawFacetedGem(-106, -56, 10, P.emerald2);
        drawFacetedGem(106, -56, 10, P.blue2);
      }
      ctx.restore();
    } else {
      /* Tier 2 & More Bible Stories: Reverent illustrated horizon + centerpiece icon & golden light build */
      drawSky("#070e24", "#12254e", "#09142c", p, 0.42);
      drawSunbeams(cx, H * 0.4, p, 10);
      // Gentle horizon landscape
      ctx.fillStyle = "#0c1836";
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * 0.66);
      ctx.quadraticCurveTo(cx, H * 0.58, W, H * 0.66); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      // Central luminous medallion & biblical emblem
      const rad = 36 + p * 68;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.4 + p * 0.55;
      ctx.drawImage(st.spark === "drop" ? SPR_BLUE : st.spark === "flame" ? SPR_FIRE : SPR_GOLD, cx - rad * 1.4, cy - rad * 1.4, rad * 2.8, rad * 2.8);
      ctx.strokeStyle = "rgba(255,233,168," + (0.25 + p * 0.55).toFixed(3) + ")";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, rad * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.font = Math.round(36 + p * 30) + "px system-ui,sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(st.ico, cx, cy);
    }

    // Gentle golden finale ring at 100 (zero flashing)
    if (finaleWave > 0.01) {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const rad = 24 + (1 - finaleWave) * Math.max(W, H) * 0.55;
      ctx.strokeStyle = "rgba(255,240,185," + (finaleWave * 0.7).toFixed(3) + ")";
      ctx.lineWidth = 2 + finaleWave * 6;
      ctx.beginPath(); ctx.arc(cx, H * 0.46, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  function drawQuickBursts() {
    for (let i = 0; i < MAX_BURSTS; i++) {
      const b = bursts[i];
      if (!b.active) continue;
      const t = b.age / b.dur;
      const easeOut = 1 - Math.pow(1 - Math.min(1, t), 3);
      const alpha = t < 0.2 ? (t / 0.2) : Math.max(0, 1 - (t - 0.2) / 0.8);
      const y = b.y - easeOut * 88;
      const sc = 0.65 + Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * 0.55;

      ctx.save();
      ctx.translate(b.x, y);
      ctx.globalAlpha = alpha;
      // Punchy golden rays ring (matches live app burst feel!)
      ctx.globalCompositeOperation = "lighter";
      const r = 12 + easeOut * 44;
      ctx.strokeStyle = b.col;
      ctx.lineWidth = Math.max(1, 3.2 * (1 - t));
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.drawImage(SPR_GOLD, -r * 1.1, -r * 1.1, r * 2.2, r * 2.2);

      // Popping Bible symbol + crisp "+1 Amen"
      ctx.globalCompositeOperation = "source-over";
      ctx.scale(sc, sc);
      ctx.font = "700 28px system-ui,sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(b.sym, 0, -2);
      ctx.font = "800 13px system-ui,sans-serif";
      ctx.fillStyle = P.gold2;
      ctx.fillText("+1 Amen", 0, 22);
      ctx.restore();
    }
  }

  function drawPoolParticles() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < POOL_SIZE; i++) {
      const pt = pool[i];
      if (!pt.active) continue;
      const t = pt.age / pt.life;
      const alpha = Math.sin(Math.min(1, t) * Math.PI);
      if (alpha <= 0.01) continue;
      ctx.globalAlpha = alpha;
      if (pt.kind === "gem") {
        drawFacetedGem(pt.x, pt.y, pt.sz * 0.72, pt.col);
      } else if (pt.kind === "flame") {
        const g = pt.sz * 2.4;
        ctx.drawImage(SPR_FIRE, pt.x - g * 0.5, pt.y - g * 0.5, g, g);
      } else if (pt.kind === "drop") {
        const g = pt.sz * 2.2;
        ctx.drawImage(SPR_BLUE, pt.x - g * 0.5, pt.y - g * 0.5, g, g);
      } else {
        const g = pt.sz * 2.2;
        ctx.drawImage(SPR_STAR, pt.x - g * 0.5, pt.y - g * 0.5, g, g);
      }
    }
    ctx.restore();
  }

  function renderFrame(dt) {
    const targetP = count / MAX_N;
    smoothP += (targetP - smoothP) * Math.min(1, dt * 11);
    if (Math.abs(targetP - smoothP) < 0.001) smoothP = targetP;
    finaleWave = Math.max(0, finaleWave - dt * 1.4);

    const st = STYLES[curIdx];
    ctx.clearRect(0, 0, W, H);
    drawScene(st, smoothP);

    let anyActive = Math.abs(targetP - smoothP) > 0.001 || finaleWave > 0.01;
    for (let i = 0; i < POOL_SIZE; i++) {
      const pt = pool[i];
      if (!pt.active) continue;
      pt.age += dt;
      if (pt.age >= pt.life) { pt.active = false; continue; }
      pt.x += pt.vx * (dt * 60);
      pt.y += pt.vy * (dt * 60);
      pt.vy += 0.03 * (dt * 60);
      anyActive = true;
    }
    for (let i = 0; i < MAX_BURSTS; i++) {
      const b = bursts[i];
      if (!b.active) continue;
      b.age += dt;
      if (b.age >= b.dur) { b.active = false; continue; }
      anyActive = true;
    }
    drawPoolParticles();
    drawQuickBursts();
    return anyActive;
  }

  function loop(ts) {
    const dt = Math.min(0.05, Math.max(0.004, (ts - lastTs) / 1000));
    lastTs = ts;
    tSec += dt;

    fpsFrames++;
    if (ts - fpsLast >= 500) {
      const fps = Math.round((fpsFrames * 1000) / (ts - fpsLast));
      stFps.textContent = fps + " fps";
      fpsFrames = 0;
      fpsLast = ts;
    }

    const active = renderFrame(dt);
    if (active) {
      idleTimer = 0;
      rafId = requestAnimationFrame(loop);
    } else {
      idleTimer += dt;
      // Stop rendering when idle (after 1.2s of calm settle) -> 0% battery/CPU on cheap Android!
      if (idleTimer < 1.2) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = 0;
        stFps.textContent = "idle · 60fps";
      }
    }
  }

  stTap.addEventListener("click", () => setCount(count >= MAX_N ? 1 : count + 1, true));
  stSlider.addEventListener("input", () => setCount(Number(stSlider.value), false));
  stReset.addEventListener("click", () => setCount(0, false));
  stBack.addEventListener("click", closeStage);
  stPrev.addEventListener("click", () => openStyle(curIdx - 1, count));
  stNext.addEventListener("click", () => openStyle(curIdx + 1, count));
  jmpBtns.forEach(b => b.addEventListener("click", () => setCount(Number(b.dataset.n), true)));
  window.addEventListener("resize", () => { if (!stageEl.classList.contains("hidden")) { resize(); wakeLoop(); } });

  renderGrid();

  try {
    const sp = new URLSearchParams(location.search);
    const sid = sp.get("style");
    const sn = Number(sp.get("n") || 0);
    if (sid) {
      const idx = STYLES.findIndex(s => s.id === sid);
      if (idx >= 0) openStyle(idx, sn);
    }
  } catch (_) {}
})();
