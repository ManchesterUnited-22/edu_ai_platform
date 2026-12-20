// [HS] Quiz luyện tập (giới hạn/ngày)
import { Router } from 'express';
import { create, detail, list, submit } from '../controllers/practice.controller.js';
import { authenticate } from '../middlewares/auth.js';
import { requireClassMember } from '../middlewares/classAccess.js';
import { validate } from '../middlewares/validate.js';
import { createPracticeSchema, submitPracticeSchema } from '../validators/practice.validator.js';

const router = Router();

router.post('/classes/:classId/practice', authenticate, requireClassMember, validate(createPracticeSchema), create);
router.get('/classes/:classId/practice', authenticate, requireClassMember, list);
router.get('/practice/:practiceId', authenticate, detail);
router.post('/practice/:practiceId/submit', authenticate, validate(submitPracticeSchema), submit);

export default router;