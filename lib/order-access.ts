import { createHmac, timingSafeEqual } from 'crypto';

function secret(): string {
  const value = process.env.ORDER_ACCESS_SECRET;
  if (!value || value.length < 32) throw new Error('ORDER_ACCESS_SECRET must be configured with at least 32 characters');
  return value;
}

export function orderAccessCookieName(orderId: string): string {
  return `mg_order_${orderId}`;
}

export function createOrderAccessToken(orderId: string): string {
  return createHmac('sha256', secret()).update(orderId).digest('hex');
}

export function verifyOrderAccessToken(orderId: string, token: string | undefined): boolean {
  if (!token) return false;
  try {
    const expected = Buffer.from(createOrderAccessToken(orderId), 'hex');
    const actual = Buffer.from(token, 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
