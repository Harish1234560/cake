export const COOKIE_NAME = 'mg_admin_session';

export function clearSessionCookie(): string {
  const secure = process.env.NODE_ENV === 'production' ? ' Secure;' : '';
  return `${COOKIE_NAME}=; HttpOnly;${secure} SameSite=Lax; Path=/; Max-Age=0`;
}

export function getCookieName(): string {
  return COOKIE_NAME;
}

export async function isAdminRequest(cookieHeader: string | null): Promise<boolean> {
  if (!cookieHeader) return false;
  const token = cookieHeader.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
  if (!token) return false;
  const idx = token.lastIndexOf('.');
  if (idx < 1) return false;
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expiry = Number(payload.split(':')[1]);
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || !payload.startsWith('admin:') || !Number.isFinite(expiry) || Date.now() >= expiry) return false;

  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
  const expected = Array.from(signature, (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (sig.length !== expected.length) return false;
  let mismatch = 0;
  for (let index = 0; index < expected.length; index++) mismatch |= sig.charCodeAt(index) ^ expected.charCodeAt(index);
  return mismatch === 0;
}
