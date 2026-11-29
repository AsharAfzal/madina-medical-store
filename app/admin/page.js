'use client';
import { useCallback, useEffect, useState } from 'react';
import { price, money } from '../../lib/price';

// Reads the rate list file: the software's .html offer list, or a .csv with rows: name,tp,tax
function parseList(text, fileName) {
  const out = [];
  if (/\.html?$/i.test(fileName)) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    doc.querySelectorAll('tr.item-row').forEach((tr) => {
      const n = (tr.querySelector('.cell-name')?.textContent || '').replace(/\s+/g, ' ').trim();
      out.push([n, parseFloat(tr.dataset.tp), parseFloat(tr.dataset.tax) > 0 ? 1 : 0]);
    });
  } else {
    text.split(/\r?\n/).forEach((line) => {
      const p = line.split(',').map((x) => x.trim().replace(/^"|"$/g, ''));
      if (p.length >= 2) out.push([p[0], parseFloat(p[1]), parseFloat(p[2]) > 0 ? 1 : 0]);
    });
  }
  return out.filter((r) => r[0] && r[1] > 0);
}

export default function Admin() {
  const [pw, setPw] = useState('');
  const [authed, setAuthed] = useState(false);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [rows, setRows] = useState(null);
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const api = useCallback(async (url, opts = {}, p = pw) => {
    const r = await fetch(url, { ...opts, headers: { 'Content-Type': 'application/json', 'x-admin-password': p } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Request failed');
    return j;
  }, [pw]);

  const load = useCallback(() => api('/api/orders').then(setOrders), [api]);

  useEffect(() => {
    const s = sessionStorage.getItem('adm');
    if (s) api('/api/orders', {}, s).then((o) => { setPw(s); setOrders(o); setAuthed(true); }).catch(() => {});
    // eslint-disable-next-line
  }, []);
  useEffect(() => {
    if (!authed || tab !== 'orders') return;
    const t = setInterval(() => load().catch(() => {}), 30000);
    return () => clearInterval(t);
  }, [authed, tab, load]);

  const login = async (e) => {
    e.preventDefault(); setErr('');
    try { setOrders(await api('/api/orders')); sessionStorage.setItem('adm', pw); setAuthed(true); }
    catch (x) { setErr(x.message); }
  };
  const setStatus = async (id, status) => {
    try { await api('/api/orders', { method: 'PATCH', body: JSON.stringify({ id, status }) }); setOrders((o) => o.map((x) => (x.id === id ? { ...x, status } : x))); }
    catch (x) { setErr(x.message); }
  };
  const onFile = async (e) => {
    const f = e.target.files[0]; setInfo(''); setRows(null);
    if (!f) return;
    const list = parseList(await f.text(), f.name);
    setRows(list);
    if (!list.length) setInfo('No medicines found in this file. Upload the offer list .html or a .csv with name,tp,tax.');
  };
  const publish = async () => {
    setBusy(true); setInfo('');
    try { const j = await api('/api/medicines', { method: 'POST', body: JSON.stringify(rows) }); setInfo(`Saved ${j.count} medicines. Customers see the new prices within a minute.`); setRows(null); }
    catch (x) { setInfo(x.message); }
    setBusy(false);
  };

  if (!authed) {
    return (
      <div className="wrap adm">
        <h1>Madina Medical Store admin</h1>
        <form onSubmit={login}>
          <label>Password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>
          <button className="btn" type="submit">Log in</button>
          {err && <p className="err">{err}</p>}
        </form>
      </div>
    );
  }

  const open = orders.filter((o) => o.status !== 'done').length;
  return (
    <div className="wrap adm">
      <h1>Admin</h1>
      <div className="tabs">
        <button className={'btn' + (tab === 'orders' ? '' : ' alt')} onClick={() => setTab('orders')}>Orders ({open} new)</button>
        <button className={'btn' + (tab === 'rates' ? '' : ' alt')} onClick={() => setTab('rates')}>Upload rate list</button>
        <button className="btn alt" onClick={() => { sessionStorage.removeItem('adm'); setAuthed(false); setPw(''); }}>Log out</button>
      </div>
      {err && <p className="err">{err}</p>}

      {tab === 'orders' && (
        <>
          <button className="btn alt" style={{ marginBottom: 12 }} onClick={() => load().catch((x) => setErr(x.message))}>Refresh</button>
          {!orders.length && <p>No orders yet.</p>}
          {orders.map((o) => (
            <div className={'ord' + (o.status === 'done' ? ' done' : '')} key={o.id}>
              <div className="top"><strong>#{o.id}</strong><span>{new Date(o.at).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' })}</span></div>
              <span className="badge">{o.status === 'done' ? 'Delivered' : 'New'} - {money(o.total)} cash on delivery</span>
              <ul>{o.items.map((i) => <li key={i.n}>{i.q} x {i.n}</li>)}</ul>
              <div>{o.name} - <a href={`tel:${o.phone}`}>{o.phone}</a></div>
              <div>{o.addr}</div>
              <div><button className="btn alt" onClick={() => setStatus(o.id, o.status === 'done' ? 'new' : 'done')}>{o.status === 'done' ? 'Mark as new' : 'Mark delivered'}</button></div>
            </div>
          ))}
        </>
      )}

      {tab === 'rates' && (
        <div style={{ display: 'grid', gap: 12, maxWidth: 560 }}>
          <p>Upload the new offer list (.html) from your software, or a .csv with columns name,tp,tax. Prices are set to T.P + 15%, or T.P + 10% for tax items. The new list replaces the old one completely.</p>
          <input type="file" accept=".html,.htm,.csv" onChange={onFile} />
          {rows && rows.length > 0 && (
            <>
              <p><strong>{rows.length} medicines found.</strong>{rows.length < 100 ? ' This is much shorter than the current list, so check the file before saving.' : ''}</p>
              <div className="list">{rows.slice(0, 6).map((r) => <div className="item" key={r[0]}><div><b>{r[0]}</b><br /><span className="price">{money(price(r[1], r[2]))}</span></div></div>)}</div>
              <button className="btn" disabled={busy} onClick={publish}>{busy ? 'Saving...' : 'Save new prices'}</button>
            </>
          )}
          {info && <p className="err">{info}</p>}
        </div>
      )}
    </div>
  );
}
