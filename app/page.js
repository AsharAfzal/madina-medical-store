'use client';
import { useEffect, useMemo, useState } from 'react';
import seed from '../data/medicines.json';
import { price, money } from '../lib/price';

// Rows are [name, TP, hasTax]. Customers get the latest list saved by the admin (falls back to data/medicines.json).
const WA = '923498005978';
const MAIL = 'Asharafzal54@gmail.com';
const PAGE = 60;
const build = (raw) => raw.map(([n, tp, tax]) => ({ n, p: price(tp, tax) }));

export default function Home() {
  const [q, setQ] = useState('');
  const [products, setProducts] = useState(() => build(seed));
  const [shown, setShown] = useState(PAGE);
  const [cart, setCart] = useState({});
  const [open, setOpen] = useState(false);
  const [c, setC] = useState({ name: '', phone: '', addr: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [rx, setRx] = useState({ name: '', phone: '', how: 'Pick up in store', notes: '' });
  const [rxMsg, setRxMsg] = useState('');

  useEffect(() => {
    fetch('/api/medicines').then((r) => r.json()).then((d) => { if (Array.isArray(d) && d.length) setProducts(build(d)); }).catch(() => {});
  }, []);
  const byName = useMemo(() => new Map(products.map((p) => [p.n, p])), [products]);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? products.filter((p) => p.n.toLowerCase().includes(s)) : products;
  }, [q, products]);
  const ids = Object.keys(cart).filter((n) => byName.has(n));
  const count = ids.reduce((a, n) => a + cart[n], 0);
  const total = ids.reduce((a, n) => a + byName.get(n).p * cart[n], 0);

  const add = (id) => { setCart((x) => ({ ...x, [id]: (x[id] || 0) + 1 })); setMsg(''); };
  const dec = (id) => setCart((x) => { const y = { ...x }; y[id] -= 1; if (y[id] <= 0) delete y[id]; return y; });

  const lines = ['New order - Madina Medical Store'];
  ids.forEach((n) => lines.push(`${cart[n]} x ${n} = ${money(byName.get(n).p * cart[n])}`));
  lines.push(`Total: ${money(total)}`, `Name: ${c.name}`, `Phone: ${c.phone}`, `Address: ${c.addr}`, 'Payment: Cash on delivery');
  const body = encodeURIComponent(lines.join('\n'));
  const waHref = `https://wa.me/${WA}?text=${body}`;

  const valid = () => {
    if (!ids.length) { setMsg('Add at least one item before sending your order.'); return false; }
    if (!c.name.trim() || !c.phone.trim() || !c.addr.trim()) { setMsg('Enter your name, phone number and address first.'); return false; }
    return true;
  };
  const guard = (e) => { if (!valid()) e.preventDefault(); else setMsg('Your order message is ready. Press Send in WhatsApp to finish.'); };
  const placeOrder = async () => {
    if (!valid()) return;
    setBusy(true); setMsg('');
    try {
      const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...c, items: ids.map((n) => ({ n, q: cart[n] })) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Could not send your order.');
      setDone({ id: j.id, total: j.total, phone: c.phone });
      setCart({});
    } catch (e) {
      setMsg(e.message + ' You can also send it on WhatsApp.');
    }
    setBusy(false);
  };

  const sendRx = (e) => {
    e.preventDefault();
    const t = ['Prescription request - Madina Medical Store', `Name: ${rx.name}`, `Phone: ${rx.phone}`, `Receive: ${rx.how}`, rx.notes && `Notes: ${rx.notes}`].filter(Boolean).join('\n');
    window.open(`https://wa.me/${WA}?text=${encodeURIComponent(t)}`, '_blank', 'noopener');
    setRxMsg('WhatsApp opened. Attach a photo of your prescription in the chat and press Send.');
  };

  return (
    <>
      <div className="note" role="note">Note: Rates may change according to the new rate list.</div>
      <header>
        <div className="wrap">
          <a className="logo" href="#top"><i></i>Madina Medical Store</a>
          <nav><a href="#shop">Shop</a><a href="#prescription">Prescriptions</a><a href="#visit">Visit us</a></nav>
          <button className="btn" id="cartBtn" aria-label="Open cart" onClick={() => setOpen(true)}>Cart ({count})</button>
        </div>
      </header>

      <main id="top">
        <div className="hero"><div className="wrap">
          <div>
            <h1>Your medicines, ready when you are.</h1>
            <p>Prescription refills, everyday health products and advice from the pharmacist. Pick up in store or get it delivered, with cash on delivery.</p>
            <div className="row">
              <a className="btn" href="#prescription" style={{ textDecoration: 'none' }}>Send a prescription</a>
              <a className="btn alt" href="#shop" style={{ textDecoration: 'none' }}>Browse medicines</a>
            </div>
          </div>
          <div className="label">
            <h3>At the counter</h3>
            <ul>
              <li><span>Open every day</span><span>10 am to 3 am</span></li>
              <li><span>Prescription refills</span><span>Send on WhatsApp</span></li>
              <li><span>Home delivery</span><span>Cash on delivery</span></li>
              <li><span>Pharmacist advice</span><span>Ask in store</span></li>
            </ul>
          </div>
        </div></div>

        <section id="shop"><div className="wrap">
          <div className="head">
            <h2>Our medicines</h2>
            <div className="tools">
              <input type="search" placeholder="Search medicine name" aria-label="Search medicine name" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} />
            </div>
          </div>
          <div className="list">
            {list.length ? list.slice(0, shown).map((p) => (
              <div className="item" key={p.n}>
                <div><b>{p.n}</b><br /><span className="price">{money(p.p)}</span></div>
                <button className="btn" onClick={() => add(p.n)}>Add</button>
              </div>
            )) : <p className="empty">No medicine matches your search. Try a different spelling.</p>}
          </div>
          {list.length > shown && (
            <div style={{ textAlign: 'center', marginTop: 16 }}>
              <button className="btn alt" onClick={() => setShown((s) => s + PAGE)}>Show more ({list.length - shown} left)</button>
            </div>
          )}
        </div></section>

        <section id="prescription"><div className="wrap"><div className="rx">
          <div>
            <h2>Refill a prescription</h2>
            <p>Fill in your details and tap the button. WhatsApp opens with your request. Attach a photo of the prescription in the chat and send it. The pharmacist will check it before anything is dispensed.</p>
          </div>
          <form onSubmit={sendRx}>
            <label>Full name<input required autoComplete="name" value={rx.name} onChange={(e) => setRx({ ...rx, name: e.target.value })} /></label>
            <label>Phone number<input type="tel" required autoComplete="tel" value={rx.phone} onChange={(e) => setRx({ ...rx, phone: e.target.value })} /></label>
            <label>Notes (optional)<textarea rows={2} value={rx.notes} onChange={(e) => setRx({ ...rx, notes: e.target.value })} /></label>
            <label>How do you want to receive it?
              <select value={rx.how} onChange={(e) => setRx({ ...rx, how: e.target.value })}>
                <option>Pick up in store</option><option>Home delivery</option>
              </select>
            </label>
            <button className="btn" type="submit">Send on WhatsApp</button>
            {rxMsg && <div className="ok">{rxMsg}</div>}
          </form>
        </div></div></section>

        <section id="visit"><div className="wrap">
          <div className="head"><h2>Visit us</h2></div>
          <div className="info">
            <div><h3>Opening hours</h3><p>Mon to Sun: 10 am to 3 am</p></div>
            <div><h3>Address</h3><p>PL-5/19, Sec 7E, Orangi Town<br />Karachi 7E, Karachi, 75800, Pakistan</p></div>
            <div><h3>Contact</h3><p>Phone: <a href="tel:03498005978">03498005978</a><br /><a href={`mailto:${MAIL}`}>{MAIL}</a></p></div>
          </div>
        </div></section>
      </main>

      <footer><div className="wrap">© 2026 Madina Medical Store. Product information is general and does not replace advice from a doctor or pharmacist.</div></footer>

      <aside id="drawer" className={open ? 'open' : ''} aria-label="Cart">
        <h2>Your cart</h2>
        {done ? (
          <div>
            <div className="ok">Order #{done.id} received. Total {money(done.total)}, cash on delivery. We will call you on {done.phone} to confirm.</div>
            <button className="btn" style={{ marginTop: 12 }} onClick={() => { setDone(null); setOpen(false); }}>Close</button>
          </div>
        ) : (
          <>
            <div id="items">
              {ids.length ? ids.map((n) => (
                <div className="line" key={n}>
                  <div><strong>{n}</strong><br /><span style={{ color: 'var(--muted)' }}>{money(byName.get(n).p)}</span></div>
                  <div className="qty">
                    <button aria-label="Remove one" onClick={() => dec(n)}>-</button>{cart[n]}
                    <button aria-label="Add one" onClick={() => add(n)}>+</button>
                  </div>
                </div>
              )) : <p style={{ color: 'var(--muted)' }}>Your cart is empty. Add a medicine from the list.</p>}
            </div>
            <div className="total"><span>Total</span><span>{money(total)}</span></div>
            <form onSubmit={(e) => e.preventDefault()} style={{ gap: 8, marginBottom: 10 }}>
              <input placeholder="Your name" autoComplete="name" aria-label="Your name" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
              <input type="tel" placeholder="Your phone number" autoComplete="tel" aria-label="Your phone number" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} />
              <input placeholder="Delivery address (house, street, area)" autoComplete="street-address" aria-label="Delivery address" value={c.addr} onChange={(e) => setC({ ...c, addr: e.target.value })} />
              <p style={{ margin: 0, fontWeight: 600 }}>Payment: Cash on delivery only</p>
            </form>
            <div className="row">
              <button className="btn" style={{ flex: 1, justifyContent: 'center' }} disabled={busy} onClick={placeOrder}>{busy ? 'Sending...' : 'Place order'}</button>
              <a className="btn alt" href={waHref} target="_blank" rel="noopener noreferrer" onClick={guard}>WhatsApp</a>
            </div>
            <button className="btn alt" style={{ marginTop: 8 }} onClick={() => setOpen(false)}>Close</button>
            {msg && <p style={{ color: 'var(--brand)', fontWeight: 600, margin: '10px 0 0' }}>{msg}</p>}
          </>
        )}
      </aside>
    </>
  );
}
