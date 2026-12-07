import { Router } from 'express';
import express from 'express';
import {
  downloadConversationAttachment,
  uploadConversationAttachment,
} from '../controllers/attachmentController.js';
import {
  getConversationMessages,
  getConversations,
  getOrCreateConversation,
} from '../controllers/conversationController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);
router.get('/', getConversations);
router.post('/with/:userId', getOrCreateConversation);
router.post('/:id/files', express.raw({ type: 'application/octet-stream', limit: '10mb' }), uploadConversationAttachment);
router.get('/:id/files/:attachmentId', downloadConversationAttachment);
router.get('/:id/messages', getConversationMessages);

export default router;
