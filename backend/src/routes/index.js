// Gom routes /api/v1
import { Router } from 'express';
import authRoutes from './auth.routes.js';
import classRoutes from './class.routes.js';
import contentRoutes from './content.routes.js';
import documentRoutes from './document.routes.js';
import feedbackRoutes from './feedback.routes.js';
import practiceRoutes from './practice.routes.js';
import progressRoutes from './progress.routes.js';
import qaRoutes from './qa.routes.js';
import questionRoutes from './question.routes.js';
import quizRoutes from './quiz.routes.js';
import reportRoutes from './report.routes.js';
import parentRoutes from './parent.routes.js';
import socraticRoutes from './socratic.routes.js';
import recommendationRoutes from './recommendation.routes.js';
import topicRoutes from './topic.routes.js';   
import adminRoutes from './admin.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/classes', classRoutes);
router.use('/', documentRoutes);
router.use('/', qaRoutes);
router.use('/', feedbackRoutes);
router.use('/', contentRoutes);
router.use('/', questionRoutes);
router.use('/', quizRoutes);
router.use('/', practiceRoutes);
router.use('/', progressRoutes);
router.use('/', reportRoutes);
router.use('/', topicRoutes);
router.use('/', recommendationRoutes);
router.use('/', parentRoutes);
router.use('/', socraticRoutes);
export default router;