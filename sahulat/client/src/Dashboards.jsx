import {useEffect, useState, useCallback} from 'react';
import {api, errMsg} from './api.js';
import {Stepper, CATS, AREAS} from './shared.jsx';

const useBookings = (sock, url = '/bookings') => {
  const [list, setList] = useState([]);
  const load = useCallback(() => api.get(url).then(r => setList(r.data)), [url]);
  useEffect(() => {
    load(); if (!sock) return;
    const up = b => setList(l => l.some(x => x._id === b._id) ? l.map(x => x._id === b._id ? {...x, ...b, customer: x.customer, provider: x.provider} : x) : [b, ...l]);
    sock.on('booking:update', up); sock.on('job:new', load);
    return () => { sock.off('booking:update', up); sock.off('job:new', load); };
  }, [sock, load]);
  return [list, load];
};

export function Customer({user, sock, refresh, setToast}) {
  const [list, load] = useBookings(sock);
  const [f, setF] = useState({category: CATS[0], area: AREAS[0], address: '', price: 1500});
  const [amt, setAmt] = useState(2000), [rc, setRc] = useState(null), [err, setErr] = useState('');
  const run = fn => async () => { setErr(''); try { await fn(); } catch (e) { setErr(errMsg(e)); } };
  const create = e => { e.preventDefault(); run(async () => { await api.post('/bookings', {...f, price: Number(f.price)}); load(); setToast('Booking requested'); })(); };
  const pay = b => run(async () => { // one key per click; a retry of the same request can never charge twice
    await api.post(`/bookings/${b._id}/pay`, {}, {headers: {'Idempotency-Key': `${b._id}-${crypto.randomUUID()}`}}); await refresh(); load(); setToast('Payment done'); })();
  return <><div className="row">
    <form className="card pop" onSubmit={create}><h3 style={{marginBottom: 12}}>Book a service</h3>
      <label>Service</label><select value={f.category} onChange={e => setF({...f, category: e.target.value})}>{CATS.map(c => <option key={c}>{c}</option>)}</select>
      <label>Area</label><select value={f.area} onChange={e => setF({...f, area: e.target.value})}>{AREAS.map(c => <option key={c}>{c}</option>)}</select>
      <label>Address</label><input value={f.address} onChange={e => setF({...f, address: e.target.value})} required/>
      <label>Price (Rs)</label><input type="number" min="1" value={f.price} onChange={e => setF({...f, price: e.target.value})}/>
      <button className="btn">Request booking</button></form>
    <div className="card pop"><h3 style={{marginBottom: 12}}>Sahulat Wallet</h3><p className="stat">Rs {user.wallet}</p>
      <input type="number" value={amt} onChange={e => setAmt(e.target.value)}/>
      <button className="btn" onClick={run(async () => { await api.post('/wallet/topup', {amount: amt}); await refresh(); })}>Add money (simulated)</button></div></div>
    {err && <p className="err">{err}</p>}
    <h3 style={{margin: '30px 0 14px'}}>My bookings</h3>
    <div className="row">{list.length === 0 && <p>No bookings yet. Request your first service above.</p>}
      {list.map(b => <div className="card pop" key={b._id}>
        <b>{b.tracking}</b> · {b.category}, {b.area}<br/><small>Rs {b.price}{b.paid && ' · Paid'}</small>
        {b.provider && <div><span className="verified">{b.provider.name}{b.provider.provider?.status === 'verified' && ' ✔ Verified'}</span></div>}
        <Stepper status={b.status}/>
        <div style={{display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap'}}>
          {['Requested', 'Accepted'].includes(b.status) && <button className="btn ghost sm" onClick={run(async () => { await api.patch(`/bookings/${b._id}/status`, {status: 'Cancelled'}); load(); })}>Cancel</button>}
          {!b.paid && b.status !== 'Cancelled' && <button className="btn sm" onClick={pay(b)}>Pay Rs {b.price}</button>}
          <button className="btn ghost sm" onClick={run(async () => setRc((await api.get(`/bookings/${b._id}/receipt`)).data))}>Receipt</button></div></div>)}</div>
    {rc && <div className="card pop" style={{marginTop: 20}}><h3>Receipt {rc.booking.tracking}</h3>
      <p>{rc.booking.category} · {rc.booking.area}<br/>Customer: {rc.booking.customer?.name} · Provider: {rc.booking.provider?.name || 'Not assigned'}<br/>
        Amount: Rs {rc.booking.price} · {rc.payment ? 'Paid on ' + new Date(rc.payment.createdAt).toLocaleString() : 'Unpaid'}</p>
      <table><tbody>{rc.booking.history.map((h, i) => <tr key={i}><td>{h.status}</td><td>{new Date(h.at).toLocaleString()}</td></tr>)}</tbody></table>
      <button className="btn ghost sm" style={{marginTop: 10}} onClick={() => setRc(null)}>Close</button></div>}
  </>;
}

export function Provider({user, sock, refresh, setToast}) {
  const [list, load] = useBookings(sock), [open, setOpen] = useState([]), [err, setErr] = useState('');
  const [f, setF] = useState({category: CATS[0], area: AREAS[0]}), [files, setFiles] = useState([]);
  const st = user.provider?.status;
  const loadOpen = useCallback(() => api.get('/bookings/open').then(r => setOpen(r.data)), []);
  useEffect(() => { if (st === 'verified') loadOpen(); if (!sock) return; sock.on('job:new', loadOpen); sock.on('notification', refresh); return () => { sock.off('job:new', loadOpen); sock.off('notification', refresh); }; }, [sock, st]);
  const act = (id, status) => async () => { setErr(''); try { await api.patch(`/bookings/${id}/status`, {status}); load(); loadOpen(); } catch (e) { setErr(errMsg(e)); } };
  const apply = async e => { e.preventDefault(); setErr(''); const d = new FormData(); d.append('category', f.category); d.append('area', f.area); [...files].forEach(x => d.append('docs', x));
    try { await api.post('/providers/apply', d); await refresh(); setToast('Application sent'); } catch (x) { setErr(errMsg(x)); } };
  const NEXT = {Accepted: 'On the way', 'On the way': 'In Progress', 'In Progress': 'Completed'};
  if (st !== 'verified') return <form className="card pop" style={{maxWidth: 480}} onSubmit={apply}>
    <h3 style={{marginBottom: 12}}>Provider verification</h3>
    {st === 'pending' && <p className="tag">Under review by admin. You can re-submit documents below.</p>}
    {st === 'rejected' && <p className="tag bad">Rejected. Upload clearer documents and apply again.</p>}
    <label>Service</label><select value={f.category} onChange={e => setF({...f, category: e.target.value})}>{CATS.map(c => <option key={c}>{c}</option>)}</select>
    <label>Area</label><select value={f.area} onChange={e => setF({...f, area: e.target.value})}>{AREAS.map(c => <option key={c}>{c}</option>)}</select>
    <label>CNIC / certificate (pdf, png, jpg)</label><input type="file" multiple accept=".pdf,.png,.jpg,.jpeg" onChange={e => setFiles(e.target.files)} required/>
    {err && <p className="err">{err}</p>}<button className="btn">Submit for verification</button></form>;
  return <>{err && <p className="err">{err}</p>}
    <h3 style={{marginBottom: 14}}>New jobs for {user.provider.category} <span className="tag ok">✔ Verified</span></h3>
    <div className="row">{open.length === 0 && <p>No open jobs right now. New ones appear here instantly.</p>}
      {open.map(b => <div className="card pop" key={b._id}><b>{b.tracking}</b><br/>{b.area}, {b.address}<br/><small>Rs {b.price}</small><br/>
        <button className="btn sm" style={{marginTop: 8}} onClick={act(b._id, 'Accepted')}>Accept job</button></div>)}</div>
    <h3 style={{margin: '30px 0 14px'}}>My jobs · Wallet Rs {user.wallet}</h3>
    <div className="row">{list.map(b => <div className="card pop" key={b._id}><b>{b.tracking}</b> · {b.area}<br/><small>{b.address} · Rs {b.price}{b.paid && ' · Paid'}</small>
      <Stepper status={b.status}/>{NEXT[b.status] && <button className="btn sm" style={{marginTop: 8}} onClick={act(b._id, NEXT[b.status])}>Mark: {NEXT[b.status]}</button>}</div>)}</div></>;
}

export function Admin({sock}) {
  const [msgs, setMsgs] = useState([]); useEffect(() => { api.get('/admin/messages').then(r => setMsgs(r.data)); }, []);
  const [stats, setStats] = useState(null), [provs, setProvs] = useState([]), [rows, setRows] = useState([]), [q, setQ] = useState(''), [status, setStatus] = useState('');
  const loadAll = useCallback(() => { api.get('/admin/stats').then(r => setStats(r.data)); api.get('/admin/providers').then(r => setProvs(r.data)); }, []);
  const loadRows = useCallback(() => api.get('/admin/bookings', {params: {q, status}}).then(r => setRows(r.data)), [q, status]);
  useEffect(() => { loadAll(); }, []); useEffect(() => { loadRows(); }, [q, status]);
  useEffect(() => { if (!sock) return; const f = () => { loadAll(); loadRows(); }; sock.on('notification', f); return () => sock.off('notification', f); }, [sock, loadRows]);
  const verify = (id, s) => async () => { await api.patch(`/admin/providers/${id}`, {status: s}); loadAll(); };
  const Bars = ({title, data}) => <div className="card"><h3 style={{marginBottom: 10}}>{title}</h3>{data.length === 0 && <small>No data yet</small>}
    {data.map(d => <div key={d._id} style={{marginBottom: 6}}><small>{d._id} · {d.count}</small>
      <div style={{height: 8, borderRadius: 8, background: 'var(--mocha)', width: Math.max(8, d.count / data[0].count * 100) + '%', transition: 'width .8s'}}/></div>)}</div>;
  return <>{stats && <><div className="card pop" style={{marginBottom: 18}}><small>Revenue (simulated)</small><p className="stat" style={{margin: 0}}>Rs {stats.revenue}</p></div>
    <div className="row"><Bars title="By status" data={stats.status}/><Bars title="By category" data={stats.category}/><Bars title="By area" data={stats.area}/></div></>}
    <h3 style={{margin: '30px 0 14px'}}>Provider applications</h3>
    <div className="card"><table><tbody>{provs.map(p => <tr key={p._id}><td>{p.name}<br/><small>{p.email}</small></td><td>{p.provider.category} · {p.provider.area}</td>
      <td><span className={'tag ' + (p.provider.status === 'verified' ? 'ok' : p.provider.status === 'rejected' ? 'bad' : '')}>{p.provider.status}</span><br/><small>{p.provider.docs.length} document(s)</small></td>
      <td><button className="btn sm" onClick={verify(p._id, 'verified')}>Verify</button> <button className="btn ghost sm" onClick={verify(p._id, 'rejected')}>Reject</button></td></tr>)}</tbody></table>
      {provs.length === 0 && <p>No applications yet.</p>}</div>
    <h3 style={{margin: '30px 0 14px'}}>All bookings</h3>
    <div style={{display: 'flex', gap: 10}}><input placeholder="Search tracking no. or area" value={q} onChange={e => setQ(e.target.value)}/>
      <select style={{maxWidth: 200}} value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed', 'Cancelled'].map(s => <option key={s}>{s}</option>)}</select></div>
    <div className="card" style={{overflowX: 'auto'}}><table><thead><tr><th>Tracking</th><th>Service</th><th>Area</th><th>Status</th><th>Rs</th></tr></thead>
      <tbody>{rows.map(b => <tr key={b._id}><td>{b.tracking}</td><td>{b.category}</td><td>{b.area}</td><td>{b.status}</td><td>{b.price}</td></tr>)}</tbody></table></div>
    <h3 style={{margin: '30px 0 14px'}}>Contact messages</h3><div className="card">{msgs.length === 0 && <p>No messages yet.</p>}{msgs.map(m => <p key={m._id}><b>{m.name}</b> ({m.email}): {m.message}</p>)}</div></>;
}
