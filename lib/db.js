import { Redis } from '@upstash/redis';
import seed from '../data/medicines.json';

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const redis = url && token ? new Redis({ url, token }) : null;

export async function getMedicines() {
  if (redis) {
    try {
      const m = await redis.get('medicines');
      if (Array.isArray(m) && m.length) return m;
    } catch (e) {}
  }
  return seed;
}

const ipOf = (req) => (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();

export async function tooMany(req, name, max, secs) {
  if (!redis) return false;
  try {
    const k = `rl:${name}:${ipOf(req)}`;
    const n = await redis.incr(k);
    if (n === 1) await redis.expire(k, secs);
    return n > max;
  } catch (e) {
    return false;
  }
}
export { ipOf };
