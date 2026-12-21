// ChromaDB: upsert/delete/query theo classId + scope (standard | personal) + ownerId
import { getChunkCollection } from '../../config/chroma.js';

/**
 * @param {{id:string, embedding:number[], text:string,
 *          classId:string, documentId:string, chunkIndex:number,
 *          pageNumber?:number|null, scope?:string, ownerId?:string|null}[]} items
 */
export async function upsertChunks(items) {
  if (!items.length) return;
  const collection = await getChunkCollection();
  await collection.upsert({
    ids: items.map((i) => i.id),
    embeddings: items.map((i) => i.embedding),
    documents: items.map((i) => i.text),
    metadatas: items.map((i) => ({
      classId: i.classId,
      documentId: i.documentId,
      chunkIndex: i.chunkIndex,
      pageNumber: i.pageNumber ?? 0,
      scope: i.scope ?? 'standard',
      // Chroma không nhận null
      ownerId: i.ownerId ?? '',
      topicId: i.topicId ?? '',
    })),
  });
}

/** Chroma yêu cầu $and/$or có ít nhất 2 phần tử, nên dựng điều kiện thủ công. */
function buildWhere({ classId, studentId, topicId }) {
  const standard = {
    $and: [{ classId }, { scope: 'standard' }, ...(topicId ? [{ topicId }] : [])],
  };
  if (!studentId) return standard;
  // Tài liệu cá nhân của chính học sinh luôn được tìm, bất kể đang lọc theo bài nào
  const personal = { $and: [{ classId }, { scope: 'personal' }, { ownerId: studentId }] };
  return { $or: [standard, personal] };
}

export async function deleteByDocument(documentId) {
  const collection = await getChunkCollection();
  await collection.delete({ where: { documentId } });
}

export async function listIdsByDocument(documentId) {
  const collection = await getChunkCollection();
  const res = await collection.get({ where: { documentId }, include: [] });
  return res.ids;
}

/**
 * top-K trong kho chuẩn của môn + (nếu có studentId) tài liệu cá nhân của chính học sinh.
 */
export async function queryChunks({ embedding, classId, studentId = null, topicId = null, topK, documentId= null  }) {
  const collection = await getChunkCollection();
  const res = await collection.query({
    queryEmbeddings: [embedding],
    nResults: topK,
        where: documentId ? { $and: [{ classId }, { documentId }] } : buildWhere({ classId, studentId, topicId }),
    include: ['documents', 'metadatas', 'distances'],
  });

  const ids = res.ids[0] ?? [];
  return ids.map((id, i) => {
    const meta = res.metadatas[0][i] ?? {};
    const distance = res.distances[0][i] ?? 1;
    return {
      id,
      text: res.documents[0][i] ?? '',
      score: Math.max(0, Math.min(1, 1 - distance)),
      documentId: meta.documentId,
      chunkIndex: meta.chunkIndex,
      pageNumber: meta.pageNumber ? meta.pageNumber : null,
    };
  });
}

export async function listAllVectorIds() {
  const collection = await getChunkCollection();
  const byDocument = new Map();
  const PAGE = 500;

  for (let offset = 0; ; offset += PAGE) {
    const res = await collection.get({ limit: PAGE, offset, include: ['metadatas'] });
    res.ids.forEach((id, i) => {
      const documentId = res.metadatas[i]?.documentId ?? '(không rõ)';
      if (!byDocument.has(documentId)) byDocument.set(documentId, []);
      byDocument.get(documentId).push(id);
    });
    if (res.ids.length < PAGE) break;
  }
  return byDocument;
}