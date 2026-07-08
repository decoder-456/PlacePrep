import { Router } from 'express';
import * as profileController from '../controllers/profile.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import fs from 'fs';

const router = Router();

router.get('/seniors', profileController.getSeniors);
router.get('/seniors/:id', profileController.getSeniorById);
router.put('/me', authenticate, profileController.updateMyProfile);
router.post('/cp-handles', authenticate, profileController.saveCpHandles);
router.get('/compare/:seniorId', authenticate, profileController.compareProfiles);

router.post('/log-error', (req, res) => {
  fs.appendFileSync('frontend-error.log', JSON.stringify(req.body) + '\n');
  res.send('ok');
});

export default router;
