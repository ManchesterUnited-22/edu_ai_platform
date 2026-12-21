// Chủ đề yếu + chủ đề tiên quyết -> gợi ý ôn tập kèm đoạn tài liệu chuẩn của đúng bài đó.
import defaultPrisma from '../../config/db.js';
import { getStudentProgress } from '../progress/progressService.js';
import { collectPrerequisites } from './prerequisiteService.js';

const MAX_DEPTH = 4;
const MAX_CHUNKS_PER_TOPIC = 2;
const EXCERPT = 400;

/** topicId -> vài đoạn đầu của tài liệu chuẩn đã xuất bản gắn với bài đó. */
async function loadChunksByTopic(prisma, classId, topicIds) {
  if (topicIds.length === 0) return new Map();
  const rows = await prisma.chunk.findMany({
    where: {
      document: { classId, scope: 'standard', publishStatus: 'published', topicId: { in: topicIds } },
    },
    orderBy: [{ documentId: 'asc' }, { chunkIndex: 'asc' }],
    select: {
      id: true,
      text: true,
      pageNumber: true,
      document: { select: { id: true,topicId: true, fileName: true } },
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
  const prereqOf = new Map(weakIds.map((id) => [id, collectPrerequisites(edges, id, MAX_DEPTH)]));

  const wanted = new Set(weakIds);
  for (const list of prereqOf.values()) list.forEach((p) => wanted.add(p.id));
  const chunksByTopic = await loadChunksByTopic(prisma, classId, [...wanted]);

  const recommendations = weakTopics.map((weak) => {
    const topicId = idByName.get(weak.topic);
    // Nền tảng sâu nhất ôn trước, chủ đề yếu ôn cuối
    const prerequisites = (prereqOf.get(topicId) ?? []).sort((a, b) => b.depth - a.depth);
    const order = topicId ? [...prerequisites.map((p) => p.id), topicId] : [];

        const materials = order.flatMap((id) =>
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
  return { recommendations };
}