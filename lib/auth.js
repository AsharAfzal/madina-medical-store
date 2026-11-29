import { timingSafeEqual } from 'crypto';
import { redis, ipOf } from './db';

// Returns null when the admin password is right, otherwise a Response to send back.
export async function adminGate(req) {
  const pw = process.env.ADMIN_PASSWORD || '';
  if (!pw) return Response.json({ error: 'ADMIN_PASSWORD is not set on the server.' }, { status: 500 });
  const k = 'rl:admin:' + ipOf(req);
  if (redis) {
    try {
      if ((Number(await redis.get(k)) || 0) >= 15) {
        return Response.json({ error: 'Too many wrong attempts. Try again in 15 minutes.' }, { status: 429 });
      }
    } catch (e) {}
  }
  const a = Buffer.from(req.headers.get('x-admin-password') || '');
  const b = Buffer.from(pw);
  if (a.length === b.length && timingSafeEqual(a, b)) return null;
  if (redis) {
    try {
      if ((await redis.incr(k)) === 1) await redis.expire(k, 900);
    } catch (e) {}
  }
  return Response.json({ error: 'Wrong password.' }, { status: 401 });
}
