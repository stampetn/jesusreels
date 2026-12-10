/**
 * Tampo App AI proxy - Cloudflare Worker.
 * POST { text, level, lang, topic, cheer }  ->  { reply }
 * GET  /                             ->  { ok: true }   (health check, used by the app for the "AI - Online" pill)
 *
 * Secrets / vars (set with wrangler, never in the client):
 *   XAI_API_KEY       (secret)  xAI API key
 *   GROK_MODEL        (var)     model name, default "grok-4.7"
 *   ALLOWED_ORIGINS   (var)     comma-separated origins allowed by CORS; "*" allows all (default for local file testing)
 */

/* Grok System Prompt - verbatim from SPEC.md ("GROK SYSTEM PROMPT FOR CHAT") */
const GROK_SYSTEM_PROMPT = [
  "You are Tampo Buddy, a warm, gentle helper for people in the Philippines who feel tampo.",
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

const MAX_TEXT = 400;
const MAX_TOKENS = 450;

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "*").split(",").map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes("*") || allowed.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? (allowed.includes("*") ? "*" : origin) : allowed[0] || "null",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(body, status, cors) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...cors } });
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method === "GET") return json({ ok: true }, 200, cors);
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, cors);
    if (!env.XAI_API_KEY) return json({ error: "not_configured" }, 503, cors);

    const len = Number(request.headers.get("Content-Length") || 0);
    if (len > 4096) return json({ error: "too_large" }, 413, cors);

    let body;
    try { body = await request.json(); } catch { return json({ error: "bad_json" }, 400, cors); }

    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return json({ error: "empty" }, 400, cors);
    if (text.length > MAX_TEXT) return json({ error: "too_long" }, 413, cors);
    const level = Math.max(1, Math.min(120, Math.round(Number(body.level)) || 1));
    const lang = body.lang === "en" ? "English" : "Tagalog (Filipino)";
    const topic = typeof body.topic === "string" ? body.topic.slice(0, 40).replace(/[^\w &-]/g, "") : "";
    const cheer = body.cheer === true;

    const system = GROK_SYSTEM_PROMPT +
      "\n\nCurrent Tampo level: " + level + "/120." +
      "\nReply language: " + lang + "." +
      (topic ? "\nDetected topic: " + topic + "." : "") +
      (level >= 80 ? "\nThe level is 80 or above: be extra gentle." : "") +
      (cheer ? "\nThe user tapped \"Cheer Me Up\": be playful and encouraging, with a joyful verse like Psalm 30:5, Jeremiah 31:3 or Ecclesiastes 3:1." : "");

    let upstream;
    try {
      upstream = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + env.XAI_API_KEY },
        body: JSON.stringify({
          model: env.GROK_MODEL || "grok-4.7",
          messages: [{ role: "system", content: system }, { role: "user", content: text }],
          max_completion_tokens: MAX_TOKENS,
          temperature: 0.7,
          stream: false
        })
      });
    } catch {
      return json({ error: "upstream_unreachable" }, 502, cors);
    }
    if (!upstream.ok) return json({ error: "upstream_error", status: upstream.status }, 502, cors);

    let data;
    try { data = await upstream.json(); } catch { return json({ error: "upstream_bad_json" }, 502, cors); }
    const reply = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof reply !== "string" || !reply.trim()) return json({ error: "empty_reply" }, 502, cors);
    return json({ reply: reply.trim() }, 200, cors);
  }
};
