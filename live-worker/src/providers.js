/* AI provider fallback chain for Buddy's reactions (text -> JSON).
 * Provider list, secret names, endpoints, headers and request formats are reused from the user's onevum-preview project
 * (/workspace/1vum/preview-subfix/anything.mjs: PROVIDERS, callFreeVision, callGrok, callGemini), adapted from vision to text.
 * Order (free first, paid last): Cloudflare Workers AI (AI binding) -> GROQ_API_KEY -> SAMBANOVA_API_KEY -> OPENROUTER_API_KEY
 *   -> GEMINI_API_KEY -> XAI_API_KEY (paid Grok) -> ready-made lines (handled by the caller).
 * A provider without its key/binding is skipped; an error, timeout or rate limit moves on to the next one. Never logs keys or bodies. */
export const AI_PROVIDERS = Object.freeze([
  { name: "cf", secret: null, binding: "AI", models: ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-3.1-8b-instruct"] },
  { name: "groq", secret: "GROQ_API_KEY", model: "llama-3.3-70b-versatile", url: "https://api.groq.com/openai/v1/chat/completions" },
  { name: "sambanova", secret: "SAMBANOVA_API_KEY", model: "Meta-Llama-3.3-70B-Instruct", url: "https://api.sambanova.ai/v1/chat/completions" },
  { name: "openrouter", secret: "OPENROUTER_API_KEY", models: ["meta-llama/llama-3.3-70b-instruct:free", "google/gemma-4-31b-it:free"], url: "https://openrouter.ai/api/v1/chat/completions" },
  { name: "gemini", secret: "GEMINI_API_KEY", model: "gemini-2.5-flash" },
  { name: "grok", secret: "XAI_API_KEY", model: "grok-4.7", url: "https://api.x.ai/v1/chat/completions" }
]);
export const AI_TIMEOUT_MS = 9000;

function parseJson(text) {
  if (text && typeof text === "object") return text;
  if (typeof text !== "string") return null;
  const m = text.match(/\{[\s\S]*\}/); if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}
function withTimeout(p, ms) {
  let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error("timeout")), ms); })]).finally(() => clearTimeout(t));
}
function textOf(d) {
  if (!d) return "";
  if (typeof d.response === "string") return d.response;
  if (d.response && typeof d.response === "object") return d.response;
  const c = d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
  return typeof c === "string" ? c : (c ? JSON.stringify(c) : "");
}

async function callWorkersAI(env, p, system, user, maxOut) {
  for (const model of p.models) {
    try {
      const res = await withTimeout(env.AI.run(model, { messages: [{ role: "system", content: system }, { role: "user", content: user }], max_tokens: maxOut, temperature: 0.4 }), AI_TIMEOUT_MS);
      const j = parseJson(textOf(res));
      if (j) return { ok: true, json: j, model: "cf/" + model };
    } catch (e) { /* next Workers AI model */ }
  }
  return { ok: false };
}
/* OpenAI-compatible chat call: Groq, SambaNova, OpenRouter (:free models only), xAI. */
async function callOpenAICompat(env, p, system, user, maxOut) {
  const models = (p.models || [p.name === "grok" ? (env.GROK_MODEL || p.model) : p.model]).filter((m) => p.name !== "openrouter" || /:free$/.test(m));
  const headers = { "content-type": "application/json", authorization: "Bearer " + env[p.secret] };
  if (p.name === "openrouter") { headers["HTTP-Referer"] = "https://tampo-live.vumda.workers.dev/"; headers["X-Title"] = "JesusReels"; }
  let last = { ok: false };
  for (const model of models) {
    let res;
    try {
      res = await fetch(p.url, { method: "POST", headers, signal: AbortSignal.timeout(AI_TIMEOUT_MS),
        body: JSON.stringify({ model, temperature: 0.4, max_tokens: maxOut, messages: [{ role: "system", content: system }, { role: "user", content: user }], ...(p.name === "grok" ? {} : { response_format: { type: "json_object" } }) }) });
    } catch { last = { ok: false, status: "timeout" }; continue; }
    if (!res.ok) { last = { ok: false, status: res.status }; if (res.status === 401 || res.status === 403 || res.status === 429) return last; continue; }
    const j = parseJson(textOf(await res.json().catch(() => null)));
    if (j) return { ok: true, json: j, model: p.name + "/" + model };
    last = { ok: false, status: 200 };
  }
  return last;
}
async function callGemini(env, p, system, user, maxOut) {
  const model = env.GEMINI_MODEL || p.model;
  let res;
  try {
    res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", { method: "POST", signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: user }] }], systemInstruction: { parts: [{ text: system }] },
        generationConfig: { maxOutputTokens: maxOut, responseMimeType: "application/json", thinkingConfig: { thinkingBudget: 0 } } }) });
  } catch { return { ok: false, status: "timeout" }; }
  if (!res.ok) return { ok: false, status: res.status };
  const d = await res.json().catch(() => null);
  const parts = (d && d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
  const j = parseJson(parts.map((x) => x.text || "").join(""));
  return j ? { ok: true, json: j, model: "gemini/" + model } : { ok: false, status: 200 };
}
export function availableProviders(env) {
  return AI_PROVIDERS.filter((p) => (p.binding ? !!(env && env[p.binding]) : !!(env && env[p.secret]))).map((p) => p.name);
}
/* Tries providers in order. validate(json) must return a truthy normalized value for the answer to be accepted. */
export async function askChain(env, { system, user, maxOut = 600, validate }) {
  const trace = [];
  for (const p of AI_PROVIDERS) {
    if (p.binding ? !(env && env[p.binding]) : !(env && env[p.secret])) { trace.push({ p: p.name, s: "skipped_no_key" }); continue; }
    let r;
    try { r = p.name === "cf" ? await callWorkersAI(env, p, system, user, maxOut) : p.name === "gemini" ? await callGemini(env, p, system, user, maxOut) : await callOpenAICompat(env, p, system, user, maxOut); }
    catch { r = { ok: false, status: "threw" }; }
    if (r && r.ok) {
      const v = validate ? validate(r.json) : r.json;
      if (v) { trace.push({ p: p.name, s: "ok" }); return { ok: true, value: v, provider: p.name, model: r.model, trace }; }
      trace.push({ p: p.name, s: "bad_json" }); continue;
    }
    trace.push({ p: p.name, s: "fail_" + ((r && r.status) || "error") });
  }
  return { ok: false, trace };
}
