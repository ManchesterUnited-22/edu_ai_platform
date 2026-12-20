// Cây chủ đề (Chương → Bài) và quan hệ tiên quyết của một môn học.
// Chỉ đọc: nội dung cây do script seed nạp.
import defaultPrisma from '../../config/db.js';

export async function listTopics({ classId }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;
  const [topics, prerequisites] = await Promise.all([
    prisma.topic.findMany({
      where: { classId },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, parentId: true, position: true },
    }),
    prisma.topicPrerequisite.findMany({
      where: { topic: { classId } },
      select: { topicId: true, prerequisiteId: true },
    }),
  ]);
  return { topics, prerequisites };
}