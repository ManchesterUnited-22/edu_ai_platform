// Tiến độ học tập: điểm theo thời gian và chủ đề yếu (từ quiz luyện tập)
import defaultPrisma from '../../config/db.js';
import { gradeAnswers, summarizeByTopic } from '../quiz/scoring.js';

/** Chủ đề bị coi là yếu khi đúng dưới 60% (và đã có đủ số câu để kết luận). */
export const WEAK_ACCURACY = 0.6;
export const MIN_ANSWERS = 3;
export const RECENT_QUIZZES_FOR_WEAK = 5; // chỉ xét 5 quiz gần nhất để xác định chủ đề yếu

const round2 = (n) => Math.round(n * 100) / 100;

export const mean = (values) =>
  values.length ? round2(values.reduce((sum, v) => sum + v, 0) / values.length) : null;

/** Cộng dồn thống kê theo chủ đề: { "Quang hợp": {correct, total} }. */
export function mergeTopicStats(target, source) {
  for (const [topic, { correct, total }] of Object.entries(source)) {
    target[topic] ??= { correct: 0, total: 0 };
    target[topic].correct += correct;
    target[topic].total += total;
  }
  return target;
}

/** Biến thống kê thành danh sách có tỉ lệ đúng, sắp từ yếu nhất; gắn cờ `weak`. */
export function toTopicList(stats, { weakAccuracy = WEAK_ACCURACY, minAnswers = MIN_ANSWERS } = {}) {
  return Object.entries(stats)
    .map(([topic, { correct, total }]) => {
      const accuracy = total ? round2(correct / total) : 0;
      return { topic, correct, total, accuracy, weak: total >= minAnswers && accuracy < weakAccuracy };
    })
    .sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
}

export async function getStudentProgress({ studentId, classId }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;

  const practices = await prisma.practiceQuiz.findMany({
    where: { studentId, classId, submittedAt: { not: null } },
    orderBy: { submittedAt: 'asc' },
    select: { id: true, topic: true, score: true, questions: true, answers: true, submittedAt: true },
  });

  const stats = {}; // toàn bộ lịch sử
  const recentStats = {}; // chỉ các quiz gần nhất, dùng để xác định chủ đề yếu
  const firstRecent = practices.length - RECENT_QUIZZES_FOR_WEAK;
  practices.forEach((p, i) => {
    const { details } = gradeAnswers(p.questions, p.answers ?? {});
    const byTopic = summarizeByTopic(details);
    mergeTopicStats(stats, byTopic);
    if (i >= firstRecent) mergeTopicStats(recentStats, byTopic);
  });
  const topics = toTopicList(stats);

  return {
    practice: {
      count: practices.length,
      average: mean(practices.map((p) => p.score ?? 0)),
      recent: practices
        .slice(-10)
        .map((p) => ({ id: p.id, topic: p.topic, score: p.score, submittedAt: p.submittedAt })),
    },
    topics,
    weakTopics: toTopicList(recentStats).filter((t) => t.weak),
  };
}

/** Lịch sử làm quiz luyện tập của học sinh trong một môn, mới nhất trước. Chỉ ĐỌC. */
export async function getMyHistory({ studentId, classId }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;

  const practices = await prisma.practiceQuiz.findMany({
    where: { studentId, classId, submittedAt: { not: null } },
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: { id: true, topic: true, score: true, createdAt: true, submittedAt: true },
  });

  const history = practices.map((p) => ({
    type: 'practice',
    id: p.id,
    title: p.topic ? `Luyện tập: ${p.topic}` : 'Luyện tập',
    status: 'submitted',
    score: p.score,
    startedAt: p.createdAt,
    submittedAt: p.submittedAt,
  }));
  return { history };
}