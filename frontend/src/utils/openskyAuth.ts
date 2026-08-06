/**
 * OpenSky OAuth2 client-credentials token (not username/password).
 * Create an API client at https://opensky-network.org/my-opensky/account
 * and set VITE_OPENSKY_CLIENT_ID / VITE_OPENSKY_CLIENT_SECRET.
 */

const TOKEN_URL =
  '/opensky-auth/auth/realms/opensky-network/protocol/openid-connect/token';

let cachedToken: string | null = null;
let expiresAtMs = 0;
let inflight: Promise<string | null> | null = null;

/** Strip accidental quotes from .env values. */
function envCred(key: 'VITE_OPENSKY_CLIENT_ID' | 'VITE_OPENSKY_CLIENT_SECRET'): string {
  let v = String(import.meta.env[key] ?? '').trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

export function hasOpenSkyCredentials(): boolean {
  return Boolean(envCred('VITE_OPENSKY_CLIENT_ID') && envCred('VITE_OPENSKY_CLIENT_SECRET'));
}

/** Invalidate cached token (e.g. after 401). */
export function clearOpenSkyToken() {
  cachedToken = null;
  expiresAtMs = 0;
}

async function requestToken(): Promise<string | null> {
  const clientId = envCred('VITE_OPENSKY_CLIENT_ID');
  const clientSecret = envCred('VITE_OPENSKY_CLIENT_SECRET');
  if (!clientId || !clientSecret) return null;

  // Keycloak accepts either body credentials or HTTP Basic.
  const basic = btoa(`${clientId}:${clientSecret}`);
  const body = new URLSearchParams({ grant_type: 'client_credentials' });

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${basic}`,
    },
    body,
  });

  if (!res.ok) {
    // Fallback: credentials in form body (OpenSky docs style).
    const res2 = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    if (!res2.ok) {
      const text = await res2.text().catch(() => '');
      console.warn(
        '[opensky] token failed',
        res.status,
        res2.status,
        text.slice(0, 180),
        '— check client_id/secret; recreate API client if needed'
      );
      return null;
    }
    return acceptToken(await res2.json());
  }

  return acceptToken(await res.json());
}

function acceptToken(json: { access_token?: string; expires_in?: number }): string | null {
  const token = json.access_token;
  if (!token) return null;
  const ttlSec = Number(json.expires_in) || 1800;
  cachedToken = token;
  expiresAtMs = Date.now() + Math.max(60, ttlSec - 60) * 1000;
  return token;
}

/** Bearer access token, or null when anonymous / misconfigured. */
export async function getOpenSkyAccessToken(): Promise<string | null> {
  if (!hasOpenSkyCredentials()) return null;
  if (cachedToken && Date.now() < expiresAtMs) return cachedToken;
  if (inflight) return inflight;
  inflight = requestToken().finally(() => {
    inflight = null;
  });
  return inflight;
}
