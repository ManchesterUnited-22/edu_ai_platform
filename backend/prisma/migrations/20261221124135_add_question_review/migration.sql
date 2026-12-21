/*
  Warnings:

  - A unique constraint covering the columns `[ownerId,subject]` on the table `Class` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "Class" ADD COLUMN     "ownerId" TEXT,
ALTER COLUMN "gradeLevel" DROP NOT NULL;

-- CreateTable
CREATE TABLE "QuestionReview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "wrongCount" INTEGER NOT NULL DEFAULT 0,
    "correctStreak" INTEGER NOT NULL DEFAULT 0,
    "lastAnswerMs" INTEGER,
    "lastReviewedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextReviewAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mastered" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "QuestionReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuestionReview_userId_nextReviewAt_idx" ON "QuestionReview"("userId", "nextReviewAt");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionReview_userId_questionId_key" ON "QuestionReview"("userId", "questionId");

-- CreateIndex
CREATE UNIQUE INDEX "Class_ownerId_subject_key" ON "Class"("ownerId", "subject");

-- AddForeignKey
ALTER TABLE "Class" ADD CONSTRAINT "Class_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
