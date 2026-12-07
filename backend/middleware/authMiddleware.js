import fs from 'node:fs';
import db, { databasePath } from '../config/database.js';

export function requireAuth(req, res, next) {
  if (!req.session?.userId) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }
  if (!fs.existsSync(databasePath)) {
    return res.status(503).json({ error: 'La base de données est indisponible.' });
  }
  const user = db.prepare('SELECT auth_version FROM users WHERE id = ?').get(req.session.userId);
  if (!user || user.auth_version !== (req.session.authVersion || 0)) {
    req.session.destroy((error) => {
      if (error) console.error('Unable to destroy an invalid session:', error);
    });
    return res.status(401).json({ error: 'Votre compte ou votre session n’est plus valide.' });
  }
  next();
}

export function socketRequiresAuth(socket) {
  const session = socket.request.session;
  if (!session?.userId) {
    socket.emit('error', { message: 'Authentification requise.' });
    socket.disconnect(true);
    return null;
  }
  return session.userId;
}
