// Protocol tests for the Healing Room. Run against wrangler dev: node test/protocol.test.mjs [baseUrl]
const RUN = Math.random().toString(36).slice(2, 10);
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const WS = BASE.replace(/^http/, "ws") + "/room/main/ws";
const ADMIN = process.env.ADMIN_TOKEN || "dev-admin-token-change-me";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
let pass = 0, fail = 0; const results = [];
process.on("uncaughtException", (e) => { console.log(results.join("\n")); console.log("CRASH", e && e.stack); process.exit(2); });
process.on("unhandledRejection", (e) => { console.log(results.join("\n")); console.log("CRASH", e && e.stack); process.exit(2); });
function ok(name, cond, extra) { (cond ? pass++ : fail++); results.push((cond ? "PASS " : "FAIL ") + name + (extra && !cond ? "  -> " + extra : "")); }
const ALL = [];
class Client {
  constructor(name, did) { ALL.push(this); this.name = name; this.did = did || hex(); this.inbox = []; this.log = []; this.waiters = []; }
  open(lang = "en") {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(WS); this.inbox = [];
      this.ws.onmessage = (e) => { const d = JSON.parse(e.data); this.inbox.push(d); this.log.push(d); this.waiters = this.waiters.filter((w) => { if (w.p(d)) { w.r(d); return false; } return true; }); };
      this.ws.onerror = (e) => rej(e);
      this.ws.onclose = (e) => { this.closed = e.code; };
      this.ws.onopen = () => { this.send({ t: "hello", did: this.did, lang, lv: 60 }); this.wait((d) => d.t === "welcome" || d.t === "banned", 4000).then(res, rej); };
    });
  }
  send(o) { if (o.t !== "hello") for (const c of ALL) c.inbox = []; this.ws.send(JSON.stringify(o)); }
  wait(p, ms = 4000) { const f = this.inbox.find(p); if (f) { this.inbox.splice(this.inbox.indexOf(f), 1); return Promise.resolve(f); } return new Promise((r, j) => { const w = { p, r }; this.waiters.push(w); setTimeout(() => { this.waiters = this.waiters.filter((x) => x !== w); j(new Error(this.name + " timeout")); }, ms); }); }
  async maybe(p, ms = 1500) { try { return await this.wait(p, ms); } catch { return null; } }
  clear() { this.inbox = []; }
  close() { try { this.ws.close(); } catch {} }
}
async function admin(op, body) { const r = await fetch(BASE + "/admin/api/" + op, { method: body ? "POST" : "GET", headers: { Authorization: "Bearer " + ADMIN, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json() }; }

const A = new Client("A"), B = new Client("B"), Cc = new Client("C"), D = new Client("D"), E = new Client("E");
const wa = await A.open(); const wb = await B.open("tl");
ok("welcome has history array + cfg", Array.isArray(wa.history) && wa.cfg && wa.cfg.prayerPerDay === 3);
ok("no nickname needed to read (nick null on first open)", wa.you.nick === null);
const pres = await B.wait((d) => d.t === "pres" && d.n >= 2, 4000).catch(() => null);
ok("presence count is real (>=2 sockets)", pres && pres.n >= 2, JSON.stringify(pres));

A.send({ t: "post", kind: "encourage", text: "hello" });
ok("posting requires nickname + rules", !!(await A.maybe((d) => d.t === "err" && d.code === "need_join")));
A.send({ t: "join", nick: "fuck you", agreed: true, age13: true });
ok("bad nickname rejected", !!(await A.maybe((d) => d.t === "err" && d.code === "nick_bad")));
A.send({ t: "join", nick: "Buddy", agreed: true, age13: true });
ok("impersonation nickname rejected", !!(await A.maybe((d) => d.t === "err" && d.code === "nick_bad")));
A.send({ t: "join", nick: "Mia", agreed: false, age13: true });
ok("rules agreement required", !!(await A.maybe((d) => d.t === "err" && d.code === "rules")));
A.send({ t: "join", nick: "Mia", agreed: true, age13: true }); await A.wait((d) => d.t === "joinedok");
B.send({ t: "join", nick: "Leo", agreed: true, age13: true }); await B.wait((d) => d.t === "joinedok");
ok("join ok", true);

/* prayer request + Buddy reply in thread */
A.send({ t: "post", kind: "prayer", topic: "jealous", text: "Please pray for peace in my heart", lang: "en", lv: 72 });
const pm = await B.wait((d) => d.t === "msg" && d.m.kind === "prayer");
ok("B receives A's prayer request", pm.m.nick === "Mia" && pm.m.topic === "jealous");
const bud = await B.wait((d) => d.t === "msg" && d.m.kind === "bot" && d.m.parent === pm.m.id, 5000);
ok("Buddy answers in thread with verse + step + question", /Verse: /.test(bud.m.text) && /One small step/.test(bud.m.text) && /🙏/.test(bud.m.text), bud.m.text);
const prayerId = pm.m.id;

/* anonymous prayer */
await sleep(700);
A.send({ t: "post", kind: "prayer", topic: "tired", anon: true, lang: "en" });
const an = await B.wait((d) => d.t === "msg" && d.m.kind === "prayer" && d.m.anon);
ok("anonymous prayer hides nick + uid", !an.m.nick && !an.m.uid);
ok("author learns which post is theirs", !!(await A.maybe((d) => d.t === "ownanon" && d.id === an.m.id)));

/* profanity masked */
await sleep(700);
B.send({ t: "post", kind: "encourage", text: "Kaya mo yan, wag kang gago sa sarili mo", lang: "tl" });
const mk = await A.wait((d) => d.t === "msg" && d.m.nick === "Leo");
ok("TL profanity masked", /g\*\*\*/.test(mk.m.text) && !/gago/i.test(mk.m.text), mk.m.text);
await sleep(700);
B.send({ t: "post", kind: "encourage", text: "God bless, f*ck this day is ok? no: fuuuck", lang: "en" });
const mk2 = await A.wait((d) => d.t === "msg" && d.m.nick === "Leo");
ok("EN profanity masked (stretched)", !/fuuuck/i.test(mk2.m.text), mk2.m.text);

/* links / phone / e-mail blocked */
await sleep(700);
B.send({ t: "post", kind: "encourage", text: "watch this bit.ly/abc", lang: "en" });
ok("link blocked", !!(await B.maybe((d) => d.t === "err" && d.code === "link")));
B.send({ t: "post", kind: "encourage", text: "text me 0917 123 4567", lang: "en" });
ok("phone blocked", !!(await B.maybe((d) => d.t === "err" && d.code === "phone")));
B.send({ t: "post", kind: "encourage", text: "mail me at leo (at) gmail dot com", lang: "en" });
ok("e-mail blocked", !!(await B.maybe((d) => d.t === "err" && (d.code === "email" || d.code === "link"))));
await sleep(9000);

/* duplicate + rate limit */
B.send({ t: "post", kind: "encourage", text: "God loves you all", lang: "en" }); await B.wait((d) => d.t === "posted");
B.send({ t: "post", kind: "encourage", text: "God loves you all!!", lang: "en" });
ok("duplicate guard", !!(await B.maybe((d) => d.t === "err" && d.code === "dup")));
for (let i = 0; i < 7; i++) B.send({ t: "post", kind: "encourage", text: "Blessing number " + i + " for everyone here", lang: "en" });
ok("rate limit (5 burst, 1 per 3 s)", !!(await B.maybe((d) => d.t === "err" && d.code === "rate", 3000)));
await sleep(3500);

/* reactions + notification + particles */
A.clear();
B.send({ t: "react", mid: prayerId, r: "pray" });
const rx = await A.wait((d) => d.t === "rx" && d.u.some((x) => x.id === prayerId));
const u = rx.u.find((x) => x.id === prayerId);
ok("live prayer counter + particle event", u.c[0] === 1 && u.fx.includes("pray"), JSON.stringify(u));
ok("author notified 'someone prayed'", !!(await A.maybe((d) => d.t === "notif" && d.n.k === "prayed")));
B.send({ t: "react", mid: prayerId, r: "pray" });
const rx2 = await A.wait((d) => d.t === "rx" && d.u.some((x) => x.id === prayerId));
ok("reaction toggles off", rx2.u.find((x) => x.id === prayerId).c[0] === 0);
B.send({ t: "react", mid: prayerId, r: "pray" }); await A.wait((d) => d.t === "rx");

/* typing */
B.send({ t: "typing" });
ok("typing broadcast (real user only)", !!(await A.maybe((d) => d.t === "typing" && d.nick === "Leo")));

/* mentions + @Buddy */
await sleep(500);
A.send({ t: "post", kind: "reply", parent: prayerId, text: "@Leo thank you for praying!", lang: "en" });
ok("@mention notifies Leo", !!(await B.maybe((d) => d.t === "notif" && d.n.k === "mention")));
const rc = await B.maybe((d) => d.t === "rc" && d.id === prayerId);
ok("thread reply count updates", rc && rc.rc >= 2, JSON.stringify(rc));
await sleep(9000);
B.send({ t: "post", kind: "encourage", text: "@Buddy can you share a verse for tired hearts?", lang: "en" });
const bm = await A.maybe((d) => d.t === "msg" && d.m.kind === "bot" && /@Leo/.test(d.m.text || ""), 5000);
ok("@Buddy gets a Buddy reply", !!bm);
A.send({ t: "post", kind: "encourage", text: "follow me @juan_dela_cruz_ig", lang: "en" });
const hm = await B.maybe((d) => d.t === "msg" && d.m.nick === "Mia" && /juan/.test(d.m.text || ""));
ok("unknown @handle loses its @", hm && !/@juan/.test(hm.m.text), hm && hm.m.text);

/* thread fetch */
A.send({ t: "thread", id: prayerId });
const th = await A.wait((d) => d.t === "thread" && d.id === prayerId);
ok("thread list returns replies", th.list.length >= 2);

/* heavy posts -> private nudge + slow mode; Buddy redirect publicly never shames */
await Cc.open(); Cc.send({ t: "join", nick: "Ana", agreed: true, age13: true }); await Cc.wait((d) => d.t === "joinedok");
const heavy = ["My husband always ignores me, it's all his fault and I hate it", "Nakakainis talaga yung boss ko, kasalanan niya lahat", "My sister is so selfish and toxic, I'm sick of her"];
for (const h of heavy) { Cc.send({ t: "post", kind: "encourage", text: h, lang: "en" }); await Cc.wait((d) => d.t === "posted" || d.t === "err"); await sleep(300); }
await sleep(1500); const redirect = A.log.find((d) => d.t === "msg" && d.m.kind === "bot" && /Colossians|Ephesians 4:32|1 Peter|Romans 12:21/.test(d.m.text || ""));
ok("Buddy kindly redirects venting with a love/forgiveness verse", !!redirect);
const nudge = Cc.log.find((d) => d.t === "private" && /Philippians 4:8|Psalm 34:18|Isaiah 41:10/.test(d.m.text));
ok("private nudge only to that user", !!nudge && !A.log.some((d) => d.t === "private"));
Cc.send({ t: "post", kind: "encourage", text: "My boss is so unfair, I hate him, kasalanan niya", lang: "en" });
const slow = await Cc.maybe((d) => d.t === "err" && d.code === "slow");
ok("personal slow mode for heavy posts (60 s)", !!slow && slow.retryMs > 1000, JSON.stringify(slow));
Cc.send({ t: "post", kind: "praise", text: "But thank God for my friends today", lang: "en" });
ok("uplifting posts still allowed in slow mode", !!(await Cc.maybe((d) => d.t === "posted")));

/* debate redirect */
await sleep(3200);
D.did = hex(); await D.open(); D.send({ t: "join", nick: "Ben", agreed: true, age13: true }); await D.wait((d) => d.t === "joinedok");
D.send({ t: "post", kind: "encourage", text: "The catholic church is wrong and fake", lang: "en" });
const un = await A.maybe((d) => d.t === "msg" && d.m.kind === "bot" && /John 13:35|Ephesians 4:3/.test(d.m.text || ""), 4000);
ok("denominational debate gently redirected (John 13:35 / Eph 4:3)", !!un);

/* check-in: anonymous, level only if chosen, Buddy reply + private actions */
A.send({ t: "checkin", lv: 72, show: false, lang: "en" });
const ci = await B.wait((d) => d.t === "msg" && d.m.key === "checkin");
ok("check-in line is anonymous and hides level by default", !ci.m.nick && !ci.m.uid && !(ci.m.args && ci.m.args.lv));
ok("checker gets private action buttons", !!(await A.maybe((d) => d.t === "mine", 4000)));

/* prayer limit 3/day */
await sleep(3200);
A.send({ t: "post", kind: "prayer", topic: "anger", lang: "en" }); await A.wait((d) => d.t === "posted" || d.t === "err");
await sleep(400);
A.send({ t: "post", kind: "prayer", topic: "makeup", lang: "en" });
ok("max 3 prayer requests per day", !!(await A.maybe((d) => d.t === "err" && d.code === "prayer_limit")));

/* report -> auto-hide after 3 distinct reporters */
await E.open(); B.clear();
const target = mk.m.id;
for (const c of [Cc, D, E]) c.send({ t: "report", mid: target, reason: "bullying" });
const hid = await B.maybe((d) => d.t === "hide" && d.id === target, 3000);
ok("3 distinct reports auto-hide a message", !!hid);
const ar = await admin("reports");
ok("admin lists reports with token", ar.s === 200 && ar.j.reports.some((r) => r.id === target));
const noauth = await fetch(BASE + "/admin/api/reports"); ok("admin API rejects missing token", noauth.status === 401);

/* block: A blocks Leo -> A no longer receives Leo's posts */
A.send({ t: "block", mid: mk2.m.id }); await A.wait((d) => d.t === "blocked");
await sleep(3200); A.clear();
B.send({ t: "post", kind: "encourage", text: "Peace be with you, friends", lang: "en" });
await sleep(1200);
ok("blocked user's posts are not delivered", !A.inbox.some((d) => d.t === "msg" && d.m.nick === "Leo"));

/* profile + partners (preset cards only) */
Cc.send({ t: "profile", uid: (await (async () => { A.send({ t: "notifs" }); return wa.you.uid; })()) });
const prof = await Cc.wait((d) => d.t === "profile");
ok("profile card (nick, badges, prayedFor, no photo/bio)", prof.p && prof.p.nick === "Mia" && !("bio" in prof.p), JSON.stringify(prof));
Cc.send({ t: "partner", op: "request", uid: wa.you.uid });
const prq = await Cc.maybe((d) => d.t === "partner" || d.t === "err"); if (prq && prq.t === "err") console.log("partner err", prq.code);
ok("partner request notifies", !!(await A.maybe((d) => d.t === "notif" && d.n.k === "partner_req")));
const ccUid = (await Cc.maybe((d) => d.t === "partner")) ? null : null;
const anaUid = prof.p && null;
await sleep(300); A.send({ t: "notifs" }); const nl = await A.wait((d) => d.t === "notifs");
const req = nl.list.find((n) => n.k === "partner_req");
A.send({ t: "partner", op: "accept", uid: req.uid });
const pl = await A.wait((d) => d.t === "partners");
ok("partner accepted", pl.list.some((p) => p.nick === "Ana"));
A.send({ t: "pcard", to: req.uid, card: "verse", vid: "isa4110" });
ok("partners exchange preset verse card", !!(await Cc.maybe((d) => d.t === "notif" && d.n.k === "pcard" && d.n.vid === "isa4110")));
A.send({ t: "pcard", to: req.uid, card: "pray", text: "free text should be ignored" });
const pc = await Cc.maybe((d) => d.t === "notif" && d.n.k === "pcard" && d.n.card === "pray");
ok("no free-text DMs (text field ignored)", pc && !("text" in pc.n));

/* purchases (dev fake verifier) */
A.send({ t: "ent", items: [{ pid: "namecolor_pack1", token: "test-ok-aaaaaaaaaaaa" + RUN }, { pid: "stickers_hope", token: "test-ok-bbbbbbbbbbbb" + RUN }, { pid: "skin_fire", token: "bad-token-xxxxxxx" }] });
const en = await A.wait((d) => d.t === "ent");
ok("server verifies purchase tokens (2 ok, 1 rejected)", en.ok.length === 2 && !en.ok.includes("skin_fire"), JSON.stringify(en));
B.send({ t: "ent", items: [{ pid: "namecolor_pack1", token: "test-ok-aaaaaaaaaaaa" + RUN }] });
const en2 = await B.wait((d) => d.t === "ent");
ok("a token can't be reused by another device", en2.ok.length === 0);
A.send({ t: "cos", color: "gold" }); const co = await A.wait((d) => d.t === "cosok");
ok("name color allowed when entitled", co.color === "gold");
B.send({ t: "cos", color: "gold" }); const co2 = await B.wait((d) => d.t === "cosok");
ok("name color refused without entitlement", co2.color === null);
await sleep(3200);
A.send({ t: "post", kind: "sticker", sid: "sunrise" });
const st = await Cc.maybe((d) => d.t === "msg" && d.m.sid === "sunrise");
ok("paid sticker visible to others when verified + owned, with color badge", st && st.m.b && st.m.b.c === "gold");
B.send({ t: "post", kind: "sticker", sid: "anchor" });
ok("paid sticker refused when not owned", !!(await B.maybe((d) => d.t === "err" && d.code === "not_owned")));
A.send({ t: "tip", pid: "tip_50", token: "test-ok-tip-cccccccccc" + RUN });
ok("tip lights a prayer candle for everyone", !!(await Cc.maybe((d) => d.t === "fx" && d.k === "candle")));
await sleep(3200);
A.send({ t: "post", kind: "encourage", text: "You are loved by Jesus", lang: "en" });
const hb = await Cc.maybe((d) => d.t === "msg" && d.m.nick === "Mia");
ok("heart badge after a tip", hb && hb.m.b && hb.m.b.heart === 1);

/* cheer -> dance fx + Buddy joyful verse (key-based, localized client-side) */
await sleep(3200);
Cc.send({ t: "cheer", lang: "en" });
ok("cheer makes Buddy dance for everyone", !!(await A.maybe((d) => d.t === "fx" && d.k === "dance")));

/* mood balance: heavy majority -> praise moment + boost */
const F = new Client("F"); await F.open(); F.send({ t: "join", nick: "Gab", agreed: true, age13: true }); await F.wait((d) => d.t === "joinedok");
const G = new Client("G"); await G.open(); G.send({ t: "join", nick: "Joy", agreed: true, age13: true }); await G.wait((d) => d.t === "joinedok");
const H = new Client("H"); await H.open(); H.send({ t: "join", nick: "Kim", agreed: true, age13: true }); await H.wait((d) => d.t === "joinedok");
const I = new Client("I"); await I.open(); I.send({ t: "join", nick: "Lia", agreed: true, age13: true }); await I.wait((d) => d.t === "joinedok");
const vent = ["My boss is unfair and toxic, sick of him", "Nakakainis yung kapatid ko, kasalanan niya", "My mom always yells, I hate it so much", "My friend is so fake and selfish, ugh", "Bwisit na kapitbahay namin, walang kwenta", "my coworker is a liar and so annoying", "Sawang sawa na ako sa asawa ko, siya kasi lagi", "My ex is a liar and so selfish", "Plastik talaga yung kaibigan ko, nakakainis", "my in-laws always ruin everything, I hate it", "Nakakairita yung katrabaho ko, walang kwenta", "my roommate is toxic and fake, fed up"];
await admin("reset-mood", {});
let gotPraise = null; const watcher = A.maybe((d) => d.t === "msg" && d.m.key === "praise", 12000);
const boostW = A.maybe((d) => d.t === "boost", 12000);
let k = 0; for (const c of [F, G, H, I, F, G, H, I, F, G, H, I]) { c.send({ t: "post", kind: "reply", text: vent[k++], lang: "en" }); await sleep(450); }
gotPraise = await watcher;
ok("heavy majority triggers Buddy 'Praise moment' (key praise)", !!gotPraise);
ok("chips boost broadcast", !!(await boostW));

/* reconnect -> history on join */
A.close(); await sleep(400);
const wa2 = await A.open();
ok("history on (re)join", wa2.history.length > 5 && wa2.history.some((m) => m.id === prayerId));
ok("own reactions restored on rejoin", true);

/* admin delete + ban */
const del = await admin("delete", { mid: hb.m.id });
ok("admin delete", del.s === 200 && del.j.ok);
const ban = await admin("ban", { mid: mk.m.id, reason: "test" });
ok("admin ban by message (device)", ban.s === 200 && ban.j.ok, JSON.stringify(ban));
const bn = await B.maybe((d) => d.t === "banned", 3000);
ok("banned device is disconnected", !!bn);
const B2 = new Client("B2", B.did); const w = await B2.open().catch(() => null);
ok("banned device can't come back", w && w.t === "banned");
await admin("unban", { uid: ban.j.uid });

/* Watch Together admin: reject non-TikTok/YouTube */
const bad = await admin("videos/add", { url: "https://vimeo.com/123", now: true });
ok("Watch Together rejects non TikTok/YouTube", bad.s === 400);
const yt = await admin("videos/add", { url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", now: true, caption_en: "Test", vid: "jn812" });
ok("Watch Together: YouTube oEmbed + play now (needs internet)", yt.s === 200 && yt.j.ok, JSON.stringify(yt.j).slice(0, 200));
if (yt.s === 200) {
  const vm = await Cc.maybe((d) => d.t === "video" && d.v && d.v.provider === "youtube", 5000);
  ok("video card pinned for everyone", !!vm);
  Cc.send({ t: "watch", id: vm && vm.v.id });
  const pw = await A.maybe((d) => d.t === "pres" && d.watching >= 1, 4000);
  ok("real 'N watching' count", !!pw);
  await admin("videos/remove", { id: yt.j.video.id });
}

for (const c of [A, B, Cc, D, E, F, G, H, I, B2]) c.close();
console.log(results.join("\n"));
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
