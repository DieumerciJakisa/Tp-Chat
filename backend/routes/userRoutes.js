import { Router } from 'express';
import { deleteAccount, listUsers, updateProfile } from '../controllers/userController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);
router.get('/', listUsers);
router.patch('/me', updateProfile);
router.delete('/me', deleteAccount);

export default router;
