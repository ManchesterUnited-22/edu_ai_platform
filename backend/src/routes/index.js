// Gom routes /api/v1 (chỉ học sinh)
import { Router } from 'express';
import authRoutes from './auth.routes.js';
import classRoutes from './class.routes.js';
import documentRoutes from './document.routes.js';
import practiceRoutes from './practice.routes.js';
import progressRoutes from './progress.routes.js';
import qaRoutes from './qa.routes.js';
import recommendationRoutes from './recommendation.routes.js';
import socraticRoutes from './socratic.routes.js';
import topicRoutes from './topic.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use('/classes', classRoutes);
router.use('/', documentRoutes);
router.use('/', qaRoutes);
router.use('/', practiceRoutes);
router.use('/', progressRoutes);
router.use('/', topicRoutes);
router.use('/', recommendationRoutes);
router.use('/', socraticRoutes);

export default router;