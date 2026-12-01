import { Router } from 'express';
import { currentUser, login, logout, register } from '../controllers/authController.js';
import { authRateLimit } from '../middleware/authRateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireClientOrigin } from '../middleware/requireClientOrigin.js';

const router = Router();

router.post('/register', requireClientOrigin, authRateLimit, register);
router.post('/login', requireClientOrigin, authRateLimit, login);
router.post('/logout', requireClientOrigin, logout);
router.get('/me', requireAuth, currentUser);

export default router;
