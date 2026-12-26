// Shared, fail-closed security helpers for DuoSpark Vercel API routes.
// No service-role key is used. Requests are verified with Supabase Auth and
// the caller's own JWT; rate limits are stored server-side in Supabase RPC.

const DEFAULT_SUPABASE_URL = 'https://tgxgmytaifgpqfvmtsqo.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_b9XkYaBcpwjZFzU2aP70kQ_qONavz1X';

const SUPABASE_URL = (process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/$/, '');
const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  DEFAULT_SUPABASE_PUBLISHABLE_KEY;

function setSecurityHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Vary', 'Origin');
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // Bearer-token authentication is still mandatory.

  try {
    const originUrl = new URL(origin);
    const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
    const configured = String(process.env.APP_ORIGIN || 'https://duosparks.vercel.app');
    const configuredUrl = new URL(configured);
    const sameRequestHost = originUrl.host.toLowerCase() === requestHost;
    const configuredOrigin = originUrl.origin === configuredUrl.origin;
    const localhostDev = ['localhost:3000', '127.0.0.1:3000'].includes(originUrl.host);
    return (originUrl.protocol === 'https:' && (sameRequestHost || configuredOrigin)) || localhostDev;
  } catch {
    return false;
  }
}

function bodyByteLength(body) {
  try {
    const value = typeof body === 'string' ? body : JSON.stringify(body ?? {});
    return Buffer.byteLength(value, 'utf8');
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
}

async function verifyAccessToken(token) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
      Accept: 'application/json'
    }
  });

  if (!response.ok) return null;
  const user = await response.json().catch(() => null);
  if (!user || typeof user.id !== 'string') return null;
  return user;
}

async function consumeUserRateLimit(token, bucket) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/consume_my_api_rate_limit`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({ p_bucket: bucket })
  });

  if (!response.ok) {
    // Fail closed: don't fall back to unmetered Gemini API usage.
    throw new Error('Rate limit service unavailable');
  }

  const result = await response.json().catch(() => false);
  return result === true;
}

/**
 * Require same-origin browser requests (when Origin is present), a valid
 * Supabase access token, and a server-side per-user rate-limit allowance.
 * Returns { user, token } on success, otherwise sends a response and returns null.
 */
export async function requireDuoSparkAuth(req, res, options = {}) {
  setSecurityHeaders(res);

  const {
    bucket = 'api',
    limit = 10,
    windowSeconds = 60,
    maxBodyBytes = 256 * 1024
  } = options;

  if (!isSameOrigin(req)) {
    res.status(403).json({ error: 'Request origin is not allowed.' });
    return null;
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  if (contentLength > maxBodyBytes || bodyByteLength(req.body) > maxBodyBytes) {
    res.status(413).json({ error: 'Request is too large.' });
    return null;
  }

  const authorization = String(req.headers.authorization || '');
  const match = /^Bearer\s+([A-Za-z0-9._-]{20,})$/i.exec(authorization);
  if (!match) {
    res.status(401).json({ error: 'Sign in to use this DuoSpark feature.' });
    return null;
  }

  const token = match[1];
  let user;
  try {
    user = await verifyAccessToken(token);
  } catch {
    res.status(503).json({ error: 'Authentication service temporarily unavailable.' });
    return null;
  }

  if (!user) {
    res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
    return null;
  }

  try {
    const allowed = await consumeUserRateLimit(token, bucket);
    if (!allowed) {
      res.setHeader('Retry-After', String(windowSeconds));
      res.status(429).json({ error: 'You have reached the usage limit. Please try again later.' });
      return null;
    }
  } catch {
    res.status(503).json({ error: 'Usage protection is temporarily unavailable.' });
    return null;
  }

  return { user, token };
}


export function requireGeminiEnabled(res) {
  setSecurityHeaders(res);
  if (process.env.GEMINI_API_ENABLED !== 'true') {
    res.status(503).json({
      error: 'DuoSpark AI features are temporarily unavailable while an approved AI provider is configured.'
    });
    return false;
  }
  return true;
}

export function allowPostOnly(req, res) {
  if (req.method === 'POST') return true;
  setSecurityHeaders(res);
  res.setHeader('Allow', 'POST');
  res.status(405).json({ error: 'Method not allowed.' });
  return false;
}

export function sendSafeServerError(res, label) {
  // The detailed exception should remain in server logs only. Never echo a
  // vendor error, request body, token, or internal configuration to the client.
  console.error(`[DuoSpark] ${label} failed`);
  res.status(502).json({ error: 'DuoSpark could not complete that request. Please try again.' });
}
