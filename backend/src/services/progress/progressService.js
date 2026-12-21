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

export const ACTIVITY_DAYS = 28;
export const TREND_SIZE = 5;
const DAY_MS = 86_400_000;
const VN_OFFSET_MS = 7 * 3_600_000;
const vnDay = (date) => Math.floor((date.getTime() + VN_OFFSET_MS) / DAY_MS);

/** So điểm trung bình 5 quiz gần nhất với 5 quiz trước đó; null nếu chưa đủ 10 quiz. */
export function scoreTrend(scores) {
  if (scores.length < TREND_SIZE * 2) return null;
  const last = mean(scores.slice(-TREND_SIZE));
  const previous = mean(scores.slice(-TREND_SIZE * 2, -TREND_SIZE));
  return round2(last - previous);
}

/** Số quiz mỗi ngày (giờ VN) trong 28 ngày qua và chuỗi ngày học liên tiếp. */
export function summarizeActivity(dates, now) {
  const perDay = new Map();
  for (const d of dates) perDay.set(vnDay(d), (perDay.get(vnDay(d)) ?? 0) + 1);

  const today = vnDay(now);
  // Hôm nay chưa làm thì chuỗi vẫn còn, tính từ hôm qua
  let day = perDay.has(today) ? today : today - 1;
  let streak = 0;
  for (; perDay.has(day); day -= 1) streak += 1;

  const days = Array.from({ length: ACTIVITY_DAYS }, (_, i) => {
    const n = today - (ACTIVITY_DAYS - 1) + i;
    return { date: new Date(n * DAY_MS).toISOString().slice(0, 10), count: perDay.get(n) ?? 0 };
  });
  return { streak, days };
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
  const topicIds = new Map(); // tên bài -> id, để mở quiz ôn đúng bài
  practices.forEach((p, i) => {
        // Môn tự tạo chưa có bài học thì gom theo tên tài liệu nguồn
    const questions = p.questions.map((q) => ({ ...q, topic: q.topic ?? q.source?.fileName ?? null }));
    const { details } = gradeAnswers(questions, p.answers ?? {});
    const byTopic = summarizeByTopic(details);
    for (const q of p.questions) if (q.topic && q.topicId) topicIds.set(q.topic, q.topicId);
    mergeTopicStats(stats, byTopic);
    if (i >= firstRecent) mergeTopicStats(recentStats, byTopic);
  });
  const withId = (t) => ({ ...t, topicId: topicIds.get(t.topic) ?? null });
  const weakTopics = toTopicList(recentStats).filter((t) => t.weak).map(withId);
  // Cờ `weak` của mọi danh sách đều theo các quiz gần nhất để giao diện không mâu thuẫn
  const weakNames = new Set(weakTopics.map((t) => t.topic));
  const topics = toTopicList(stats).map((t) => ({ ...withId(t), weak: weakNames.has(t.topic) }));
  const scores = practices.map((p) => p.score ?? 0);

  return {
    practice: {
      count: practices.length,
      average: mean(scores),
      trend: scoreTrend(scores),
      recent: practices
        .slice(-10)
        .map((p) => ({ id: p.id, topic: p.topic, score: p.score, submittedAt: p.submittedAt })),
    },
    topics,
    weakTopics,
    activity: summarizeActivity(practices.map((p) => p.submittedAt), (deps.now ?? (() => new Date()))()),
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