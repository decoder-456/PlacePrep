import { Router } from 'express';
import { body } from 'express-validator';
import * as resumeController from '../controllers/resume.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireOwnership } from '../middleware/role.middleware.js';
import Resume from '../models/Resume.js';
import { aiLimiter } from '../middleware/rateLimiter.js';

const router = Router();

const resumeValidation = [
  body('title').optional().trim().isLength({ max: 200 }),
  body('templateId').optional().isIn(['classic', 'modern', 'ats']),
  body('targetCompany').optional().trim().isLength({ max: 200 }),
  body('sections').optional().isArray(),
];

router.get('/templates', resumeController.getTemplates);
router.get('/templates/:company', resumeController.getTemplateForCompany);
router.get('/', authenticate, resumeController.getMyResumes);
router.post('/', authenticate, resumeValidation, resumeController.createResume);
router.put('/:id', authenticate, requireOwnership(Resume, 'id', 'user'), resumeValidation, resumeController.updateResume);
router.delete('/:id', authenticate, requireOwnership(Resume, 'id', 'user'), resumeController.deleteResume);
router.post('/:id/analyze', authenticate, requireOwnership(Resume, 'id', 'user'), aiLimiter, resumeController.analyzeResumeEndpoint);
router.post('/:id/export', authenticate, requireOwnership(Resume, 'id', 'user'), resumeController.exportResumePdf);

export default router;
