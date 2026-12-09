require('dotenv').config();
const express = require('express'), http = require('http'), cors = require('cors'), mongoose = require('mongoose'), jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { User } = require('./models');
const origin = process.env.CLIENT_URL || 'http://localhost:5173';
const app = express(); app.use(cors({ origin })); app.use(express.json());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin } });
io.use((s, next) => { try { s.user = jwt.verify(s.handshake.auth.token, process.env.JWT_SECRET); next(); } catch { next(new Error('unauthorized')); } });
io.on('connection', async s => {
  s.join('u:' + s.user.id);
  if (s.user.role === 'provider') { const u = await User.findById(s.user.id); if (u?.provider.status === 'verified') s.join('providers'); }
});
app.set('io', io);
app.use('/api', require('./routes'));
app.use((e, q, res, n) => res.status(500).json({ error: e.message }));
mongoose.connect(process.env.MONGO_URI).then(() => server.listen(process.env.PORT || 5000, () => console.log('Sahulat API running'))).catch(e => console.error(e));
