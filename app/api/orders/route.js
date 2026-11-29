import { getMedicines, redis, tooMany } from '../../../lib/db';
import { adminGate } from '../../../lib/auth';
import { price, money } from '../../../lib/price';

export const dynamic = 'force-dynamic';
const err = (error, status) => Response.json({ error }, { status });

async function sendOrderEmail(o) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ORDER_EMAIL;
  if (!key || !to) return false;
  const when = new Date(o.at).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' });
  const text = [
    `New order #${o.id}`, when, '',
    ...o.items.map((i) => `${i.q} x ${i.n} = ${money(i.p * i.q)}`),
    '', `Total: ${money(o.total)} (cash on delivery)`, '',
    `Name: ${o.name}`, `Phone: ${o.phone}`, `Address: ${o.addr}`,
  ].join('\n');
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'Madina Medical Store <onboarding@resend.dev>',
        to: [to],
        subject: `New order #${o.id} - ${money(o.total)}`,
        text,
      }),
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}

// Customer places an order. Prices are recalculated here from the saved rate list.
export async function POST(req) {
  if (!redis) return err('Online orders are not available right now. Please order on WhatsApp.', 503);
  if (await tooMany(req, 'order', 6, 600)) return err('Too many orders from this device. Please try again later or call us.', 429);
  let b;
  try { b = await req.json(); } catch (e) { return err('Invalid order.', 400); }
  const name = String(b.name || '').trim().slice(0, 80);
  const phone = String(b.phone || '').trim().slice(0, 25);
  const addr = String(b.addr || '').trim().slice(0, 300);
  if (!name || phone.replace(/\D/g, '').length < 10 || !addr) return err('Enter your name, a valid phone number and your address.', 400);
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 60) return err('Your cart is empty.', 400);
  const map = new Map((await getMedicines()).map((m) => [m[0], m]));
  const items = [];
  let total = 0;
  for (const it of b.items) {
    const m = map.get(String(it.n));
    const q = Math.floor(Number(it.q));
    if (!m || !(q >= 1) || q > 99) continue;
    const p = price(m[1], m[2]);
    items.push({ n: m[0], q, p });
    total += p * q;
  }
  if (!items.length) return err('Some items are no longer on our list. Please refresh the page and try again.', 400);
  const order = {
    id: Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase(),
    at: new Date().toISOString(), name, phone, addr, items,
    total: Math.round(total * 100) / 100, status: 'new',
  };
  await redis.lpush('orders', order);
  await redis.ltrim('orders', 0, 999);
  const emailed = await sendOrderEmail(order);
  return Response.json({ id: order.id, total: order.total, emailed });
}

// Admin: list orders (newest first)
export async function GET(req) {
  const bad = await adminGate(req);
  if (bad) return bad;
  if (!redis) return err('Database is not connected.', 500);
  return Response.json(await redis.lrange('orders', 0, 299));
}

// Admin: mark an order done or new again
export async function PATCH(req) {
  const bad = await adminGate(req);
  if (bad) return bad;
  if (!redis) return err('Database is not connected.', 500);
  const { id, status } = await req.json();
  if (!['new', 'done'].includes(status)) return err('Invalid status.', 400);
  const all = await redis.lrange('orders', 0, 999);
  const i = all.findIndex((o) => o.id === id);
  if (i < 0) return err('Order not found.', 404);
  await redis.lset('orders', i, { ...all[i], status });
  return Response.json({ ok: true });
}
