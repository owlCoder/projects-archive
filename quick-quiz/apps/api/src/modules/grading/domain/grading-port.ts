export type ReviewFilters = { subjectId?: string; sessionId?: string; search?: string; status?: string };
export type TextReviewInput = { score?: number; feedback?: string; revision: number; finalize?: boolean; acceptSuggestion?: boolean };

export interface GradingPort {
  gradeSubmittedAttempt(attemptId: string): Promise<{ status: string; autoScore: unknown; submittedAt: Date | null }>;
  listReviewQueue(filters: ReviewFilters): Promise<unknown>;
  getAttemptReview(attemptId: string): Promise<unknown>;
  saveTextReview(adminId: string, attemptQuestionId: string, input: TextReviewInput): Promise<unknown>;
  exportAiJsonl(): Promise<string>;
  importAiJsonl(adminId: string, content: string): Promise<unknown>;
  listSessionResults(sessionId: string): Promise<unknown>;
  releaseResults(adminId: string, sessionId: string): Promise<unknown>;
  exportSessionResultsCsv(sessionId: string): Promise<string>;
}
