// Vector search top-K, lọc đúng môn + scope (standard published | personal của HS)
import defaultPrisma from '../../config/db.js';
import { env } from '../../config/env.js';
import { embedQuery as defaultEmbedQuery } from './embedder.js';
import * as defaultStore from './vectorStore.js';

/**
 * @returns {Promise<{id:string,text:string,score:number,documentId:string,chunkIndex:number,
 *   pageNumber:number|null,fileName:string,topicId:string|null,topicName:string|null,scope:string}[]>}
 */
export async function retrieve({ question, classId, studentId = null, topK = env.TOP_K }, deps = {}) {
  const prisma = deps.prisma ?? defaultPrisma;
  const embedQuery = deps.embedQuery ?? defaultEmbedQuery;
  const store = deps.store ?? defaultStore;

  const embedding = await embedQuery(question);
  const hits = await store.queryChunks({ embedding, classId, studentId, topK });
  if (hits.length === 0) return [];

  const documents = await prisma.document.findMany({
    where: {
      id: { in: [...new Set(hits.map((h) => h.documentId))] },
      classId,
      OR: [
        { scope: 'standard', publishStatus: 'published' },
        ...(studentId
          ? [{ scope: 'personal', uploaderId: studentId, processStatus: 'ready' }]
          : []),
      ],
    },
    select: {
      id: true,
      fileName: true,
      topicId: true,
      scope: true,
      topic: { select: { name: true } },
    },
  });
  const infoById = new Map(documents.map((d) => [d.id, d]));

  return hits
    .filter((h) => infoById.has(h.documentId))
    .map((h) => {
      const d = infoById.get(h.documentId);
      return {
        ...h,
        fileName: d.fileName,
        topicId: d.topicId ?? null,
        topicName: d.topic?.name ?? null,
        scope: d.scope,
      };
    })
    .sort((a, b) => b.score - a.score);
}