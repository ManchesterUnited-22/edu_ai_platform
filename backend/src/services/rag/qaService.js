// Hỏi-đáp của học sinh: chạy pipeline RAG, lưu nhật ký và lịch sử
import defaultPrisma from '../../config/db.js';
import { answerQuestion } from './pipeline.js';

export async function askQuestion({ studentId, classId, question }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;

  const result = await answerQuestion({ question, classId }, deps);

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
    refused: result.refused,
    refusalReason: result.reason,
    topScore: result.topScore,
  };
}

/** Học sinh xem lịch sử hỏi-đáp của chính mình. */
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