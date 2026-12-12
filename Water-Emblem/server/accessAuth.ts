// Checks the Cloudflare Access token on every admin request (PLAN item 210).
// Cloudflare Access sits in front of /admin and /api/admin/* and adds a signed token
// (header Cf-Access-Jwt-Assertion) to each request it lets through. This file checks that
// token itself, with the jose library: signature against the team's public keys, issuer,
// audience (the Access application's AUD tag), expiry, and that the email is on ADMIN_EMAILS.
// So the admin page stays shut even if the Access application is missing or too wide.
// Source: developers.cloudflare.com/cloudflare-one/identity/authorization-cookie/validating-json/

import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { readCookie } from './sealedCookie';

export const ACCESS_TOKEN_HEADER = 'Cf-Access-Jwt-Assertion';

export interface AccessEnv {
  /** e.g. https://darkoi.cloudflareaccess.com (Zero Trust > Settings > Team domain). */
  TEAM_DOMAIN?: string;
  /** Application Audience (AUD) tag of the Access application for /admin. */
  POLICY_AUD?: string;
  /** Emails allowed into the admin page, separated by commas or spaces. */
  ADMIN_EMAILS?: string;
}

export interface AccessConfig {
  readonly issuer: string;
  readonly audience: string;
  readonly emails: ReadonlySet<string>;
}

const TEAM_DOMAIN = /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/;
const AUD_TAG = /^[A-Za-z0-9]{16,128}$/;

/** The settings, or null when any is missing or malformed (then every admin request is refused). */
export function accessConfig(env: AccessEnv): AccessConfig | null {
  const issuer = (env.TEAM_DOMAIN ?? '').trim().replace(/\/$/, '').toLowerCase();
  const audience = (env.POLICY_AUD ?? '').trim();
  const emails = new Set((env.ADMIN_EMAILS ?? '').split(/[\s,]+/).map((e) => e.trim().toLowerCase()).filter((e) => e.includes('@')));
  if (!TEAM_DOMAIN.test(issuer) || !AUD_TAG.test(audience) || emails.size === 0) return null;
  return { issuer, audience, emails };
}

// One key set per team, kept for the life of the Worker so keys are not fetched on every request.
const keySets = new Map<string, JWTVerifyGetKey>();

export function remoteKeys(issuer: string): JWTVerifyGetKey {
  let keys = keySets.get(issuer);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`), { cacheMaxAge: 60 * 60 * 1000, cooldownDuration: 60 * 1000 });
    keySets.set(issuer, keys);
  }
  return keys;
}

export type AccessVerdict = { readonly ok: true; readonly email: string } | { readonly ok: false; readonly reason: string };

/** Cookie Access sets on the whole host after sign-in; it holds the same signed token. */
export const ACCESS_COOKIE = 'CF_Authorization';

/** Never throws: any doubt is a refusal. Reads the header Access adds, or with `fromCookie` its cookie. */
export async function verifyAccess(request: Request, config: AccessConfig, keys: JWTVerifyGetKey, fromCookie = false): Promise<AccessVerdict> {
  const token = fromCookie ? readCookie(request, ACCESS_COOKIE) : request.headers.get(ACCESS_TOKEN_HEADER);
  if (!token) return { ok: false, reason: 'no-token' };
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: config.issuer,
      audience: config.audience,
      algorithms: ['RS256'],
      clockTolerance: 30,
      requiredClaims: ['exp', 'iat', 'email'],
    });
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    if (!config.emails.has(email)) return { ok: false, reason: 'not-admin' };
    return { ok: true, email };
  } catch {
    return { ok: false, reason: 'bad-token' };
  }
}
