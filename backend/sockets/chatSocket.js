import fs from 'node:fs';
import db, { databasePath } from '../config/database.js';
import { socketRequiresAuth } from '../middleware/authMiddleware.js';
import { emitToParticipants, publishMessage } from '../utils/chatEvents.js';

export function setupChatSocket(io) {
  const onlineSockets = new Map();
  const stopTyping = db.prepare(`
    UPDATE users SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ?
  `);

  function revokeUser(userId, reason = 'account_deleted') {
    const userSockets = onlineSockets.get(userId);
    if (!userSockets) return;
    for (const socketId of userSockets) {
      io.sockets.sockets.get(socketId)?.emit('session_revoked', { reason });
    }
    io.in(`user:${userId}`).disconnectSockets(true);
  }

  function revokeOtherUserSockets(userId, currentSessionId) {
    const userSockets = onlineSockets.get(userId);
    if (!userSockets) return;
    const account = db.prepare('SELECT auth_version FROM users WHERE id = ?').get(userId);
    if (!account) return;
    for (const socketId of userSockets) {
      const socket = io.sockets.sockets.get(socketId);
      if (socket?.request.sessionID === currentSessionId) {
        socket.data.authVersion = account.auth_version || 0;
        if (socket.request.session) socket.request.session.authVersion = account.auth_version || 0;
        continue;
      }
      socket?.emit('session_revoked', { reason: 'credentials_changed' });
      socket?.disconnect(true);
    }
  }

  function verifyOnlineAccounts() {
    if (!fs.existsSync(databasePath)) {
      for (const userId of onlineSockets.keys()) revokeUser(userId, 'database_unavailable');
      return;
    }

    for (const [userId, userSocketIds] of onlineSockets) {
      try {
        const account = db.prepare('SELECT auth_version FROM users WHERE id = ?').get(userId);
        if (!account) {
          revokeUser(userId, 'account_deleted');
          continue;
        }
        for (const socketId of userSocketIds) {
          const socket = io.sockets.sockets.get(socketId);
          if (socket && socket.data.authVersion !== (account.auth_version || 0)) {
            socket.emit('session_revoked', { reason: 'credentials_changed' });
            socket.disconnect(true);
          }
        }
      } catch (error) {
        console.error('Unable to verify connected chat accounts:', error);
        return;
      }
    }
  }

  const accountCheckTimer = setInterval(verifyOnlineAccounts, 3000);
  accountCheckTimer.unref();

  io.on('connection', (socket) => {
    const userId = socketRequiresAuth(socket);
    if (!userId) return;
    const account = db.prepare('SELECT auth_version FROM users WHERE id = ?').get(userId);
    if (!account || (socket.request.session.authVersion || 0) !== (account.auth_version || 0)) {
      socket.emit('session_revoked', { reason: 'account_deleted' });
      socket.disconnect(true);
      return;
    }

    socket.data.userId = userId;
    socket.data.authVersion = account.auth_version || 0;
    socket.data.typingConversations = new Map();
    socket.join(`user:${userId}`);
    socket.join(`session:${socket.request.sessionID}`);
    const sockets = onlineSockets.get(userId) || new Set();
    const becameOnline = sockets.size === 0;
    sockets.add(socket.id);
    onlineSockets.set(userId, sockets);

    if (becameOnline) io.emit('user_online', { userId });
    io.emit('online_users', { userIds: [...onlineSockets.keys()] });

    socket.on('join_conversation', ({ conversationId }, ack) => {
      const id = Number(conversationId);
      const participant = db.prepare(`
        SELECT 1 FROM conversation_participants
        WHERE conversation_id = ? AND user_id = ?
      `).get(id, userId);
      if (!participant) {
        if (typeof ack === 'function') ack({ error: 'Accès refusé à cette conversation.' });
        return;
      }
      socket.join(`conversation:${id}`);
      if (typeof ack === 'function') ack({ success: true });
    });

    socket.on('conversation_created', ({ conversationId }, ack) => {
      const id = Number(conversationId);
      const participant = db.prepare(`
        SELECT 1 FROM conversation_participants
        WHERE conversation_id = ? AND user_id = ?
      `).get(id, userId);
      if (!participant) {
        if (typeof ack === 'function') ack({ error: 'Accès refusé à cette conversation.' });
        return;
      }
      emitToParticipants(io, id, 'conversations_updated', { conversationId: id });
      if (typeof ack === 'function') ack({ success: true });
    });

    function updateTyping(conversationId, isTyping) {
      const id = Number(conversationId);
      const participant = db.prepare(`
        SELECT 1 FROM conversation_participants
        WHERE conversation_id = ? AND user_id = ?
      `).get(id, userId);
      if (!participant) return false;
      emitToParticipants(io, id, isTyping ? 'user_typing' : 'user_stop_typing', {
        conversationId: id,
        userId,
      });
      return true;
    }

    socket.on('typing_start', ({ conversationId }) => {
      const id = Number(conversationId);
      if (!updateTyping(id, true)) return;
      clearTimeout(socket.data.typingConversations.get(id));
      const timer = setTimeout(() => {
        updateTyping(id, false);
        socket.data.typingConversations.delete(id);
      }, 5000);
      timer.unref();
      socket.data.typingConversations.set(id, timer);
    });

    socket.on('typing_stop', ({ conversationId }) => {
      const id = Number(conversationId);
      clearTimeout(socket.data.typingConversations.get(id));
      socket.data.typingConversations.delete(id);
      updateTyping(id, false);
    });

    socket.on('send_message', (payload = {}, ack) => {
      const id = Number(payload.conversationId);
      const cleanContent = String(payload.content || '').trim();
      const clientMessageId = typeof payload.clientMessageId === 'string'
        && payload.clientMessageId.length <= 100
        ? payload.clientMessageId
        : null;
      if (!cleanContent || cleanContent.length > 2000) {
        if (typeof ack === 'function') ack({ error: 'Le message doit contenir entre 1 et 2000 caractères.' });
        return;
      }
      const participant = db.prepare(`
        SELECT 1 FROM conversation_participants
        WHERE conversation_id = ? AND user_id = ?
      `).get(id, userId);
      if (!participant) {
        if (typeof ack === 'function') ack({ error: 'Accès refusé à cette conversation.' });
        return;
      }

      const sender = db.prepare('SELECT id, username FROM users WHERE id = ?').get(userId);
      if (!sender) {
        revokeUser(userId, 'account_deleted');
        if (typeof ack === 'function') ack({ error: 'Ce compte n’existe plus.' });
        return;
      }

      try {
        const result = db.prepare(`
          INSERT INTO messages (conversation_id, sender_id, content)
          VALUES (?, ?, ?)
        `).run(id, userId, cleanContent);
        const saved = db.prepare(`
          SELECT id, conversation_id, sender_id, content, sent_at, is_read, delivered_at
          FROM messages WHERE id = ?
        `).get(result.lastInsertRowid);
        const message = {
          id: saved.id,
          conversationId: saved.conversation_id,
          senderId: saved.sender_id,
          senderUsername: sender.username,
          content: saved.content,
          sentAt: saved.sent_at,
          isRead: Boolean(saved.is_read),
          deliveryStatus: saved.is_read ? 'read' : saved.delivered_at ? 'delivered' : 'sent',
          ...(clientMessageId ? { clientMessageId } : {}),
        };

        publishMessage(io, id, message);
        if (typeof ack === 'function') ack({ success: true, message });
      } catch (error) {
        console.error('Unable to save chat message:', error);
        if (typeof ack === 'function') ack({ error: 'Impossible d’enregistrer le message. Réessayez.' });
      }
    });

    socket.on('message_delivered', ({ conversationId, messageId }, ack) => {
      const id = Number(conversationId);
      const message = db.prepare(`
        SELECT m.id, m.sender_id, m.is_read, m.delivered_at
        FROM messages m
        JOIN conversation_participants cp ON cp.conversation_id = m.conversation_id
        WHERE m.id = ? AND m.conversation_id = ? AND cp.user_id = ?
      `).get(Number(messageId), id, userId);
      if (!message || message.sender_id === userId) {
        if (typeof ack === 'function') ack({ error: 'Message introuvable.' });
        return;
      }

      db.prepare(`
        UPDATE messages SET delivered_at = COALESCE(delivered_at, CURRENT_TIMESTAMP)
        WHERE id = ?
      `).run(message.id);
      const status = message.is_read ? 'read' : 'delivered';
      io.to(`user:${message.sender_id}`).emit('message_status', {
        conversationId: id,
        messageId: message.id,
        status,
      });
      if (typeof ack === 'function') ack({ success: true });
    });

    socket.on('message_read', ({ conversationId }, ack) => {
      const id = Number(conversationId);
      const participant = db.prepare(`
        SELECT 1 FROM conversation_participants
        WHERE conversation_id = ? AND user_id = ?
      `).get(id, userId);
      if (!participant) {
        if (typeof ack === 'function') ack({ error: 'Accès refusé.' });
        return;
      }
      const unreadMessages = db.prepare(`
        SELECT id, sender_id FROM messages
        WHERE conversation_id = ? AND sender_id != ? AND is_read = 0
      `).all(id, userId);
      db.prepare(`
        UPDATE messages
        SET is_read = 1, delivered_at = COALESCE(delivered_at, CURRENT_TIMESTAMP)
        WHERE conversation_id = ? AND sender_id != ? AND is_read = 0
      `).run(id, userId);
      emitToParticipants(io, id, 'conversation_read', { conversationId: id, userId });
      for (const message of unreadMessages) {
        io.to(`user:${message.sender_id}`).emit('message_status', {
          conversationId: id,
          messageId: message.id,
          status: 'read',
        });
      }
      emitToParticipants(io, id, 'conversations_updated', { conversationId: id });
      if (typeof ack === 'function') ack({ success: true });
    });

    socket.on('disconnect', () => {
      for (const [conversationId, timer] of socket.data.typingConversations) {
        clearTimeout(timer);
        emitToParticipants(io, conversationId, 'user_stop_typing', {
          conversationId,
          userId,
        });
      }

      const current = onlineSockets.get(userId);
      if (!current) return;
      current.delete(socket.id);
      if (current.size === 0) {
        onlineSockets.delete(userId);
        let lastSeenAt = null;
        if (fs.existsSync(databasePath)) {
          stopTyping.run(userId);
          lastSeenAt = db.prepare('SELECT last_seen_at FROM users WHERE id = ?').get(userId)?.last_seen_at || null;
        }
        io.emit('user_offline', { userId, lastSeenAt });
        io.emit('contacts_updated');
      }
    });
  });

  return { revokeUser, revokeOtherUserSockets };
}
