// A signed cookie: "expiry.signature". The key comes from the password, so changing the password signs everyone out.
const LIFE_MS = 12 * 60 * 60 * 1000;
const enc = new TextEncoder();
const key = (secret: string) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => new Uint8Array((s.match(/../g) ?? []).map((x) => parseInt(x, 16)));

/** Compares signatures instead of the texts, so the time it takes says nothing about the password. */
export async function samePassword(given: string, real: string): Promise<boolean> {
  const k = await key('compare');
  return crypto.subtle.verify('HMAC', k, await crypto.subtle.sign('HMAC', k, enc.encode(given)), enc.encode(real));
}

export async function sessionCookie(password: string | null, secure: boolean, now = Date.now()): Promise<string> {
  const flags = `Path=/api; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
  if (password === null) return `session=; Max-Age=0; ${flags}`;
  const until = String(now + LIFE_MS);
  const signature = hex(await crypto.subtle.sign('HMAC', await key('session:' + password), enc.encode(until)));
  return `session=${until}.${signature}; Max-Age=${LIFE_MS / 1000}; ${flags}`;
}

export async function validSession(cookies: string, password: string, now = Date.now()): Promise<boolean> {
  const m = /(?:^|;\s*)session=(\d{13})\.([0-9a-f]{64})(?:;|$)/.exec(cookies);
  if (!m || Number(m[1]) < now) return false;
  return crypto.subtle.verify('HMAC', await key('session:' + password), unhex(m[2]), enc.encode(m[1]));
}
