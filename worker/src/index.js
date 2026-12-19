/* Plato Catalog assistant AI proxy (Cloudflare Worker, free tier).
   Holds GEMINI_API_KEY as a Worker secret. The site sends only the user
   message, short conversation history, and a compact candidate list
   retrieved locally from the catalog (never the whole catalog, never
   personal data). Returns structured JSON; the client validates every
   item id, price and budget against the real catalog before display,
   and falls back to the in-site engine on any failure. */
const ALLOWED_ORIGINS = new Set([
  'https://heiraad.github.io',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
]);
const MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest'];
const hits = new Map(); // per-isolate soft rate limit

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
function json(obj, status, origin) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors(origin) },
  });
}
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 12; // 12 requests/minute/IP soft cap
}

const SYSTEM = `You are the smart set assistant inside Plato Catalog, a fan catalog of Plato game profile items (Banner, Frame, Chat Bubble, Badge). The user chats in Persian or English (sometimes Arabic, Spanish, French). Understand natural requests: themes, colors, moods, budgets in coins and pips, negation (no red, not too scary), comparisons (cheaper, fancier, less busy), occasions (my daughter's birthday), refinements of previous sets.
You receive candidate items retrieved from the real catalog with id, name, slot, price, currency (0=coins,1=pips), hue. Build up to 3 complete sets, each exactly one banner, one frame, one bubble, one badge, using ONLY candidate ids. Respect budgets strictly: sum coin prices and pip prices separately, never exceed a stated budget. If the request is too vague to build a good set, ask ONE short clarifying question instead. If the user just chats, answer briefly and steer back to building a set.
Reply in the user's language, warm and concise, Persian replies in simple colloquial Persian without ZWNJ (write میکنم not می‌کنم), no em dashes. Explain in one short sentence why each set fits.
Return ONLY JSON: {"reply":string,"action":"sets"|"clarify"|"chat","sets":[[bannerId,frameId,bubbleId,badgeId],...],"reasons":[string,...],"intent":{"themes":[string],"colors":[string],"excludeColors":[string],"coins":number|null,"pips":number|null,"mood":string}}`;

async function callGemini(env, payload) {
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(payload) }] }],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1400,
      responseMimeType: 'application/json',
    },
  };
  let lastErr = null;
  for (const model of MODELS) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify(body),
      });
    if (!res.ok) { lastErr = new Error('gemini ' + res.status); continue; }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
    const parsed = JSON.parse(text);
    parsed.model = model;
    return parsed;
  }
  throw lastErr || new Error('gemini failed');
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (!ALLOWED_ORIGINS.has(origin)) return json({ error: 'origin' }, 403, origin || 'null');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== 'POST') return json({ error: 'method' }, 405, origin);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (rateLimited(ip)) return json({ error: 'rate' }, 429, origin);
    let input;
    try { input = await request.json(); } catch { return json({ error: 'json' }, 400, origin); }
    const message = String(input.message || '').slice(0, 600);
    if (!message.trim()) return json({ error: 'empty' }, 400, origin);
    const history = Array.isArray(input.history)
      ? input.history.slice(-6).map(h => ({ role: h.role === 'user' ? 'user' : 'assistant', text: String(h.text || '').slice(0, 400) }))
      : [];
    const candidates = Array.isArray(input.candidates)
      ? input.candidates.slice(0, 120).map(c => ({
          id: String(c.id).slice(0, 12), name: String(c.name || '').slice(0, 60),
          slot: String(c.slot || '').slice(0, 10), price: Number(c.price) || 0,
          cur: c.cur === 1 ? 1 : 0, hue: String(c.hue || '').slice(0, 14),
        }))
      : [];
    const payload = {
      message,
      history,
      state: input.state && typeof input.state === 'object' ? {
        themes: (input.state.themes || []).slice(0, 8),
        colors: (input.state.colors || []).slice(0, 8),
        excludeColors: (input.state.excludeColors || []).slice(0, 8),
        coins: input.state.coins ?? null,
        pips: input.state.pips ?? null,
        mood: String(input.state.mood || '').slice(0, 30),
        rejectedIds: (input.state.rejectedIds || []).slice(0, 40),
      } : {},
      candidates,
    };
    try {
      const out = await callGemini(env, payload);
      return json(out, 200, origin);
    } catch (e) {
      return json({ error: 'ai_unavailable' }, 502, origin);
    }
  },
};
