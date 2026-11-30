import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;
// Hash giả để email không tồn tại cũng tốn thời gian như email có thật (chống dò email qua thời gian phản hồi)
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', SALT_ROUNDS);

export const hashPassword = (password) => bcrypt.hash(password, SALT_ROUNDS);

export const verifyPassword = (password, passwordHash) =>
  bcrypt.compare(password, passwordHash);

/** Luôn trả false, nhưng vẫn tốn thời gian băm như một lần kiểm tra mật khẩu thật. */
export const burnPasswordCheck = async (password) => {
  await bcrypt.compare(password, DUMMY_HASH);
  return false;
};