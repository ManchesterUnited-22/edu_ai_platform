// [HS] Danh sách môn học (kho chuẩn)
import { Router } from 'express';
import { getClass, listClasses, createClass } from '../controllers/class.controller.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();

router.use(authenticate);
router.get('/', listClasses);
router.get('/:classId', getClass);
router.post('/', createClass);
export default router;