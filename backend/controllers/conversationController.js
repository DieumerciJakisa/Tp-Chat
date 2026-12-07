import db from '../config/database.js';

export function getConversations(req, res) {
  const conversations = db.prepare(`
    SELECT c.id, c.created_at,
           u.id AS other_id, u.username AS other_username, u.avatar AS other_avatar, u.bio AS other_bio,
           u.last_seen_at AS other_last_seen_at,
           COALESCE(NULLIF(m.content, ''),
             CASE WHEN a.id IS NOT NULL THEN 'Fichier : ' || a.file_name END) AS last_content,
           m.sent_at AS last_sent_at,
           (SELECT COUNT(*) FROM messages unread
            WHERE unread.conversation_id = c.id
              AND unread.sender_id != ?
              AND unread.is_read = 0) AS unread_count
    FROM conversations c
    JOIN conversation_participants cp_me
      ON cp_me.conversation_id = c.id AND cp_me.user_id = ?
    JOIN conversation_participants cp_other
      ON cp_other.conversation_id = c.id AND cp_other.user_id != ?
    JOIN users u ON u.id = cp_other.user_id
    LEFT JOIN messages m ON m.id = (
      SELECT m2.id FROM messages m2
      WHERE m2.conversation_id = c.id
      ORDER BY m2.sent_at DESC, m2.id DESC
      LIMIT 1
    )
    LEFT JOIN message_attachments a ON a.message_id = m.id
    WHERE c.type = 'private'
    ORDER BY COALESCE(m.sent_at, c.created_at) DESC, c.id DESC
  `).all(req.session.userId, req.session.userId, req.session.userId);

  res.json({
    conversations: conversations.map((conversation) => ({
      id: conversation.id,
      createdAt: conversation.created_at,
      otherUser: {
        id: conversation.other_id,
        username: conversation.other_username,
        avatar: conversation.other_avatar,
        bio: conversation.other_bio || '',
        lastSeenAt: conversation.other_last_seen_at || null,
      },
      unreadCount: conversation.unread_count,
      lastMessage: conversation.last_content
        ? { content: conversation.last_content, sentAt: conversation.last_sent_at }
        : null,
    })),
  });
}

export function getOrCreateConversation(req, res) {
  const otherUserId = Number(req.params.userId);
  if (!Number.isInteger(otherUserId) || otherUserId === req.session.userId) {
    return res.status(400).json({ error: 'Utilisateur invalide.' });
  }
  if (!db.prepare('SELECT id FROM users WHERE id = ?').get(otherUserId)) {
    return res.status(404).json({ error: 'Utilisateur introuvable.' });
  }

  let conversation = db.prepare(`
    SELECT c.id, c.created_at
    FROM conversations c
    JOIN conversation_participants cp1 ON cp1.conversation_id = c.id
    JOIN conversation_participants cp2 ON cp2.conversation_id = c.id
    WHERE c.type = 'private'
      AND cp1.user_id = ? AND cp2.user_id = ?
  `).get(req.session.userId, otherUserId);

  if (!conversation) {
    const create = db.transaction(() => {
      const created = db.prepare(
        "INSERT INTO conversations (type) VALUES ('private')",
      ).run();
      db.prepare(
        'INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)',
      ).run(created.lastInsertRowid, req.session.userId);
      db.prepare(
        'INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)',
      ).run(created.lastInsertRowid, otherUserId);
      return db.prepare('SELECT * FROM conversations WHERE id = ?').get(created.lastInsertRowid);
    });
    conversation = create();
  }

  const otherUser = db.prepare(
    'SELECT id, username, email, avatar, bio, last_seen_at FROM users WHERE id = ?',
  ).get(otherUserId);
  res.status(conversation ? 200 : 500).json({
    conversation: {
      id: conversation.id,
      createdAt: conversation.created_at,
      otherUser: {
        id: otherUser.id,
        username: otherUser.username,
        email: otherUser.email,
        avatar: otherUser.avatar,
        bio: otherUser.bio || '',
        lastSeenAt: otherUser.last_seen_at || null,
      },
    },
  });
}

export function getConversationMessages(req, res) {
  const conversationId = Number(req.params.id);
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
  const beforeId = Number(req.query.beforeId);

  const participant = db.prepare(`
    SELECT 1 FROM conversation_participants
    WHERE conversation_id = ? AND user_id = ?
  `).get(conversationId, req.session.userId);
  if (!participant) return res.status(403).json({ error: 'Accès refusé à cette conversation.' });

  const query = beforeId
    ? `SELECT m.id, m.conversation_id, m.sender_id, m.content, m.sent_at, m.is_read, m.delivered_at,
              u.username AS sender_username, a.id AS attachment_id, a.file_name,
              a.mime_type, a.file_size
       FROM messages m JOIN users u ON u.id = m.sender_id
       LEFT JOIN message_attachments a ON a.message_id = m.id
       WHERE m.conversation_id = ? AND m.id < ?
       ORDER BY m.id DESC LIMIT ?`
    : `SELECT m.id, m.conversation_id, m.sender_id, m.content, m.sent_at, m.is_read, m.delivered_at,
              u.username AS sender_username, a.id AS attachment_id, a.file_name,
              a.mime_type, a.file_size
       FROM messages m JOIN users u ON u.id = m.sender_id
       LEFT JOIN message_attachments a ON a.message_id = m.id
       WHERE m.conversation_id = ?
       ORDER BY m.id DESC LIMIT ?`;
  const params = beforeId
    ? [conversationId, beforeId, limit]
    : [conversationId, limit];
  const messages = db.prepare(query).all(...params).reverse();

  res.json({
    messages: messages.map((message) => ({
      id: message.id,
      conversationId: message.conversation_id,
      senderId: message.sender_id,
      senderUsername: message.sender_username,
      content: message.content,
      sentAt: message.sent_at,
      isRead: Boolean(message.is_read),
      deliveryStatus: message.is_read ? 'read' : message.delivered_at ? 'delivered' : 'sent',
      attachment: message.attachment_id ? {
        id: message.attachment_id,
        name: message.file_name,
        mimeType: message.mime_type,
        size: message.file_size,
      } : null,
    })),
  });
}
