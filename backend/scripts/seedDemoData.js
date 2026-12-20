import bcrypt from 'bcryptjs';
import prisma from '../src/config/db.js';

const COURSES = [
  {
    gradeLevel: 12,
    subject: 'Toán',
    name: 'Toán 12',
    chapters: [
      {
        name: 'Chương 1. Ứng dụng đạo hàm',
        lessons: ['Tính đơn điệu của hàm số', 'Cực trị của hàm số'],
      },
    ],
  },
];

const ensureTopic = (classId, name, parentId, position) =>
  prisma.topic.upsert({
    where: { classId_name: { classId, name } },
    update: { parentId, position },
    create: { classId, name, parentId, position },
  });

async function seed() {
  await prisma.user.upsert({
    where: { email: 'student@example.com' },
    update: { fullName: 'Học sinh Demo' },
    create: {
      email: 'student@example.com',
      passwordHash: bcrypt.hashSync('Student123!', 10),
      fullName: 'Học sinh Demo',
    },
  });

  for (const course of COURSES) {
    const cls = await prisma.class.upsert({
      where: { gradeLevel_subject: { gradeLevel: course.gradeLevel, subject: course.subject } },
      update: { name: course.name },
      create: { name: course.name, subject: course.subject, gradeLevel: course.gradeLevel },
    });
    for (const [ci, chapter] of course.chapters.entries()) {
      const chapterTopic = await ensureTopic(cls.id, chapter.name, null, ci + 1);
      for (const [li, lesson] of chapter.lessons.entries()) {
        await ensureTopic(cls.id, lesson, chapterTopic.id, li + 1);
      }
    }
  }
  console.log('Seed xong');
}

seed().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());