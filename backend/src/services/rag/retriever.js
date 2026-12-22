// Vector search, lọc đúng môn (+ bài) + scope (standard published | personal của HS)
import defaultPrisma from '../../config/db.js';
import { env } from '../../config/env.js';
import { embedQuery as defaultEmbedQuery } from './embedder.js';
import * as defaultStore from './vectorStore.js';
import { sampleChunks } from '../generation/sourceChunks.js';
const CANDIDATE_FACTOR = 2; // lấy dư ứng viên rồi gộp/lọc, cuối cùng cắt còn topK
const MIN_OVERLAP = 20;

/** Nối hai đoạn liền kề, bỏ phần chồng lấn (hậu tố của a trùng tiền tố của b). */
function joinOverlap(a, b) {
  const max = Math.min(a.length, b.length);
  for (let len = max; len >= MIN_OVERLAP; len -= 1) {
    if (a.endsWith(b.slice(0, len))) return a + b.slice(len);
  }
  return `${a} ${b}`;
}

/**
 * Gộp các hit có chunkIndex liên tiếp trong cùng tài liệu thành một đoạn dài hơn.
 * Điểm = điểm cao nhất trong nhóm; id/chunkIndex/trang lấy theo đoạn đầu nhóm.
 */
export function mergeAdjacent(hits) {
  const byDoc = new Map();
  for (const h of hits) {
    if (!byDoc.has(h.documentId)) byDoc.set(h.documentId, []);
    byDoc.get(h.documentId).push(h);
  }

  const merged = [];
  for (const group of byDoc.values()) {
    group.sort((a, b) => a.chunkIndex - b.chunkIndex);
    let cur = null;
    let last = -2;
    for (const h of group) {
      if (cur && h.chunkIndex === last + 1) {
        cur.text = joinOverlap(cur.text, h.text);
        cur.score = Math.max(cur.score, h.score);
      } else {
        if (cur) merged.push(cur);
        cur = { ...h };
      }
      last = h.chunkIndex;
    }
    if (cur) merged.push(cur);
  }
  return merged;
}

/**
 * @returns {Promise<{id:string,text:string,score:number,documentId:string,chunkIndex:number,
 *   pageNumber:number|null,fileName:string,topicId:string|null,topicName:string|null,scope:string}[]>}
 */
export async function retrieve(
  { question, classId, studentId = null, topicId = null, documentId = null, wholeDocument = true, topK = env.TOP_K },
  deps = {},
) {
  const prisma = deps.prisma ?? defaultPrisma;
    if (documentId && wholeDocument) {
    const rows = await prisma.chunk.findMany({
      where: {
        documentId,
        document: {
          classId,
          
          OR: [{ scope: 'personal', uploaderId: studentId }, { scope: 'standard', publishStatus: 'published' }],
        },
      },
      orderBy: { chunkIndex: 'asc' },
      select: {
        id: true, documentId: true, chunkIndex: true, pageNumber: true, text: true,
        document: { select: { fileName: true, scope: true } },
      },
    });
    return sampleChunks(rows, 30_000).map(({ document, ...c }) => ({
      ...c, score: 1, fileName: document.fileName, scope: document.scope, topicId: null, topicName: null,
    }));
  }
  const embedQuery = deps.embedQuery ?? defaultEmbedQuery;
  const store = deps.store ?? defaultStore;

  const embedding = await embedQuery(question);
  const hits = await store.queryChunks({
    embedding,
    classId,
    studentId,
    topicId,
    documentId,
    topK: topK * CANDIDATE_FACTOR,
  });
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

  const visible = hits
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
    });

  return mergeAdjacent(visible)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}