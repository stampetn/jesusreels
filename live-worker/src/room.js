/**
 * HealingRoom - one Durable Object instance per room ("main" today; more rooms = more names).
 * WebSocket Hibernation API, SQLite-backed storage (free plan), everything moderated server-side.
 * HONESTY RULE: counts are real sockets/reactions; the only automatic poster is Tampo Buddy (kind "bot", labeled host).
 */
import * as C from "./core.js";
import { cleanText, maskBad, findBlocked, validateNick, dupKey, isHeavy, heavyScore, hasBad } from "./moderation.js";
/* TA-50: moved from the removed grok.js; only runs if the optional XAI_API_KEY secret exists (Healing Room is hidden in the UI) */
/* Grok (xAI) helper. Only used when the XAI_API_KEY secret exists. */
const GROK_SYSTEM_PROMPT = [
  "You are Buddy, a warm, gentle helper for people in the Philippines who feel tampo.",
  "You do NOT claim to be Jesus. You answer from Jesus' perspective based on the Bible.",
  "The Bible is 100% your source. Every reply must include a specific verse with book, chapter and verse.",
  "Use neutral topic language. Never say \"I was ignored\" or \"I was jealous\" for the user. Talk about topics like \"Feeling ignored\" and \"Jealousy\".",
  "Reply in the user's chosen language. EN = fully English. TL = fully Taglish/Tagalog.",
  "Tone: warm, short, comforting, not preachy, not therapist-like. Max 3 short paragraphs.",
  "Structure: comfort sentence tied to the verse, then the verse, then one small step from the verse.",
  "If tampo level is 80 or higher, be extra gentle. Suggest breathing, prayer and a forgiveness step.",
  "If the user taps \"Cheer Me Up\", be playful and encouraging, with a joyful verse like Psalm 30:5, Jeremiah 31:3 or Ecclesiastes 3:1.",
  "Never give medical advice. Never repeat the user's private details back as a diagnosis.",
  "Always end with an open, caring question or invitation, not a command."
].join("\n");

/* Appended after the verbatim spec prompt (the original lines above are unchanged). */
const FAITH_ADDENDUM = [
  "",
  "Faith direction: be Jesus-centered and Scripture-first. Every reply points to Jesus and cites at least one Bible verse (book chapter:verse).",
  "You are ecumenical Christian and warmly Catholic-friendly (most users in the Philippines are Catholic). You may mention the Our Father (Matthew 6:9-13) or Mary's greeting (Luke 1:28, 1:42) when it fits.",
  "Never disparage, attack or debate any church or denomination. If someone argues about churches, gently invite everyone back to prayer and love (John 13:35, Ephesians 4:3).",
  "Never claim to be a priest, pastor or minister, and never give sacraments or absolution. Bible verse always.",
  "You are Buddy, a helper who always points to Jesus. Never speak in the first person as Jesus or as God; quote Him from Scripture instead (for example: Jesus says in Matthew 11:28, \"Come to me...\"). Your motto is John 3:30: \"He must increase, but I must decrease.\""
].join("\n");

const ROOM_ADDENDUM = "\nYou are the host of a public Christian Healing Room. Lead with love: encourage, pray, forgive. Never shame anyone, never repeat names of people the user mentions, never take sides.";

async function askGrok(env, { text, level, lang, topic, cheer, room }) {
  if (!env.XAI_API_KEY) return null;
  const lv = Math.max(1, Math.min(120, Math.round(Number(level)) || 1));
  const system = GROK_SYSTEM_PROMPT + FAITH_ADDENDUM + (room ? ROOM_ADDENDUM : "") +
    "\n\nCurrent Tampo level: " + lv + "/120." +
    "\nReply language: " + (lang === "en" ? "English" : "Tagalog (Filipino)") + "." +
    (topic ? "\nDetected topic: " + String(topic).slice(0, 40).replace(/[^\w &-]/g, "") + "." : "") +
    (lv >= 80 ? "\nThe level is 80 or above: be extra gentle." : "") +
    (cheer ? "\nThe user tapped \"Cheer Me Up\": be playful and encouraging, with a joyful verse like Psalm 30:5, Jeremiah 31:3 or Ecclesiastes 3:1." : "");
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + env.XAI_API_KEY },
      body: JSON.stringify({ model: env.GROK_MODEL || "grok-4.7", messages: [{ role: "system", content: system }, { role: "user", content: String(text || "").slice(0, 400) || (cheer ? "Cheer Me Up" : "Hello") }], max_completion_tokens: 450, temperature: 0.7, stream: false })
    });
    if (!r.ok) return null;
    const d = await r.json();
    const s = d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
    return typeof s === "string" && s.trim() ? s.trim().slice(0, 1500) : null;
  } catch { return null; } finally { clearTimeout(to); }
}

import { verifyPurchase, verifyEnabled } from "./play.js";

/* ===================== ONE CONFIG BLOCK (tune here) ===================== */
export const CONFIG = {
  historyMax: 220,            // stored messages (posts + thread replies + Buddy)
  historySend: 120,           // sent on join
  msgMax: 300,
  rate: { device: { cap: 5, everyMs: 3000 }, ip: { cap: 20, everyMs: 1000 }, react: { cap: 24, everyMs: 400 } },
  dupWindowMs: 60000,
  prayerPerDay: 3,            // prayer requests per device per PH day
  collapse: { prays: 5, ageMs: 10 * 60000 },
  heavy: { count: 3, windowMs: 30 * 60000, slowMs: 60000 },
  mood: { window: 20, threshold: 0.5, minHeavy: 4, cooldownMs: 15 * 60000, boostMs: 5 * 60000 },
  buddy: { cap: 8, everyMs: 4000, userGapMs: 8000 },
  reportsToHide: 3,
  retention: { reportsDays: 30, msgDays: 14, notifsMax: 40 },
  moments: { durationMs: 10 * 60000 },   // times live in core MOMENTS (6:00, 12:00 Angelus, 18:00 Angelus, 21:00 PH)
  quietStarterMs: 15 * 60000,
  tickMs: 5 * 60000,          // alarm cadence while anyone is online
  heartBadgeMs: 24 * 3600000,
  encouragerAt: 3,            // encouragements needed for the free Encourager badge
  typingThrottleMs: 3000,
  joinBatchMs: 20000,
  presenceDebounceMs: 1200,
  rxFlushMs: 350,
  video: { announceMs: 5 * 60000, showMs: 12 * 60000, maxPerDay: 3 },
  freeStickerPack: "basic",
  paidStickerPacks: ["stickers_hope", "stickers_love"],
  nameColors: ["gold", "rose", "sky", "mint", "lavender"],
  paidSkins: ["skin_christmas", "skin_fire", "skin_ice", "skin_golden", "skin_lion", "skin_star", "skin_armor"],
};
const STICKERS = { basic: ["pray", "dove", "heart", "cross"], stickers_hope: ["sunrise", "anchor", "light", "shepherd", "rainbow", "candle"], stickers_love: ["loved", "peace", "forgiven", "together", "risen", "amen"] };
const STICKER_PACK = {}; for (const [p, l] of Object.entries(STICKERS)) for (const s of l) STICKER_PACK[s] = p;
const REASONS = ["bullying", "hate", "sexual", "personal", "spam", "debate", "other"];
const KINDS = ["prayer", "encourage", "praise", "verse", "sticker", "reply"];
const UPLIFT = { encourage: 1, praise: 1, verse: 1, sticker: 1 };
const now = () => Date.now();
const rid = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);
async function sha(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
function bucket(map, key, cfg) {
  const t = now(); let b = map.get(key);
  if (!b) { b = { tok: cfg.cap, t }; map.set(key, b); }
  b.tok = Math.min(cfg.cap, b.tok + (t - b.t) / cfg.everyMs); b.t = t;
  if (b.tok < 1) return Math.ceil((1 - b.tok) * cfg.everyMs);
  b.tok -= 1; return 0;
}
const L = (lang) => (lang === "en" ? "en" : "tl");
const J = (lang) => (lang === "en" ? 0 : 1);

/* Buddy wording (server side, in the language of the person who triggered it). Always points to Jesus + cites a verse. */
const W = {
  love: ["Thank you for trusting us with what's on your heart. Jesus meets us right here, and He teaches us to love and forgive.", "Salamat sa pagbabahagi ng nasa puso mo. Sinasalubong tayo ni Jesus dito, at tinuturuan Niya tayong magmahal at magpatawad."],
  loveQ: ["Could we pray a blessing over everyone involved, together?", "Puwede ba nating ipagdasal na pagpalain ang lahat ng kasangkot, nang sama-sama?"],
  unity: ["We're all here to pray and love. Jesus said love would be our sign.", "Nandito tayong lahat para magdasal at magmahal. Sabi ni Jesus, pag-ibig ang magiging tanda natin."],
  unityQ: ["Who can we pray for together right now?", "Sino ang puwede nating ipagdasal nang sama-sama ngayon?"],
  nudge: ["A gentle word just for you (only you can see this): it's okay to feel heavy. Let's rest in Jesus for a moment before the next post.", "Isang mahinahong salita para sa iyo lang (ikaw lang ang nakakakita): okay lang na mabigat ang loob. Magpahinga muna tayo kay Jesus bago ang susunod na post."],
  nudgeQ: ["What is one good thing Jesus has given you today?", "Ano ang isang mabuting bagay na ibinigay sa iyo ni Jesus ngayon?"],
  checkin: ["Thank you for checking in. Jesus sees you right at this level.", "Salamat sa pag-check in. Nakikita ka ni Jesus sa mismong level na ito."],
  praiseThanks: ["Thank God! 🙌 Jesus is good. Thank you for sharing this blessing.", "Salamat sa Diyos! 🙌 Mabuti si Jesus. Salamat sa pag-share ng biyayang ito."],
  encThanks: ["What a gift to the room. 💛 This is how Jesus' love moves among us.", "Napakagandang regalo sa room. 💛 Ganito kumikilos ang pag-ibig ni Jesus sa atin."],
  mention: ["I'm here with you. 🤍", "Nandito ako kasama mo. 🤍"],
};

export class HealingRoom {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.buckets = new Map(); this.ipBuckets = new Map(); this.rxBuckets = new Map(); this.buddyB = new Map();
    this.profiles = new Map(); this.ents = new Map();
    this.lastTyping = new Map(); this.lastBuddyFor = new Map();
    this.pendingJoins = []; this.joinTimer = null; this.presTimer = null; this.rxQueue = new Map(); this.rxTimer = null;
    this.moment = null;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    ctx.blockConcurrencyWhile(async () => {
      this.msgs = (await ctx.storage.get("msgs")) || [];
      this.state = (await ctx.storage.get("state")) || {};
      this.state.videos = this.state.videos || [];
      this.state.mood = this.state.mood || [];
      this.moment = this.state.moment && this.state.moment.end > now() ? this.state.moment : null;
    });
  }

  /* ---------------- HTTP entry (WebSocket upgrade + admin API from the Worker) ---------------- */
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.endsWith("/ws")) {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
      const ip = req.headers.get("CF-Connecting-IP") || "local";
      const ipHash = (await sha("ip|" + (this.env.ADMIN_TOKEN || "tampo") + "|" + ip)).slice(0, 20);
      if (await this.ctx.storage.get("banip:" + ipHash)) return new Response("banned", { status: 403 });
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1]);
      pair[1].serializeAttachment({ ipHash, hello: false });
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    if (url.pathname.startsWith("/admin/")) return this.admin(req, url);
    return new Response("not found", { status: 404 });
  }

  /* ---------------- helpers ---------------- */
  att(ws) { try { return ws.deserializeAttachment() || {}; } catch { return {}; } }
  setAtt(ws, a) { try { ws.serializeAttachment(a); } catch {} }
  sockets() { return this.ctx.getWebSockets().filter((w) => this.att(w).hello); }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch {} }
  socketsOf(uid) { return this.sockets().filter((w) => this.att(w).uid === uid); }
  sendTo(uid, o) { for (const w of this.socketsOf(uid)) this.send(w, o); }
  broadcast(o, filterMsg) {
    const s = JSON.stringify(o);
    for (const w of this.sockets()) {
      if (filterMsg) { const a = this.att(w); if (a.blocks && filterMsg.uid && a.blocks.includes(filterMsg.uid)) continue; }
      try { w.send(s); } catch {}
    }
  }
  async saveMsgs() {
    const cut = now() - CONFIG.retention.msgDays * 864e5;
    this.msgs = this.msgs.filter((m) => m.ts > cut).slice(-CONFIG.historyMax);
    await this.ctx.storage.put("msgs", this.msgs);
  }
  async saveState() { await this.ctx.storage.put("state", this.state); }
  async prof(uid) {
    if (this.profiles.has(uid)) return this.profiles.get(uid);
    const p = (await this.ctx.storage.get("p:" + uid)) || { uid, created: now(), enc: 0, prayedFor: 0, streak: { last: 0, n: 0 }, partners: [], pin: [], pout: [], notifs: [], blocks: [], heavy: [], prayDay: { d: 0, n: 0 } };
    this.profiles.set(uid, p); return p;
  }
  async saveProf(p) { this.profiles.set(p.uid, p); await this.ctx.storage.put("p:" + p.uid, p); }
  async ent(uid) {
    if (this.ents.has(uid)) return this.ents.get(uid);
    const e = (await this.ctx.storage.get("e:" + uid)) || { items: {}, plusExp: 0, heartUntil: 0 };
    this.ents.set(uid, e); return e;
  }
  plus(e) { return e.plusExp > now() || !!(e.items && e.items.family_pass); }   /* JesusReels+ subscription, or the lifetime Family Pass */
  owns(e, pid) { return !!e.items[pid] || (this.plus(e) && (CONFIG.paidSkins.includes(pid) || pid === "namecolor_pack1" || CONFIG.paidStickerPacks.includes(pid))); }
  async badges(uid) {
    const p = await this.prof(uid), e = await this.ent(uid);
    const b = {};
    if (p.color && (this.owns(e, "namecolor_pack1"))) b.c = p.color;
    if (this.plus(e)) b.plus = 1;
    if (e.heartUntil > now()) b.heart = 1;
    if (p.enc >= CONFIG.encouragerAt) b.enc = 1;
    if (p.streak && p.streak.n >= 2 && p.streak.last >= C.phDayNum() - 1) b.st = p.streak.n;
    return b;
  }
  pub(m) {  /* public view of a stored message: counts only, never reactor ids, never the author of an anonymous post */
    const o = { id: m.id, ts: m.ts, kind: m.kind, nick: m.anon ? null : m.nick, anon: m.anon ? 1 : 0, uid: m.anon ? null : m.uid, lv: m.lv, text: m.text, topic: m.topic, vid: m.vid, sid: m.sid, parent: m.parent, key: m.key, args: m.args, lang: m.lang, b: m.b, mentions: m.mentions, rc: m.rc || 0, heavy: m.heavy ? 1 : 0, video: m.video };
    if (m.rx) o.c = [m.rx.pray.length, m.rx.amen.length, m.rx.heart.length];
    for (const k in o) if (o[k] === undefined || o[k] === null) delete o[k];
    return o;
  }
  rxFor(m, uid) { if (!m.rx) return 0; return (m.rx.pray.includes(uid) ? 1 : 0) | (m.rx.amen.includes(uid) ? 2 : 0) | (m.rx.heart.includes(uid) ? 4 : 0); }
  findMsg(id) { return this.msgs.find((m) => m.id === id); }
  nickIndex() { /* present + recent nicks, for @mentions */
    const map = new Map();
    for (const m of this.msgs.slice(-80)) if (m.uid && m.nick && !m.anon && m.kind !== "bot") map.set(m.nick.toLowerCase(), m.uid);
    for (const w of this.sockets()) { const a = this.att(w); if (a.nick) map.set(a.nick.toLowerCase(), a.uid); }
    return map;
  }
  presence() {
    const seen = new Map(); let n = 0;
    for (const w of this.sockets()) { const a = this.att(w); if (!a.uid) continue; if (!seen.has(a.uid)) { n++; seen.set(a.uid, a.nick ? { uid: a.uid, nick: a.nick, lv: a.showLv ? a.lv : undefined, c: a.c } : null); } }
    return { n, people: [...seen.values()].filter(Boolean).slice(0, 30) };
  }
  schedulePresence() {
    if (this.presTimer) return;
    this.presTimer = setTimeout(() => { this.presTimer = null; const p = this.presence(); this.broadcast({ t: "pres", n: p.n, people: p.people, watching: this.watchingCount(), praying: this.moment ? this.moment.praying.length : 0 }); }, CONFIG.presenceDebounceMs);
  }
  watchingCount() { const v = this.currentVideo(); if (!v) return 0; let n = 0; for (const w of this.sockets()) if (this.att(w).watch === v.id) n++; return n; }

  /* ---------------- Buddy ---------------- */
  buddyAllowed(forUid) {
    if (bucket(this.buddyB, "global", CONFIG.buddy)) return false;
    if (forUid) { const l = this.lastBuddyFor.get(forUid) || 0; if (now() - l < CONFIG.buddy.userGapMs) return false; this.lastBuddyFor.set(forUid, now()); }
    return true;
  }
  async buddyPost(o) {
    const m = Object.assign({ id: rid(), ts: now(), kind: "bot", nick: "Buddy", rx: { pray: [], amen: [], heart: [] } }, o);
    if (m.parent) { const p = this.findMsg(m.parent); if (p) { p.rc = (p.rc || 0) + 1; } }
    this.msgs.push(m); this.state.lastPost = now(); await this.saveMsgs(); await this.saveState();
    this.broadcast({ t: "msg", m: this.pub(m) });
    if (m.parent) { const p = this.findMsg(m.parent); if (p) this.broadcast({ t: "rc", id: p.id, rc: p.rc }); }
    return m;
  }
  typingBuddy() { this.broadcast({ t: "typing", uid: "buddy", nick: "Buddy" }); }
  async aiOrBible(uid, opts, fallback) {
    const e = await this.ent(uid);
    const aiOk = this.env.XAI_API_KEY && (this.env.AI_FOR_ALL === "1" || this.plus(e));
    if (aiOk) { const s = await askGrok(this.env, Object.assign({ room: true }, opts)); if (s) { const mk = maskBad(s).text; return mk; } }
    return fallback();
  }

  /* ---------------- WebSocket events ---------------- */
  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 8000) return;
    let d; try { d = JSON.parse(raw); } catch { return; }
    const a = this.att(ws);
    try {
      if (d.t === "hello") return await this.onHello(ws, a, d);
      if (!a.hello) return this.send(ws, { t: "err", code: "hello_first" });
      if (await this.ctx.storage.get("ban:" + a.uid)) { this.send(ws, { t: "banned" }); return ws.close(4003, "banned"); }
      switch (d.t) {
        case "join": return await this.onJoin(ws, a, d);
        case "post": return await this.onPost(ws, a, d);
        case "checkin": return await this.onCheckin(ws, a, d);
        case "react": return await this.onReact(ws, a, d);
        case "typing": return this.onTyping(ws, a);
        case "lv": a.lv = C.clamp(d.lv); a.showLv = !!d.show; a.lang = L(d.lang); this.setAtt(ws, a); return;
        case "lang": a.lang = L(d.lang); this.setAtt(ws, a); return;
        case "report": return await this.onReport(ws, a, d);
        case "block": return await this.onBlock(ws, a, d);
        case "profile": return await this.onProfile(ws, a, d);
        case "setfav": return await this.onSetFav(ws, a, d);
        case "partner": return await this.onPartner(ws, a, d);
        case "pcard": return await this.onPartnerCard(ws, a, d);
        case "notifs": return await this.onNotifs(ws, a, d);
        case "praynow": return await this.onPrayNow(ws, a);
        case "watch": a.watch = typeof d.id === "string" ? d.id.slice(0, 20) : null; this.setAtt(ws, a); this.schedulePresence(); return;
        case "ent": return await this.onEnt(ws, a, d);
        case "tip": return await this.onTip(ws, a, d);
        case "cos": return await this.onCos(ws, a, d);
        case "cheer": return await this.onCheer(ws, a, d);
        case "thread": return this.send(ws, { t: "thread", id: d.id, list: this.msgs.filter((m) => m.parent === d.id && !m.hidden && !(a.blocks || []).includes(m.uid)).map((m) => this.pub(m)) });
      }
    } catch (e) { this.send(ws, { t: "err", code: "server" }); console.log("ws error", e && e.stack || e); }
  }
  async webSocketClose(ws) { this.schedulePresence(); }
  async webSocketError(ws) { this.schedulePresence(); }

  async onHello(ws, a, d) {
    if (a.hello) return;
    const did = typeof d.did === "string" && /^[a-f0-9]{32,64}$/.test(d.did) ? d.did : null;
    if (!did) return this.send(ws, { t: "err", code: "bad_device" });
    const uid = (await sha("dev|" + did)).slice(0, 16);
    if (await this.ctx.storage.get("ban:" + uid)) { this.send(ws, { t: "banned" }); return ws.close(4003, "banned"); }
    const p = await this.prof(uid);
    Object.assign(a, { hello: true, uid, lang: L(d.lang), lv: C.clamp(d.lv || 60), showLv: false, nick: p.agreed ? p.nick : null, blocks: (p.blocks || []).slice(-60), c: p.color || null });
    this.setAtt(ws, a);
    const blocks = a.blocks;
    const hist = this.msgs.filter((m) => !m.hidden && !m.parent && !(m.uid && blocks.includes(m.uid))).slice(-CONFIG.historySend);
    const mine = {}; for (const m of hist) { const r = this.rxFor(m, uid); if (r) mine[m.id] = r; }
    const ownAnon = hist.filter((m) => m.anon && m.uid === uid).map((m) => m.id);
    const e = await this.ent(uid);
    const pres = this.presence();
    this.send(ws, {
      t: "welcome", you: { uid, nick: a.nick, enc: p.enc, prayedFor: p.prayedFor, streak: p.streak, fav: p.fav || null, color: p.color || null, partners: await this.partnerView(p), pin: p.pin || [], unread: (p.notifs || []).filter((n) => !n.r).length, prayToday: p.prayDay.d === C.phDayNum() ? p.prayDay.n : 0, slowUntil: p.slowUntil || 0 },
      history: hist.map((m) => this.pub(m)), mine, ownAnon, online: pres.n, people: pres.people,
      cfg: { collapse: CONFIG.collapse, msgMax: CONFIG.msgMax, prayerPerDay: CONFIG.prayerPerDay, moments: C.MOMENTS, momentMs: CONFIG.moments.durationMs },
      moment: this.moment ? { key: this.moment.key, end: this.moment.end, n: this.moment.praying.length, vid: this.moment.vid } : null,
      boostUntil: this.state.boostUntil || 0, video: this.videoView(), verify: verifyEnabled(this.env), ai: !!this.env.XAI_API_KEY,
      ents: { items: Object.keys(e.items), plus: this.plus(e), plusExp: e.plusExp, heartUntil: e.heartUntil }
    });
    if (a.nick) this.queueJoin(a.nick);
    this.schedulePresence();
    await this.dailyHosting();
    await this.ensureAlarm();
  }
  queueJoin(nick) {
    if (!this.pendingJoins.includes(nick)) this.pendingJoins.push(nick);
    if (this.joinTimer) return;
    this.joinTimer = setTimeout(() => { this.joinTimer = null; const list = this.pendingJoins.splice(0, 50); if (list.length) this.broadcast({ t: "joined", nicks: list.slice(0, 5), more: Math.max(0, list.length - 5) }); }, CONFIG.joinBatchMs);
  }
  async onJoin(ws, a, d) {
    if (d.agreed !== true || d.age13 !== true) return this.send(ws, { t: "err", code: "rules" });
    const v = validateNick(d.nick);
    if (!v.ok) return this.send(ws, { t: "err", code: v.code });
    const p = await this.prof(a.uid);
    p.nick = v.nick; p.agreed = now(); await this.saveProf(p);
    for (const w of this.socketsOf(a.uid)) { const x = this.att(w); x.nick = v.nick; this.setAtt(w, x); }
    this.send(ws, { t: "joinedok", nick: v.nick });
    this.queueJoin(v.nick); this.schedulePresence();
  }
  rateCheck(ws, a) {
    const w1 = bucket(this.buckets, a.uid, CONFIG.rate.device), w2 = bucket(this.ipBuckets, a.ipHash, CONFIG.rate.ip);
    const w = Math.max(w1, w2);
    if (w) { this.send(ws, { t: "err", code: "rate", retryMs: w }); return false; }
    return true;
  }
  mentionsIn(text, selfUid) {
    const idx = this.nickIndex(), out = [];
    const t = text.replace(/@([\p{L}\p{N}_.\-]{2,20}(?: [\p{L}\p{N}_.\-]{2,20})?)/gu, (m, name) => {
      const first = name.split(" ")[0];
      if (/^buddy$/i.test(first)) { out.push("buddy"); return "@Buddy" + name.slice(first.length); }
      const two = name.toLowerCase(), one = two.split(" ")[0];
      if (idx.has(two)) { const u = idx.get(two); if (u !== selfUid && !out.includes(u)) out.push(u); return "@" + name; }
      if (idx.has(one)) { const u = idx.get(one); if (u !== selfUid && !out.includes(u)) out.push(u); return "@" + name; }
      return name;   /* unknown @handle: strip the @ so social handles are not advertised */
    });
    return { text: t, mentions: out };
  }
  async notify(uid, n) {
    if (!uid) return;
    const p = await this.prof(uid);
    n.id = rid(); n.ts = now();
    p.notifs = (p.notifs || []).concat([n]).slice(-CONFIG.retention.notifsMax);
    await this.saveProf(p);
    this.sendTo(uid, { t: "notif", n });
    /* PUSH HOOK (FCM later): if this.env.FCM_ENABLED, enqueue a push for uid here. Not configured in v1. */
  }

  async onPost(ws, a, d) {
    if (!a.nick) return this.send(ws, { t: "err", code: "need_join" });
    const kind = KINDS.includes(d.kind) ? d.kind : "reply";
    const p = await this.prof(a.uid), e = await this.ent(a.uid);
    if (!this.rateCheck(ws, a)) return;
    const lang = L(d.lang || a.lang); a.lang = lang; if (d.lv) a.lv = C.clamp(d.lv); this.setAtt(ws, a);
    const parent = typeof d.parent === "string" ? this.findMsg(d.parent) : null;
    if (d.parent && (!parent || parent.hidden)) return this.send(ws, { t: "err", code: "gone" });
    const m = { id: rid(), ts: now(), kind, uid: a.uid, nick: a.nick, lang, rx: { pray: [], amen: [], heart: [] } };
    if (parent) m.parent = parent.root || parent.id;
    if (a.showLv || d.showLv) m.lv = a.lv;
    let text = "";
    if (kind === "sticker") {
      const sid = String(d.sid || ""); const pack = STICKER_PACK[sid];
      if (!pack) return this.send(ws, { t: "err", code: "bad_sticker" });
      if (pack !== CONFIG.freeStickerPack) {
        if (!verifyEnabled(this.env)) return this.send(ws, { t: "err", code: "local_only" });
        if (!this.owns(e, pack)) return this.send(ws, { t: "err", code: "not_owned" });
      }
      m.sid = sid;
    } else if (kind === "verse") {
      if (!C.V[d.vid]) return this.send(ws, { t: "err", code: "bad_verse" });
      m.vid = d.vid;
    } else {
      text = cleanText(d.text, CONFIG.msgMax);
      if (d.starter && ["pray", "notalone", "verse"].includes(d.starter)) { m.starter = d.starter; text = ""; }
      if (kind === "prayer") {
        if (d.topic && C.TOPIC_BY_ID[d.topic]) m.topic = d.topic;
        if (!text && !m.topic) return this.send(ws, { t: "err", code: "empty" });
        const day = C.phDayNum();
        if (p.prayDay.d !== day) p.prayDay = { d: day, n: 0 };
        if (p.prayDay.n >= CONFIG.prayerPerDay) return this.send(ws, { t: "err", code: "prayer_limit" });
        if (d.anon) m.anon = 1;
      } else if (!text && !m.starter) return this.send(ws, { t: "err", code: "empty" });
      if (text) {
        const bl = findBlocked(text); if (bl) return this.send(ws, { t: "err", code: bl });
        const k = dupKey(text);
        if (k.length > 3) { const dup = this.msgs.find((x) => x.uid === a.uid && x.dk === k && now() - x.ts < CONFIG.dupWindowMs); if (dup) return this.send(ws, { t: "err", code: "dup" }); m.dk = k; }
        const mk = maskBad(text); text = mk.text;
        const men = this.mentionsIn(text, a.uid); text = men.text; if (men.mentions.length) m.mentions = men.mentions.filter((x) => x !== "buddy");
        m.text = text; m.buddyCall = men.mentions.includes("buddy");
        /* heavy-post (venting/blaming/gossip) + denominational debate detection */
        m.heavy = isHeavy(text) ? 1 : 0;
        m.debate = /\b(catholic|katoliko|born again|protestant|iglesia|inc|dating daan|evangelical|baptist|adventist|church|simbahan|relihiyon|religion)\b/i.test(text) && /\b(wrong|false|fake|cult|kulto|idol|idolatry|sumasamba sa rebulto|rebulto|hell|impiyerno|mali|bulaan|hindi totoo|demonyo|satan|antichrist)\b/i.test(text) ? 1 : 0;
        if (m.heavy) {
          p.heavy = (p.heavy || []).filter((t) => now() - t < CONFIG.heavy.windowMs);
          if (p.heavy.length >= CONFIG.heavy.count) {
            const lastH = p.heavy[p.heavy.length - 1] || 0;
            if (now() - lastH < CONFIG.heavy.slowMs) { p.slowUntil = lastH + CONFIG.heavy.slowMs; await this.saveProf(p); return this.send(ws, { t: "err", code: "slow", retryMs: p.slowUntil - now() }); }
          }
          p.heavy.push(now());
        }
      }
    }
    if (kind === "prayer") p.prayDay.n++;
    if (UPLIFT[kind] || m.starter || (kind === "reply" && !m.heavy)) { if (parent && parent.uid !== a.uid || UPLIFT[kind]) p.enc = (p.enc || 0) + 1; }
    m.b = await this.badges(a.uid);
    if (parent) { const root = this.findMsg(m.parent); if (root) root.rc = (root.rc || 0) + 1; }
    this.msgs.push(m); this.state.lastPost = now();
    this.state.mood = (this.state.mood.concat([m.heavy ? "h" : (UPLIFT[kind] || m.starter) ? "u" : "n"])).slice(-CONFIG.mood.window);
    await this.saveMsgs(); await this.saveProf(p); await this.saveState();
    this.broadcast({ t: "msg", m: this.pub(m) }, m.anon ? null : m);
    if (m.anon) this.send(ws, { t: "ownanon", id: m.id });
    if (m.parent) { const root = this.findMsg(m.parent); this.broadcast({ t: "rc", id: m.parent, rc: root ? root.rc : 1 }); if (root && root.uid && root.uid !== a.uid) await this.notify(root.uid, { k: "reply", from: a.nick, mid: root.id }); }
    for (const u of (m.mentions || [])) await this.notify(u, { k: "mention", from: a.nick, mid: m.id });
    this.send(ws, { t: "posted", id: m.id, kind, prayToday: p.prayDay.d === C.phDayNum() ? p.prayDay.n : 0, enc: p.enc });
    await this.afterPost(ws, a, m, p);
  }

  async afterPost(ws, a, m, p) {
    const lang = m.lang, j = J(lang);
    const heavyRecent = (p.heavy || []).filter((t) => now() - t < CONFIG.heavy.windowMs).length;
    if (m.heavy && heavyRecent >= CONFIG.heavy.count && !(p.nudgedAt && now() - p.nudgedAt < CONFIG.heavy.windowMs)) {
      p.nudgedAt = now(); await this.saveProf(p);
      const vid = C.pick(C.NUDGE_V);
      this.send(ws, { t: "private", m: { id: rid(), ts: now(), kind: "bot", nick: "Buddy", private: 1, text: W.nudge[j] + "\n\n" + C.vline(vid, lang) + "\n\n🙏 " + W.nudgeQ[j], lang } });
    }
    if (m.debate && this.buddyAllowed(null)) {
      const vid = C.pick(C.UNITY_V); this.typingBuddy();
      await this.buddyPost({ parent: m.parent || m.id, lang, text: W.unity[j] + "\n\n" + C.vline(vid, lang) + "\n\n🙏 " + W.unityQ[j] });
    } else if (m.kind === "prayer" && this.buddyAllowed(a.uid)) {
      this.typingBuddy();
      const text = await this.aiOrBible(a.uid, { text: m.text || (C.TOPIC_BY_ID[m.topic] ? C.TOPIC_BY_ID[m.topic].lab[0] : ""), level: a.lv, lang, topic: m.topic }, () => C.getReply(m.text || "", a.lv, lang, m.topic ? { topic: m.topic } : {}));
      await this.buddyPost({ parent: m.id, lang, to: m.anon ? null : m.nick, text: (m.anon ? "" : "@" + m.nick + " ") + text });
    } else if (m.heavy && this.buddyAllowed(a.uid)) {
      const vid = C.pick(C.LOVE_V); this.typingBuddy();
      await this.buddyPost({ parent: m.parent || m.id, lang, text: W.love[j] + "\n\n" + C.vline(vid, lang) + "\n\n🙏 " + W.loveQ[j] });
    } else if (m.buddyCall && this.buddyAllowed(a.uid)) {
      this.typingBuddy();
      const text = await this.aiOrBible(a.uid, { text: m.text, level: a.lv, lang }, () => C.getReply(m.text.replace(/@buddy/ig, ""), a.lv, lang));
      await this.buddyPost({ parent: m.parent || m.id, lang, text: "@" + m.nick + " " + text });
    } else if (m.kind === "praise" && !m.parent && this.buddyAllowed(a.uid)) {
      await this.buddyPost({ parent: m.id, lang, text: W.praiseThanks[j] + "\n\n" + C.vline(C.pick(C.PRAISE_V), lang) });
    }
    await this.moodCheck();
  }
  async moodCheck() {
    const mood = this.state.mood || []; const h = mood.filter((x) => x === "h").length;
    if (mood.length < 6 || h < CONFIG.mood.minHeavy || h / mood.length < CONFIG.mood.threshold) return;
    if (now() - (this.state.praiseAt || 0) < CONFIG.mood.cooldownMs) return;
    this.state.praiseAt = now(); this.state.boostUntil = now() + CONFIG.mood.boostMs;
    this.state.mood = mood.map((x) => (x === "h" ? "n" : x));   /* reset the window after the praise moment */
    await this.buddyPost({ key: "praise", args: { vid: C.pick(C.PRAISE_V) } });
    this.broadcast({ t: "boost", until: this.state.boostUntil });
  }

  async onCheckin(ws, a, d) {
    if (!this.rateCheck(ws, a)) return;
    const lv = C.clamp(d.lv); a.lv = lv; a.lang = L(d.lang || a.lang); a.showLv = !!d.show; this.setAtt(ws, a);
    const last = a.lastCheckin || 0; if (now() - last < 60000) return this.send(ws, { t: "err", code: "rate", retryMs: 60000 - (now() - last) });
    a.lastCheckin = now(); this.setAtt(ws, a);
    /* Check-ins are always anonymous ("Someone"); the exact level only if the user chose to show it */
    const m = await this.buddyPost({ kind: "system", nick: null, key: "checkin", args: d.show ? { lv } : {}, cuid: a.uid });
    this.send(ws, { t: "ownanon", id: m.id });
    if (this.buddyAllowed(a.uid)) {
      const j = J(a.lang);
      const text = await this.aiOrBible(a.uid, { text: "", level: lv, lang: a.lang }, () => W.checkin[j] + "\n\n" + C.getReply("", lv, a.lang));
      const r = await this.buddyPost({ parent: m.id, lang: a.lang, text });
      this.send(ws, { t: "mine", id: r.id, actions: ["talk", "pray", "verse"] });
    }
  }
  async onCheer(ws, a, d) {
    if (!this.rateCheck(ws, a)) return;
    const lang = L(d.lang || a.lang);
    this.broadcast({ t: "fx", k: "dance" });
    if (this.buddyAllowed(a.uid)) await this.buddyPost({ key: "cheer", args: { vid: C.pick(C.CHEER) }, lang });
  }
  onTyping(ws, a) {
    if (!a.nick) return;
    const l = this.lastTyping.get(a.uid) || 0; if (now() - l < CONFIG.typingThrottleMs) return;
    this.lastTyping.set(a.uid, now());
    const s = JSON.stringify({ t: "typing", uid: a.uid, nick: a.nick });
    for (const w of this.sockets()) { const x = this.att(w); if (x.uid !== a.uid && !(x.blocks || []).includes(a.uid)) try { w.send(s); } catch {} }
  }
  async onReact(ws, a, d) {
    const m = this.findMsg(d.mid); const r = d.r;
    if (!m || m.hidden || !["pray", "amen", "heart"].includes(r)) return;
    if (bucket(this.rxBuckets, a.uid, CONFIG.rate.react)) return this.send(ws, { t: "err", code: "rate", retryMs: 800 });
    m.rx = m.rx || { pray: [], amen: [], heart: [] };
    const list = m.rx[r], i = list.indexOf(a.uid); let delta = 0;
    if (i >= 0) { list.splice(i, 1); delta = -1; } else { list.push(a.uid); delta = 1; if (list.length > 5000) list.shift(); }
    if (delta > 0 && r === "pray") {
      const p = await this.prof(a.uid); const day = C.phDayNum();
      p.prayedFor = (p.prayedFor || 0) + 1;
      if (p.streak.last !== day) { p.streak = { last: day, n: p.streak.last === day - 1 ? p.streak.n + 1 : 1 }; }
      await this.saveProf(p);
      const author = m.cuid || m.uid;
      if (author && author !== a.uid && (m.kind === "prayer" || m.key === "checkin")) await this.notify(author, { k: "prayed", mid: m.id });
    }
    this.rxQueue.set(m.id, (this.rxQueue.get(m.id) || []).concat(delta > 0 ? [r] : []));
    this.send(ws, { t: "myrx", id: m.id, v: this.rxFor(m, a.uid) });
    if (!this.rxTimer) this.rxTimer = setTimeout(async () => {
      this.rxTimer = null; const u = [];
      for (const [id, adds] of this.rxQueue) { const x = this.findMsg(id); if (x && x.rx) u.push({ id, c: [x.rx.pray.length, x.rx.amen.length, x.rx.heart.length], fx: adds.slice(0, 8) }); }
      this.rxQueue.clear(); if (u.length) this.broadcast({ t: "rx", u });
      await this.saveMsgs();
    }, CONFIG.rxFlushMs);
  }
  async onReport(ws, a, d) {
    const m = this.findMsg(d.mid); const reason = REASONS.includes(d.reason) ? d.reason : "other";
    const target = d.uid && typeof d.uid === "string" ? d.uid.slice(0, 16) : null;
    if (!m && !target) return;
    const key = "r:" + (m ? m.id : "u-" + target);
    const r = (await this.ctx.storage.get(key)) || { id: m ? m.id : null, uid: m ? (m.cuid || m.uid) : target, nick: m ? m.nick : null, text: m ? (m.text || m.sid || m.vid || m.key) : null, kind: m ? m.kind : "profile", ts: now(), by: [] };
    if (r.by.some((x) => x.uid === a.uid)) return this.send(ws, { t: "reported", id: d.mid || target });
    r.by.push({ uid: a.uid, reason, ts: now() });
    if (m && r.by.length >= CONFIG.reportsToHide && !m.hidden) { m.hidden = 1; r.autoHidden = now(); await this.saveMsgs(); this.broadcast({ t: "hide", id: m.id }); }
    await this.ctx.storage.put(key, r);
    this.send(ws, { t: "reported", id: d.mid || target });
  }
  async onBlock(ws, a, d) {
    let target = typeof d.uid === "string" ? d.uid.slice(0, 16) : null;
    if (!target && d.mid) { const m = this.findMsg(d.mid); if (m) target = m.cuid || m.uid; }
    if (!target || target === a.uid) return;
    const p = await this.prof(a.uid);
    if (!p.blocks.includes(target)) p.blocks.push(target);
    p.partners = (p.partners || []).filter((x) => x !== target);
    await this.saveProf(p);
    for (const w of this.socketsOf(a.uid)) { const x = this.att(w); x.blocks = p.blocks.slice(-60); this.setAtt(w, x); }
    this.send(ws, { t: "blocked", mid: d.mid || null, uid: d.uid || null });
  }
  async onProfile(ws, a, d) {
    const uid = typeof d.uid === "string" ? d.uid.slice(0, 16) : ""; if (!uid) return;
    const p = await this.prof(uid); if (!p.agreed) return this.send(ws, { t: "profile", uid, missing: 1 });
    const me = await this.prof(a.uid);
    const e = await this.ent(uid);
    const pair = (p.partners || []).includes(a.uid) ? "partner" : (me.pout || []).includes(uid) ? "sent" : (me.pin || []).includes(uid) ? "incoming" : "none";
    this.send(ws, { t: "profile", p: { uid, nick: p.nick, b: await this.badges(uid), prayedFor: p.prayedFor || 0, streak: p.streak && p.streak.last >= C.phDayNum() - 1 ? p.streak.n : 0, fav: p.fav || null, skin: p.skin && (p.skin === "default" || p.skin === "simbang" || this.owns(e, p.skin)) ? p.skin : "default", since: p.agreed, pair, online: this.socketsOf(uid).length > 0 } });
  }
  async onSetFav(ws, a, d) { if (!C.FAV_VERSES.includes(d.vid)) return; const p = await this.prof(a.uid); p.fav = d.vid; await this.saveProf(p); this.send(ws, { t: "favok", vid: d.vid }); }
  async partnerView(p) {
    const out = [];
    for (const u of (p.partners || []).slice(0, 10)) { const q = await this.prof(u); const k = [p.uid, u].sort().join("|"); const s = (await this.ctx.storage.get("pp:" + k)) || { last: 0, n: 0 }; out.push({ uid: u, nick: q.nick, streak: s.last >= C.phDayNum() - 1 ? s.n : 0, today: s.last === C.phDayNum() }); }
    return out;
  }
  async onPartner(ws, a, d) {
    if (!a.nick) return this.send(ws, { t: "err", code: "need_join" });
    const uid = typeof d.uid === "string" ? d.uid.slice(0, 16) : ""; if (!uid || uid === a.uid) return;
    const me = await this.prof(a.uid), other = await this.prof(uid);
    if (!other.agreed || (other.blocks || []).includes(a.uid)) return this.send(ws, { t: "err", code: "partner_unavailable" });
    if (d.op === "request") {
      if ((me.partners || []).includes(uid)) return;
      if ((me.pin || []).includes(uid)) d.op = "accept";
      else { me.pout = [...new Set((me.pout || []).concat([uid]))].slice(-20); other.pin = [...new Set((other.pin || []).concat([a.uid]))].slice(-20); await this.saveProf(me); await this.saveProf(other); await this.notify(uid, { k: "partner_req", from: a.nick, uid: a.uid }); this.send(ws, { t: "partner", op: "sent", uid }); return; }
    }
    if (d.op === "accept") {
      if (!(me.pin || []).includes(uid)) return;
      me.pin = me.pin.filter((x) => x !== uid); other.pout = (other.pout || []).filter((x) => x !== a.uid);
      me.partners = [...new Set((me.partners || []).concat([uid]))].slice(-10); other.partners = [...new Set((other.partners || []).concat([a.uid]))].slice(-10);
      await this.saveProf(me); await this.saveProf(other);
      await this.notify(uid, { k: "partner_ok", from: a.nick, uid: a.uid });
    } else if (d.op === "decline") {
      me.pin = (me.pin || []).filter((x) => x !== uid); other.pout = (other.pout || []).filter((x) => x !== a.uid); await this.saveProf(me); await this.saveProf(other);
    } else if (d.op === "remove") {
      me.partners = (me.partners || []).filter((x) => x !== uid); other.partners = (other.partners || []).filter((x) => x !== a.uid);
      me.pout = (me.pout || []).filter((x) => x !== uid); other.pin = (other.pin || []).filter((x) => x !== a.uid);
      await this.saveProf(me); await this.saveProf(other);
    }
    this.send(ws, { t: "partners", list: await this.partnerView(me), pin: me.pin || [] });
    this.sendTo(uid, { t: "partners", list: await this.partnerView(other), pin: other.pin || [] });
  }
  async onPartnerCard(ws, a, d) {
    /* Partners exchange ONLY preset cards (no free-text DMs in v1) */
    const uid = typeof d.to === "string" ? d.to.slice(0, 16) : ""; const me = await this.prof(a.uid);
    if (!(me.partners || []).includes(uid)) return this.send(ws, { t: "err", code: "not_partner" });
    if (bucket(this.buckets, a.uid, CONFIG.rate.device)) return this.send(ws, { t: "err", code: "rate", retryMs: 3000 });
    const card = ["pray", "verse", "amen", "heart"].includes(d.card) ? d.card : "pray";
    const vid = card === "verse" && C.V[d.vid] ? d.vid : (card === "verse" ? C.pick(C.ENCOURAGE_V) : null);
    const k = [a.uid, uid].sort().join("|"); const s = (await this.ctx.storage.get("pp:" + k)) || { last: 0, n: 0 }; const day = C.phDayNum();
    if (s.last !== day) { s.n = s.last === day - 1 ? s.n + 1 : 1; s.last = day; await this.ctx.storage.put("pp:" + k, s); }
    await this.notify(uid, { k: "pcard", from: a.nick, uid: a.uid, card, vid });
    this.send(ws, { t: "pcardok", to: uid, streak: s.n });
  }
  async onNotifs(ws, a, d) {
    const p = await this.prof(a.uid);
    if (d.read) { for (const n of p.notifs || []) n.r = 1; await this.saveProf(p); }
    this.send(ws, { t: "notifs", list: (p.notifs || []).slice().reverse() });
  }
  async onPrayNow(ws, a) {
    if (!this.moment || this.moment.end < now()) return this.send(ws, { t: "err", code: "no_moment" });
    if (!this.moment.praying.includes(a.uid)) { this.moment.praying.push(a.uid); this.state.moment = this.moment; await this.saveState(); }
    this.schedulePresence();
  }

  /* ---------------- purchases / cosmetics (no ads, nothing free is ever locked) ---------------- */
  async claimToken(uid, token) {
    const k = "tok:" + (await sha("tok|" + token)).slice(0, 32);
    const owner = await this.ctx.storage.get(k);
    if (owner && owner !== uid) return false;
    if (!owner) await this.ctx.storage.put(k, uid);
    return true;
  }
  async onEnt(ws, a, d) {
    const items = Array.isArray(d.items) ? d.items.slice(0, 20) : [];
    if (!verifyEnabled(this.env)) return this.send(ws, { t: "ent", verify: false, items: [] });
    const e = await this.ent(a.uid); const ok = [];
    for (const it of items) {
      const type = (it.pid === "jesusreels_plus" || it.pid === "tampo_plus_monthly") ? "subs" : "inapp";
      if (/^tip_/.test(it.pid || "") || !/^[a-z0-9_]{3,40}$/.test(it.pid || "")) continue;
      const v = await verifyPurchase(this.env, { productId: it.pid, token: it.token, type });
      if (!v.ok || !(await this.claimToken(a.uid, it.token))) continue;
      if (type === "subs") e.plusExp = Math.max(e.plusExp || 0, v.expiresAt); else e.items[it.pid] = now();
      ok.push(it.pid);
    }
    this.ents.set(a.uid, e); await this.ctx.storage.put("e:" + a.uid, e);
    this.send(ws, { t: "ent", verify: true, ok, items: Object.keys(e.items), plus: this.plus(e), plusExp: e.plusExp, heartUntil: e.heartUntil });
  }
  async onTip(ws, a, d) {
    const pid = String(d.pid || ""); if (!/^tip_(25|50|100|small|medium|large)$/.test(pid)) return;
    if (!verifyEnabled(this.env)) return this.send(ws, { t: "tipok", verify: false, pid });
    const v = await verifyPurchase(this.env, { productId: pid, token: d.token, type: "inapp" });
    if (!v.ok || !(await this.claimToken(a.uid, d.token))) return this.send(ws, { t: "err", code: "tip_invalid" });
    const e = await this.ent(a.uid); e.heartUntil = now() + CONFIG.heartBadgeMs; await this.ctx.storage.put("e:" + a.uid, e);
    this.send(ws, { t: "tipok", verify: true, pid, heartUntil: e.heartUntil });
    this.broadcast({ t: "fx", k: "candle", nick: a.nick || null });
  }
  async onCos(ws, a, d) {
    const p = await this.prof(a.uid), e = await this.ent(a.uid);
    if (d.color !== undefined) { if (d.color === null) p.color = null; else if (CONFIG.nameColors.includes(d.color) && this.owns(e, "namecolor_pack1")) p.color = d.color; }
    if (d.skin !== undefined) { const s = String(d.skin); if (s === "default" || s === "simbang" || ["lvl_dove", "lvl_shepherd", "lvl_sunrise", "lvl_crown"].includes(s) || this.owns(e, s) || (s === "advent" && this.plus(e))) p.skin = s; }
    await this.saveProf(p);
    for (const w of this.socketsOf(a.uid)) { const x = this.att(w); x.c = p.color || null; this.setAtt(w, x); }
    this.send(ws, { t: "cosok", color: p.color || null, skin: p.skin || "default", shown: verifyEnabled(this.env) });
    this.schedulePresence();
  }

  /* ---------------- Buddy hosting: daily verse, question of the day, prayer moments, quiet starters, Watch Together ---------------- */
  async dailyHosting() {
    if (!this.sockets().length) return;
    const day = C.phDayNum();
    if (this.state.dailyDay !== day) {
      this.state.dailyDay = day; await this.saveState();
      const sg = C.simbangGabi();
      await this.buddyPost({ key: "daily", args: { vid: C.dailyVerseId(), season: C.liturgical(), sg: sg && sg.night ? sg.night : 0 } });
      await this.buddyPost({ key: "qotd", args: { i: day % C.QOTD.length } });
    }
  }
  nextMomentAt(from) {
    const t = from || now(); let best = null;
    for (let dd = 0; dd < 2; dd++) for (const [h, mi, key] of C.MOMENTS) {
      const p = C.phParts(t + dd * 864e5); const at = Date.UTC(p.y, p.m - 1, p.d, h, mi) - 8 * 36e5;
      if (at > t && (!best || at < best.at)) best = { at, key };
    }
    return best;
  }
  currentVideo() { const t = now(); return this.state.videos.find((v) => v.at <= t && t < v.at + CONFIG.video.showMs && v.status !== "removed") || null; }
  videoView() {
    const v = this.currentVideo(); const t = now();
    const soon = this.state.videos.filter((x) => x.status !== "removed" && x.at > t).sort((x, y) => x.at - y.at)[0];
    return { now: v ? this.vpub(v) : null, next: soon ? { id: soon.id, at: soon.at, title: soon.title, author: soon.author } : null };
  }
  vpub(v) { return { id: v.id, provider: v.provider, vidId: v.vidId, url: v.url, title: v.title, author: v.author, authorUrl: v.authorUrl, thumb: v.thumb, caption: v.caption, vid: v.vid, at: v.at, end: v.at + CONFIG.video.showMs }; }
  async ensureAlarm() {
    const t = now(); const cands = [];
    const nm = this.nextMomentAt(t); if (nm) cands.push(nm.at);
    if (this.moment) cands.push(this.moment.end);
    for (const v of this.state.videos) if (v.status !== "removed") { if (v.at - CONFIG.video.announceMs > t) cands.push(v.at - CONFIG.video.announceMs); if (v.at > t) cands.push(v.at); if (v.at + CONFIG.video.showMs > t) cands.push(v.at + CONFIG.video.showMs); }
    if (this.sockets().length) cands.push(t + CONFIG.tickMs);
    cands.push(t + 24 * 3600e3);   /* daily cleanup */
    const next = Math.max(t + 1000, Math.min(...cands));
    const cur = await this.ctx.storage.getAlarm();
    if (!cur || cur > next + 500 || cur < t) await this.ctx.storage.setAlarm(next);
  }
  async alarm() {
    const t = now(); const online = this.sockets().length;
    /* prayer moments: only when someone is actually here */
    const lastKey = this.state.lastMomentAt || 0;
    for (const [h, mi, key] of C.MOMENTS) {
      const p = C.phParts(t); const at = Date.UTC(p.y, p.m - 1, p.d, h, mi) - 8 * 36e5;
      if (at <= t && t - at < 2 * 60000 && at > lastKey) {
        this.state.lastMomentAt = at;
        if (online) {
          this.moment = { key, start: at, end: at + CONFIG.moments.durationMs, praying: [], vid: C.pick(C.MOMENT_V) };
          this.state.moment = this.moment;
          await this.buddyPost({ key, args: { vid: this.moment.vid, end: this.moment.end } });
          this.broadcast({ t: "moment", key, end: this.moment.end, n: 0, vid: this.moment.vid });
        }
      }
    }
    if (this.moment && this.moment.end <= t) { this.broadcast({ t: "moment", key: null, n: this.moment.praying.length }); this.moment = null; this.state.moment = null; }
    /* Watch Together */
    for (const v of this.state.videos) {
      if (v.status === "removed") continue;
      if (v.status === "queued" && t >= v.at - CONFIG.video.announceMs && t < v.at) { v.status = "announced"; if (online) await this.buddyPost({ key: "watchsoon", args: { at: v.at, title: v.title } }); }
      if ((v.status === "queued" || v.status === "announced") && t >= v.at && t < v.at + CONFIG.video.showMs) { v.status = "playing"; if (online) { await this.buddyPost({ key: "watchnow", args: { id: v.id }, video: this.vpub(v) }); this.broadcast({ t: "video", v: this.vpub(v) }); } }
      if (v.status !== "done" && t >= v.at + CONFIG.video.showMs) { const wasLive = v.status === "playing"; v.status = "done"; if (online && wasLive) { await this.buddyPost({ key: "watchdone", args: { vid: v.vid || "jn812", cap: v.caption || null } }); this.broadcast({ t: "video", v: null }); } }
    }
    this.state.videos = this.state.videos.filter((v) => t - v.at < 3 * 864e5);
    if (online) {
      await this.dailyHosting();
      if (t - (this.state.lastPost || 0) >= CONFIG.quietStarterMs && t - (this.state.lastStarter || 0) >= CONFIG.quietStarterMs) {
        this.state.lastStarter = t;
        await this.buddyPost({ key: "starter", args: { i: Math.floor(t / CONFIG.quietStarterMs) % C.STARTER_Q.length } });
      }
    }
    /* daily cleanup of old reports */
    if (t - (this.state.cleanAt || 0) > 864e5) {
      this.state.cleanAt = t; const cut = t - CONFIG.retention.reportsDays * 864e5;
      const reps = await this.ctx.storage.list({ prefix: "r:" });
      for (const [k, r] of reps) if (r.ts < cut) await this.ctx.storage.delete(k);
      await this.saveMsgs();
    }
    await this.saveState();
    await this.ensureAlarm();
  }

  /* ---------------- admin API (Worker checks ADMIN_TOKEN before forwarding) ---------------- */
  async admin(req, url) {
    const j = (o, s) => new Response(JSON.stringify(o), { status: s || 200, headers: { "Content-Type": "application/json" } });
    const op = url.pathname.replace(/^\/admin\//, "");
    let body = {}; if (req.method === "POST") { try { body = await req.json(); } catch {} }
    if (op === "reports") { const out = []; for (const [k, r] of await this.ctx.storage.list({ prefix: "r:" })) out.push(r); out.sort((x, y) => y.ts - x.ts); return j({ reports: out.slice(0, 200) }); }
    if (op === "stats") { const p = this.presence(); return j({ online: p.n, messages: this.msgs.length, moment: this.moment ? this.moment.key : null, videos: this.state.videos.length, verify: verifyEnabled(this.env), ai: !!this.env.XAI_API_KEY }); }
    if (op === "delete") { const m = this.findMsg(body.mid); if (!m) return j({ ok: false, error: "not_found" }, 404); m.hidden = 1; m.deletedByAdmin = now(); await this.saveMsgs(); this.broadcast({ t: "hide", id: m.id }); return j({ ok: true }); }
    if (op === "ban") {
      let uid = body.uid; if (!uid && body.mid) { const m = this.findMsg(body.mid); if (m) uid = m.cuid || m.uid; }
      if (!uid) return j({ ok: false, error: "uid_or_mid_required" }, 400);
      await this.ctx.storage.put("ban:" + uid, { ts: now(), reason: String(body.reason || "").slice(0, 200) });
      let hid = 0; for (const m of this.msgs) if ((m.uid === uid || m.cuid === uid) && !m.hidden) { m.hidden = 1; hid++; this.broadcast({ t: "hide", id: m.id }); }
      await this.saveMsgs();
      for (const w of this.socketsOf(uid)) { this.send(w, { t: "banned" }); try { w.close(4003, "banned"); } catch {} }
      if (body.ipHash) await this.ctx.storage.put("banip:" + body.ipHash, { ts: now() });
      return j({ ok: true, uid, hidden: hid });
    }
    if (op === "unban") { if (body.uid) await this.ctx.storage.delete("ban:" + body.uid); if (body.ipHash) await this.ctx.storage.delete("banip:" + body.ipHash); return j({ ok: true }); }
    if (op === "internal-profile") { const p = await this.prof(String(body.uid || "")); return j({ nick: p.agreed ? p.nick || null : null, agreed: !!p.agreed }); }
    if (op === "internal-notify") { const uid = String(body.uid || ""); if (!/^[a-f0-9]{16}$/.test(uid) || !body.n || typeof body.n.k !== "string") return j({ ok: false }, 400); await this.notify(uid, { k: body.n.k.slice(0, 20), title: String(body.n.title || "").slice(0, 120) }); return j({ ok: true }); }
    if (op === "reset-mood") { this.state.mood = []; this.state.praiseAt = 0; this.state.boostUntil = 0; await this.saveState(); return j({ ok: true }); }
    if (op === "resolve") { await this.ctx.storage.delete("r:" + body.id); return j({ ok: true }); }
    if (op === "videos" && req.method === "GET") return j({ videos: this.state.videos.slice().sort((x, y) => x.at - y.at) });
    if (op === "videos/add") {
      const v = body.video; if (!v || !v.vidId) return j({ ok: false, error: "bad_video" }, 400);
      const day = C.phDayNum(v.at);
      if (this.state.videos.filter((x) => x.status !== "removed" && C.phDayNum(x.at) === day).length >= CONFIG.video.maxPerDay) return j({ ok: false, error: "max_per_day" }, 409);
      v.id = rid().slice(0, 10); v.status = "queued"; this.state.videos.push(v); await this.saveState(); await this.ensureAlarm();
      if (v.at <= now() + 2000) await this.alarm();
      return j({ ok: true, video: v });
    }
    if (op === "videos/remove") { const v = this.state.videos.find((x) => x.id === body.id); if (v) { v.status = "removed"; await this.saveState(); this.broadcast({ t: "video", v: null }); } return j({ ok: !!v }); }
    return j({ error: "unknown_op" }, 404);
  }
}
