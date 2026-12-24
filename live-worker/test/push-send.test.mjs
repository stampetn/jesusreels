import assert from "node:assert/strict";
import { pushConfigured, runPushSend, encryptPayload, vapidHeader, pickMessage, b64uEncode, b64uDecode, localHour, isDaytimeFor } from "../src/pushsend.js";

// 1. unconfigured -> silent skip, no storage calls, no fetches
let calls = 0;
const stub = { fetch: async () => { calls++; return new Response("{}"); } };
for (const env of [{}, { VAPID_PUBLIC_KEY: "x" }, { VAPID_PRIVATE_KEY: "y" }]) {
  assert.equal(pushConfigured(env), false);
  const r = await runPushSend(env, { stub, fetchFn: async () => { calls++; return new Response("", { status: 201 }); } });
  assert.equal(r.skipped, "not_configured");
}
assert.equal(calls, 0, "unconfigured path must not touch storage or network");

// 2. generated TEST keys (in memory only)
const b64u = b64uEncode;
const vapid = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const vpub = new Uint8Array(await crypto.subtle.exportKey("raw", vapid.publicKey));
const vjwk = await crypto.subtle.exportKey("jwk", vapid.privateKey);
const env = { VAPID_PUBLIC_KEY: b64u(vpub), VAPID_PRIVATE_KEY: vjwk.d };
assert.equal(pushConfigured(env), true);

const ua = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
const uaPub = new Uint8Array(await crypto.subtle.exportKey("raw", ua.publicKey));
const authSecret = crypto.getRandomValues(new Uint8Array(16));
const sub = { endpoint: "https://push.example.test/sub/abc", keys: { p256dh: b64u(uaPub), auth: b64u(authSecret) }, standalone: true };

// VAPID header verifies with the test public key
const hdr = await vapidHeader(sub.endpoint, env);
const m = hdr.match(/^vapid t=([^,]+), k=(.+)$/); assert.ok(m);
const [h1, h2, sg] = m[1].split(".");
const okSig = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, vapid.publicKey, b64uDecode(sg), new TextEncoder().encode(h1 + "." + h2));
assert.ok(okSig, "VAPID signature verifies");
const claims = JSON.parse(new TextDecoder().decode(b64uDecode(h2)));
assert.equal(claims.aud, "https://push.example.test");

// 3. encrypt then decrypt as the subscriber (RFC 8291) and compare
const te = new TextEncoder();
const concat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
async function hkdf(salt, ikm, info, len) { const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]); return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8)); }
const msg = JSON.stringify({ title: "Today's verse", body: "Be still" });
const body = await encryptPayload(sub, msg);
const salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
const asKey = await crypto.subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: asKey }, ua.privateKey, 256));
const ikm = await hkdf(authSecret, shared, concat(te.encode("WebPush: info\0"), uaPub, asPub), 32);
const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
const dk = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce }, dk, ct));
assert.equal(new TextDecoder().decode(plain.slice(0, -1)), msg);
assert.equal(plain[plain.length - 1], 2);

// 4. configured run: sends to standalone non-Kids only, records state, respects daily gap
const store = { state: {}, subs: [] };
const dstub = { fetch: async (u, init) => {
  const path = new URL(u).pathname, b = JSON.parse(init.body || "{}");
  if (path === "/push/state") { if (b.set) Object.assign(store.state, b.set); return Response.json({ state: store.state }); }
  if (path === "/push/list") return Response.json({ subs: store.subs });
  if (path === "/push/remove") { store.subs = store.subs.filter((s) => s.h !== b.h); return Response.json({ ok: true }); }
  if (path === "/push/mark") { const c = store.subs.find((s) => s.h === b.h); if (c) c.lastSentAt = b.at; return Response.json({ ok: true }); }
  return Response.json({});
} };
let posts = [];
const fakeFetch = async (url, init) => { posts.push({ url, enc: init.headers["Content-Encoding"], auth: init.headers.Authorization.slice(0, 6) }); return new Response("", { status: url.endsWith("gone") ? 410 : 201 }); };

// local-time window uses the subscriber's own timezone
const t0 = Date.UTC(2026, 11, 27, 14, 0, 0);            // 00:00 Dec 28 in Guam, 09:00 Dec 27 in New York, 06:00 in Los Angeles
assert.equal(localHour("Pacific/Guam", t0), 0);
assert.equal(localHour("America/New_York", t0), 9);
assert.equal(localHour("America/Los_Angeles", t0), 6);
assert.equal(localHour("Asia/Manila", t0), 22);
assert.equal(localHour("", t0), null);
assert.equal(localHour("Not/AZone", t0), null);
assert.equal(isDaytimeFor({ tz: "Pacific/Guam" }, t0), false);
assert.equal(isDaytimeFor({ tz: "America/New_York" }, t0), true);
assert.equal(isDaytimeFor({}, t0), false, "no timezone -> skip");
const guamNoon = Date.UTC(2026, 11, 27, 2, 0, 0);      // 12:00 in Guam, 21:00 previous day in New York
assert.equal(isDaytimeFor({ tz: "Pacific/Guam" }, guamNoon), true);
assert.equal(isDaytimeFor({ tz: "America/New_York" }, guamNoon), false);

const mk = (h, extra) => Object.assign({ h, endpoint: "https://push.example.test/sub/" + h, keys: sub.keys, standalone: true }, extra);
store.subs = [mk("ny", { tz: "America/New_York" }), mk("guam", { tz: "Pacific/Guam" }), mk("notz", {}), mk("badtz", { tz: "Not/AZone" }),
  mk("kid", { tz: "America/New_York", kids: true }), mk("tab", { tz: "America/New_York", standalone: false }),
  mk("gone", { tz: "America/New_York", endpoint: "https://push.example.test/sub/gone" })];

// 14:00 UTC Sunday: New York 09:00 (daytime) gets it; Guam midnight, no/bad tz, Kids, non-standalone do not
const r1 = await runPushSend(env, { stub: dstub, fetchFn: fakeFetch, now: t0 });
assert.equal(r1.sent, 1); assert.equal(r1.gone, 1);
assert.deepEqual(posts.map((p) => p.url.split("/").pop()).sort(), ["gone", "ny"]);
assert.ok(posts.every((p) => p.enc === "aes128gcm" && p.auth === "vapid "));
assert.ok(!store.subs.some((s) => s.h === "gone"), "gone subscription removed");

// 6h later (20:00 UTC = 15:00 New York): ny already got one today -> per-subscriber daily gap
posts = [];
const r2 = await runPushSend(env, { stub: dstub, fetchFn: fakeFetch, now: t0 + 6 * 3600000 });
assert.equal(r2.skipped, "none_due"); assert.equal(posts.length, 0);

// 02:00 UTC next day: Guam 12:00 daytime, New York 21:00 previous evening -> only Guam
posts = [];
const r3 = await runPushSend(env, { stub: dstub, fetchFn: fakeFetch, now: guamNoon + 24 * 3600000 });
assert.equal(r3.sent, 1); assert.deepEqual(posts.map((p) => p.url.split("/").pop()), ["guam"]);

// next day 14:00 UTC: New York again after >20h
posts = [];
const r4 = await runPushSend(env, { stub: dstub, fetchFn: fakeFetch, now: t0 + 24 * 3600000 });
assert.equal(r4.sent, 1); assert.deepEqual(posts.map((p) => p.url.split("/").pop()), ["ny"]);
assert.equal(pickMessage(Date.UTC(2026, 11, 24, 15), "").kind, "verse");
console.log("push-send tests ok");
