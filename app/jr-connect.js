/* Build 1231r: Global Playback Controller, Cross-Tab Doorways, Return Path, Smarter Continue Watching, Dead-Video Fallback & Live Pill */
(function () {
  "use strict";
  var DEAD_KEY = "jr_dead_vids_v1";
  var CW_KEY = "jr_smart_cw_v1";
  var DEAD_TTL_MS = 7 * 86400 * 1000;

  function loadJson(k, fb) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : fb; } catch (e) { return fb; } }
  function saveJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s || "").replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }

  /* ---------- 1. Global Playback Controller (owns active owner + contentId + dead video registry) ---------- */
  var deadMap = loadJson(DEAD_KEY, {});
  (function pruneDead() {
    var now = Date.now(), changed = false;
    Object.keys(deadMap).forEach(function (k) {
      if (!deadMap[k] || (now - (deadMap[k].ts || 0)) > DEAD_TTL_MS) { delete deadMap[k]; changed = true; }
    });
    if (changed) saveJson(DEAD_KEY, deadMap);
  })();

  var JRPlayer = {
    owner: null,
    contentId: null,
    claim: function (owner, contentId) {
      try { if (window.JRStopAllPlayers) window.JRStopAllPlayers(owner); } catch (e) {}
      if (owner !== "moment") { try { if (window.JRMoment && window.JRMoment.stop) window.JRMoment.stop(); } catch (e) {} }
      JRPlayer.owner = owner;
      JRPlayer.contentId = contentId || null;
      return JRPlayer;
    },
    release: function (owner) {
      if (!owner || JRPlayer.owner === owner) { JRPlayer.owner = null; JRPlayer.contentId = null; }
    },
    markDead: function (vid, code) {
      if (!vid) return;
      deadMap[String(vid)] = { code: code || 150, ts: Date.now() };
      saveJson(DEAD_KEY, deadMap);
    },
    isDead: function (vid) {
      return !!(vid && deadMap[String(vid)]);
    },
    deadIds: function () { return Object.keys(deadMap); },
  };
  window.JRPlayer = JRPlayer;

  /* ---------- 2. Smarter Continue Watching ---------- */
  var cw = Object.assign({ lastChannel: null, lastEpisode: null, lastReels: null, lastSong: null }, loadJson(CW_KEY, {}));
  function saveCw() { saveJson(CW_KEY, cw); }
  function recordChannel(ch, title, vid) {
    if (!ch && !title) return;
    cw.lastChannel = { ch: ch || "", title: title || "Christian TV", v: vid || "", ts: Date.now() };
    saveCw();
  }
  function recordEpisode(sid, title, epIdx, total, completed) {
    if (!sid) return;
    cw.lastEpisode = { sid: sid, title: title || "Series", epIdx: epIdx | 0, total: total | 0, completed: !!completed, ts: Date.now() };
    saveCw();
  }
  function recordReels(lane, vid, title, scrollTop) {
    cw.lastReels = { lane: lane || "foryou", v: vid || "", title: title || "Reels", scrollTop: scrollTop | 0, ts: Date.now() };
    saveCw();
  }
  function recordSong(v, title, artist, seriesId, trackIdx) {
    if (!v && !title) return;
    cw.lastSong = { v: v || "", title: title || "Worship", artist: artist || "", seriesId: seriesId || "", trackIdx: trackIdx | 0, ts: Date.now() };
    saveCw();
  }

  /* ---------- 3. Universal Return Path ("← Back to X") ---------- */
  var returnStack = [];
  var TAB_LABELS = { tv: "TV", reels: "Reels", series: "Series", music: "Music", live: "Live", profile: "Profile" };

  function ensureReturnBar() {
    var bar = document.getElementById("jrReturnBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "jrReturnBar";
      bar.className = "jr-ret-bar";
      bar.hidden = true;
      bar.innerHTML = '<button type="button" class="jr-ret-btn" id="jrReturnBtn">← Back</button><span class="jr-ret-ctx" id="jrReturnCtx"></span>';
      bar.addEventListener("click", function (e) {
        if (e.target && e.target.closest("#jrReturnBtn")) popReturn();
      });
      var top = document.getElementById("topbar");
      if (top && top.parentNode) top.parentNode.insertBefore(bar, top.nextSibling);
      else document.body.appendChild(bar);
    }
    return bar;
  }

  function renderReturnBar() {
    var bar = ensureReturnBar();
    var top = returnStack[returnStack.length - 1];
    if (!top) { bar.hidden = true; return; }
    var btn = document.getElementById("jrReturnBtn");
    var ctx = document.getElementById("jrReturnCtx");
    if (btn) btn.textContent = "← Back to " + (top.label || TAB_LABELS[top.tab] || "Previous");
    if (ctx) ctx.textContent = top.hint || "";
    bar.hidden = false;
  }

  function pushReturn(entry) {
    if (!entry || !entry.tab) return;
    returnStack.push({
      tab: entry.tab,
      label: entry.label || TAB_LABELS[entry.tab] || entry.tab,
      hint: entry.hint || "",
      scrollTop: entry.scrollTop || 0,
      restore: typeof entry.restore === "function" ? entry.restore : null,
    });
    if (returnStack.length > 6) returnStack.shift();
    renderReturnBar();
  }

  function clearReturn() {
    returnStack.length = 0;
    renderReturnBar();
  }

  function popReturn() {
    var prev = returnStack.pop();
    renderReturnBar();
    if (!prev) return;
    if (prev.restore) {
      try { prev.restore(); } catch (e) {}
    } else {
      var b = document.querySelector('#bnav button[data-tab="' + prev.tab + '"], button[data-tab="' + prev.tab + '"]');
      if (b) b.click();
    }
    if (prev.scrollTop > 0) {
      setTimeout(function () {
        var el = prev.tab === "reels" ? document.getElementById("feed") :
                 prev.tab === "series" ? (document.getElementById("stvRoot") || document.getElementById("seriesView")) :
                 document.getElementById("main");
        if (el) try { el.scrollTop = prev.scrollTop; } catch (e) {}
      }, 180);
    }
  }

  /* ---------- 4. Global "Live now" Pill on EVERY tab while verified churches are live ---------- */
  var liveState = { count: 0, first: null };
  function syncLivePill(churches) {
    var arr = Array.isArray(churches) ? churches.filter(function (c) { return c && c.v; }) : [];
    liveState.count = arr.length;
    liveState.first = arr[0] || null;
    var pill = document.getElementById("jrLivePill");
    if (!pill) {
      var topActs = document.querySelector("#topbar .top-acts") || document.getElementById("topbar");
      if (topActs) {
        pill = document.createElement("button");
        pill.id = "jrLivePill";
        pill.type = "button";
        pill.className = "jr-live-pill";
        pill.hidden = true;
        pill.setAttribute("aria-label", "Watch live church service now");
        pill.innerHTML = '<i class="jr-lp-dot" aria-hidden="true"></i><span>Live now</span>';
        pill.addEventListener("click", function () {
          var cur = document.querySelector("#bnav button.on")?.dataset?.tab || "tv";
          pushReturn({ tab: cur, label: TAB_LABELS[cur] || "Back", hint: "Church is live" });
          try {
            if (window.JRTV && window.JRTV.open) {
              window.JRTV.open({ tab: true, chId: "live" });
            } else {
              var lb = document.querySelector('[data-tab="live"], [data-tab="tv"]');
              if (lb) lb.click();
            }
          } catch (e) {}
        });
        topActs.insertBefore(pill, topActs.firstChild);
      }
    }
    if (pill) {
      pill.hidden = liveState.count === 0;
      var sp = pill.querySelector("span");
      if (sp) sp.textContent = liveState.count > 1 ? ("Live now (" + liveState.count + ")") : "Live now";
    }
  }

  /* ---------- 5. Matching TV Channel Map (for Episode End & Music -> Worship TV) ---------- */
  function matchingTvChannelFor(categoryOrTitle) {
    var s = String(categoryOrTitle || "").toLowerCase();
    if (/worship|music|song|praise|hymn|gospel/i.test(s)) return { id: "worship", name: "Christian Worship TV" };
    if (/movie|film|drama|chosen/i.test(s)) return { id: "movies", name: "Christian Movies TV" };
    if (/testimon|miracle|heal/i.test(s)) return { id: "testimonies", name: "Testimonies TV" };
    if (/kid|family|child/i.test(s)) return { id: "kids", name: "Kids & Family TV" };
    if (/prayer|devotion|peace|calm/i.test(s)) return { id: "devotionals", name: "Daily Devotionals TV" };
    return { id: "prime", name: "JesusReels Prime TV" };
  }

  /* ---------- 6. Cross-Tab Doorway Navigators (strictly in-app, 1 doorway at a time) ---------- */
  function openTvChannel(chId, fromTab, hint) {
    if (fromTab) pushReturn({ tab: fromTab, hint: hint || "" });
    JRPlayer.claim("tv", chId || "prime");
    try {
      if (window.JRTV && window.JRTV.open) window.JRTV.open({ tab: true, chId: chId || "prime" });
      else { var b = document.querySelector('#bnav button[data-tab="tv"]'); if (b) b.click(); }
    } catch (e) {}
  }

  function openSeriesFromDoorway(sid, epIdx, fromTab, hint) {
    if (!sid) return;
    if (fromTab) pushReturn({ tab: fromTab, hint: hint || "" });
    if (/[?&]seriestest=1/.test(location.search) && window.JRSTV && window.JRSTV.playShow) {
      var sb = document.querySelector('#bnav button[data-tab="series"]');
      if (sb) sb.click();
      setTimeout(function () {
        var ctx = window.JRSTV.state && window.JRSTV.state.ctx;
        var sh = ctx && ctx.pvFind ? ctx.pvFind(sid) : null;
        if (sh) window.JRSTV.playShow(sh, epIdx || 0, true, 0);
      }, 260);
      return;
    }
    if (window.JRApp && window.JRApp.openSeries) {
      window.JRApp.openSeries(sid, epIdx || 0);
    } else {
      location.href = "/app/?series=" + encodeURIComponent(sid) + (epIdx ? ("&ep=" + (epIdx | 0)) : "");
    }
  }

  function openSeriesMomentsInReels(sid, showTitle, fromTab) {
    if (!sid) return;
    var srcScroll = (document.getElementById("stvRoot") || document.getElementById("seriesView") || {}).scrollTop || 0;
    pushReturn({ tab: fromTab || "series", scrollTop: srcScroll, hint: showTitle || "Series" });
    if (window.JRApp && window.JRApp.openSeriesMoments) {
      window.JRApp.openSeriesMoments(sid, showTitle);
    } else {
      var rb = document.querySelector('#bnav button[data-tab="reels"]');
      if (rb) rb.click();
    }
  }

  function openWorshipReels(fromTab, hint) {
    pushReturn({ tab: fromTab || "music", hint: hint || "Worship Reels" });
    if (window.JRApp && window.JRApp.openWorshipReels) {
      window.JRApp.openWorshipReels();
    } else {
      var rb = document.querySelector('#bnav button[data-tab="reels"]');
      if (rb) rb.click();
    }
  }

  function openFullSongInMusic(musicSeriesId, trackIdx, fromTab, title) {
    var srcScroll = (document.getElementById("feed") || {}).scrollTop || 0;
    pushReturn({ tab: fromTab || "reels", scrollTop: srcScroll, hint: title || "Full song" });
    if (window.JRApp && window.JRApp.openFullSong) {
      window.JRApp.openFullSong(musicSeriesId, trackIdx || 0);
    } else {
      var mb = document.querySelector('#bnav button[data-tab="music"]');
      if (mb) mb.click();
    }
  }

  /* ---------- 7. Profile Hub Smart Continue Watching HTML ---------- */
  function renderSmartCwHtml() {
    var cards = [];
    if (cw.lastChannel) {
      cards.push('<button type="button" class="jr-hub-card" data-jrhub="tv" data-val="' + esc(cw.lastChannel.ch) + '">' +
        '<span class="jr-hub-tag">📺 TV</span><b>' + esc(cw.lastChannel.title) + '</b><small>Resume channel</small></button>');
    }
    if (cw.lastEpisode) {
      var epLbl = cw.lastEpisode.completed ? "Completed · Watch again" : ("Ep " + (cw.lastEpisode.epIdx + 1) + (cw.lastEpisode.total ? ("/" + cw.lastEpisode.total) : ""));
      cards.push('<button type="button" class="jr-hub-card" data-jrhub="series" data-val="' + esc(cw.lastEpisode.sid) + '" data-ep="' + (cw.lastEpisode.epIdx | 0) + '">' +
        '<span class="jr-hub-tag">🎬 Series</span><b>' + esc(cw.lastEpisode.title) + '</b><small>' + esc(epLbl) + '</small></button>');
    }
    if (cw.lastReels) {
      cards.push('<button type="button" class="jr-hub-card" data-jrhub="reels" data-val="' + esc(cw.lastReels.lane) + '">' +
        '<span class="jr-hub-tag">▶ Reels</span><b>' + esc(cw.lastReels.title || "Continue Reels") + '</b><small>Jump back in</small></button>');
    }
    if (cw.lastSong) {
      cards.push('<button type="button" class="jr-hub-card" data-jrhub="music" data-val="' + esc(cw.lastSong.seriesId) + '" data-ep="' + (cw.lastSong.trackIdx | 0) + '">' +
        '<span class="jr-hub-tag">♫ Music</span><b>' + esc(cw.lastSong.title) + '</b><small>' + esc(cw.lastSong.artist || "Worship") + '</small></button>');
    }
    if (!cards.length) return "";
    return '<section class="jr-hub-sec"><div class="jr-hub-h">Continue Across JesusReels</div><div class="jr-hub-grid">' + cards.join("") + '</div></section>';
  }

  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("[data-jrhub]") : null;
    if (!b) return;
    var kind = b.dataset.jrhub;
    var val = b.dataset.val || "";
    var ep = Number(b.dataset.ep) || 0;
    if (kind === "tv") openTvChannel(val || "prime", "profile", "Continue TV");
    else if (kind === "series") openSeriesFromDoorway(val, ep, "profile", "Continue Series");
    else if (kind === "reels") { pushReturn({ tab: "profile", hint: "Reels" }); var rb = document.querySelector('#bnav button[data-tab="reels"]'); if (rb) rb.click(); }
    else if (kind === "music") openFullSongInMusic(val, ep, "profile", "Continue Music");
  });

  /* ---------- 8. Single-Strongest-Doorway Priority Helper ---------- */
  function pickDoorway(opts) {
    if (!opts) return null;
    if (opts.episodeEnded && opts.nextEp) return { kind: "upnext", label: "▶ Up next: Ep " + opts.nextEp, action: opts.onNextEp };
    if (opts.episodeEnded && opts.matchTv) return { kind: "tv", label: "📺 Watch " + opts.matchTv.name, action: opts.onMatchTv };
    if (opts.isMusicShort) return { kind: "fullsong", label: "♫ Full song", action: opts.onFullSong };
    if (opts.tvSeriesId) return { kind: "binge", label: "📺 Binge this show", action: opts.onBinge };
    if (opts.isMusic) return { kind: "moremusic", label: "✨ More like this", action: opts.onMoreLike };
    if (opts.tvCreator) return { kind: "creator", label: "More from " + opts.tvCreator + " ›", action: opts.onCreator };
    if (opts.liveChurch) return { kind: "live", label: "🔴 Watch live", action: opts.onLive };
    return null;
  }

  window.JRConnect = {
    cw: cw,
    recordChannel: recordChannel,
    recordEpisode: recordEpisode,
    recordReels: recordReels,
    recordSong: recordSong,
    pushReturn: pushReturn,
    popReturn: popReturn,
    clearReturn: clearReturn,
    syncLivePill: syncLivePill,
    matchingTvChannelFor: matchingTvChannelFor,
    openTvChannel: openTvChannel,
    openSeriesFromDoorway: openSeriesFromDoorway,
    openSeriesMomentsInReels: openSeriesMomentsInReels,
    openWorshipReels: openWorshipReels,
    openFullSongInMusic: openFullSongInMusic,
    renderSmartCwHtml: renderSmartCwHtml,
    pickDoorway: pickDoorway,
    liveState: liveState,
  };
})();
