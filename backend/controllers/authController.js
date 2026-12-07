import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import db, { databasePath } from '../config/database.js';

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    avatar: row.avatar,
    bio: row.bio || '',
    lastSeenAt: row.last_seen_at || null,
    createdAt: row.created_at,
  };
}

export function register(req, res) {
  const { username, email, password } = req.body;
  if (!username?.trim() || !email?.trim() || !password) {
    return res.status(400).json({ error: 'Tous les champs sont requis.' });
  }
  if (username.trim().length < 2 || username.trim().length > 60) {
    return res.status(400).json({ error: 'Le nom doit contenir entre 2 et 60 caractères.' });
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir entre 8 et 72 caractères.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ error: 'Adresse email invalide.' });
  }

  try {
    const passwordHash = bcrypt.hashSync(password, 12);
    const result = db.prepare(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
    ).run(username.trim(), normalizedEmail, passwordHash);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    req.session.userId = user.id;
    req.session.authVersion = user.auth_version || 0;
    req.session.save((error) => {
      if (error) return res.status(500).json({ error: 'Impossible de créer la session.' });
      req.app.get('io')?.emit('contacts_updated');
      res.status(201).json({ user: publicUser(user) });
    });
  } catch (error) {
    if (String(error).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Cette adresse email est déjà utilisée.' });
    }
    return res.status(500).json({ error: 'Impossible de créer le compte.' });
  }
}

export function login(req, res) {
  const { email, password } = req.body;
  if (!email?.trim() || !password) {
    return res.status(400).json({ error: 'Email et mot de passe requis.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?')
    .get(email.trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
  }
  req.session.userId = user.id;
  req.session.authVersion = user.auth_version || 0;
  req.session.save((error) => {
    if (error) return res.status(500).json({ error: 'Impossible de créer la session.' });
    res.json({ user: publicUser(user) });
  });
}

export function logout(req, res) {
  req.session.destroy((error) => {
    if (error) return res.status(500).json({ error: 'Impossible de fermer la session.' });
    res.clearCookie('realtime_chat.sid');
    res.json({ success: true });
  });
}

export function me(req, res) {
  if (!fs.existsSync(databasePath)) {
    return res.status(503).json({ error: 'La base de données est indisponible.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
  if (!user) {
    return res.status(404).json({ error: 'Ce compte n’existe plus.' });
  }
  res.json({ user: publicUser(user) });
}

export function changePassword(req, res) {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 8 || newPassword.length > 72) {
    return res.status(400).json({ error: 'Le nouveau mot de passe doit contenir entre 8 et 72 caractères.' });
  }

  const user = db.prepare('SELECT password_hash, auth_version FROM users WHERE id = ?')
    .get(req.session.userId);
  if (!user || !bcrypt.compareSync(currentPassword, user.password_hash)) {
    return res.status(401).json({ error: 'Mot de passe actuel incorrect.' });
  }

  const authVersion = (user.auth_version || 0) + 1;
  db.prepare('UPDATE users SET password_hash = ?, auth_version = ? WHERE id = ?')
    .run(bcrypt.hashSync(newPassword, 12), authVersion, req.session.userId);
  req.session.authVersion = authVersion;
  req.session.save((error) => {
    if (error) return res.status(500).json({ error: 'Impossible d’enregistrer votre nouvelle session.' });
    req.app.get('revokeOtherUserSockets')?.(req.session.userId, req.sessionID);
    res.json({ success: true });
  });
}
