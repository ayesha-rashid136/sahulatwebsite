const jwt = require('jsonwebtoken');
exports.auth = (req, res, next) => {
  try { req.user = jwt.verify((req.get('Authorization') || '').replace('Bearer ', ''), process.env.JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Login required' }); }
};
exports.role = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Not allowed for your role' });
