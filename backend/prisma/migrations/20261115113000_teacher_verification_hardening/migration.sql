ALTER TYPE "SecurityEventType" ADD VALUE 'teacher_verification_document_view';

ALTER TABLE "User"
  ADD COLUMN "institutionEmail" TEXT;
