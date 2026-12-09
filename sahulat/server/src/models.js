const m = require('mongoose');
const S = m.Schema, id = { type: S.Types.ObjectId, ref: 'User' };
const User = m.model('User', new S({
  name: String, email: { type: String, unique: true, lowercase: true }, password: String,
  role: { type: String, enum: ['customer', 'provider', 'admin'], default: 'customer' },
  wallet: { type: Number, default: 0 },
  provider: { status: { type: String, enum: ['none', 'pending', 'verified', 'rejected'], default: 'none' }, category: String, area: String, docs: [String] }
}, { timestamps: true }));
const Booking = m.model('Booking', new S({
  tracking: { type: String, unique: true }, customer: id, provider: { ...id, default: null },
  category: String, area: String, address: String, price: Number, paid: { type: Boolean, default: false },
  status: { type: String, default: 'Requested' },
  history: [new S({ status: String, by: id, at: { type: Date, default: Date.now } }, { _id: false })] // append-only, no edit route exists
}, { timestamps: true }));
const Notification = m.model('Notification', new S({ user: id, text: String, booking: { type: S.Types.ObjectId, ref: 'Booking' }, read: { type: Boolean, default: false } }, { timestamps: true }));
const Payment = m.model('Payment', new S({ key: String, user: id, booking: { type: S.Types.ObjectId, ref: 'Booking', unique: true }, amount: Number }, { timestamps: true }));
Payment.schema.index({ key: 1, user: 1 }, { unique: true });
const Counter = m.model('Counter', new S({ _id: String, n: Number }));
const Contact = m.model('Contact', new S({ name: String, email: String, message: String }, { timestamps: true }));
module.exports = { Contact, User, Booking, Notification, Payment, Counter };
