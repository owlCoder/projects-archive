-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "archivedAt" TIMESTAMP(3),
ADD COLUMN     "createdByAdminId" TEXT;

-- AlterTable
ALTER TABLE "QuestionRevision" ADD COLUMN     "createdByAdminId" TEXT,
ADD COLUMN     "tagsJson" JSONB;
