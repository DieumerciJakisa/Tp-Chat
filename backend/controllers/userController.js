import bcrypt from 'bcryptjs';
import db from '../config/database.js';

export function listUsers(req, res) {
  const search = String(req.query.search || '').trim().slice(0, 50);
  const users = search
    ? db.prepare(`
        SELECT id, username, email, avatar, bio, created_at, last_seen_at
        FROM users
        WHERE id != ? AND (username LIKE ? OR email LIKE ?)
        ORDER BY username ASC
        LIMIT 50
      `).all(req.session.userId, `%${search}%`, `%${search}%`)
    : db.prepare(`
        SELECT id, username, email, avatar, bio, created_at, last_seen_at
        FROM users
        WHERE id != ?
        ORDER BY username ASC
        LIMIT 50
      `).all(req.session.userId);

  res.json({
    users: users.map((user) => ({
      id: user.id,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      bio: user.bio || '',
      lastSeenAt: user.last_seen_at || null,
      createdAt: user.created_at,
    })),
  });
}

export function updateProfile(req, res) {
  const username = String(req.body.username || '').trim();
  const bio = String(req.body.bio || '').trim();
  if (username.length < 2 || username.length > 60) {
    return res.status(400).json({ error: 'Le nom doit contenir entre 2 et 60 caractères.' });
  }
  if (bio.length > 160) {
    return res.status(400).json({ error: 'La présentation ne peut pas dépasser 160 caractères.' });
  }
  db.prepare(
    'UPDATE users SET username = ?, bio = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
  ).run(username, bio, req.session.userId);
  const user = db.prepare('SELECT id, username, email, avatar, bio, created_at, last_seen_at FROM users WHERE id = ?')
    .get(req.session.userId);
  req.app.get('io')?.emit('contacts_updated');
  res.json({
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      bio: user.bio,
      lastSeenAt: user.last_seen_at || null,
      createdAt: user.created_at,
    },
  });
}

export function deleteAccount(req, res) {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) return res.status(400).json({ error: 'Confirmez votre mot de passe pour supprimer le compte.' });

  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.session.userId);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Mot de passe incorrect.' });
  }

  const userId = req.session.userId;
  const deleteUser = db.transaction(() => {
    db.prepare(`
      DELETE FROM conversations
      WHERE id IN (
        SELECT conversation_id FROM conversation_participants WHERE user_id = ?
      )
    `).run(userId);
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  });
  deleteUser();

  req.app.get('io')?.emit('contacts_updated');
  req.app.get('revokeUserSockets')?.(userId, 'account_deleted');
  req.session.destroy((error) => {
    if (error) return res.status(500).json({ error: 'Compte supprimé, mais la session n’a pas pu être fermée.' });
    res.clearCookie('realtime_chat.sid');
    res.json({ success: true });
  });
}
