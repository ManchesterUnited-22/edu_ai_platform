// Chủ đề yếu (từ PostgreSQL) + chủ đề tiên quyết -> gợi ý ôn tập kèm chunk đã publish.
import defaultPrisma from '../../config/db.js';
import { getStudentProgress } from '../progress/progressService.js';
import { collectPrerequisites } from './prerequisiteService.js';

const MAX_DEPTH = 4;
const MAX_CHUNKS_PER_TOPIC = 2;
const EXCERPT = 400;

/** Các cặp {topicId, chunkId} của tài liệu ĐÃ PUBLISH, suy ra từ câu hỏi (topic + sourceChunkId). */
async function loadChunkTopicPairs(prisma, documentWhere = {}) {
  const questions = await prisma.question.findMany({
    where: {
      topic: { not: null },
      sourceChunkId: { not: null },
      sourceChunk: { document: { publishStatus: 'published', ...documentWhere } },
    },
    select: { classId: true, topic: true, sourceChunkId: true },
  });
  if (questions.length === 0) return [];

  const topics = await prisma.topic.findMany({
    where: { classId: { in: [...new Set(questions.map((q) => q.classId))] } },
    select: { id: true, classId: true, name: true },
  });
  const idByKey = new Map(topics.map((t) => [`${t.classId}|${t.name}`, t.id]));

  const pairs = new Map();
  for (const q of questions) {
    const topicId = idByKey.get(`${q.classId}|${q.topic}`);
    if (topicId) pairs.set(`${topicId}|${q.sourceChunkId}`, { topicId, chunkId: q.sourceChunkId });
  }
  return [...pairs.values()];
}

async function loadSource(prisma, classId, weakIds, edges) {
  const prereqOf = new Map(weakIds.map((id) => [id, collectPrerequisites(edges, id, MAX_DEPTH)]));
  const pairs = await loadChunkTopicPairs(prisma, { classId });
  const chunkIdsOf = new Map();
  for (const { topicId, chunkId } of pairs) {
    if (!chunkIdsOf.has(topicId)) chunkIdsOf.set(topicId, []);
    chunkIdsOf.get(topicId).push(chunkId);
  }
  return { prereqOf, chunkIdsOf };
}

export async function getRecommendations({ studentId, classId }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;

  const { weakTopics } = await getStudentProgress({ studentId, classId }, deps);
  if (weakTopics.length === 0) return { recommendations: [] };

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

  const source = await loadSource(prisma, classId, weakIds, edges);

  const wantedChunkIds = [...new Set([...source.chunkIdsOf.values()].flat())];
  const chunks = wantedChunkIds.length
    ? await prisma.chunk.findMany({
        where: { id: { in: wantedChunkIds }, document: { classId, publishStatus: 'published' } },
        select: { id: true, text: true, pageNumber: true, document: { select: { fileName: true } } },
      })
    : [];
  const chunkById = new Map(chunks.map((c) => [c.id, c]));

  const recommendations = weakTopics.map((weak) => {
    const topicId = idByName.get(weak.topic);
    // Nền tảng sâu nhất ôn trước, chủ đề yếu ôn cuối
    const prerequisites = (source.prereqOf.get(topicId) ?? []).sort((a, b) => b.depth - a.depth);
    const order = topicId ? [...prerequisites.map((p) => p.id), topicId] : [];

    const materials = order.flatMap((id) =>
      (source.chunkIdsOf.get(id) ?? [])
        .map((chunkId) => chunkById.get(chunkId))
        .filter(Boolean)
        .slice(0, MAX_CHUNKS_PER_TOPIC)
        .map((c) => ({
          topic: nameById.get(id),
          chunkId: c.id,
          fileName: c.document.fileName,
          pageNumber: c.pageNumber,
          excerpt: c.text.slice(0, EXCERPT),
        })),
    );
    return {
      topic: weak.topic,
      accuracy: weak.accuracy,
      reviewFirst: prerequisites.map((p) => ({ topic: nameById.get(p.id), depth: p.depth })),
      materials,
    };
  });
  return { recommendations };
}