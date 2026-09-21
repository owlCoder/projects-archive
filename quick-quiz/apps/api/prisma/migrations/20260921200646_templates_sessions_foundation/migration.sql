-- CreateEnum
CREATE TYPE "TemplateStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'OPEN', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RosterMode" AS ENUM ('ALL_ACTIVE_ENROLLMENTS', 'SELECTED_STUDENTS');

-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN     "lastLoginAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "AttemptQuestion" ADD COLUMN     "sourceRevisionId" TEXT;

-- AlterTable
ALTER TABLE "ExamSession" ADD COLUMN     "antiCheatPolicyJson" JSONB,
ADD COLUMN     "createdByAdminId" TEXT,
ADD COLUMN     "passcodeEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "passcodeVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "rosterMode" "RosterMode" NOT NULL DEFAULT 'ALL_ACTIVE_ENROLLMENTS',
ADD COLUMN     "status" "SessionStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "templateVersionId" TEXT;

-- CreateTable
CREATE TABLE "ExamTemplate" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "TemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "currentVersionId" TEXT,
    "createdByAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExamTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamTemplateVersion" (
    "id" TEXT NOT NULL,
    "examTemplateId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "questionCount" INTEGER NOT NULL,
    "maxScore" DECIMAL(8,2) NOT NULL,
    "shuffleQuestions" BOOLEAN NOT NULL DEFAULT true,
    "shuffleOptions" BOOLEAN NOT NULL DEFAULT true,
    "createdByAdminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "ExamTemplateVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamTemplateRule" (
    "id" TEXT NOT NULL,
    "templateVersionId" TEXT NOT NULL,
    "orderIndex" INTEGER NOT NULL,
    "count" INTEGER NOT NULL,
    "pointsEach" DECIMAL(6,2) NOT NULL,
    "topicFilter" TEXT,
    "questionTypesJson" JSONB,
    "difficultyMin" INTEGER,
    "difficultyMax" INTEGER,
    "requiredTagsJson" JSONB,
    "excludedTagsJson" JSONB,

    CONSTRAINT "ExamTemplateRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamSessionStudent" (
    "id" TEXT NOT NULL,
    "examSessionId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "isEligible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamSessionStudent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExamSessionCandidate" (
    "id" TEXT NOT NULL,
    "examSessionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "ruleOrderIndex" INTEGER NOT NULL,
    "pointsEach" DECIMAL(6,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExamSessionCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExamTemplate_subjectId_status_idx" ON "ExamTemplate"("subjectId", "status");

-- CreateIndex
CREATE INDEX "ExamTemplateVersion_examTemplateId_publishedAt_idx" ON "ExamTemplateVersion"("examTemplateId", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExamTemplateVersion_examTemplateId_versionNumber_key" ON "ExamTemplateVersion"("examTemplateId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ExamTemplateRule_templateVersionId_orderIndex_key" ON "ExamTemplateRule"("templateVersionId", "orderIndex");

-- CreateIndex
CREATE UNIQUE INDEX "ExamSessionStudent_examSessionId_studentId_key" ON "ExamSessionStudent"("examSessionId", "studentId");

-- CreateIndex
CREATE INDEX "ExamSessionCandidate_examSessionId_ruleOrderIndex_idx" ON "ExamSessionCandidate"("examSessionId", "ruleOrderIndex");

-- CreateIndex
CREATE UNIQUE INDEX "ExamSessionCandidate_examSessionId_revisionId_key" ON "ExamSessionCandidate"("examSessionId", "revisionId");

-- CreateIndex
CREATE INDEX "ExamSession_status_opensAt_idx" ON "ExamSession"("status", "opensAt");

-- AddForeignKey
ALTER TABLE "ExamSession" ADD CONSTRAINT "ExamSession_templateVersionId_fkey" FOREIGN KEY ("templateVersionId") REFERENCES "ExamTemplateVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamSession" ADD CONSTRAINT "ExamSession_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamTemplate" ADD CONSTRAINT "ExamTemplate_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamTemplate" ADD CONSTRAINT "ExamTemplate_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamTemplateVersion" ADD CONSTRAINT "ExamTemplateVersion_examTemplateId_fkey" FOREIGN KEY ("examTemplateId") REFERENCES "ExamTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamTemplateRule" ADD CONSTRAINT "ExamTemplateRule_templateVersionId_fkey" FOREIGN KEY ("templateVersionId") REFERENCES "ExamTemplateVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamSessionStudent" ADD CONSTRAINT "ExamSessionStudent_examSessionId_fkey" FOREIGN KEY ("examSessionId") REFERENCES "ExamSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamSessionStudent" ADD CONSTRAINT "ExamSessionStudent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExamSessionCandidate" ADD CONSTRAINT "ExamSessionCandidate_examSessionId_fkey" FOREIGN KEY ("examSessionId") REFERENCES "ExamSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
