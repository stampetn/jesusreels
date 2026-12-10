/* Google Play purchase verification (Android Publisher API v3) with a service-account JSON (secret PLAY_SA_JSON).
   Without the secret, verification is disabled and paid cosmetics stay local to the buyer's device. */
let cached = { token: null, exp: 0 };

function b64url(bytes) {
  let s = typeof bytes === "string" ? btoa(unescape(encodeURIComponent(bytes))) : btoa(String.fromCharCode(...new Uint8Array(bytes)));
  return s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function pemToDer(pem) {
  const b = atob(pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, ""));
  const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer;
}
export function verifyEnabled(env) { return !!env.PLAY_SA_JSON || (env.ENVIRONMENT === "dev" && env.DEV_FAKE_PLAY_VERIFY === "1"); }

async function accessToken(env) {
  if (cached.token && Date.now() < cached.exp - 60000) return cached.token;
  const sa = JSON.parse(env.PLAY_SA_JSON);
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(sa.private_key), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + claims));
  const jwt = head + "." + claims + "." + b64url(sig);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + jwt });
  if (!r.ok) throw new Error("oauth " + r.status);
  const d = await r.json();
  cached = { token: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  return cached.token;
}

/* Returns { ok, productId, kind: "inapp"|"subs", expiresAt? } or { ok:false, reason }. */
export async function verifyPurchase(env, { productId, token, type }) {
  if (!verifyEnabled(env)) return { ok: false, reason: "verify_off" };
  if (!/^[a-z0-9_.]{2,60}$/.test(productId || "") || typeof token !== "string" || token.length < 10 || token.length > 4096) return { ok: false, reason: "bad_input" };
  if (!env.PLAY_SA_JSON) {
    /* DEV ONLY (ENVIRONMENT=dev + DEV_FAKE_PLAY_VERIFY=1, set in .dev.vars for wrangler dev): tokens starting "test-ok-" pass. */
    if (!token.startsWith("test-ok-")) return { ok: false, reason: "invalid" };
    return type === "subs" ? { ok: true, productId, kind: "subs", expiresAt: Date.now() + 30 * 864e5 } : { ok: true, productId, kind: "inapp" };
  }
  const pkg = env.PLAY_PACKAGE || "com.vumda.tampo";
  const base = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/" + encodeURIComponent(pkg) + "/purchases/";
  const at = await accessToken(env);
  if (type === "subs") {
    const r = await fetch(base + "subscriptionsv2/tokens/" + encodeURIComponent(token), { headers: { Authorization: "Bearer " + at } });
    if (!r.ok) return { ok: false, reason: "api_" + r.status };
    const d = await r.json();
    const li = (d.lineItems || []).find((x) => x.productId === productId);
    const active = d.subscriptionState === "SUBSCRIPTION_STATE_ACTIVE" || d.subscriptionState === "SUBSCRIPTION_STATE_IN_GRACE_PERIOD";
    if (!li || !active) return { ok: false, reason: "inactive" };
    return { ok: true, productId, kind: "subs", expiresAt: Date.parse(li.expiryTime) || Date.now() + 864e5 };
  }
  const r = await fetch(base + "products/" + encodeURIComponent(productId) + "/tokens/" + encodeURIComponent(token), { headers: { Authorization: "Bearer " + at } });
  if (!r.ok) return { ok: false, reason: "api_" + r.status };
  const d = await r.json();
  if (d.purchaseState !== 0) return { ok: false, reason: "not_purchased" };
  return { ok: true, productId, kind: "inapp" };
}
