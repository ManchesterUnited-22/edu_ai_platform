// Hạn mức hỏi-đáp theo ngày (giờ Việt Nam) cho mỗi học sinh, tính trên mọi lớp
import defaultPrisma from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { nextResetVN, startOfDayVN } from '../utils/quota.js';

/** `deps` chỉ để test: prisma, limit, now. */
export const createQaDailyQuota = (deps = {}) => async (req, res, next) => {
  try {
    const prisma = deps.prisma ?? defaultPrisma;
    const limit = deps.limit ?? env.QA_PER_DAY;
    const now = (deps.now ?? (() => new Date()))();

    const used = await prisma.qaLog.count({
      where: { studentId: req.user.id, createdAt: { gte: startOfDayVN(now) } },
    });

    res.setHeader('X-Daily-Quota-Limit', String(limit));
    res.setHeader('X-Daily-Quota-Remaining', String(Math.max(0, limit - used)));

    if (used >= limit) {
      res.setHeader('Retry-After', String(Math.ceil((nextResetVN(now) - now) / 1000)));
      throw new AppError(
        `Bạn đã dùng hết ${limit} lượt hỏi hôm nay. Hạn mức làm mới lúc 00:00 (giờ Việt Nam).`,
        429,
        'DAILY_QUOTA_EXCEEDED',
      );
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

export const qaDailyQuota = createQaDailyQuota();
