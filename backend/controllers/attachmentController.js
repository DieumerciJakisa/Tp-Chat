import { randomUUID } from 'node:crypto';
import db from '../config/database.js';
import { publishMessage } from '../utils/chatEvents.js';

export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;

function safeFileName(value) {
  let decoded = value || 'fichier';
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep the original header if it is not URL encoded.
  }
  return decoded
    .replaceAll('\\', '/')
    .split('/')
    .pop()
    .split('')
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 0x1f && code !== 0x7f;
    })
    .join('')
    .trim()
    .slice(0, 255) || 'fichier';
}

function messageWithAttachment(row) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    senderUsername: row.sender_username,
    content: row.content,
    sentAt: row.sent_at,
    isRead: Boolean(row.is_read),
    deliveryStatus: row.is_read ? 'read' : row.delivered_at ? 'delivered' : 'sent',
    attachment: {
      id: row.attachment_id,
      name: row.file_name,
      mimeType: row.mime_type,
      size: row.file_size,
    },
  };
}

export function uploadConversationAttachment(req, res) {
  const conversationId = Number(req.params.id);
  const file = req.body;
  if (!Buffer.isBuffer(file)) {
    return res.status(400).json({ error: 'Le contenu du fichier est invalide.' });
  }
  if (file.byteLength > MAX_ATTACHMENT_SIZE) {
    return res.status(413).json({ error: 'La taille maximale d’un fichier est de 10 Mo.' });
  }

  const participant = db.prepare(`
    SELECT 1 FROM conversation_participants
    WHERE conversation_id = ? AND user_id = ?
  `).get(conversationId, req.session.userId);
  if (!participant) return res.status(403).json({ error: 'Accès refusé à cette conversation.' });

  const fileName = safeFileName(req.get('x-file-name'));
  const requestedMimeType = req.get('x-file-type') || '';
  const mimeType = /^[\w.+-]+\/[\w.+-]+$/.test(requestedMimeType)
    ? requestedMimeType.toLowerCase()
    : 'application/octet-stream';
  const attachmentId = randomUUID();

  try {
    const insertMessage = db.transaction(() => {
      const result = db.prepare(`
        INSERT INTO messages (conversation_id, sender_id, content)
        VALUES (?, ?, '')
      `).run(conversationId, req.session.userId);
      db.prepare(`
        INSERT INTO message_attachments (id, message_id, file_name, mime_type, file_size, data)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(attachmentId, result.lastInsertRowid, fileName, mimeType, file.byteLength, file);
      return result.lastInsertRowid;
    });
    const messageId = insertMessage();
    const saved = db.prepare(`
      SELECT m.id, m.conversation_id, m.sender_id, m.content, m.sent_at, m.is_read, m.delivered_at,
             u.username AS sender_username,
             a.id AS attachment_id, a.file_name, a.mime_type, a.file_size
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      JOIN message_attachments a ON a.message_id = m.id
      WHERE m.id = ?
    `).get(messageId);
    const message = messageWithAttachment(saved);
    publishMessage(req.app.get('io'), conversationId, message);
    return res.status(201).json({ message });
  } catch (error) {
    console.error('Unable to save chat attachment:', error);
    return res.status(500).json({ error: 'Impossible d’enregistrer le fichier.' });
  }
}

export function downloadConversationAttachment(req, res) {
  const conversationId = Number(req.params.id);
  const { attachmentId } = req.params;
  const attachment = db.prepare(`
    SELECT a.file_name, a.mime_type, a.data
    FROM message_attachments a
    JOIN messages m ON m.id = a.message_id
    JOIN conversation_participants cp ON cp.conversation_id = m.conversation_id
    WHERE a.id = ? AND m.conversation_id = ? AND cp.user_id = ?
  `).get(attachmentId, conversationId, req.session.userId);
  if (!attachment) return res.status(404).json({ error: 'Fichier introuvable.' });

  const previewTypes = new Set([
    'application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm',
    'video/mp4', 'video/webm', 'text/plain', 'text/csv',
  ]);
  const inline = req.query.preview === '1' && previewTypes.has(attachment.mime_type);

  const fallbackName = attachment.file_name
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_');
  const encodedName = encodeURIComponent(attachment.file_name)
    .replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  res.set({
    'Content-Type': inline ? attachment.mime_type : 'application/octet-stream',
    'Content-Length': String(attachment.data.byteLength),
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  return res.end(attachment.data);
}
