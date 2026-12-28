import { requireDuoSparkAuth, requireGeminiEnabled, allowPostOnly, sendSafeServerError } from '../lib/api-security.js';

// Gemini-powered date recommendations for DuoSpark.
// Picks 3 dates for a couple from a shortlist (taken from the DuoSpark date library)
// and explains why each one fits this couple.
const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'];

function buildPrompt(body) {
  const { me, partner, mode, currentSituation, cities, candidates } = body;
  return `You are DuoSpark's date planner for Indian couples.
Pick exactly 3 date ideas for this couple from the CANDIDATES list only. Use their profiles.
Rules:
- Only use keys from CANDIDATES. Never invent a date.
- Pick 3 different kinds of dates (do not pick 3 similar ones).
- Respect budget and diet. Prefer what BOTH partners would enjoy.
- LOCATION MATTERS: they live where their profiles say (city, state, country). Skip any candidate that does not fit that place,
  e.g. a beach date for a couple in the hills, or a landmark from another city. If unsure, prefer at-home or anywhere dates.
- Candidates with "local": true are real places in their own city. Include at least one of them when present.
- If only one partner profile is given, plan for that person and their partner in general.
- For each pick, write one warm, specific reason (max 22 words) that mentions something from their profiles. Address them as "you two".
- Also write a one-line intro for the deck (max 16 words).
Return JSON only: {"intro": "...", "picks": [{"key": "...", "reason": "..."}]}

COUPLE: relationship_mode=${mode}; current_situation=${currentSituation || 'not supplied'}; cities=${JSON.stringify(cities)}
PARTNER A profile: ${JSON.stringify(me)}
PARTNER B profile: ${partner ? JSON.stringify(partner) : 'not joined yet'}
CANDIDATES: ${JSON.stringify(candidates)}`;
}

function clean(result, candidates) {
  const allowed = new Set(candidates.map(c => c.key));
  const seen = new Set();
  const picks = (Array.isArray(result?.picks) ? result.picks : [])
    .filter(p => p && allowed.has(p.key) && !seen.has(p.key) && seen.add(p.key))
    .map(p => ({ key: p.key, reason: String(p.reason || '').slice(0, 200) }))
    .slice(0, 3);
  return { intro: String(result?.intro || '').slice(0, 140), picks };
}

export default async function handler(req, res) {
  if (!allowPostOnly(req, res)) return;
  // Google Gemini API Additional Terms currently restrict the API to
  // professional/business developer use, not consumer applications.
  // Keep consumer-facing AI disabled unless DuoSpark has written approval or
  // a separately reviewed provider arrangement that permits this use case.
  if (!requireGeminiEnabled(res)) return;
  const auth = await requireDuoSparkAuth(req, res, {
    bucket: 'recommend', limit: 8, windowSeconds: 60, maxBodyBytes: 256 * 1024
  });
  if (!auth) return;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'AI recommendations are temporarily unavailable.' });
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const inputCandidates = Array.isArray(body.candidates) ? body.candidates.slice(0, 15) : [];
  if (inputCandidates.length < 3 || inputCandidates.some(c => !c || typeof c.key !== 'string')) {
    return res.status(400).json({ error: 'Invalid date candidates.' });
  }
  const safeText = (value, max) => String(value ?? '').slice(0, max);
  const candidates = inputCandidates.map(c => ({
    key: safeText(c.key, 80), title: safeText(c.title, 120), desc: safeText(c.desc, 240),
    local: Boolean(c.local), tags: Array.isArray(c.tags) ? c.tags.slice(0, 8).map(x => safeText(x, 30)) : [],
    budget: safeText(c.budget, 40), mode: safeText(c.mode, 40)
  }));
  const safePartner = (value) => value && typeof value === 'object' ? {
    name: safeText(value.name, 80), age: Number.isFinite(Number(value.age)) ? Number(value.age) : null,
    city: safeText(value.city, 80), state: safeText(value.state, 80), country: safeText(value.country, 60),
    mode: safeText(value.mode, 40), sparkProfile: value.sparkProfile && typeof value.sparkProfile === 'object' ? {
      duration: safeText(value.sparkProfile.duration, 40), interests: Array.isArray(value.sparkProfile.interests) ? value.sparkProfile.interests.slice(0, 12).map(x => safeText(x, 40)) : [],
      loveLang: safeText(value.sparkProfile.loveLang, 50), diet: safeText(value.sparkProfile.diet, 80),
      allergies: safeText(value.sparkProfile.allergies, 160), budget: safeText(value.sparkProfile.budget, 40)
    } : {}
  } : null;
  const prompt = buildPrompt({
    me: safePartner(body.me), partner: safePartner(body.partner),
    mode: safeText(body.mode, 40),
    currentSituation: safeText(body.currentSituation, 40),
    cities: Array.isArray(body.cities) ? body.cities.slice(0, 4).map(x => safeText(x, 80)) : [],
    candidates
  });
  let lastError = 'Gemini request failed';
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, responseMimeType: 'application/json' } })
      });
      const data = await r.json();
      if (!r.ok) { lastError = data?.error?.message || lastError; continue; }
      const raw = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
      const parsed = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/\s*```$/, ''));
      const out = clean(parsed, candidates);
      if (out.picks.length === 3) return res.status(200).json({ ...out, model });
      lastError = 'Gemini did not return 3 valid picks';
    } catch (e) { lastError = e?.message || lastError; }
  }
  return sendSafeServerError(res, 'date recommendation');
}
