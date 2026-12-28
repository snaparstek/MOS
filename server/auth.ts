// Sign-in: a one-time invite link, a personal PIN, and a remembered phone.
//  - A director creates a person and gets a link that works once and expires.
//  - The person opens it on their phone and chooses a PIN. The phone is then remembered for a year.
//  - On a remembered phone the app asks only for the PIN. Five wrong PINs lock the person for 15 minutes.
//  - A phone that is not remembered needs a fresh link from a director.

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));

export const SESSION_DAYS = 30; // how long before the PIN is asked for again
export const DEVICE_DAYS = 365; // how long a phone is remembered
export const INVITE_DAYS = 7;
export const MAX_PIN_FAILS = 5;
export const LOCK_MINUTES = 15;

export const validPin = (pin: unknown): pin is string => typeof pin === 'string' && /^\d{4,8}$/.test(pin);

export function randomToken(bytes = 24) {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return hex(b.buffer);
}

export async function sha256(text: string) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

async function pbkdf2(pin: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as unknown as BufferSource, iterations: 100000 }, key, 256));
}

export async function hashPin(pin: string) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return `${hex(salt.buffer)}:${await pbkdf2(pin, salt)}`;
}

const sameText = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export async function checkPin(pin: string, stored: string) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  return sameText(await pbkdf2(pin, unhex(salt)), hash);
}

async function hmac(secret: string, text: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

/** A signed value: "<kind>.<personId>.<expiry>.<signature>". Nobody can change it without the server's secret. */
export async function sign(secret: string, kind: 's' | 'd', personId: string, days: number, now = Date.now()) {
  const body = `${kind}.${personId}.${now + days * 86400000}`;
  return `${body}.${await hmac(secret, body)}`;
}

export async function verify(secret: string, kind: 's' | 'd', value: string | undefined, now = Date.now()) {
  if (!value) return null;
  const parts = value.split('.');
  if (parts.length !== 4 || parts[0] !== kind) return null;
  const body = parts.slice(0, 3).join('.');
  if (!sameText(await hmac(secret, body), parts[3])) return null;
  if (Number(parts[2]) < now) return null;
  return parts[1];
}

export function readCookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function cookie(name: string, value: string, days: number, secure: boolean) {
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${Math.round(days * 86400)}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}
