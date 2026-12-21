// Prisma giả lưu trong bộ nhớ, đủ dùng để test máy trạng thái xuất bản mà không cần Postgres
export function createFakePrisma({ documents = [], chunks = [] } = {}) {
  const db = {
    documents: documents.map((d) => ({ scope: 'standard', ...d })),
    chunks: chunks.map((c) => ({ embeddingId: null, pageNumber: null, ...c })),
  };

  const match = (row, where = {}) => {
    if (!where || Object.keys(where).length === 0) return true;
    if (where.OR) return where.OR.some((clause) => match(row, clause));
    if (where.AND) return where.AND.every((clause) => match(row, clause));
    return Object.entries(where).every(([key, cond]) => {
      if (cond && typeof cond === 'object' && 'in' in cond) return cond.in.includes(row[key]);
      if (cond && typeof cond === 'object' && 'equals' in cond) return row[key] === cond.equals;
      return row[key] === cond;
    });
  };

  const prisma = {
    db,
    failTransaction: false,
    document: {
      findUnique: async ({ where }) => {
        const d = db.documents.find((x) => match(x, where));
        return d ? { ...d } : null;
      },
      findMany: async ({ where } = {}) =>
        db.documents
          .filter((d) => match(d, where))
          .map((d) => ({
            ...d,
            chunks: db.chunks.filter((c) => c.documentId === d.id).map((c) => ({ id: c.id })),
            topic: d.topic ?? null,
          })),
      updateMany: async ({ where, data }) => {
        const rows = db.documents.filter((d) => match(d, where));
        rows.forEach((r) => Object.assign(r, data));
        return { count: rows.length };
      },
      update: async ({ where, data }) => {
        const row = db.documents.find((d) => match(d, where));
        Object.assign(row, data);
        return { ...row };
      },
    },
    chunk: {
      findMany: async ({ where } = {}) =>
        db.chunks
          .filter((c) => match(c, where))
          .sort((a, b) => a.chunkIndex - b.chunkIndex)
          .map((c) => ({ ...c })),
      findFirst: async ({ where }) => {
        const c = db.chunks.find((x) => match(x, where));
        return c ? { ...c } : null;
      },
      update: async ({ where, data }) => {
        const row = db.chunks.find((c) => match(c, where));
        Object.assign(row, data);
        return { ...row };
      },
      updateMany: async ({ where, data }) => {
        const rows = db.chunks.filter((c) => match(c, where));
        rows.forEach((r) => Object.assign(r, data));
        return { count: rows.length };
      },
    },
    $executeRaw: async (strings, ...values) => {
      db.chunks.filter((c) => c.documentId === values[0]).forEach((c) => {
        c.embeddingId = c.id;
      });
    },
    $transaction: async (arg) => {
      if (prisma.failTransaction) throw new Error('DB lỗi giữa chừng');
      return typeof arg === 'function' ? arg(prisma) : Promise.all(arg);
    },
  };
  return prisma;
}

/** Vector DB giả trong bộ nhớ (cùng giao diện với vectorStore.js). */
export function createFakeStore() {
  const byDoc = new Map();
  return {
    byDoc,
    deleteByDocument: async (documentId) => {
      byDoc.delete(documentId);
    },
    upsertChunks: async (items) => {
      items.forEach((i) => {
        if (!byDoc.has(i.documentId)) byDoc.set(i.documentId, new Map());
        byDoc.get(i.documentId).set(i.id, i);
      });
    },
    listAllVectorIds: async () =>
      new Map([...byDoc].map(([docId, items]) => [docId, [...items.keys()]])),
  };
}