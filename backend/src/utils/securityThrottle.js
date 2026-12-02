// Giới hạn tần suất GHI sự kiện bảo mật lặp lại (cùng khóa) để client spam không làm phình DB.
// Lưu trong bộ nhớ tiến trình: mất khi restart, không chia sẻ giữa nhiều instance (đủ để chống flood).
const WINDOW_MS = 10 * 60 * 1000;
const MAX_KEYS = 5000;
const lastSeen = new Map();

/** true nếu nên ghi sự kiện này; false nếu cùng khóa vừa được ghi trong cửa sổ thời gian. */
export function shouldRecord(key, now = Date.now(), windowMs = WINDOW_MS) {
  const last = lastSeen.get(key);
  if (last !== undefined && now - last < windowMs) return false;

  lastSeen.delete(key); // xóa rồi set để khóa này xuống cuối thứ tự chèn
  lastSeen.set(key, now);
  while (lastSeen.size > MAX_KEYS) lastSeen.delete(lastSeen.keys().next().value);
  return true;
}

export const resetSecurityThrottle = () => lastSeen.clear(); // dùng trong test
