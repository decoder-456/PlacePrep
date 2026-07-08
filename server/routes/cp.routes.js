import { Router } from 'express';
import * as cpController from '../controllers/cp.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { syncLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/sync', authenticate, syncLimiter, cpController.syncMyCpStats);
router.get('/stats/me', authenticate, cpController.getMyCpStats);
router.get('/stats/:userId', authenticate, cpController.getUserCpStats);
router.get('/leaderboard', cpController.getLeaderboard);
router.get('/streak/me', authenticate, cpController.getMyStreak);

export default router;
