import {useEffect, useRef, useState} from 'react';
import {api, connect, errMsg} from './api.js';
import {Customer, Provider, Admin} from './Dashboards.jsx';
import {Stepper, FLOW, AREAS, SERVICES, DOCTORS, T} from './shared.jsx';

function Splash({done}) {
  const [open, setOpen] = useState(false);
  useEffect(() => { const a = setTimeout(() => setOpen(true), 2500), b = setTimeout(done, 3600); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  return <div className={'splash ' + (open ? 'open' : '')}><div className="panel l"/><div className="panel r"/>
    <div className="mark"><h1>{'Sahulat'.split('').map((c, i) => <span key={i} style={{animationDelay: i * .12 + 's'}}>{c}</span>)}</h1>
      <em className="urdu">سہولت</em><i/></div></div>;
}

function Reveal({children, className = ''}) {
  const ref = useRef(), [on, setOn] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => e.isIntersecting && (setOn(true), o.disconnect()), {threshold: .15}); o.observe(ref.current); return () => o.disconnect(); }, []);
  return <div ref={ref} className={'reveal ' + (on ? 'in ' : '') + className}>{children}</div>;
}

function Modal({onClose, children}) {
  return <div className="overlay" onClick={onClose}><div className="card modal pop" onClick={e => e.stopPropagation()}>
    <button className="x" aria-label="Close" onClick={onClose}>×</button>{children}</div></div>;
}

function Auth({onLogin}) {
  const [mode, setMode] = useState('login'), [err, setErr] = useState('');
  const [f, setF] = useState({name: '', email: '', password: '', role: 'customer', inviteCode: ''});
  const set = k => e => setF({...f, [k]: e.target.value});
  const submit = async e => { e.preventDefault(); setErr('');
    try { const {data} = await api.post('/auth/' + mode, f); localStorage.setItem('sh_token', data.token); onLogin(data.user); } catch (x) { setErr(errMsg(x)); } };
  return <form onSubmit={submit}><h3 style={{marginBottom: 14}}>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h3>
    {mode === 'register' && <><label>Full name</label><input value={f.name} onChange={set('name')} required/></>}
    <label>Email</label><input type="email" value={f.email} onChange={set('email')} required/>
    <label>Password</label><input type="password" value={f.password} onChange={set('password')} required/>
    {mode === 'register' && <><label>I am a</label><select value={f.role} onChange={set('role')}><option value="customer">Customer</option><option value="provider">Service provider</option><option value="admin">Admin (invite code)</option></select>
      {f.role === 'admin' && <><label>Invite code</label><input value={f.inviteCode} onChange={set('inviteCode')}/></>}</>}
    {err && <p className="err">{err}</p>}<button className="btn" style={{width: '100%'}}>{mode === 'login' ? 'Log in' : 'Sign up'}</button>
    <p style={{textAlign: 'center'}}><a href="#" onClick={e => { e.preventDefault(); setMode(mode === 'login' ? 'register' : 'login'); }}>{mode === 'login' ? 'New here? Create an account' : 'Have an account? Log in'}</a></p></form>;
}

function BookModal({svc, doctor, slot, area0, user, refresh, setToast, onClose}) {
  const [area, setArea] = useState(area0 || AREAS[0]), [address, setAddress] = useState(''), [date, setDate] = useState(''), [time, setTime] = useState(slot || '10:00');
  const [payNow, setPayNow] = useState(true), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const price = doctor ? doctor.fee : svc.price;
  const topup = async () => { await api.post('/wallet/topup', {amount: 5000}); await refresh(); };
  const submit = async e => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const full = `${doctor ? doctor.name + ' · ' : ''}${address} · ${date} ${time}`;
      const {data: b} = await api.post('/bookings', {category: svc.name, area, address: full, price});
      let msg = `Booked ${b.tracking}`;
      if (payNow) { try { await api.post(`/bookings/${b._id}/pay`, {}, {headers: {'Idempotency-Key': `${b._id}-${crypto.randomUUID()}`}}); msg += ' and paid'; await refresh(); } catch (x) { msg += `. Payment pending: ${errMsg(x)}`; } }
      setToast(msg); onClose();
    } catch (x) { setErr(errMsg(x)); } setBusy(false);
  };
  if (user.role !== 'customer') return <Modal onClose={onClose}><h3>Customers only</h3><p>Log in with a customer account to book services.</p></Modal>;
  return <Modal onClose={onClose}><form onSubmit={submit}>
    <h3 style={{marginBottom: 4}}>{svc.icon} {svc.name}</h3><p style={{marginTop: 0}}>{doctor ? `${doctor.name}, ${doctor.spec}` : svc.d}</p>
    <label>Area</label><select value={area} onChange={e => setArea(e.target.value)}>{AREAS.map(a => <option key={a}>{a}</option>)}</select>
    <label>Full address</label><input value={address} onChange={e => setAddress(e.target.value)} placeholder="House / flat, street" required/>
    <div style={{display: 'flex', gap: 10}}><div style={{flex: 1}}><label>Date</label><input type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={e => setDate(e.target.value)} required/></div>
      <div style={{flex: 1}}><label>Time</label>{doctor ? <select value={time} onChange={e => setTime(e.target.value)}>{doctor.slots.map(s => <option key={s}>{s}</option>)}</select> : <input type="time" value={time} onChange={e => setTime(e.target.value)} required/>}</div></div>
    <div className="pay"><span>Total</span><b>Rs {price}</b></div>
    <label style={{display: 'flex', gap: 8, alignItems: 'center'}}><input type="checkbox" style={{width: 'auto', margin: 0}} checked={payNow} onChange={e => setPayNow(e.target.checked)}/>Pay now from wallet (Rs {user.wallet})</label>
    {payNow && user.wallet < price && <p><small>Balance is low. </small><a href="#" onClick={e => { e.preventDefault(); topup(); }}>Add Rs 5000 (simulated)</a></p>}
    {err && <p className="err">{err}</p>}<button className="btn" style={{width: '100%'}} disabled={busy}>{busy ? 'Booking...' : 'Confirm booking'}</button></form></Modal>;
}

export default function App() {
  const [splash, setSplash] = useState(true), [lang, setLang] = useState('en'), [user, setUser] = useState(null), [sock, setSock] = useState(null);
  const [notes, setNotes] = useState([]), [toast, setToast] = useState(''), [bell, setBell] = useState(false), [view, setView] = useState('site');
  const [authOpen, setAuthOpen] = useState(false), [book, setBook] = useState(null), [pick, setPick] = useState({s: 'Plumbing', a: AREAS[0]});
  const [cf, setCf] = useState({name: '', email: '', message: ''}), [k, setK] = useState(1);
  const t = T[lang];
  const show = m => { setToast(m); setTimeout(() => setToast(''), 4000); };
  const refresh = () => api.get('/auth/me').then(r => setUser(r.data));
  useEffect(() => { document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr'; }, [lang]);
  useEffect(() => { const i = setInterval(() => setK(x => (x + 1) % 5), 1600); return () => clearInterval(i); }, []);
  useEffect(() => { if (localStorage.sh_token) api.get('/auth/me').then(r => setUser(r.data)).catch(() => localStorage.removeItem('sh_token')); }, []);
  useEffect(() => {
    if (!user) return; const s = connect(localStorage.sh_token); setSock(s);
    api.get('/notifications').then(r => setNotes(r.data));
    s.on('notification', n => { setNotes(x => [n, ...x]); show(n.text); });
    return () => s.disconnect();
  }, [user?._id]);
  const unread = notes.filter(n => !n.read).length;
  const logout = () => { localStorage.removeItem('sh_token'); setUser(null); setNotes([]); setBell(false); setView('site'); };
  const start = (svc, doctor, slot, area) => { const b = {svc, doctor, slot, area}; user ? setBook(b) : (setBook(b), setAuthOpen(true)); };
  const sendContact = async e => { e.preventDefault(); try { await api.post('/contact', cf); show('Message sent. We will reply by email.'); setCf({name: '', email: '', message: ''}); } catch (x) { show(errMsg(x)); } };
  const go = id => { setView('site'); setTimeout(() => document.getElementById(id)?.scrollIntoView({behavior: 'smooth'}), 50); };
  const groups = [['home', t.home], ['health', t.hlt], ['learn', t.learn]];
  const props = {user, sock, refresh, setToast: show};

  return <>
    {splash && <Splash done={() => setSplash(false)}/>}
    <nav className="topbar"><div className="wrap nav">
      <a className="brand" href="#" onClick={e => { e.preventDefault(); setView('site'); window.scrollTo(0, 0); }}>Sahulat<small className="urdu">سہولت</small></a>
      <div className="links">{[['services', t.services], ['health', t.health], ['how', t.how], ['contact', t.contact]].map(([id, l]) => <a key={id} href={'#' + id} onClick={e => { e.preventDefault(); go(id); }}>{l}</a>)}</div>
      <div className="acts"><button className="btn ghost sm" onClick={() => setLang(lang === 'en' ? 'ur' : 'en')}>{lang === 'en' ? 'اردو' : 'EN'}</button>
        {user ? <>{user.role === 'customer' && <span className="tag ok">Rs {user.wallet}</span>}
          <button className="btn ghost sm bell" onClick={() => setBell(!bell)}>Alerts{unread > 0 && <span className="badge">{unread}</span>}</button>
          <button className="btn sm" onClick={() => setView('dash')}>{t.dash}</button><button className="btn ghost sm" onClick={logout}>{t.logout}</button></>
          : <button className="btn sm" onClick={() => setAuthOpen(true)}>{t.login} / {t.signup}</button>}</div>
      {bell && <div className="card drop pop"><button className="btn sm" onClick={async () => { await api.patch('/notifications/read-all'); setNotes(notes.map(n => ({...n, read: true}))); }}>Mark all as read</button>
        {notes.length === 0 && <p>No alerts yet.</p>}{notes.map(n => <p key={n._id} style={{fontWeight: n.read ? 400 : 700}}>{n.text}</p>)}</div>}
    </div></nav>

    {view === 'dash' && user ? <div className="wrap" style={{padding: '30px 20px 80px'}}>
      <h2 style={{marginBottom: 20}}>{user.name}</h2>
      {user.role === 'customer' && <Customer {...props}/>}{user.role === 'provider' && <Provider {...props}/>}{user.role === 'admin' && <Admin {...props}/>}</div> : <>
      <header className="hero"><div className="wrap grid2"><div>
        <h2>{t.heroH}</h2><p>{t.heroP}</p>
        <div className="finder"><div><label>{t.pickS}</label><select value={pick.s} onChange={e => setPick({...pick, s: e.target.value})}>{SERVICES.map(s => <option key={s.name} value={s.name}>{lang === 'ur' ? s.ur : s.name}</option>)}</select></div>
          <div><label>{t.pickA}</label><select value={pick.a} onChange={e => setPick({...pick, a: e.target.value})}>{AREAS.map(a => <option key={a}>{a}</option>)}</select></div>
          <button className="btn gold" onClick={() => start(SERVICES.find(s => s.name === pick.s), null, null, pick.a)}>{t.book}</button></div>
      </div>
        <div className="stack"><div className="tracker"><small>Live booking</small><br/><b>SH-2026-0001</b><Stepper status={FLOW[k]}/><small>✔ Verified provider · Gulshan</small></div>
          <div className="mini m1">🩺 Dr. Ayesha · 10:00 confirmed</div><div className="mini m2">Paid from wallet · Rs 1,500</div></div></div></header>

      <section id="services" className="sec wrap"><Reveal><h2>{t.servicesH}</h2></Reveal>
        {groups.map(([g, title]) => <div key={g}><h3 className="gt">{title}</h3><div className="svcgrid">
          {SERVICES.filter(s => s.group === g).map(s => <Reveal key={s.name}><button className="svc" onClick={() => start(s)}>
            <span className="icon">{s.icon}</span><b>{lang === 'ur' ? s.ur : s.name}</b><small>{s.d}</small><span className="from">{t.from} {s.price}</span></button></Reveal>)}</div></div>)}</section>

      <section id="health" className="sec band"><div className="wrap"><Reveal><h2>{t.healthH}</h2><p>{t.healthP}</p></Reveal>
        <div className="svcgrid">{DOCTORS.map(d => <Reveal key={d.name}><div className="doc"><div className="avatar">{d.name.split(' ')[1][0]}</div>
          <b>{d.name}</b><span className="verified">✔ Verified</span><small>{d.spec} · {d.area}</small><small>Fee Rs {d.fee}</small>
          <div className="slots">{d.slots.map(s => <button key={s} className="chipb" onClick={() => start(SERVICES.find(x => x.name === 'Doctor visit'), d, s, d.area)}>{s}</button>)}</div>
          <button className="btn sm" onClick={() => start(SERVICES.find(x => x.name === 'Doctor visit'), d, d.slots[0], d.area)}>{t.bookVisit}</button></div></Reveal>)}</div></div></section>

      <section id="how" className="sec wrap"><Reveal><h2>{t.howH}</h2></Reveal>
        <div className="how">{[['Choose', 'Pick a service or doctor and a time that suits you.'], ['Verified match', 'A verified provider in your area accepts the job.'], ['Track live', 'See Accepted, On the way and In Progress as they happen.'], ['Pay and review', 'Pay from your wallet and keep the receipt for every booking.']].map(([h, p], i) =>
          <Reveal key={h}><div className="card"><span className="num">{i + 1}</span><h3>{h}</h3><p>{p}</p></div></Reveal>)}</div></section>

      <section id="contact" className="sec band dark"><div className="wrap cgrid"><Reveal><h2>{t.contactH}</h2>
        <p>Questions about a booking, a provider or a payment? Write to us and we reply within one working day.</p>
        <p>📞 +92 21 3500 0000<br/>✉️ help@sahulat.pk<br/>📍 Shahrah-e-Faisal, Karachi</p></Reveal>
        <form className="card" onSubmit={sendContact}><label>Name</label><input value={cf.name} onChange={e => setCf({...cf, name: e.target.value})} required/>
          <label>Email</label><input type="email" value={cf.email} onChange={e => setCf({...cf, email: e.target.value})} required/>
          <label>Message</label><textarea rows="4" value={cf.message} onChange={e => setCf({...cf, message: e.target.value})} required/>
          <button className="btn">{t.send}</button></form></div></section>
      <footer className="foot"><div className="wrap">© 2026 Sahulat · FemHack 2026 · Simulated payments only</div></footer></>}

    {authOpen && <Modal onClose={() => setAuthOpen(false)}><Auth onLogin={u => { setUser(u); setAuthOpen(false); }}/></Modal>}
    {book && user && !authOpen && <BookModal {...book} area0={book.area} user={user} refresh={refresh} setToast={show} onClose={() => setBook(null)}/>}
    {toast && <div className="toast">{toast}</div>}
  </>;
}
