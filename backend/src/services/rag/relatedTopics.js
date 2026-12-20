// Gợi ý các bài học liên quan, suy ra từ những đoạn tài liệu gần nghĩa nhất

/** @returns {{id:string, name:string}[]} tối đa `limit` bài, không trùng, theo thứ tự gần nghĩa giảm dần */
export function relatedTopicsFrom(hits, limit = 3) {
  const seen = new Map();
  for (const hit of hits) {
    if (hit.topicId && hit.topicName && !seen.has(hit.topicId)) {
      seen.set(hit.topicId, { id: hit.topicId, name: hit.topicName });
    }
    if (seen.size >= limit) break;
  }
  return [...seen.values()];
}