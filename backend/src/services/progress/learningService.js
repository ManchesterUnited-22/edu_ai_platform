// Lộ trình học: tiến độ theo cây Chương → Bài và danh sách bài đến hạn ôn lại
import defaultPrisma from '../../config/db.js';

const clock = (deps) => (deps.now ?? (() => new Date()))();
const percentOf = (done, total) => (total ? Math.round((done / total) * 100) : 0);

export async function getLearningMap({ studentId, classId }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;
  const now = clock(deps);

  const [topics, progress, mastery] = await Promise.all([
    prisma.topic.findMany({
      where: { classId },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, parentId: true },
    }),
    prisma.lessonProgress.findMany({
      where: { studentId, topic: { classId } },
      select: { topicId: true, status: true, bestScore: true },
    }),
    prisma.topicMastery.findMany({
      where: { studentId, topic: { classId } },
      select: { topicId: true, wrongCount: true, nextReviewAt: true },
    }),
  ]);
  const progressOf = new Map(progress.map((p) => [p.topicId, p]));
  const masteryOf = new Map(mastery.map((m) => [m.topicId, m]));

  const lessonView = (t) => {
    const p = progressOf.get(t.id);
    const m = masteryOf.get(t.id);
    return {
      id: t.id,
      name: t.name,
      status: p?.status ?? 'not_started',
      bestScore: p?.bestScore ?? 0,
      wrongCount: m?.wrongCount ?? 0,
      reviewDue: Boolean(m?.nextReviewAt && m.nextReviewAt <= now),
    };
  };

  const chapters = topics
    .filter((t) => !t.parentId)
    .map((chapter) => {
      const lessons = topics.filter((t) => t.parentId === chapter.id).map(lessonView);
      const completed = lessons.filter((l) => l.status === 'completed').length;
      return {
        id: chapter.id,
        name: chapter.name,
        lessons,
        completed,
        total: lessons.length,
        percent: percentOf(completed, lessons.length),
      };
    });

  const total = chapters.reduce((s, c) => s + c.total, 0);
  const completed = chapters.reduce((s, c) => s + c.completed, 0);
  return { chapters, summary: { completed, total, percent: percentOf(completed, total) } };
}

/** Các bài đã đến hạn ôn lại, bài quá hạn lâu nhất đứng trước. */
export async function getReviewDue({ studentId, classId }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;
  const now = clock(deps);

  const rows = await prisma.topicMastery.findMany({
    where: { studentId, topic: { classId }, nextReviewAt: { lte: now } },
    orderBy: { nextReviewAt: 'asc' },
    take: 20,
    select: {
      correctCount: true,
      wrongCount: true,
      nextReviewAt: true,
      topic: { select: { id: true, name: true } },
    },
  });

  return {
    due: rows.map((r) => ({
      topicId: r.topic.id,
      name: r.topic.name,
      correctCount: r.correctCount,
      wrongCount: r.wrongCount,
      dueSince: r.nextReviewAt,
    })),
  };
}