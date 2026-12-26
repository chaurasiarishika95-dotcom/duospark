import { requireDuoSparkAuth, requireGeminiEnabled, allowPostOnly, sendSafeServerError } from '../lib/api-security.js';

// Gives the browser a short-lived Gemini Live token, so the real API key never leaves the server.
// The provider API key stays server-side; confirm the project's billing/data-use tier separately.
const LIVE_MODELS = (process.env.LIVE_MODEL ? [process.env.LIVE_MODEL] : [])
  .concat(['gemini-3.8-live', 'gemini-2.5-flash-native-audio-preview-12-2025']);

export default async function handler(req, res) {
  if (!allowPostOnly(req, res)) return;
  // Google Gemini API Additional Terms currently restrict the API to
  // professional/business developer use, not consumer applications.
  // Keep consumer-facing AI disabled unless DuoSpark has written approval or
  // a separately reviewed provider arrangement that permits this use case.
  if (!requireGeminiEnabled(res)) return;
  const auth = await requireDuoSparkAuth(req, res, {
    bucket: 'live-token', limit: 4, windowSeconds: 300, maxBodyBytes: 1024
  });
  if (!auth) return;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Live audio is temporarily unavailable.' });
  try {
    const now = Date.now();
    const r = await fetch(`https://generativelanguage.googleapis.com/v1alpha/auth_tokens`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        uses: 3, // a few tries, in case the first model name isn't available
        expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
        newSessionExpireTime: new Date(now + 2 * 60 * 1000).toISOString()
      })
    });
    const data = await r.json();
    if (!r.ok || !data?.name) return sendSafeServerError(res, 'Gemini Live token provider');
    return res.status(200).json({ token: data.name, models: [...new Set(LIVE_MODELS)] });
  } catch (e) {
    return sendSafeServerError(res, 'Gemini Live token');
  }
}
