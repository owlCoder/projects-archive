-- CreateEnum
CREATE TYPE "QuestionReviewStatus" AS ENUM ('PENDING', 'AUTO_GRADED', 'NEEDS_REVIEW', 'AI_SUGGESTION', 'ASSISTANT_FINAL');

-- CreateTable
CREATE TABLE "QuestionGrade" (
    "id" TEXT NOT NULL,
    "attemptQuestionId" TEXT NOT NULL,
    "autoScore" DECIMAL(6,2),
    "assistantScore" DECIMAL(6,2),
    "finalScore" DECIMAL(6,2),
    "maxPoints" DECIMAL(6,2) NOT NULL,
    "feedback" TEXT,
    "reviewStatus" "QuestionReviewStatus" NOT NULL DEFAULT 'PENDING',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "reviewedByAdminId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "aiSuggestedScore" DECIMAL(6,2),
    "aiSuggestedFeedback" TEXT,
    "aiReasoningSummary" TEXT,
    "aiImportedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QuestionGrade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttemptResultSession" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "AttemptResultSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "QuestionGrade_attemptQuestionId_key" ON "QuestionGrade"("attemptQuestionId");

-- CreateIndex
CREATE INDEX "QuestionGrade_reviewStatus_updatedAt_idx" ON "QuestionGrade"("reviewStatus", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AttemptResultSession_tokenHash_key" ON "AttemptResultSession"("tokenHash");

-- CreateIndex
CREATE INDEX "AttemptResultSession_attemptId_revokedAt_idx" ON "AttemptResultSession"("attemptId", "revokedAt");

-- AddForeignKey
ALTER TABLE "QuestionGrade" ADD CONSTRAINT "QuestionGrade_attemptQuestionId_fkey" FOREIGN KEY ("attemptQuestionId") REFERENCES "AttemptQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttemptResultSession" ADD CONSTRAINT "AttemptResultSession_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "Attempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "ExamSessionCandidate_examSessionId_revisionId_ruleOrderIndex_ke" RENAME TO "ExamSessionCandidate_examSessionId_revisionId_ruleOrderInde_key";
