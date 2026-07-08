import { Router } from 'express';
import { body } from 'express-validator';
import * as expController from '../controllers/experience.controller.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware.js';
import { requireSenior, requireOwnership } from '../middleware/role.middleware.js';
import Experience from '../models/Experience.js';

const router = Router();

const roundValidation = [
  body('rounds').optional().isArray(),
  body('rounds.*.name').notEmpty().withMessage('Round name required'),
  body('rounds.*.type').isIn(['online', 'coding', 'technical', 'hr', 'managerial']),
];

const experienceRules = [
  body('company').trim().notEmpty().withMessage('Company is required'),
  body('role').trim().notEmpty().withMessage('Role is required'),
  body('year').isInt({ min: 2000, max: 2035 }).withMessage('Valid year required'),
  body('generalTips').optional().isLength({ max: 5000 }),
  body('tags').optional().isArray(),
  ...roundValidation,
];

router.get('/', optionalAuthenticate, expController.getExperiences);
router.post('/', authenticate, requireSenior, experienceRules, expController.createExperience);
router.get('/company/:company', optionalAuthenticate, expController.getByCompany);
router.get('/:id', optionalAuthenticate, expController.getExperienceById);
router.put('/:id', authenticate, requireOwnership(Experience), experienceRules, expController.updateExperience);
router.delete('/:id', authenticate, requireOwnership(Experience), expController.deleteExperience);
router.post('/:id/upvote', authenticate, expController.upvoteExperience);
router.post('/:id/comment', authenticate, body('text').trim().notEmpty(), expController.addComment);

export default router;
