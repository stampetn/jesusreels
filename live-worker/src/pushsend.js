/* TA-86 follow-up: web push sender. Completely OFF until both VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY secrets exist.
   When configured: gentle, occasional notifications (verse / testimony / Sunday live church), at most one per ~day,
   only to home-screen (standalone) subscriptions, never to Kids. Runs on the existing 6h cron. */

const te = new TextEncoder();
export function pushConfigured(env) { return !!(env && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY); }

export function b64uEncode(buf) {
  const b = new Uint8Array(buf); let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function b64uDecode(str) {
  let s = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function concat(...arrs) { const n = arrs.reduce((a, x) => a + x.length, 0); const o = new Uint8Array(n); let p = 0; for (const a of arrs) { o.set(a, p); p += a.length; } return o; }

async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}

/* RFC 8291 aes128gcm encryption of payload for one subscription. Returns the body bytes. */
export async function encryptPayload(sub, payload, testKeys) {
  const uaPub = b64uDecode(sub.keys.p256dh), authSecret = b64uDecode(sub.keys.auth);
  const asKeys = testKeys && testKeys.asKeys ? testKeys.asKeys : await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = testKeys && testKeys.asPub ? testKeys.asPub : new Uint8Array(await crypto.subtle.exportKey("raw", asKeys.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, asKeys.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(te.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = testKeys && testKeys.salt ? testKeys.salt : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plain = concat(typeof payload === "string" ? te.encode(payload) : payload, new Uint8Array([2]));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, plain));
  const rs = new Uint8Array(4); new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

async function importVapidPrivate(priv, pub) {
  const d = b64uEncode(b64uDecode(priv));
  const p = b64uDecode(pub);
  if (p.length !== 65) throw new Error("bad_vapid_public");
  return crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", d, x: b64uEncode(p.slice(1, 33)), y: b64uEncode(p.slice(33, 65)), ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
}

/* VAPID Authorization header (RFC 8292). */
export async function vapidHeader(endpoint, env, now = Date.now()) {
  const aud = new URL(endpoint).origin;
  const head = b64uEncode(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64uEncode(te.encode(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: env.VAPID_SUBJECT || "mailto:support@vumda.com" })));
  const key = await importVapidPrivate(env.VAPID_PRIVATE_KEY, env.VAPID_PUBLIC_KEY);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(head + "." + body));
  return "vapid t=" + head + "." + body + "." + b64uEncode(sig) + ", k=" + env.VAPID_PUBLIC_KEY;
}

export async function sendOne(sub, payload, env, fetchFn = fetch) {
  const body = await encryptPayload(sub, JSON.stringify(payload));
  const auth = await vapidHeader(sub.endpoint, env);
  const r = await fetchFn(sub.endpoint, { method: "POST", headers: { "Authorization": auth, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "21600", Urgency: "low" }, body });
  return r.status;
}

const VERSES = [
  { ref: "Psalm 46:10", text: "Be still, and know that I am God." },
  { ref: "Philippians 4:13", text: "I can do all things through Christ who strengthens me." },
  { ref: "Isaiah 41:10", text: "Fear not, for I am with you." },
  { ref: "John 14:27", text: "Peace I leave with you; my peace I give to you." },
  { ref: "Romans 8:28", text: "All things work together for good for those who love God." },
  { ref: "Matthew 11:28", text: "Come to me, all you who are weary, and I will give you rest." },
  { ref: "Joshua 1:9", text: "Be strong and courageous. The Lord your God is with you." },
];

/* Pick a gentle message. Sunday -> live church; otherwise alternate testimony and verse. */
export function pickMessage(now = Date.now(), lastKind = "") {
  const d = new Date(now);
  if (d.getUTCDay() === 0 && lastKind !== "live") return { kind: "live", title: "Sunday church is live ⛪", body: "Join a live church service on JesusReels.", url: "/app/?tab=live" };
  const day = Math.floor(now / 86400000);
  if (lastKind !== "verse") { const v = VERSES[day % VERSES.length]; return { kind: "verse", title: "Today's verse 📖 " + v.ref, body: v.text, url: "/app/?land=1" }; }
  return { kind: "testimony", title: "A testimony for you 🙏", body: "Watch a real story of what Jesus has done.", url: "/app/?land=1" };
}

const MIN_GAP_MS = 20 * 3600000;   /* at most about one a day */

/* Local hour (0-23) in the subscriber's own IANA timezone; null if missing or invalid (then skip, never guess). */
export function localHour(tz, now = Date.now()) {
  if (!tz || typeof tz !== "string" || tz.length > 64) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).formatToParts(new Date(now));
    const h = parts.find((p) => p.type === "hour");
    return h ? (Number(h.value) % 24) : null;
  } catch { return null; }
}
export function isDaytimeFor(sub, now = Date.now()) { const h = localHour(sub && sub.tz, now); return h != null && h >= 9 && h < 20; }

export async function runPushSend(env, opts = {}) {
  if (!pushConfigured(env)) return { skipped: "not_configured" };
  const now = opts.now || Date.now();
  const stub = opts.stub;
  if (!stub) return { skipped: "no_store" };
  const call = async (path, body) => { const r = await stub.fetch("https://do" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) }); return r.json(); };
  const state = (await call("/push/state", {})).state || {};
  /* Per-subscriber rules: home-screen only, never Kids, must have its own timezone, local daytime 9 AM-8 PM, >= ~20h since its last notification. */
  const all = ((await call("/push/list", {})).subs || []);
  const list = all.filter((s) => s && s.standalone && !s.kids && isDaytimeFor(s, now) && !(s.lastSentAt && now - s.lastSentAt < MIN_GAP_MS));
  if (!list.length) return { skipped: "none_due", checked: all.length };
  const msg = pickMessage(now, state.lastKind || "");
  let sent = 0, gone = 0, failed = 0;
  for (const s of list.slice(0, 500)) {
    try {
      const code = await sendOne(s, { title: msg.title, body: msg.body, url: msg.url }, env, opts.fetchFn || fetch);
      if (code >= 200 && code < 300) { sent++; await call("/push/mark", { h: s.h, at: now }); }
      else if (code === 404 || code === 410) { gone++; await call("/push/remove", { h: s.h }); }
      else failed++;
    } catch { failed++; }
  }
  if (sent) await call("/push/state", { set: { lastSentAt: now, lastKind: msg.kind } });
  return { sent, gone, failed, kind: msg.kind };
}

/* Build 1231s-push: Daily Moment (01:30 UTC / 9:30 AM PHT on 30 1,7,13,19 * * *) + Sunday verified-live push (deduped, batched, 404/410 cleanup) */
export async function runMomentAndSundayPush(env, opts = {}) {
  if (!pushConfigured(env)) return { ok: false, skipped: "not_configured" };
  const stub = opts.stub;
  if (!stub) return { ok: false, skipped: "no_store" };
  const now = opts.now || Date.now();
  const d = new Date(now);
  const utcH = d.getUTCHours();
  const utcDay = d.getUTCDay();
  const manilaDay = new Date(now + 8 * 3600000).toISOString().slice(0, 10);
  const call = async (path, body) => {
    const r = await stub.fetch("https://do" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
    return r.json();
  };

  const results = { ok: true, manilaDay, moment: null, sunday: null };

  async function sendBatch(subs, kind, payload) {
    let sent = 0, gone = 0, failed = 0;
    const CHUNK = 8;
    for (let i = 0; i < subs.length; i += CHUNK) {
      const batch = subs.slice(i, i + CHUNK);
      await Promise.all(batch.map(async (rec) => {
        try {
          const code = await sendOne(rec.sub, payload, env, opts.fetchFn || fetch);
          if (code >= 200 && code < 300) {
            sent++;
            await call("/push/mark-sent", { endpoint: rec.sub.endpoint, kind, day: manilaDay });
          } else if (code === 404 || code === 410) {
            gone++;
            await call("/push/unsubscribe", { endpoint: rec.sub.endpoint });
          } else {
            failed++;
          }
        } catch {
          failed++;
        }
      }));
    }
    return { checked: subs.length, sent, gone, failed };
  }

  // 1. Daily Moment push at 01:30 UTC (9:30 AM PHT) on the 30 1,7,13,19 * * * run (or when forced in admin test)
  const isMomentRun = opts.forceKind === "moment" || (opts.cron === "30 1,7,13,19 * * *" && utcH === 1);
  if (isMomentRun) {
    const due = ((await call("/push/list-due", { kind: "moment", day: manilaDay })).due || []);
    if (due.length) {
      results.moment = await sendBatch(due, "moment", {
        title: "✝ A Moment with Jesus",
        body: "Today's verse and quiet reflection are ready on JesusReels.",
        url: "/app/?moment=" + manilaDay,
      });
    } else {
      results.moment = { checked: 0, sent: 0, gone: 0, failed: 0 };
    }
  }

  // 2. Sunday "Church is live" push (deduped 1/subscriber/Sunday, ONLY when verified churches are live)
  const isSundayRun = opts.forceKind === "sunday" || utcDay === 0;
  if (isSundayRun) {
    let liveChurches = opts.liveChurches || null;
    if (!liveChurches) {
      try {
        const lr = await call("/live-featured", {});
        liveChurches = Array.isArray(lr && lr.featured) ? lr.featured : (Array.isArray(lr && lr.live) ? lr.live : []);
      } catch { liveChurches = []; }
    }
    if (liveChurches && liveChurches.length) {
      const due = ((await call("/push/list-due", { kind: "sunday", day: manilaDay })).due || []);
      const first = liveChurches[0];
      const name = (first && (first.a || first.channel || first.t)) || "A verified church";
      if (due.length) {
        results.sunday = await sendBatch(due, "sunday", {
          title: "⛪ Church is live on JesusReels",
          body: name + " is live right now. Join in.",
          url: "/app/#tv",
        });
      } else {
        results.sunday = { checked: 0, sent: 0, gone: 0, failed: 0, liveCount: liveChurches.length };
      }
    } else {
      results.sunday = { skipped: "no_verified_live_churches" };
    }
  }

  return results;
}
