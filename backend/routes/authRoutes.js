import { Router } from 'express';
import { changePassword, login, logout, me, register } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.post('/register', register);
router.post('/login', login);
router.post('/logout', requireAuth, logout);
router.patch('/password', requireAuth, changePassword);
router.get('/me', requireAuth, me);

export default router;
