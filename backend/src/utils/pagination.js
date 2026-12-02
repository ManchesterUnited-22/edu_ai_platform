/** Đọc ?page=&pageSize= an toàn; mặc định rộng để giao diện cũ vẫn chạy bình thường. */
export function parsePagination(query = {}, { defaultSize = 100, maxSize = 200 } = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(maxSize, Math.max(1, Number.parseInt(query.pageSize, 10) || defaultSize));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
