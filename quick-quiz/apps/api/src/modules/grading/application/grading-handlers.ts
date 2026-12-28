import type { GradingPort, ReviewFilters, TextReviewInput } from '../domain/grading-port.js';

export class ListReviewQueue { constructor(private readonly port: GradingPort) {} execute(filters: ReviewFilters) { return this.port.listReviewQueue(filters); } }
export class GetAttemptReview { constructor(private readonly port: GradingPort) {} execute(attemptId: string) { return this.port.getAttemptReview(attemptId); } }
export class SaveQuestionReview { constructor(private readonly port: GradingPort) {} execute(adminId: string, questionId: string, input: TextReviewInput) { return this.port.saveTextReview(adminId, questionId, input); } }
export class ExportAiReview { constructor(private readonly port: GradingPort) {} execute() { return this.port.exportAiJsonl(); } }
export class PreviewAiReview { constructor(private readonly port: GradingPort) {} execute(content: string) { return this.port.previewAiJsonl(content); } }
export class ImportAiReview { constructor(private readonly port: GradingPort) {} execute(adminId: string, content: string) { return this.port.importAiJsonl(adminId, content); } }
export class ListResults { constructor(private readonly port: GradingPort) {} execute(sessionId: string) { return this.port.listSessionResults(sessionId); } }

type ResultReleaseRow = {
  status?: string;
  gradingStatus?: string;
  session?: { resultReleaseMode?: string };
};

export class ResultReleaseError extends Error {
  constructor(public readonly code: 'RESULTS_NOT_READY' | 'RESULTS_HIDDEN', message: string) {
    super(message);
    this.name = 'ResultReleaseError';
  }
}

export class ReleaseResults {
  constructor(private readonly port: GradingPort) {}

  async execute(adminId: string, sessionId: string) {
    const rows = await this.port.listSessionResults(sessionId) as ResultReleaseRow[];
    const relevant = rows.filter((row) => row.status !== 'INVALIDATED');
    if (!relevant.length) throw new ResultReleaseError('RESULTS_NOT_READY', 'Nema predatih pokušaja za objavu rezultata.');
    if (relevant[0]?.session?.resultReleaseMode === 'HIDDEN') throw new ResultReleaseError('RESULTS_HIDDEN', 'Način objave rezultata je podešen na „Skriveno“. Promenite politiku objave pre objavljivanja.');
    const unfinished = relevant.some((row) => row.status === 'IN_PROGRESS' || !['AUTO_GRADED', 'GRADED'].includes(row.gradingStatus ?? ''));
    if (unfinished) throw new ResultReleaseError('RESULTS_NOT_READY', 'Ocenjivanje mora biti završeno za sve pokušaje pre objavljivanja rezultata.');
    return this.port.releaseResults(adminId, sessionId);
  }
}

export class ExportResultsCsv { constructor(private readonly port: GradingPort) {} execute(sessionId: string) { return this.port.exportSessionResultsCsv(sessionId); } }
