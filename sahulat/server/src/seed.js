require('dotenv').config();
const mongoose = require('mongoose'), bcrypt = require('bcryptjs'); const { User } = require('./models');
(async () => {
  await mongoose.connect(process.env.MONGO_URI); const password = await bcrypt.hash('Sahulat@123', 10);
  const users = [
    { name: 'Admin Aisha', email: 'admin@sahulat.pk', role: 'admin' },
    { name: 'Customer Hira', email: 'customer@sahulat.pk', role: 'customer', wallet: 10000 },
    { name: 'Provider Bilal', email: 'provider@sahulat.pk', role: 'provider', provider: { status: 'verified', category: 'Plumbing', area: 'Gulshan', docs: [] } }];
  for (const u of users) await User.updateOne({ email: u.email }, { ...u, password }, { upsert: true });
  console.log('Seeded. Password for all: Sahulat@123'); process.exit();
})();
