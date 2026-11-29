import { getMedicines, redis } from '../../../lib/db';
import { adminGate } from '../../../lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(await getMedicines(), {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  });
}

// Admin: replace the whole rate list. Body = [[name, tp, hasTax], ...]
export async function POST(req) {
  const bad = await adminGate(req);
  if (bad) return bad;
  if (!redis) return Response.json({ error: 'Database is not connected.' }, { status: 500 });
  let list;
  try { list = await req.json(); } catch (e) { return Response.json({ error: 'Invalid data.' }, { status: 400 }); }
  if (!Array.isArray(list) || list.length > 5000) return Response.json({ error: 'Invalid list.' }, { status: 400 });
  const seen = new Set();
  const clean = [];
  for (const r of list) {
    const n = String((r && r[0]) || '').trim().slice(0, 120);
    const tp = Number(r && r[1]);
    if (!n || !(tp > 0) || seen.has(n)) continue;
    seen.add(n);
    clean.push([n, Math.round(tp * 100) / 100, r[2] ? 1 : 0]);
  }
  if (!clean.length) return Response.json({ error: 'No valid medicines found in the file.' }, { status: 400 });
  clean.sort((a, b) => a[0].localeCompare(b[0]));
  await redis.set('medicines', clean);
  return Response.json({ count: clean.length });
}
