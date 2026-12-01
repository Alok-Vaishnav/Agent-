import { Router } from 'express';
import { askAgent } from '../controllers/agentController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireClientOrigin } from '../middleware/requireClientOrigin.js';

const router = Router();

router.post('/ask', requireClientOrigin, requireAuth, askAgent);

export default router;
