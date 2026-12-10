/**
 * FamilyCircle - one Durable Object per private circle (name "c:<CODE>").
 * Private: only members (joined with the 6-char code) can connect. Max 12 members. Roles: owner, member.
 * Inside: today's check-ins (level only if the member chooses), prayer requests + Praying reactions,
 * encouragement cards, short text posts (blocked from Safe Mode devices), circle video list
 * (Safe Mode additions wait for a parent's OK), family streak and a gentle progress board.
 * HONESTY RULE: nothing here is simulated; every item comes from a real member.
 */
import * as C from "./core.js";
import { cleanText, maskBad, findBlocked, hasBad, validateNick } from "./moderation.js";
import { parseVideoUrl, oembed, videoKey } from "./video.js";

export const CIRCLE_CONFIG = { maxMembers: 12, itemsMax: 200, textMax: 200, videosMax: 100, rate: { cap: 10, everyMs: 2000 }, reportsToHide: 2,
  cards: ["proud", "pray", "love", "hug", "verse", "thanks", "jesus", "sorry"], prayTopics: ["family", "school", "health", "friends", "work", "thanks", "peace"] };
const now = () => Date.now();
const rid = () => crypto.randomUUID().replace(/-/g, "").slice(0, 12);
async function sha(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
export const uidOf = async (did) => (await sha("dev|" + did)).slice(0, 16);
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newCode() { const a = new Uint8Array(6); crypto.getRandomValues(a); return Array.from(a, (x) => CODE_ALPHABET[x % 32]).join(""); }
export const CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

export class FamilyCircle {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.buckets = new Map();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get("s")) || null; });
  }
  async save() { await this.ctx.storage.put("s", this.s); }
  att(ws) { try { return ws.deserializeAttachment() || {}; } catch { return {}; } }
  setAtt(ws, a) { try { ws.serializeAttachment(a); } catch {} }
  socks() { return this.ctx.getWebSockets().filter((w) => this.att(w).uid); }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch {} }
  bcast(o, fromUid) { const s = JSON.stringify(o); for (const w of this.socks()) { const a = this.att(w); if (fromUid && (a.blocks || []).includes(fromUid)) continue; try { w.send(s); } catch {} } }
  limited(uid) { const cfg = CIRCLE_CONFIG.rate, t = now(); let b = this.buckets.get(uid); if (!b) { b = { tok: cfg.cap, t }; this.buckets.set(uid, b); } b.tok = Math.min(cfg.cap, b.tok + (t - b.t) / cfg.everyMs); b.t = t; if (b.tok < 1) return true; b.tok -= 1; return false; }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/init" && req.method === "POST") {
      if (this.s) return new Response(JSON.stringify({ ok: false, error: "exists" }), { status: 409 });
      const b = await req.json();
      this.s = { code: b.code, name: b.name, owner: b.uid, created: now(), members: { [b.uid]: { nick: b.nick, role: "owner", joined: now(), xp: 0, streak: 0, lessons: 0, lastLessonDay: 0, seen: now() } }, items: [], checkins: [], videos: [], fam: { last: 0, n: 0 } };
      await this.save();
      return new Response(JSON.stringify({ ok: true, code: b.code }), { headers: { "Content-Type": "application/json" } });
    }
    if (url.pathname === "/info") return new Response(JSON.stringify(this.s ? { ok: true, name: this.s.name, members: Object.keys(this.s.members).length } : { ok: false }), { headers: { "Content-Type": "application/json" } });
    if (url.pathname.endsWith("/ws")) {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
      const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); pair[1].serializeAttachment({});
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    return new Response("not found", { status: 404 });
  }

  view(a) {
    const s = this.s, day = C.phDayNum(), blocks = a.blocks || [];
    const members = Object.entries(s.members).map(([uid, m]) => ({ uid, nick: m.nick, role: m.role, xp: m.xp || 0, streak: m.streak || 0, lessons: m.lessons || 0, today: m.lastLessonDay === day, online: this.socks().some((w) => this.att(w).uid === uid) }));
    const checkins = s.checkins.filter((c) => c.day === day && !blocks.includes(c.uid)).map((c) => ({ uid: c.uid, nick: (s.members[c.uid] || {}).nick || "?", lv: c.show ? c.lv : null, ts: c.ts }));
    const items = s.items.filter((i) => !i.hidden && !blocks.includes(i.uid)).slice(-80).map((i) => this.pubItem(i, a.uid));
    const videos = s.videos.filter((v) => v.status === "ok" || (v.status === "pending" && !a.safe) || v.by === a.uid).map((v) => this.pubVideo(v));
    const fam = s.fam.last >= day - 1 ? s.fam.n : 0;
    return { name: s.name, code: s.code, owner: s.owner, members, checkins, items, videos, fam: { n: fam, today: s.fam.last === day }, day };
  }
  pubItem(i, me) { return { id: i.id, k: i.k, uid: i.uid, nick: i.nick, text: i.text || "", topic: i.topic || null, card: i.card || null, to: i.to || null, vid: i.vid || null, ts: i.ts, rx: { pray: (i.rx.pray || []).length, heart: (i.rx.heart || []).length, amen: (i.rx.amen || []).length }, mine: Object.keys(i.rx).filter((k) => (i.rx[k] || []).includes(me)) }; }
  pubVideo(v) { return { id: v.id, provider: v.provider, vidId: v.vidId, url: v.url, title: v.title, author: v.author, handle: v.handle, authorUrl: v.authorUrl, thumb: v.thumb, status: v.status, by: v.by, nick: v.nick, ts: v.ts, verse: v.verse || null }; }
  bump(uid) { const m = this.s.members[uid]; if (m) m.seen = now(); }
  famDay() { const day = C.phDayNum(), f = this.s.fam; if (f.last === day) return; f.n = f.last === day - 1 ? f.n + 1 : 1; f.last = day; }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 4000) return;
    let d; try { d = JSON.parse(raw); } catch { return; }
    const a = this.att(ws);
    if (d.t === "hello") return this.onHello(ws, a, d);
    if (!a.uid) return this.send(ws, { t: "err", code: "hello_first" });
    if (!this.s || !this.s.members[a.uid]) { this.send(ws, { t: "removed" }); try { ws.close(4004, "not a member"); } catch {} return; }
    if (d.t !== "mode" && this.limited(a.uid)) return this.send(ws, { t: "err", code: "slow" });
    const s = this.s, me = s.members[a.uid], day = C.phDayNum();
    this.bump(a.uid);
    switch (d.t) {
      case "mode": a.safe = !!d.safe; this.setAtt(ws, a); return this.send(ws, Object.assign({ t: "state" }, this.view(a)));
      case "checkin": {
        const lv = C.clamp(d.lv); s.checkins = s.checkins.filter((c) => c.day >= day - 1 && !(c.uid === a.uid && c.day === day));
        const c = { uid: a.uid, lv, show: !!d.show, ts: now(), day }; s.checkins.push(c); await this.save();
        return this.bcast({ t: "checkin", c: { uid: a.uid, nick: me.nick, lv: c.show ? lv : null, ts: c.ts } }, a.uid);
      }
      case "prayer": {
        const topic = CIRCLE_CONFIG.prayTopics.includes(d.topic) ? d.topic : null;
        let text = "";
        if (!a.safe && typeof d.text === "string" && d.text.trim()) { const r = this.checkText(d.text); if (r.err) return this.send(ws, { t: "err", code: r.err }); text = r.text; }
        if (!topic && !text) return this.send(ws, { t: "err", code: "empty" });
        return this.addItem({ k: "prayer", uid: a.uid, nick: me.nick, topic, text });
      }
      case "card": {
        if (!CIRCLE_CONFIG.cards.includes(d.card)) return this.send(ws, { t: "err", code: "bad_card" });
        const to = typeof d.to === "string" && s.members[d.to] ? d.to : null; const vid = typeof d.vid === "string" && C.V[d.vid] ? d.vid : null;
        return this.addItem({ k: "card", uid: a.uid, nick: me.nick, card: d.card, to, vid });
      }
      case "post": {
        if (a.safe) return this.send(ws, { t: "err", code: "safe_mode" });
        const r = this.checkText(d.text); if (r.err) return this.send(ws, { t: "err", code: r.err });
        return this.addItem({ k: "post", uid: a.uid, nick: me.nick, text: r.text });
      }
      case "react": {
        const i = s.items.find((x) => x.id === d.id); const k = ["pray", "heart", "amen"].includes(d.k) ? d.k : null; if (!i || !k) return;
        const l = i.rx[k] || (i.rx[k] = []); const at = l.indexOf(a.uid); if (at > -1) l.splice(at, 1); else l.push(a.uid);
        await this.save(); return this.bcast({ t: "rx", id: i.id, rx: { pray: (i.rx.pray || []).length, heart: (i.rx.heart || []).length, amen: (i.rx.amen || []).length } });
      }
      case "progress": {
        const xp = Math.max(0, Math.min(1e7, Math.floor(+d.xp || 0))), streak = Math.max(0, Math.min(5000, Math.floor(+d.streak || 0))), lessons = Math.max(0, Math.min(10000, Math.floor(+d.lessons || 0)));
        me.xp = xp; me.streak = streak; if (lessons > (me.lessons || 0) && d.today) { me.lastLessonDay = day; this.famDay(); } me.lessons = Math.max(me.lessons || 0, lessons);
        await this.save(); return this.bcast({ t: "board", members: this.view(a).members, fam: this.view(a).fam });
      }
      case "video_add": {
        if (s.videos.filter((v) => v.status !== "removed").length >= CIRCLE_CONFIG.videosMax) return this.send(ws, { t: "err", code: "video_full" });
        const p = parseVideoUrl(d.url); if (!p) return this.send(ws, { t: "err", code: "only_tiktok_or_youtube" });
        let meta = null; try { meta = await oembed(p, this.env); } catch {}
        if (!meta) return this.send(ws, { t: "err", code: "oembed_failed" });
        if (s.videos.some((v) => v.status !== "removed" && videoKey(v) === videoKey(meta))) return this.send(ws, { t: "err", code: "duplicate" });
        const verse = typeof d.vid === "string" && C.V[d.vid] ? { vid: d.vid } : null;
        const v = Object.assign(meta, { id: rid(), by: a.uid, nick: me.nick, ts: now(), status: a.safe ? "pending" : "ok", verse });
        s.videos.push(v); await this.save();
        this.send(ws, { t: "video_added", status: v.status, id: v.id });
        return this.bcastState();
      }
      case "video_ok": {
        if (a.safe) return this.send(ws, { t: "err", code: "safe_mode" });
        const v = s.videos.find((x) => x.id === d.id && x.status === "pending"); if (!v) return;
        v.status = "ok"; v.okBy = a.uid; await this.save(); return this.bcastState();
      }
      case "video_remove": {
        const v = s.videos.find((x) => x.id === d.id); if (!v) return;
        if (!(v.by === a.uid || s.owner === a.uid || (!a.safe && v.status === "pending"))) return this.send(ws, { t: "err", code: "not_allowed" });
        v.status = "removed"; await this.save(); return this.bcastState();
      }
      case "report": {
        const i = s.items.find((x) => x.id === d.id); if (!i || i.uid === a.uid) return;
        i.reports = [...new Set((i.reports || []).concat([a.uid]))];
        if (i.reports.length >= CIRCLE_CONFIG.reportsToHide || s.owner === a.uid) { i.hidden = 1; this.bcast({ t: "hide", id: i.id }); }
        await this.save(); return this.send(ws, { t: "reported" });
      }
      case "block": {
        if (typeof d.uid !== "string" || d.uid === a.uid) return;
        a.blocks = [...new Set((a.blocks || []).concat([d.uid]))].slice(-30); this.setAtt(ws, a);
        me.blocks = a.blocks; await this.save(); return this.send(ws, Object.assign({ t: "state" }, this.view(a)));
      }
      case "remove": {
        if (s.owner !== a.uid) return this.send(ws, { t: "err", code: "owner_only" });
        if (!s.members[d.uid] || d.uid === a.uid) return;
        delete s.members[d.uid]; await this.save();
        for (const w of this.socks()) if (this.att(w).uid === d.uid) { this.send(w, { t: "removed" }); try { w.close(4004, "removed"); } catch {} }
        return this.bcastState();
      }
      case "leave": {
        if (s.owner === a.uid) { const next = Object.keys(s.members).find((u) => u !== a.uid); if (next) { s.owner = next; s.members[next].role = "owner"; } }
        delete s.members[a.uid]; await this.save(); this.send(ws, { t: "removed" }); try { ws.close(4004, "left"); } catch {}
        return this.bcastState();
      }
      case "rename": {
        if (s.owner !== a.uid) return this.send(ws, { t: "err", code: "owner_only" });
        const n = cleanText(String(d.name || "")).slice(0, 30); if (!n || hasBad(n) || findBlocked(n)) return this.send(ws, { t: "err", code: "bad_name" });
        s.name = n; await this.save(); return this.bcastState();
      }
    }
  }
  checkText(t) {
    const text = cleanText(String(t || "")).slice(0, CIRCLE_CONFIG.textMax);
    if (!text) return { err: "empty" };
    if (findBlocked(text)) return { err: "personal_info" };
    return { text: maskBad(text).text };
  }
  async addItem(i) {
    i.id = rid(); i.ts = now(); i.rx = {};
    this.s.items.push(i); if (this.s.items.length > CIRCLE_CONFIG.itemsMax) this.s.items = this.s.items.slice(-CIRCLE_CONFIG.itemsMax);
    await this.save();
    for (const w of this.socks()) { const a = this.att(w); if ((a.blocks || []).includes(i.uid)) continue; this.send(w, { t: "item", i: this.pubItem(i, a.uid) }); }
  }
  bcastState() { for (const w of this.socks()) this.send(w, Object.assign({ t: "state" }, this.view(this.att(w)))); }

  async onHello(ws, a, d) {
    if (!this.s) { this.send(ws, { t: "err", code: "no_circle" }); try { ws.close(4004, "no circle"); } catch {} return; }
    const did = typeof d.did === "string" && /^[a-f0-9]{32,64}$/.test(d.did) ? d.did : null;
    if (!did) return this.send(ws, { t: "err", code: "bad_device" });
    const uid = await uidOf(did); const s = this.s;
    if (!s.members[uid]) {
      if (!d.join) { this.send(ws, { t: "removed" }); try { ws.close(4004, "not a member"); } catch {} return; }
      const nv = validateNick(String(d.nick || "")); if (!nv.ok) return this.send(ws, { t: "err", code: "bad_nick" });
      if (Object.keys(s.members).length >= CIRCLE_CONFIG.maxMembers) { this.send(ws, { t: "err", code: "circle_full" }); try { ws.close(4005, "full"); } catch {} return; }
      s.members[uid] = { nick: nv.nick, role: "member", joined: now(), xp: 0, streak: 0, lessons: 0, lastLessonDay: 0, seen: now() };
      await this.save(); this.bcastState();
    }
    const m = s.members[uid];
    Object.assign(a, { uid, safe: !!d.safe, blocks: m.blocks || [] }); this.setAtt(ws, a);
    this.send(ws, Object.assign({ t: "welcome", you: { uid, nick: m.nick, role: s.owner === uid ? "owner" : "member" }, cfg: { cards: CIRCLE_CONFIG.cards, prayTopics: CIRCLE_CONFIG.prayTopics, maxMembers: CIRCLE_CONFIG.maxMembers, textMax: CIRCLE_CONFIG.textMax } }, this.view(a)));
    this.bcast({ t: "presence", members: this.view(a).members });
  }
  async webSocketClose() { if (this.s) this.bcast({ t: "presence", members: this.view({}).members }); }
  async webSocketError() {}
}
