/* Build 0101o: JesusReels TV Full Screen Remote — TEST LINK ONLY (?tvfs=1 enables, ?tvfs=0 disables).
 * STRICT YouTube compliance: YouTube iframe stays untouched, 16:9 centered, ZERO overlays/masks/tap-layers over it.
 * All remote controls (◀ Ch, Ch ▶, 🙏 Amen, ✕ Exit, brief channel name) live exclusively in the dark side strips. */
(function () {
  "use strict";
  try {
    var sp = new URLSearchParams(location.search);
    if (sp.get("tvfs") === "1") localStorage.setItem("jr_tvfs", "1");
    else if (sp.get("tvfs") === "0") localStorage.removeItem("jr_tvfs");
  } catch (e) {}

  var enabled = false;
  try { enabled = localStorage.getItem("jr_tvfs") === "1"; } catch (e) {}
  if (!enabled) return;

  document.body.classList.add("tvfs-enabled");

  var active = false;
  var dismissedInLandscape = false;
  var popTimer = 0;
  var leftEl = null, rightEl = null, popEl = null;

  function tvEl() { return document.getElementById("jrTv"); }
  function isTvOpen() {
    var tv = tvEl();
    return !!(tv && !tv.hidden && document.body.classList.contains("tv-open"));
  }

  function ensureTriggerBtn() {
    var tv = tvEl();
    if (!tv) return;
    var f = tv.querySelector(".tv-set-f");
    if (f && !f.querySelector(".tvfs-go-btn")) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "tvfs-go-btn";
      b.setAttribute("aria-label", "Full screen remote");
      b.title = "Full screen remote";
      b.textContent = "⛶";
      b.addEventListener("click", function (e) { e.stopPropagation(); enterTvFs(true); });
      f.appendChild(b);
    }
    var bar = tv.querySelector("#tvGpvBar");
    if (bar && !bar.querySelector(".tvfs-go-btn")) {
      var b2 = document.createElement("button");
      b2.type = "button";
      b2.className = "tvfs-go-btn tvfs-go-guide";
      b2.setAttribute("aria-label", "Full screen remote");
      b2.textContent = "⛶";
      b2.addEventListener("click", function (e) { e.stopPropagation(); enterTvFs(true); });
      bar.appendChild(b2);
    }
  }

  function ensureStrips() {
    var tv = tvEl();
    if (!tv) return;
    if (!leftEl || !leftEl.isConnected) {
      leftEl = document.createElement("div");
      leftEl.id = "tvfsLeft";
      leftEl.className = "tvfs-strip tvfs-left";
      leftEl.innerHTML =
        '<div id="tvfsChPop" class="tvfs-chpop" aria-live="polite"></div>' +
        '<button type="button" class="tvfs-chbtn" data-tvfs="prev" aria-label="Previous channel"><span>◀</span><b>Ch</b></button>' +
        '<button type="button" class="tvfs-amenbtn" data-tvfs="amen" aria-label="Amen"><i>🙏</i><span>Amen</span></button>';
      tv.appendChild(leftEl);
      popEl = leftEl.querySelector("#tvfsChPop");
    }
    if (!rightEl || !rightEl.isConnected) {
      rightEl = document.createElement("div");
      rightEl.id = "tvfsRight";
      rightEl.className = "tvfs-strip tvfs-right";
      rightEl.innerHTML =
        '<button type="button" class="tvfs-exitbtn" data-tvfs="exit" aria-label="Exit full screen">✕</button>' +
        '<button type="button" class="tvfs-chbtn" data-tvfs="next" aria-label="Next channel"><span>▶</span><b>Ch</b></button>' +
        '<div class="tvfs-spacer" aria-hidden="true"></div>';
      tv.appendChild(rightEl);
    }
    if (!tv._tvfsBound) {
      tv._tvfsBound = true;
      tv.addEventListener("click", function (e) {
        var btn = e.target && e.target.closest ? e.target.closest("[data-tvfs]") : null;
        if (!btn) return;
        e.stopPropagation();
        var act = btn.getAttribute("data-tvfs");
        if (act === "prev") {
          var pb = tv.querySelector('[data-tv="prev"]');
          if (pb) pb.click();
          showChBanner();
        } else if (act === "next") {
          var nb = tv.querySelector('[data-tv="next"]');
          if (nb) nb.click();
          showChBanner();
        } else if (act === "amen") {
          var ab = tv.querySelector(".tv-act-amen");
          if (ab) ab.click();
          spawnStripAmenBurst();
        } else if (act === "exit") {
          dismissedInLandscape = true;
          exitTvFs();
        }
      });
    }
  }

  function showChBanner() {
    if (!popEl) return;
    setTimeout(function () {
      var badge = document.getElementById("tvBadge");
      var title = document.getElementById("tvTitle");
      var ch = (badge ? badge.textContent : "").trim();
      var nm = (title ? title.textContent : "").trim();
      if (!ch && !nm) return;
      popEl.innerHTML = "<b>" + ch.replace(/[<>&]/g, "") + "</b><span>" + nm.replace(/[<>&]/g, "") + "</span>";
      popEl.classList.add("show");
      clearTimeout(popTimer);
      popTimer = setTimeout(function () { if (popEl) popEl.classList.remove("show"); }, 2600);
    }, 90);
  }

  function spawnStripAmenBurst() {
    var reduce = false;
    try { reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}
    var strips = [leftEl, rightEl].filter(Boolean);
    var palette = ["🙏", "✨", "💛", "🕊️"];
    if (leftEl) {
      var plus = document.createElement("span");
      plus.className = "tvfs-plus" + (reduce ? " reduce" : "");
      plus.textContent = "+1 Amen";
      leftEl.appendChild(plus);
      setTimeout(function () { try { plus.remove(); } catch (e) {} }, reduce ? 600 : 1000);
    }
    if (reduce) return;
    strips.forEach(function (st, si) {
      while (st.querySelectorAll(".tvfs-em").length > 10) {
        var old = st.querySelector(".tvfs-em");
        if (old) old.remove();
      }
      for (var k = 0; k < 3; k++) {
        var sp = document.createElement("span");
        sp.className = "tvfs-em";
        sp.textContent = (si === 0 && k === 0) ? "🙏" : palette[(Math.random() * palette.length) | 0];
        sp.style.left = (16 + Math.random() * 68).toFixed(0) + "%";
        sp.style.bottom = (18 + Math.random() * 44).toFixed(0) + "px";
        sp.style.setProperty("--dx1", (-8 + Math.random() * 16).toFixed(0) + "px");
        sp.style.setProperty("--dx2", (-14 + Math.random() * 28).toFixed(0) + "px");
        sp.style.animationDelay = (k * 60) + "ms";
        st.appendChild(sp);
        setTimeout(sp.remove.bind(sp), 1350 + k * 60);
      }
    });
  }

  function layoutTvFs() {
    var tv = tvEl();
    if (!tv || !active) return;
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    /* Guarantee at least 44px per side strip so buttons NEVER overlap the 16:9 YouTube iframe */
    var minSide = 44;
    var maxVidW = Math.max(180, vw - minSide * 2);
    var vidW = Math.min(Math.floor(vh * 16 / 9), maxVidW);
    var vidH = Math.min(vh, Math.floor(vidW * 9 / 16));
    var sideW = Math.max(minSide, Math.floor((vw - vidW) / 2));
    tv.style.setProperty("--tvfs-side", sideW + "px");
    tv.style.setProperty("--tvfs-vid", vidW + "px");
    tv.style.setProperty("--tvfs-vidh", vidH + "px");
    tv.classList.toggle("tvfs-tight", sideW < 64);
    /* Clear any Guide PiP inline positioning on .tv-set so it sits cleanly in grid column 2 */
    var set = tv.querySelector(".tv-set");
    if (set) set.style.cssText = "";
  }

  function enterTvFs(userTap) {
    var tv = tvEl();
    if (!tv || !isTvOpen()) return;
    ensureStrips();
    active = true;
    tv.classList.add("tvfs-active");
    document.body.classList.add("tvfs-active");
    layoutTvFs();
    showChBanner();
    if (userTap) {
      try {
        if (!document.fullscreenElement && tv.requestFullscreen) {
          var p = tv.requestFullscreen();
          if (p && p.catch) p.catch(function () {});
        }
      } catch (e) {}
      try {
        if (screen.orientation && screen.orientation.lock) {
          var lp = screen.orientation.lock("landscape");
          if (lp && lp.catch) lp.catch(function () {});
        }
      } catch (e) {}
    }
  }

  function exitTvFs() {
    if (!active) return;
    active = false;
    var tv = tvEl();
    if (tv) {
      tv.classList.remove("tvfs-active", "tvfs-tight");
      tv.style.removeProperty("--tvfs-side");
      tv.style.removeProperty("--tvfs-vid");
      tv.style.removeProperty("--tvfs-vidh");
    }
    document.body.classList.remove("tvfs-active");
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {}); } catch (e) {}
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
    /* Trigger resize so TV Guide PiP re-layouts cleanly if Guide was open */
    setTimeout(function () { try { window.dispatchEvent(new Event("resize")); } catch (e) {} }, 60);
  }

  function checkOrientation() {
    ensureTriggerBtn();
    var vw = window.innerWidth, vh = window.innerHeight;
    var isPhoneLandscape = vw > vh && vh <= 520;
    var isPortrait = vh > vw;
    if (isPortrait) {
      dismissedInLandscape = false;
      if (active) exitTvFs();
      return;
    }
    if (active) {
      if (!isTvOpen()) exitTvFs();
      else layoutTvFs();
      return;
    }
    if (isPhoneLandscape && isTvOpen() && !dismissedInLandscape) {
      enterTvFs(false);
    }
  }

  document.addEventListener("fullscreenchange", function () {
    if (!document.fullscreenElement && active && window.innerHeight > window.innerWidth) {
      exitTvFs();
    }
  });
  window.addEventListener("resize", checkOrientation);
  window.addEventListener("orientationchange", function () { setTimeout(checkOrientation, 120); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", checkOrientation);

  /* Poll gently for #jrTv creation & initial orientation check */
  var bootIv = setInterval(function () {
    if (tvEl()) {
      ensureTriggerBtn();
      checkOrientation();
    }
  }, 600);
  setTimeout(function () { clearInterval(bootIv); setInterval(ensureTriggerBtn, 4000); }, 12000);


  /* Build 0101p: Modern channel-flip loading banner (portrait TV + sideways remote, ?tvfs=1 ONLY).
     Shows next show thumbnail + "CH N · Name" + title while loading; fades out immediately on PLAYING (never covers playing video). */
  var flipEl = null, flipHideT = 0, flipSafetyT = 0, flipStartTs = 0;
  function ensureFlipBanner() {
    var scr = document.querySelector("#jrTv .tv-screen");
    if (!scr) return null;
    if (!flipEl || !flipEl.isConnected) {
      flipEl = document.createElement("div");
      flipEl.id = "tvFlipBanner";
      flipEl.className = "tv-flip-banner";
      flipEl.hidden = true;
      flipEl.innerHTML =
        '<img class="tv-fb-img" alt="" loading="eager">' +
        '<div class="tv-fb-scrim"></div>' +
        '<div class="tv-fb-body"><div class="tv-fb-ch"></div><div class="tv-fb-t"></div><div class="tv-fb-bar"><i></i></div></div>';
      flipEl.addEventListener("click", function () { hideFlipBanner(true); });
      scr.appendChild(flipEl);
    }
    return flipEl;
  }
  function hideFlipBanner(instant) {
    clearTimeout(flipSafetyT);
    clearTimeout(flipHideT);
    if (!flipEl || flipEl.hidden) return;
    flipEl.classList.remove("show");
    if (instant) { flipEl.hidden = true; return; }
    flipHideT = setTimeout(function () { if (flipEl) flipEl.hidden = true; }, 220);
  }
  document.addEventListener("jr-tv-flip", function (e) {
    var d = (e && e.detail) || {};
    if (!d.v) return;
    var el = ensureFlipBanner();
    if (!el) return;
    flipStartTs = d.ts || performance.now();
    window.__JR_FLIP_START = flipStartTs;
    clearTimeout(flipHideT);
    clearTimeout(flipSafetyT);
    var img = el.querySelector(".tv-fb-img");
    var ch = el.querySelector(".tv-fb-ch");
    var t = el.querySelector(".tv-fb-t");
    if (img) img.src = "https://i.ytimg.com/vi/" + encodeURIComponent(d.v) + "/hqdefault.jpg";
    if (ch) ch.textContent = d.name ? (d.ch + " · " + d.name) : (d.ch || "JesusReels TV");
    if (t) t.textContent = d.t || "";
    el.hidden = false;
    void el.offsetWidth;
    el.classList.add("show");
    /* Safety cap: never allow a stuck banner if playback is paused or blocked */
    flipSafetyT = setTimeout(function () { hideFlipBanner(false); }, 3200);
  });
  document.addEventListener("jr-tv-state", function (e) {
    var st = e && e.detail ? e.detail.state : -1;
    if (st === 1) {
      if (flipStartTs) {
        window.__JR_LAST_FLIP_MS = Math.round(((e.detail && e.detail.ts) || performance.now()) - flipStartTs);
        flipStartTs = 0;
      }
      hideFlipBanner(false);
    } else if (st === 2 || st === -99) {
      hideFlipBanner(true);
    }
  });

  window.JRTVFsRemote = { enter: function () { enterTvFs(true); }, exit: exitTvFs, isActive: function () { return active; } };
})();
