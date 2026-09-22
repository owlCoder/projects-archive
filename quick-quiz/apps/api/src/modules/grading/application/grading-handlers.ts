import type { GradingPort, ReviewFilters, TextReviewInput } from '../domain/grading-port.js';

export class ListReviewQueue { constructor(private readonly port: GradingPort) {} execute(filters: ReviewFilters) { return this.port.listReviewQueue(filters); } }
export class GetAttemptReview { constructor(private readonly port: GradingPort) {} execute(attemptId: string) { return this.port.getAttemptReview(attemptId); } }
export class SaveQuestionReview { constructor(private readonly port: GradingPort) {} execute(adminId: string, questionId: string, input: TextReviewInput) { return this.port.saveTextReview(adminId, questionId, input); } }
export class ExportAiReview { constructor(private readonly port: GradingPort) {} execute() { return this.port.exportAiJsonl(); } }
export class PreviewAiReview { constructor(private readonly port: GradingPort) {} execute(content: string) { return this.port.previewAiJsonl(content); } }
export class ImportAiReview { constructor(private readonly port: GradingPort) {} execute(adminId: string, content: string) { return this.port.importAiJsonl(adminId, content); } }
export class ListResults { constructor(private readonly port: GradingPort) {} execute(sessionId: string) { return this.port.listSessionResults(sessionId); } }
export class ReleaseResults { constructor(private readonly port: GradingPort) {} execute(adminId: string, sessionId: string) { return this.port.releaseResults(adminId, sessionId); } }
export class ExportResultsCsv { constructor(private readonly port: GradingPort) {} execute(sessionId: string) { return this.port.exportSessionResultsCsv(sessionId); } }
