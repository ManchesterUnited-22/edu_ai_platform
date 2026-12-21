// Chủ đề yếu -> gợi ý ôn tập kèm đoạn tài liệu và câu đã sai
import defaultPrisma from '../../config/db.js';
import { getStudentProgress } from '../progress/progressService.js';
import { collectPrerequisites } from './prerequisiteService.js';

const MAX_DEPTH = 4;
const MAX_CHUNKS_PER_TOPIC = 2;
const EXCERPT = 400;

async function loadChunksByTopic(prisma, classId, topicIds) {
  if (topicIds.length === 0) return new Map();
  const rows = await prisma.chunk.findMany({
    where: {
      document: { classId, scope: 'standard', publishStatus: 'published', topicId: { in: topicIds } },
    },
    orderBy: [{ documentId: 'asc' }, { chunkIndex: 'asc' }],
    select: {
      id: true, text: true, pageNumber: true,
      document: { select: { id: true, topicId: true, fileName: true } },
    },
  });
  const byTopic = new Map();
  for (const row of rows) {
    const list = byTopic.get(row.document.topicId) ?? [];
    if (list.length < MAX_CHUNKS_PER_TOPIC) list.push(row);
    byTopic.set(row.document.topicId, list);
  }
  return byTopic;
}

/** Câu sai trong 5 quiz đã nộp gần nhất, mỗi câu chỉ lấy một lần. */
async function loadMistakes(prisma, studentId, classId) {
  const quizzes = await prisma.practiceQuiz.findMany({
    where: { studentId, classId, submittedAt: { not: null } },
    orderBy: { submittedAt: 'desc' },
    take: 5,
    select: { questions: true, answers: true },
  });
  const seen = new Set();
  return quizzes.flatMap(({ questions, answers }) =>
    questions.filter((q) => {
      if (answers?.[q.id] === q.correctIndex || seen.has(q.text)) return false;
      seen.add(q.text);
      return true;
    }).map((q) => ({
      id: q.id,
      topic: q.topic ?? q.source?.fileName ?? 'Khác',
      text: q.text,
      answer: q.options[q.correctIndex],
      chosen: q.options[answers?.[q.id]] ?? null,
      explanation: q.explanation ?? null,
      chunkId: q.source?.chunkId ?? null,
    })),
  );
}

/** Các đoạn tài liệu làm căn cứ cho những câu đã sai. */
async function loadCitedChunks(prisma, classId, chunkIds) {
  if (chunkIds.length === 0) return [];
  const rows = await prisma.chunk.findMany({
    where: { id: { in: chunkIds }, document: { classId } },
    select: { id: true, text: true, pageNumber: true, document: { select: { id: true, fileName: true } } },
  });
  return rows.map((c) => ({
    chunkId: c.id,
    documentId: c.document.id,
    fileName: c.document.fileName,
    pageNumber: c.pageNumber,
    excerpt: c.text.slice(0, EXCERPT),
  }));
}

export async function getRecommendations({ studentId, classId }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;

  const { weakTopics } = await getStudentProgress({ studentId, classId }, deps);
  const mistakes = await loadMistakes(prisma, studentId, classId);
  if (weakTopics.length === 0) return { recommendations: [], mistakes };
  const cited = await loadCitedChunks(
    prisma, classId, [...new Set(mistakes.map((m) => m.chunkId).filter(Boolean))],
  );

  const [topics, edges] = await Promise.all([
    prisma.topic.findMany({ where: { classId }, select: { id: true, name: true } }),
    prisma.topicPrerequisite.findMany({
      where: { topic: { classId } },
      select: { topicId: true, prerequisiteId: true },
    }),
  ]);
  const idByName = new Map(topics.map((t) => [t.name, t.id]));
  const nameById = new Map(topics.map((t) => [t.id, t.name]));

  const weakIds = weakTopics.map((w) => idByName.get(w.topic)).filter(Boolean);
  const prereqOf = new Map(weakIds.map((id) => [id, collectPrerequisites(edges, id, MAX_DEPTH)]));
  const wanted = new Set(weakIds);
  for (const list of prereqOf.values()) list.forEach((p) => wanted.add(p.id));
  const chunksByTopic = await loadChunksByTopic(prisma, classId, [...wanted]);

  const recommendations = weakTopics.map((weak) => {
    const topicId = idByName.get(weak.topic);
    const prerequisites = (prereqOf.get(topicId) ?? []).sort((a, b) => b.depth - a.depth);
    const order = topicId ? [...prerequisites.map((p) => p.id), topicId] : [];
    const lessonMaterials = order.flatMap((id) =>
      (chunksByTopic.get(id) ?? []).map((c) => ({
        topicId: id,
        topic: nameById.get(id),
        documentId: c.document.id,
        chunkId: c.id,
        fileName: c.document.fileName,
        pageNumber: c.pageNumber,
        excerpt: c.text.slice(0, EXCERPT),
      })),
    );
    // Không có tài liệu chuẩn theo bài thì dùng các đoạn của câu đã sai
    const wrongIds = new Set(mistakes.filter((m) => m.topic === weak.topic).map((m) => m.chunkId));
    const materials = lessonMaterials.length
      ? lessonMaterials
      : cited.filter((c) => wrongIds.has(c.chunkId)).slice(0, 3).map((c) => ({ ...c, topic: weak.topic }));

    return {
      topicId: topicId ?? null,
      topic: weak.topic,
      accuracy: weak.accuracy,
      correct: weak.correct,
      total: weak.total,
      reviewFirst: prerequisites.map((p) => ({ topicId: p.id, topic: nameById.get(p.id), depth: p.depth })),
      materials,
    };
  });
  return { recommendations, mistakes };
}