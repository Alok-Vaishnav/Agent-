import { Router } from 'express';
import { currentUsage } from '../controllers/usageController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();

router.get('/', requireAuth, currentUsage);

export default router;
