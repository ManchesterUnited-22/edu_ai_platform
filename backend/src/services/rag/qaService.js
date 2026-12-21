import defaultPrisma from '../../config/db.js';
import { answerQuestion } from './pipeline.js';
import { env } from '../../config/env.js';
/** Vài lượt hỏi đáp gần đây (cũ -> mới) để hiểu câu hỏi nối tiếp. Lỗi thì coi như không có. */
async function loadRecentHistory({ studentId, classId }, prisma) {
  try {
    const since = new Date(Date.now() - env.QA_HISTORY_WINDOW_MIN * 60_000);
    const rows = await prisma.qaLog.findMany({
      where: { studentId, classId, refused: false, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: env.QA_HISTORY_TURNS,
      select: { question: true, answer: true },
    });
    return rows.reverse();
  } catch {
    return [];
  }
}

export async function askQuestion({ studentId, classId, question, topicId = null, documentId = null }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;

  const history = deps.history ?? (await loadRecentHistory({ studentId, classId }, prisma));
  const result = await answerQuestion(
    { question, classId, studentId, topicId, documentId, history },
    documentId ? { ...deps, threshold: 0.45 } : deps,
  );

  const log = await prisma.qaLog.create({
    data: {
      studentId,
      classId,
      question,
      answer: result.answer,
      citations: result.citations,
      topScore: result.topScore,
      refused: result.refused,
    },
    select: { id: true },
  });

  return {
    qaLogId: log.id,
    answer: result.answer,
    citations: result.citations,
    citationsInferred: result.inferred,
    refused: result.refused,
    refusalReason: result.reason,
    topScore: result.topScore,
    searchQuery: result.searchQuery,
    relatedTopics: result.relatedTopics ?? [],
  };
}

export async function listHistory({ studentId, classId, limit = 50 }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;
  return prisma.qaLog.findMany({
    where: { classId, studentId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      question: true,
      answer: true,
      citations: true,
      topScore: true,
      refused: true,
      createdAt: true,
    },
  });
}