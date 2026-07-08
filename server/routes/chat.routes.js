import { Router } from 'express';
import { body } from 'express-validator';
import * as chatController from '../controllers/chat.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

router.get('/conversations', authenticate, chatController.getConversations);
router.get('/conversations/find-or-create/:seniorId', authenticate, requireRole('student'), chatController.findOrCreateConversation);
router.get('/messages/:conversationId', authenticate, chatController.getMessages);
router.post(
  '/messages',
  authenticate,
  [
    body('receiverId').notEmpty().withMessage('Receiver ID required'),
    body('content').optional().isLength({ max: 10000 }),
  ],
  chatController.sendMessage
);
router.put('/messages/:id/read', authenticate, chatController.markMessageRead);

export default router;
