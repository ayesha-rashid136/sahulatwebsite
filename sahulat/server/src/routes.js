const r = require('express').Router();
const bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken'), multer = require('multer'), path = require('path');
const { Contact, User, Booking, Notification, Payment, Counter } = require('./models');
const { auth, role } = require('./middleware');
const upload = multer({ dest: 'uploads/', limits: { fileSize: 5e6 }, fileFilter: (q, f, cb) => cb(null, /pdf|png|jpe?g/i.test(path.extname(f.originalname))) });
const sign = u => jwt.sign({ id: u._id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
const clean = u => { const o = u.toObject(); delete o.password; return o; };
const notify = async (io, user, text, booking) => { if (!user) return; const n = await Notification.create({ user, text, booking }); io.to('u:' + user).emit('notification', n); };
const push = (io, b) => [b.customer, b.provider].filter(Boolean).forEach(u => io.to('u:' + u).emit('booking:update', b));
const NEXT = { Requested: 'Accepted', Accepted: 'On the way', 'On the way': 'In Progress', 'In Progress': 'Completed' };

// ---- Auth ----
r.post('/auth/register', async (req, res) => {
  const { name, email, password, role: rl, inviteCode } = req.body;
  if (!name || !email || !password || password.length < 6) return res.status(400).json({ error: 'Name, email and a 6+ character password are required' });
  if (!['customer', 'provider', 'admin'].includes(rl)) return res.status(400).json({ error: 'Invalid role' });
  if (rl === 'admin' && inviteCode !== process.env.ADMIN_INVITE_CODE) return res.status(403).json({ error: 'Invalid admin invite code' });
  if (await User.findOne({ email })) return res.status(409).json({ error: 'Email already registered' });
  const u = await User.create({ name, email, role: rl, password: await bcrypt.hash(password, 10) });
  res.json({ token: sign(u), user: clean(u) });
});
r.post('/auth/login', async (req, res) => {
  const u = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!u || !(await bcrypt.compare(req.body.password || '', u.password))) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign(u), user: clean(u) });
});
r.get('/auth/me', auth, async (req, res) => res.json(clean(await User.findById(req.user.id))));

// ---- Providers ----
r.post('/providers/apply', auth, role('provider'), upload.array('docs', 4), async (req, res) => {
  if (!req.files?.length) return res.status(400).json({ error: 'Upload at least one document (pdf/png/jpg)' });
  const u = await User.findByIdAndUpdate(req.user.id, { provider: { status: 'pending', category: req.body.category, area: req.body.area, docs: req.files.map(f => f.filename) } }, { new: true });
  const admins = await User.find({ role: 'admin' });
  for (const a of admins) await notify(req.app.get('io'), a._id, `${u.name} applied as a provider`);
  res.json(clean(u));
});
r.get('/admin/providers', auth, role('admin'), async (req, res) => res.json(await User.find({ role: 'provider', 'provider.status': { $ne: 'none' } }).select('-password')));
r.patch('/admin/providers/:id', auth, role('admin'), async (req, res) => {
  if (!['verified', 'rejected'].includes(req.body.status)) return res.status(400).json({ error: 'Bad status' });
  const u = await User.findOneAndUpdate({ _id: req.params.id, role: 'provider' }, { 'provider.status': req.body.status }, { new: true });
  if (!u) return res.status(404).json({ error: 'Not found' });
  const io = req.app.get('io');
  if (req.body.status === 'verified') io.in('u:' + u._id).socketsJoin('providers');
  await notify(io, u._id, req.body.status === 'verified' ? 'You are now a Verified provider' : 'Your application was rejected');
  res.json(clean(u));
});

// ---- Bookings ----
r.post('/bookings', auth, role('customer'), async (req, res) => {
  const { category, area, address, price } = req.body;
  if (!category || !area || !address || !(price > 0)) return res.status(400).json({ error: 'Category, area, address and price are required' });
  const c = await Counter.findOneAndUpdate({ _id: 'booking' }, { $inc: { n: 1 } }, { upsert: true, new: true });
  const b = await Booking.create({ tracking: `SH-2026-${String(c.n).padStart(4, '0')}`, customer: req.user.id, category, area, address, price, history: [{ status: 'Requested', by: req.user.id }] });
  const io = req.app.get('io');
  io.to('providers').emit('job:new', b); // new-job alert
  res.json(b);
});
r.get('/bookings', auth, async (req, res) => {
  const f = req.user.role === 'customer' ? { customer: req.user.id } : req.user.role === 'provider' ? { provider: req.user.id } : {};
  res.json(await Booking.find(f).populate('customer provider', 'name provider.status').sort('-createdAt'));
});
r.get('/bookings/open', auth, role('provider'), async (req, res) => {
  const me = await User.findById(req.user.id);
  if (me.provider.status !== 'verified') return res.json([]);
  res.json(await Booking.find({ status: 'Requested', provider: null, category: me.provider.category }).sort('-createdAt'));
});
r.patch('/bookings/:id/status', auth, role('customer', 'provider'), async (req, res) => {
  const { status } = req.body, io = req.app.get('io');
  const b = await Booking.findById(req.params.id);
  if (!b) return res.status(404).json({ error: 'Not found' });
  const entry = { status, by: req.user.id }; let upd;
  if (req.user.role === 'customer') {
    if (String(b.customer) !== req.user.id) return res.status(403).json({ error: 'Not your booking' });
    if (status !== 'Cancelled' || !['Requested', 'Accepted'].includes(b.status)) return res.status(400).json({ error: 'You can only cancel before the provider is on the way' });
    upd = await Booking.findOneAndUpdate({ _id: b._id, status: b.status }, { status, $push: { history: entry } }, { new: true });
  } else if (status === 'Accepted') {
    const me = await User.findById(req.user.id);
    if (me.provider.status !== 'verified') return res.status(403).json({ error: 'Only verified providers can accept jobs' });
    upd = await Booking.findOneAndUpdate({ _id: b._id, status: 'Requested', provider: null }, { status, provider: me._id, $push: { history: entry } }, { new: true });
  } else {
    if (String(b.provider) !== req.user.id) return res.status(403).json({ error: 'Not your job' });
    if (NEXT[b.status] !== status) return res.status(400).json({ error: `Next step must be "${NEXT[b.status]}"` });
    upd = await Booking.findOneAndUpdate({ _id: b._id, status: b.status }, { status, $push: { history: entry } }, { new: true });
  }
  if (!upd) return res.status(409).json({ error: 'Booking changed, refresh and try again' });
  push(io, upd);
  await notify(io, upd.customer, `${upd.tracking} is now ${status}`, upd._id);
  if (req.user.role === 'customer') await notify(io, upd.provider, `${upd.tracking} was cancelled`, upd._id);
  res.json(upd);
});

// ---- Wallet + receipt ----
r.post('/wallet/topup', auth, role('customer'), async (req, res) => {
  const a = Number(req.body.amount);
  if (!(a > 0 && a <= 50000)) return res.status(400).json({ error: 'Amount must be 1 - 50000' });
  res.json(clean(await User.findByIdAndUpdate(req.user.id, { $inc: { wallet: a } }, { new: true })));
});
r.post('/bookings/:id/pay', auth, role('customer'), async (req, res) => {
  const key = req.get('Idempotency-Key');
  if (!key) return res.status(400).json({ error: 'Idempotency-Key header required' });
  const prev = await Payment.findOne({ key, user: req.user.id });
  if (prev) return res.json({ payment: prev, replayed: true });
  const b = await Booking.findOne({ _id: req.params.id, customer: req.user.id });
  if (!b || b.paid || b.status === 'Cancelled') return res.status(400).json({ error: 'This booking cannot be paid' });
  const u = await User.findOneAndUpdate({ _id: req.user.id, wallet: { $gte: b.price } }, { $inc: { wallet: -b.price } }, { new: true });
  if (!u) return res.status(402).json({ error: 'Not enough wallet balance' });
  try { var payment = await Payment.create({ key, user: req.user.id, booking: b._id, amount: b.price }); }
  catch { await User.updateOne({ _id: u._id }, { $inc: { wallet: b.price } }); return res.status(409).json({ error: 'Already paid' }); }
  b.paid = true; await b.save();
  if (b.provider) await User.updateOne({ _id: b.provider }, { $inc: { wallet: b.price } });
  push(req.app.get('io'), b);
  res.json({ payment, wallet: u.wallet });
});
r.get('/bookings/:id/receipt', auth, async (req, res) => {
  const b = await Booking.findById(req.params.id).populate('customer provider', 'name');
  if (!b) return res.status(404).json({ error: 'Not found' });
  const ok = req.user.role === 'admin' || [b.customer?._id, b.provider?._id].some(x => x && String(x) === req.user.id);
  if (!ok) return res.status(403).json({ error: 'Not your receipt' });
  res.json({ booking: b, payment: await Payment.findOne({ booking: b._id }) });
});

// ---- Notifications ----
r.get('/notifications', auth, async (req, res) => res.json(await Notification.find({ user: req.user.id }).sort('-createdAt').limit(50)));
r.patch('/notifications/read-all', auth, async (req, res) => { await Notification.updateMany({ user: req.user.id }, { read: true }); res.json({ ok: true }); });
r.patch('/notifications/:id/read', auth, async (req, res) => { await Notification.updateOne({ _id: req.params.id, user: req.user.id }, { read: true }); res.json({ ok: true }); });

// ---- Admin ----
r.get('/admin/stats', auth, role('admin'), async (req, res) => {
  const by = f => Booking.aggregate([{ $group: { _id: '$' + f, count: { $sum: 1 } } }, { $sort: { count: -1 } }]);
  const rev = await Payment.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]);
  res.json({ status: await by('status'), category: await by('category'), area: await by('area'), revenue: rev[0]?.total || 0 });
});
r.get('/admin/bookings', auth, role('admin'), async (req, res) => {
  const f = {}; const { status, q } = req.query;
  if (status) f.status = status;
  if (q) f.$or = [{ tracking: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { area: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
  res.json(await Booking.find(f).populate('customer provider', 'name').sort('-createdAt').limit(200));
});
r.post('/contact', async (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !/^\S+@\S+\.\S+$/.test(email || '') || !message || message.length < 5) return res.status(400).json({ error: 'Name, a valid email and a message are required' });
  await Contact.create({ name: name.slice(0, 80), email, message: message.slice(0, 1000) });
  res.json({ ok: true });
});
r.get('/admin/messages', auth, role('admin'), async (req, res) => res.json(await Contact.find().sort('-createdAt').limit(50)));
module.exports = r;
