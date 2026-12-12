// Sealed cookies for the Darkoi sign-in gate (PLAN item 184).
// A cookie value is AES-GCM ciphertext of a JSON object, keyed by HKDF from the
// SESSION_SECRET Pages variable. The cookie name is bound in as associated data,
// so a sign-in-in-progress cookie can never be replayed as a session cookie.

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const MIN_SECRET_LENGTH = 32;

function toBase64Url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4);
    const raw = atob(padded);
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

export function randomToken(crypto: Crypto, size: number): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(size)));
}

export async function sha256Base64Url(crypto: Crypto, text: string): Promise<string> {
  return toBase64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text))));
}

/** The AES-GCM key behind every sealed cookie; null when the secret is missing or too short. */
export async function cookieKey(crypto: Crypto, secret: string | undefined): Promise<CryptoKey | null> {
  if (typeof secret !== 'string' || secret.length < MIN_SECRET_LENGTH) return null;
  const base = await crypto.subtle.importKey('raw', encoder.encode(secret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: encoder.encode('water-emblem darkoi gate v1') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function seal(crypto: Crypto, key: CryptoKey, name: string, value: object): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(name) }, key, encoder.encode(JSON.stringify(value))),
  );
  const out = new Uint8Array(iv.length + sealed.length);
  out.set(iv, 0);
  out.set(sealed, iv.length);
  return toBase64Url(out);
}

/** The object inside a sealed cookie, or null for anything forged, altered, renamed or unreadable. */
export async function unseal(crypto: Crypto, key: CryptoKey, name: string, text: string | null): Promise<Record<string, unknown> | null> {
  if (!text || text.length > 3800) return null;
  const bytes = fromBase64Url(text);
  if (!bytes || bytes.length < 12 + 16) return null;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: encoder.encode(name) },
      key,
      bytes.slice(12),
    );
    const value: unknown = JSON.parse(decoder.decode(plain));
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const at = part.indexOf('=');
    if (at < 0) continue;
    if (part.slice(0, at).trim() === name) return part.slice(at + 1).trim();
  }
  return null;
}

/** A host-only, script-proof cookie; maxAge 0 deletes it. */
export function cookieHeader(name: string, value: string, maxAgeSeconds: number): string {
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`;
}
