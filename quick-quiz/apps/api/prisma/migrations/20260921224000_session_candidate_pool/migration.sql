-- A QuestionRevision may be eligible for more than one template rule.
-- Freeze those rule-specific memberships independently so scheduling remains auditable.
DROP INDEX IF EXISTS "ExamSessionCandidate_examSessionId_revisionId_key";
CREATE UNIQUE INDEX "ExamSessionCandidate_examSessionId_revisionId_ruleOrderIndex_key"
  ON "ExamSessionCandidate"("examSessionId", "revisionId", "ruleOrderIndex");
