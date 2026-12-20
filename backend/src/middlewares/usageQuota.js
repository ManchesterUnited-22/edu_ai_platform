// Hạn mức dùng AI theo ngày (giờ Việt Nam), đếm theo từng loại tính năng bằng bảng AiUsage
import defaultPrisma from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { nextResetVN, startOfDayVN } from '../utils/quota.js';

/** `deps` chỉ để test: prisma, now. */
export const createUsageQuota = ({ kind, limit, label }, deps = {}) => async (req, res, next) => {
  try {
    const prisma = deps.prisma ?? defaultPrisma;
    const now = (deps.now ?? (() => new Date()))();

    const used = await prisma.aiUsage.count({
      where: { userId: req.user.id, kind, createdAt: { gte: startOfDayVN(now) } },
    });

    res.setHeader('X-Daily-Quota-Limit', String(limit));
    res.setHeader('X-Daily-Quota-Remaining', String(Math.max(0, limit - used - 1)));

    if (used >= limit) {
      res.setHeader('Retry-After', String(Math.ceil((nextResetVN(now) - now) / 1000)));
      throw new AppError(
        `Bạn đã dùng hết ${limit} lượt ${label} hôm nay. Hạn mức làm mới lúc 00:00 (giờ Việt Nam).`,
        429,
        'DAILY_QUOTA_EXCEEDED',
      );
    }

    await prisma.aiUsage.create({ data: { userId: req.user.id, kind } });
    return next();
  } catch (error) {
    return next(error);
  }
};

export const socraticDailyQuota = createUsageQuota({
  kind: 'socratic',
  limit: env.SOCRATIC_PER_DAY,
  label: 'gia sư Socratic',
});
export const uploadDailyQuota = createUsageQuota({
  kind: 'upload',
  limit: env.UPLOADS_PER_DAY,
  label: 'tải tài liệu lên',
});
