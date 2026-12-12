// Plain pages the sign-in gate shows instead of the game (PLAN item 184).
// No script, no outside resources; every value is escaped.

import { ACCOUNTS_ORIGIN } from './darkoiAccounts';

const escape = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

export interface PageLink { href: string; label: string }

export function page(status: number, title: string, lines: string[], links: PageLink[] = [], form?: { action: string; label: string }): Response {
  const body = [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escape(title)} · Water Emblem</title>`,
    '<style>body{font-family:system-ui,sans-serif;background:#10141c;color:#e8e8ec;display:grid;place-items:center;min-height:100vh;margin:0}',
    'main{max-width:30rem;padding:2rem}a,button{color:#9ecbff;font:inherit}button{background:none;border:1px solid #9ecbff;border-radius:6px;padding:.5rem 1rem;cursor:pointer}</style>',
    `</head><body><main><h1>${escape(title)}</h1>`,
    ...lines.map((l) => `<p>${escape(l)}</p>`),
    form ? `<form method="post" action="${escape(form.action)}"><button type="submit">${escape(form.label)}</button></form>` : '',
    ...links.map((l) => `<p><a href="${escape(l.href)}">${escape(l.label)}</a></p>`),
    '</main></body></html>',
  ].join('');
  return new Response(body, { status, headers: { ...SECURITY_HEADERS, 'Content-Type': 'text/html; charset=utf-8' } });
}

const retry: PageLink = { href: '/', label: 'Sign in again' };
const profile: PageLink = { href: `${ACCOUNTS_ORIGIN}/en/profile`, label: 'Open your Darkoi account' };

export const pages = {
  notConfigured: () =>
    page(503, 'Sign-in is not set up', ['This site needs its SESSION_SECRET and ALLOWED_PLAYER_IDS settings in Cloudflare Pages before anyone can enter.']),
  offline: () => page(503, 'Darkoi accounts cannot be reached', ['Please try again in a few minutes.'], [retry]),
  signInFailed: () => page(400, 'Sign-in did not finish', ['Please try again.'], [retry]),
  cancelled: () => page(400, 'Sign-in was cancelled', [], [retry]),
  notAllowed: (handle: string) =>
    page(403, 'This account cannot enter', [
      handle ? `You are signed in to Darkoi as ${handle}, which is not on this game's list of players.` : "This Darkoi account is not on this game's list of players.",
      'To use another account, sign out at accounts.darkoi.com first.',
    ], [profile]),
  locked: (reason: string, until: string | null) =>
    page(403, 'Account locked', [
      reason ? `Reason: ${reason}` : 'This Darkoi account is locked.',
      until ? `Locked until ${until}.` : 'The lock has no end date.',
    ], [profile]),
  unfinished: () => page(403, 'Finish your Darkoi account first', ['Choose a player name and accept the terms at accounts.darkoi.com, then come back.'], [profile, retry]),
  signOutAsk: () => page(200, 'Sign out of Water Emblem?', ['You stay signed in at accounts.darkoi.com.'], [{ href: '/', label: 'Back to the game' }], { action: '/auth/logout', label: 'Sign out' }),
  signedOut: () =>
    page(200, 'Signed out of Water Emblem', ['You are still signed in at accounts.darkoi.com, so opening the game signs you straight back in. Sign out there to stop that.'], [profile, retry]),
  forbidden: () => page(403, 'Request refused', []),
};

/** A lock's end date as a calendar day, or null when there is none or it cannot be read. */
export function lockDay(expiresAt: string | null): string | null {
  if (!expiresAt) return null;
  const d = new Date(expiresAt);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}
