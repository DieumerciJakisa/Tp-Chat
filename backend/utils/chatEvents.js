import db from '../config/database.js';

export function emitToParticipants(io, conversationId, event, payload) {
  const participants = db.prepare(`
    SELECT user_id FROM conversation_participants
    WHERE conversation_id = ?
  `).all(conversationId);
  for (const participant of participants) {
    io.to(`user:${participant.user_id}`).emit(event, payload);
  }
}

export function publishMessage(io, conversationId, message) {
  emitToParticipants(io, conversationId, 'receive_message', message);
  emitToParticipants(io, conversationId, 'conversations_updated', { conversationId });
}
