export type ReviewFilters = { subjectId?: string; sessionId?: string; search?: string; status?: string };
export type TextReviewInput = { score?: number; feedback?: string; revision: number; finalize?: boolean; acceptSuggestion?: boolean; rejectSuggestion?: boolean };

export type AiSuggestionPreviewStatus = 'READY' | 'INVALID_JSON' | 'INVALID_SCHEMA' | 'NOT_FOUND' | 'NOT_TEXT' | 'OUT_OF_RANGE' | 'DUPLICATE' | 'ALREADY_FINAL';
export type AiSuggestionPreviewRow = {
  line: number;
  status: AiSuggestionPreviewStatus;
  message: string;
  attemptQuestionId?: string;
  suggestedScore?: number;
  maxPoints?: number;
  prompt?: string;
};
export type AiSuggestionPreview = { rows: AiSuggestionPreviewRow[]; ready: number; issues: number };
export type AiSuggestionImportResult = { imported: number; failures: Array<{ line: number; message: string }> };

export interface GradingPort {
  gradeSubmittedAttempt(attemptId: string): Promise<{ status: string; autoScore: unknown; submittedAt: Date | null }>;
  listReviewQueue(filters: ReviewFilters): Promise<unknown>;
  getAttemptReview(attemptId: string): Promise<unknown>;
  saveTextReview(adminId: string, attemptQuestionId: string, input: TextReviewInput): Promise<unknown>;
  exportAiJsonl(): Promise<string>;
  previewAiJsonl(content: string): Promise<AiSuggestionPreview>;
  importAiJsonl(adminId: string, content: string): Promise<AiSuggestionImportResult>;
  listSessionResults(sessionId: string): Promise<unknown>;
  releaseResults(adminId: string, sessionId: string): Promise<unknown>;
  exportSessionResultsCsv(sessionId: string): Promise<string>;
}
