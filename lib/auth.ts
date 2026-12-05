import { createHmac, timingSafeEqual } from 'crypto';

function getSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('ADMIN_SESSION_SECRET must be configured with at least 32 characters');
  return secret;
}
export const COOKIE_NAME = 'mg_admin_session';

export function signToken(payload: string): string {
  const sig = createHmac('sha256', getSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifyToken(token: string): boolean {
  const idx = token.lastIndexOf('.');
  if (idx < 1) return false;
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  let expectedSig: string;
  try { expectedSig = createHmac('sha256', getSecret()).update(payload).digest('hex'); } catch { return false; }
  try {
    if (sig.length !== expectedSig.length) return false;
    return timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
  } catch {
    return false;
  }
}

export function createSessionCookie(): string {
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const payload = `admin:${expires.getTime()}`;
  const token = signToken(payload);
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE_NAME}=${token}; HttpOnly${secure}; SameSite=Lax; Path=/; Expires=${expires.toUTCString()}`;
}

export function clearSessionCookie(): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${COOKIE_NAME}=; HttpOnly${secure}; SameSite=Lax; Path=/; Max-Age=0`;
}

export function getCookieName(): string {
  return COOKIE_NAME;
}

export function isAdminRequest(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false;
  const cookies = cookieHeader.split(';').map((c) => c.trim());
  for (const c of cookies) {
    const [name, ...valueParts] = c.split('=');
    if (name === COOKIE_NAME) {
      const value = valueParts.join('=');
      if (verifyToken(value)) {
        const payload = value.slice(0, value.lastIndexOf('.'));
        const expiresStr = payload.split(':')[1];
        const expires = parseInt(expiresStr, 10);
        if (Date.now() < expires) return true;
      }
    }
  }
  return false;
}
