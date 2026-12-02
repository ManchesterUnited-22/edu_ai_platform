import 'dotenv/config';
import bcrypt from 'bcryptjs';
import prisma from '../src/config/db.js';

const [email, password] = process.argv.slice(2);

try {
  if (email && password && password.length >= 8) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing && existing.role !== 'admin') {
      console.log('Email này đang thuộc tài khoản không phải admin, hãy dùng email khác.');
    } else {
      const passwordHash = await bcrypt.hash(password, 10);
      await prisma.user.upsert({
        where: { email },
        update: { passwordHash, status: 'active', tokenVersion: { increment: 1 } },
        create: { email, passwordHash, fullName: 'Quản trị viên', role: 'admin', status: 'active' },
      });
      console.log(`Đã đặt mật khẩu cho admin: ${email}`);
    }
  } else if (email) {
    console.log('Mật khẩu phải có ít nhất 8 ký tự.');
  }

  console.log('Danh sách admin:', await prisma.user.findMany({
    where: { role: 'admin' },
    select: { email: true, status: true },
  }));
} finally {
  await prisma.$disconnect();
}