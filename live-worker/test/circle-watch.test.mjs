// Tests for Family Circles + Watch (curated feed, community submissions, queue, reports).
// Run against wrangler dev with .dev.vars (ENVIRONMENT=dev, DEV_FAKE_OEMBED=1): node test/circle-watch.test.mjs [baseUrl]
const BASE = process.argv[2] || "http://127.0.0.1:8787";
const WSB = BASE.replace(/^http/, "ws");
const ADMIN = process.env.ADMIN_TOKEN || "dev-admin-token-change-me";
const LIVE = !!process.env.LIVE;            // against the deployed Worker: real oEmbed, real admin token
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
const rnd = () => String(Math.floor(Math.random() * 9e17) + 1e17).slice(0, 19);
let pass = 0, fail = 0; const results = [];
function ok(name, cond, extra) { (cond ? pass++ : fail++); results.push((cond ? "PASS " : "FAIL ") + name + (extra && !cond ? "  -> " + extra : "")); }
process.on("uncaughtException", (e) => { console.log(results.join("\n")); console.log("CRASH", e && e.stack); process.exit(2); });
process.on("unhandledRejection", (e) => { console.log(results.join("\n")); console.log("CRASH", e && e.stack); process.exit(2); });
async function post(p, b, h) { const r = await fetch(BASE + p, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, h || {}), body: JSON.stringify(b) }); let j = {}; try { j = await r.json(); } catch {} j.__s = r.status; return j; }
async function get(p, h) { const r = await fetch(BASE + p, { headers: h || {} }); let j = {}; try { j = await r.json(); } catch {} j.__s = r.status; return j; }
const admin = (op, b) => b ? post("/admin/api/" + op, b, { Authorization: "Bearer " + ADMIN }) : get("/admin/api/" + op, { Authorization: "Bearer " + ADMIN });

class Sock {
  constructor(url) { this.url = url; this.inbox = []; this.waiters = []; }
  open(hello, first) {
    return new Promise((res, rej) => {
      this.ws = new WebSocket(this.url);
      this.ws.onmessage = (e) => { const d = JSON.parse(e.data); this.inbox.push(d); this.waiters = this.waiters.filter((w) => { if (w.p(d)) { this.inbox.splice(this.inbox.indexOf(d), 1); w.r(d); return false; } return true; }); };
      this.ws.onerror = (e) => rej(e); this.ws.onclose = (e) => { this.closed = e.code; };
      this.ws.onopen = () => { this.send(hello); this.wait(first || ((d) => d.t === "welcome"), 5000).then(res, () => res(null)); };
    });
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  wait(p, ms = 4000) { const f = this.inbox.find(p); if (f) { this.inbox.splice(this.inbox.indexOf(f), 1); return Promise.resolve(f); } return new Promise((r, j) => { const w = { p, r }; this.waiters.push(w); setTimeout(() => { this.waiters = this.waiters.filter((x) => x !== w); j(new Error("timeout")); }, ms); }); }
  async maybe(p, ms = 1500) { try { return await this.wait(p, ms); } catch { return null; } }
  clear() { this.inbox = []; }
  close() { try { this.ws.close(); } catch {} }
}
async function roomJoin(did, nick) { const s = new Sock(WSB + "/room/main/ws"); await s.open({ t: "hello", did, lang: "en", lv: 60 }); s.send({ t: "join", nick, agreed: true, age13: true }); const ok_ = await s.maybe((d) => d.t === "joinedok", 4000); s.close(); return !!ok_; }

/* ======================= FAMILY CIRCLES ======================= */
const momDid = hex(), kidDid = hex(), dadDid = hex(), strangerDid = hex();
const bad = await post("/circle/api/create", { did: "nope", nick: "Mom" });
ok("create circle rejects bad device id", bad.__s === 400);
const cr = await post("/circle/api/create", { did: momDid, nick: "Mama Joy", name: "Santos Family" });
ok("create circle returns 6-char code + share link", cr.ok && /^[A-HJ-NP-Z2-9]{6}$/.test(cr.code) && cr.link.endsWith("/c/" + cr.code), JSON.stringify(cr));
const code = cr.code;
const inv = await fetch(BASE + "/c/" + code); const invTxt = await inv.text();
ok("invite page shows the code", inv.status === 200 && invTxt.includes(code));
const info = await get("/circle/api/info/" + code);
ok("circle info (name + count) without private data", info.ok && info.name === "Santos Family" && info.members === 1 && !JSON.stringify(info).includes("Mama"));

const mom = new Sock(WSB + "/circle/" + code + "/ws");
const wm = await mom.open({ t: "hello", did: momDid, lang: "en" });
ok("owner connects as owner", wm && wm.you.role === "owner" && wm.members.length === 1);
const stranger = new Sock(WSB + "/circle/" + code + "/ws");
const ws0 = await stranger.open({ t: "hello", did: strangerDid }, (d) => d.t === "removed" || d.t === "welcome");
ok("non-member without join flag cannot read the circle", ws0 && ws0.t === "removed");
const nope = new Sock(WSB + "/circle/ZZZZZZ/ws");
const wn = await nope.open({ t: "hello", did: strangerDid, join: true, nick: "Ana" }, (d) => d.t === "err" || d.t === "welcome");
ok("unknown code -> no_circle", wn && wn.code === "no_circle");

const kid = new Sock(WSB + "/circle/" + code + "/ws");
const wk = await kid.open({ t: "hello", did: kidDid, join: true, nick: "Kiko", safe: true });
ok("member joins with code + nickname", wk && wk.you.role === "member" && wk.members.length === 2);
const dad = new Sock(WSB + "/circle/" + code + "/ws");
await dad.open({ t: "hello", did: dadDid, join: true, nick: "Papa Ben" });

kid.send({ t: "checkin", lv: 90, show: false });
const ck = await mom.wait((d) => d.t === "checkin");
ok("check-in shared, level hidden unless member chooses", ck.c.nick === "Kiko" && ck.c.lv === null);
dad.send({ t: "checkin", lv: 40, show: true });
const ck2 = await mom.wait((d) => d.t === "checkin" && d.c.nick === "Papa Ben");
ok("check-in shows level when member opts in", ck2.c.lv === 40);

kid.send({ t: "post", text: "hello family" });
ok("Safe Mode device cannot post free text", !!(await kid.maybe((d) => d.t === "err" && d.code === "safe_mode")));
kid.send({ t: "prayer", topic: "school", text: "big test tomorrow" });
const kp = await mom.wait((d) => d.t === "item" && d.i.k === "prayer");
ok("Safe Mode prayer = preset topic only (free text dropped)", kp.i.topic === "school" && kp.i.text === "");
kid.send({ t: "card", card: "love", to: (wm.you.uid) });
const kc = await mom.wait((d) => d.t === "item" && d.i.k === "card");
ok("preset encouragement card delivered", kc.i.card === "love" && kc.i.to === wm.you.uid);
dad.send({ t: "post", text: "Call me at 0917 123 4567" });
ok("circle text blocks phone numbers", !!(await dad.maybe((d) => d.t === "err" && d.code === "personal_info")));
dad.send({ t: "post", text: "Proud of you anak, God is good" });
const dp = await kid.wait((d) => d.t === "item" && d.i.k === "post");
ok("member short text post delivered", dp.i.text === "Proud of you anak, God is good");
mom.send({ t: "react", id: kp.i.id, k: "pray" });
const rx = await kid.wait((d) => d.t === "rx" && d.id === kp.i.id);
ok("Praying reaction counts", rx.rx.pray === 1);

kid.send({ t: "progress", xp: 120, streak: 3, lessons: 4, today: true });
const bd = await mom.wait((d) => d.t === "board");
const kRow = bd.members.find((m) => m.nick === "Kiko");
ok("progress board + family streak updates", kRow && kRow.xp === 120 && kRow.today && bd.fam.n >= 1 && bd.fam.today);

const yt1 = "https://www.youtube.com/shorts/" + "abcDEF" + Math.random().toString(36).slice(2, 7).padEnd(5, "x");
await sleep(2500);
kid.send({ t: "video_add", url: "https://evil.example.com/video.mp4" });
ok("circle video: only TikTok/YouTube", !!(await kid.maybe((d) => d.t === "err" && d.code === "only_tiktok_or_youtube")));
kid.send({ t: "video_add", url: yt1 });
const va = await kid.wait((d) => d.t === "video_added", 6000).catch(() => null);
ok("Safe Mode video addition waits for a parent's OK", va && va.status === "pending", JSON.stringify(va));
const kst = await kid.wait((d) => d.t === "state" && d.videos.some((v) => v.id === va.id));
ok("kid still sees own pending video", kst.videos.some((v) => v.id === va.id && v.status === "pending"));
const mst = await mom.wait((d) => d.t === "state" && d.videos.some((v) => v.id === va.id));
ok("parent sees the pending video", !!mst);
kid.send({ t: "video_ok", id: va.id });
ok("Safe Mode device cannot approve", !!(await kid.maybe((d) => d.t === "err" && d.code === "safe_mode")));
mom.clear(); dad.send({ t: "video_ok", id: va.id });
const ap = await mom.wait((d) => d.t === "state" && d.videos.some((v) => v.id === va.id && v.status === "ok"));
ok("parent approves -> video shows for the circle", !!ap);

dad.send({ t: "remove", uid: wk.you.uid });
ok("only the owner can remove members", !!(await dad.maybe((d) => d.t === "err" && d.code === "owner_only")));
mom.send({ t: "remove", uid: wk.you.uid });
ok("owner removes a member (socket told + closed)", !!(await kid.maybe((d) => d.t === "removed", 3000)));
const kid2 = new Sock(WSB + "/circle/" + code + "/ws");
const wk2 = await kid2.open({ t: "hello", did: kidDid }, (d) => d.t === "removed" || d.t === "welcome");
ok("removed member can't reconnect without rejoining", wk2 && wk2.t === "removed");
kid2.close();

/* max 12 members */
const extra = []; let full = null;
for (let i = 0; i < 11; i++) { const s = new Sock(WSB + "/circle/" + code + "/ws"); const w = await s.open({ t: "hello", did: hex(), join: true, nick: "Member" + i }, (d) => d.t === "welcome" || d.t === "err"); extra.push(s); if (w && w.t === "err") { full = w; break; } }
ok("circle caps at 12 members", full && full.code === "circle_full", JSON.stringify(full));
extra.forEach((s) => s.close()); mom.close(); dad.close(); kid.close(); stranger.close(); nope.close();

/* ======================= WATCH ======================= */
const subDid = hex(), sub2Did = hex(), noNickDid = hex();
const feed0 = await get("/watch/api/feed");
ok("public feed endpoint works", Array.isArray(feed0.videos));
const ttUrl = (id) => "https://www.tiktok.com/@creator/video/" + id;
const v1 = ttUrl(rnd()), v2 = ttUrl(rnd()), v3 = ttUrl(rnd()), v4 = ttUrl(rnd());

const nn = await post("/watch/api/submit", { did: noNickDid, url: v1 });
ok("submit requires a nickname (13+ rules agreed)", nn.__s === 403 && nn.error === "nickname_required");
ok("room join for submitter", await roomJoin(subDid, "Sharer" + Math.floor(Math.random() * 900 + 100)));
await roomJoin(sub2Did, "Grace" + Math.floor(Math.random() * 900 + 100));
const badUrl = await post("/watch/api/submit", { did: subDid, url: "https://vimeo.com/123456" });
ok("submit accepts only TikTok/YouTube/Facebook video links", badUrl.__s === 400 && badUrl.error === "unsupported_link");
const badNote = await post("/watch/api/submit", { did: subDid, url: v1, note: "dm me at 09171234567" });
ok("submit note filtered (no personal info)", badNote.__s === 400 && badNote.error === "note_blocked");
const s1 = await post("/watch/api/submit", { did: subDid, url: v1, verse: "John 3:16", note: "This reminded me Jesus loves me" });
ok("submission goes to PENDING", s1.ok && s1.status === "pending", JSON.stringify(s1));
const f1 = await get("/watch/api/feed");
ok("pending submission is NOT public", !f1.videos.some((v) => v.id === s1.id));
const dup = await post("/watch/api/submit", { did: sub2Did, url: v1 });
ok("duplicate link rejected (dedupe)", dup.__s === 409 && dup.error === "duplicate");
const s2 = await post("/watch/api/submit", { did: subDid, url: v2 });
const s3 = await post("/watch/api/submit", { did: subDid, url: v3 });
const s4 = await post("/watch/api/submit", { did: subDid, url: v4 });
ok("max 3 submissions per day", s2.ok && s3.ok && s4.__s === 429 && s4.error === "daily_limit", JSON.stringify([s2, s3, s4]));
const mine = await get("/watch/api/mine?did=" + subDid);
ok("submitter sees own statuses", mine.items.filter((x) => x.status === "pending").length >= 3);

const unauth = await get("/admin/api/watch/queue");
ok("queue needs the admin token", unauth.__s === 401);
const q = await admin("watch/queue");
const qi = q.pending.find((x) => x.id === s1.id);
ok("admin queue lists the submission with note + suggested verse", qi && qi.note.includes("Jesus loves me") && qi.userVerse === "John 3:16");

const room = new Sock(WSB + "/room/main/ws"); await room.open({ t: "hello", did: subDid, lang: "en", lv: 60 });
const apr = await admin("watch/approve", { id: s1.id, verse: "jn316", quiz: { q: "What did God give?", a: ["His Son", "Gold", "A house"], c: 0 } });
ok("admin approves with verse + quiz", apr.ok && apr.video.sharedBy && apr.video.quiz.a.length === 3 && apr.sharer >= 1, JSON.stringify(apr));
const notif = await room.maybe((d) => d.t === "notif" && d.n.k === "video_ok", 4000);
ok("submitter notified on approval", !!notif, "no notif");
room.close();
const f2 = await get("/watch/api/feed");
const fv = f2.videos.find((v) => v.id === s1.id);
ok("approved video public with 'shared by' + curator verse", fv && fv.sharedBy && fv.verse.vid === "jn316" && fv.quiz.q.en === "What did God give?");
const mine2 = await get("/watch/api/mine?did=" + subDid);
ok("Sharer count rises", mine2.sharer >= 1 && mine2.items.some((x) => x.id === s1.id && x.status === "approved"));
const rj = await admin("watch/reject", { id: s2.id, reason: "not on topic" });
ok("admin rejects", rj.ok && !(await get("/watch/api/feed")).videos.some((v) => v.id === s2.id));

const rep1 = hex();
await post("/watch/api/report", { did: rep1, id: s1.id, reason: "other" });
await post("/watch/api/report", { did: rep1, id: s1.id, reason: "other" });
const same = await post("/watch/api/report", { did: hex(), id: s1.id, reason: "spam" });
ok("same reporter counted once; 2 reports keep it visible", !same.hidden && (await get("/watch/api/feed")).videos.some((v) => v.id === s1.id));
const r3 = await post("/watch/api/report", { did: hex(), id: s1.id, reason: "hate" });
ok("3 reports hide it pending review", r3.hidden && !(await get("/watch/api/feed")).videos.some((v) => v.id === s1.id));
const q2 = await admin("watch/queue");
ok("hidden video appears in admin review list", q2.reported.some((x) => x.id === s1.id && x.hidden));
await admin("watch/restore", { id: s1.id });
ok("admin restore brings it back", (await get("/watch/api/feed")).videos.some((v) => v.id === s1.id));

const ad = await admin("watch/add", { url: "https://www.youtube.com/shorts/" + ("Q" + rnd()).slice(0, 11), theme: "hope" });
ok("admin adds to global feed (theme verse fallback)", ad.ok && ad.video.status === "approved", JSON.stringify(ad));
const fa = (await get("/watch/api/feed")).videos.find((v) => v.id === ad.video.id);
ok("feed item falls back to theme verse", fa && fa.verse && fa.verse.vid === "jer313" && fa.sharedBy === null);
const toons = (await get("/watch/api/feed")).videos.filter((v) => v.channel === "cartoons");
ok("Cartoons channel seeded (official videos with story + quiz)", toons.length >= 10 && toons.every((v) => v.provider === "youtube" && v.story && v.quiz && /@(SaddlebackKids|SuperbookTV|bibleproject|veggietales|GizmoGOTV)$/.test(v.authorUrl)), String(toons.length));
const allSeeds = (await get("/watch/api/feed")).videos.filter((v) => /^(toon|seed)_/.test(v.id));
ok("starter feed: 30+ seeds, each with a verse + a question", allSeeds.length >= 30 && allSeeds.every((v) => v.verse && v.quiz), String(allSeeds.length));
ok("Cartoon cards link to lessons", toons.filter((v) => v.lesson).length >= 10);
const nonOff = await admin("watch/add", { url: "https://www.youtube.com/watch?v=" + ("Z" + rnd()).slice(0, 11), channel: "cartoons", story: "Test" });
ok("Cartoons only accept official channels (re-uploads rejected)", nonOff.__s === 400 && nonOff.error === "not_official_channel", JSON.stringify(nonOff));
const mod = await admin("watch/moderator", { uid: "0123456789abcdef", on: true });
const mods = await admin("watch/moderators");
ok("moderator role flag can be granted (no auto-approve)", mod.ok && mods.moderators.some((m) => m.uid === "0123456789abcdef"));
await admin("watch/moderator", { uid: "0123456789abcdef", on: false });
await admin("watch/remove", { id: ad.video.id });

/* ======================= FACEBOOK + BUDDY REACTION + USER REACTIONS ======================= */
{
const fbDid = hex(); await roomJoin(fbDid, "FbFan" + Math.floor(Math.random() * 999));
const fbId = rnd();
const fbs = await post("/watch/api/submit", { did: fbDid, url: "https://www.facebook.com/reel/" + fbId + "?mibextid=abc" });
ok("Facebook reel link accepted + pending + credit hint", fbs.ok && fbs.status === "pending" && fbs.hint === "fb_credit", JSON.stringify(fbs));
const fbDup = await post("/watch/api/submit", { did: fbDid, url: "https://m.facebook.com/watch/?v=" + fbId });
ok("Facebook dedupe by normalized URL (reel vs watch?v=)", fbDup.__s === 409 && fbDup.error === "duplicate", JSON.stringify(fbDup));
const fbShare = await post("/watch/api/submit", { did: fbDid, url: "https://www.facebook.com/share/r/1AbCdEf" + Math.floor(Math.random() * 1e6) + "/" });
ok("Facebook /share/r/ link resolved + accepted", fbShare.ok, JSON.stringify(fbShare));
const fbBad = await post("/watch/api/submit", { did: fbDid, url: "https://www.facebook.com/somepage/posts/123" });
ok("non-video Facebook link rejected", fbBad.__s === 400 && fbBad.error === "unsupported_link", JSON.stringify(fbBad));
const fq2 = await admin("watch/queue");
const fbItem = fq2.pending.find((v) => v.id === fbs.id);
ok("Facebook submission in admin queue with canonical URL", fbItem && fbItem.provider === "facebook" && fbItem.url === "https://www.facebook.com/reel/" + fbId, JSON.stringify(fbItem));
const draft = await admin("watch/ai", { id: fbs.id });
ok("AI draft without key falls back to curator/theme verse (no AI call)", draft.ok && draft.src === "fallback" && draft.reaction && draft.reaction.ref, JSON.stringify(draft));
const edited = { takeaway: { en: "Jesus sees you. Rest in Him today.", tl: "Nakikita ka ni Jesus. Magpahinga sa Kanya ngayon." }, ref: "Matthew 11:28", quote: { en: "Come to me, all who are weary.", tl: "Lumapit kayo sa akin, kayong lahat na pagod." }, quiz: { q: { en: "Who gives rest?", tl: "Sino ang nagbibigay ng pahinga?" }, a: [{ en: "Jesus", tl: "Si Jesus" }, { en: "Money", tl: "Pera" }, { en: "Phone", tl: "Cellphone" }], c: 0 }, tag: "peace" };
const apf = await admin("watch/approve", { id: fbs.id, reaction: edited });
ok("admin approves with edited Buddy reaction (EN+TL)", apf.ok && apf.video.reaction.takeaway.tl.includes("Jesus") && apf.video.reaction.src === "admin" && apf.video.reaction.quiz.a.length === 3, JSON.stringify(apf.video && apf.video.reaction));
const feed3 = await get("/watch/api/feed"); const fbv = feed3.videos.find((v) => v.id === fbs.id);
ok("feed carries the cached reaction + zero real counts", fbv && fbv.reaction.ref === "Matthew 11:28" && fbv.rx.amen === 0 && fbv.rx.heart === 0, JSON.stringify(fbv && fbv.rx));
ok("every feed video has a reaction (fallback for seeds)", feed3.videos.every((v) => v.reaction && (v.reaction.quote || v.reaction.quiz)));
const r1 = await post("/watch/api/react", { did: fbDid, id: fbs.id, k: "amen" });
const r2 = await post("/watch/api/react", { did: momDid, id: fbs.id, k: "amen" });
ok("Amen counts are real (2 people = 2)", r1.ok && r2.ok && r2.rx.amen === 2, JSON.stringify(r2));
const r3 = await post("/watch/api/react", { did: fbDid, id: fbs.id, k: "amen" });
ok("tapping again un-reacts (no double counting)", r3.ok && r3.rx.amen === 1 && !r3.on);
const rbad = await post("/watch/api/react", { did: fbDid, id: fbs.id, k: "like" });
ok("unknown reaction kind rejected", rbad.__s === 400);
const tnn = await post("/watch/api/takeaway", { did: hex(), id: fbs.id, text: "So good" });
ok("takeaway needs a nickname", tnn.__s === 403 && tnn.error === "nickname_required");
const tlong = await post("/watch/api/takeaway", { did: fbDid, id: fbs.id, text: "x".repeat(141) });
ok("takeaway max 140 chars", tlong.__s === 400 && tlong.error === "too_long");
const tbad = await post("/watch/api/takeaway", { did: fbDid, id: fbs.id, text: "ang bobo mo" });
ok("takeaway word filter", tbad.__s === 400 && tbad.error === "blocked_words", JSON.stringify(tbad));
const tk = await post("/watch/api/takeaway", { did: fbDid, id: fbs.id, text: "Jesus gives rest. Thank You Lord!" });
ok("takeaway posted", tk.ok && tk.takeaway.text.includes("rest"), JSON.stringify(tk));
const tk2 = await post("/watch/api/takeaway", { did: fbDid, id: fbs.id, text: "again" });
ok("one takeaway per person per video", tk2.__s === 409);
const so = await post("/watch/api/social", { did: fbDid, id: fbs.id });
ok("social: counts, my reactions, takeaways", so.ok && so.rx.amen === 1 && Array.isArray(so.mine) && so.takeaways.length === 1);
const rep1 = await post("/watch/api/treport", { did: momDid, id: fbs.id, tid: tk.takeaway.id });
const rep2 = await post("/watch/api/treport", { did: dadDid, id: fbs.id, tid: tk.takeaway.id });
ok("2 reports hide a takeaway", rep1.ok && rep2.ok && rep2.hidden);
const so2 = await post("/watch/api/social", { did: momDid, id: fbs.id });
ok("hidden takeaway not shown", so2.ok && so2.takeaways.length === 0);
const atk = await admin("watch/takeaways");
ok("admin sees reported takeaways", atk.takeaways.some((x) => x.id === tk.takeaway.id));
const pinId = (await get("/watch/api/feed")).videos.find((v) => v.id.length > 20);
const lr = pinId ? await post("/watch/api/react", { did: fbDid, id: pinId.id, k: "bless" }) : { ok: false };
ok("react works on long seed id (owner picks)", lr.ok, JSON.stringify(lr));
if (lr.ok) await post("/watch/api/react", { did: fbDid, id: pinId.id, k: "bless" });
const st2 = await admin("watch/stats");
ok("stats show AI cost guard (cap 50 default, no key)", st2.aiCap === 50 && st2.aiKey === false && st2.aiToday === 0, JSON.stringify(st2));
await admin("watch/remove", { id: fbs.id });
}


console.log(results.join("\n"));
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
