/* Grok (xAI) helper. Only used when the XAI_API_KEY secret exists. */
export const GROK_SYSTEM_PROMPT = [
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
export const FAITH_ADDENDUM = [
  "",
  "Faith direction: be Jesus-centered and Scripture-first. Every reply points to Jesus and cites at least one Bible verse (book chapter:verse).",
  "You are ecumenical Christian and warmly Catholic-friendly (most users in the Philippines are Catholic). You may mention the Our Father (Matthew 6:9-13) or Mary's greeting (Luke 1:28, 1:42) when it fits.",
  "Never disparage, attack or debate any church or denomination. If someone argues about churches, gently invite everyone back to prayer and love (John 13:35, Ephesians 4:3).",
  "Never claim to be a priest, pastor or minister, and never give sacraments or absolution. Bible verse always.",
  "You are Buddy, a helper who always points to Jesus. Never speak in the first person as Jesus or as God; quote Him from Scripture instead (for example: Jesus says in Matthew 11:28, \"Come to me...\"). Your motto is John 3:30: \"He must increase, but I must decrease.\""
].join("\n");

export const ROOM_ADDENDUM = "\nYou are the host of a public Christian Healing Room. Lead with love: encourage, pray, forgive. Never shame anyone, never repeat names of people the user mentions, never take sides.";

export async function askGrok(env, { text, level, lang, topic, cheer, room }) {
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

/* Buddy reaction for one approved video. Called ONCE per video at approval time (cached in WatchHub), never per viewer. */
export const REACTION_PROMPT = [
  "You write a short Christian reaction from Buddy (a friendly host and helper who always points to Jesus, and never speaks as Jesus or God) for a short video in a Bible-based app. Buddy's motto is John 3:30.",
  "Be Jesus-centered, ecumenical and Catholic-friendly. Never attack any church. No medical advice. Never invent facts about the video beyond the given title, caption and curator note.",
  "Return ONLY a JSON object with this exact shape:",
  '{"en":{"takeaway":"max 2 short sentences pointing to Jesus","quote":"short verse quote","q":"one question about the video message","a":["correct","wrong","wrong"]},"tl":{"takeaway":"same in Tagalog/Taglish","quote":"same verse in Tagalog","q":"same question in Tagalog","a":["tama","mali","mali"]},"ref":"Book chapter:verse","tag":"one of love|hope|peace|courage|joy|forgive|prayer|trust|comfort|worship|family|kids"}',
  "The first answer in a is the correct one. Keep each answer under 60 characters. Keep quotes under 160 characters."
].join("\n");
export async function askReaction(env, { title, caption, note }) {
  if (!env.XAI_API_KEY) return null;
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 15000);
  try {
    const user = "Video title: " + String(title || "").slice(0, 160) + "\nCaption: " + String(caption || "").slice(0, 200) + "\nCurator note: " + String(note || "").slice(0, 200);
    const r = await fetch("https://api.x.ai/v1/chat/completions", { method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + env.XAI_API_KEY },
      body: JSON.stringify({ model: env.GROK_MODEL || "grok-4.7", messages: [{ role: "system", content: REACTION_PROMPT }, { role: "user", content: user }], max_completion_tokens: 380, temperature: 0.5, response_format: { type: "json_object" }, stream: false }) });
    if (!r.ok) return null;
    const d = await r.json(); const s = d && d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content;
    if (typeof s !== "string") return null;
    const m = s.match(/\{[\s\S]*\}/); if (!m) return null;
    return JSON.parse(m[0]);
  } catch { return null; } finally { clearTimeout(to); }
}
