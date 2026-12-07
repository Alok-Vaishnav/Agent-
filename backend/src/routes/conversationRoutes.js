import { Router } from 'express';
import { getConversationById, getConversations } from '../controllers/conversationController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();
router.get('/', requireAuth, getConversations);
router.get('/:id', requireAuth, getConversationById);

export default router;
