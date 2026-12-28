import { Prisma } from '@prisma/client';
import { stringify } from 'csv-stringify/sync';
import { prisma } from '../../../infrastructure/prisma.js';
import { aggregateScore, isTextQuestion, scoreSnapshotChoice, type ChoiceKey } from '../domain/grading.js';
import type { AiSuggestionImportResult, AiSuggestionPreview, AiSuggestionPreviewRow, GradingPort, ReviewFilters, TextReviewInput } from '../domain/grading-port.js';

const object = (value: Prisma.JsonValue | null | undefined): Record<string, unknown> => value !== null && value !== undefined && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const jsonl = (rows: unknown[]) => rows.map((row) => JSON.stringify(row)).join('\n');
const staleReviewError = () => new Error('Ovaj pregled je u međuvremenu izmenio drugi asistent. Osvežite stranicu pre čuvanja.');

type ParsedSuggestion = { line: number; attemptQuestionId: string; suggestedScore: number; suggestedFeedback?: string; reasoningSummary?: string };
type ParsedLine = { line: number; status?: 'INVALID_JSON' | 'INVALID_SCHEMA'; message?: string; suggestion?: ParsedSuggestion };

function parseAiJsonl(content: string): ParsedLine[] {
  const parsed: ParsedLine[] = [];
  const lines = content.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index]!.trim();
    if (!raw) continue;
    const line = index + 1;
    try {
      const value = JSON.parse(raw) as unknown;
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        parsed.push({ line, status: 'INVALID_SCHEMA', message: 'Svaki red mora da sadrži tačno jedan JSON objekat.' });
        continue;
      }
      const row = value as Record<string, unknown>;
      if (row.schemaVersion !== 1 || typeof row.attemptQuestionId !== 'string' || !row.attemptQuestionId.trim() || typeof row.suggestedScore !== 'number' || !Number.isFinite(row.suggestedScore)) {
        parsed.push({ line, status: 'INVALID_SCHEMA', message: 'Očekuju se schemaVersion 1, attemptQuestionId i brojčani suggestedScore.' });
        continue;
      }
      parsed.push({
        line,
        suggestion: {
          line,
          attemptQuestionId: row.attemptQuestionId,
          suggestedScore: row.suggestedScore,
          ...(typeof row.suggestedFeedback === 'string' ? { suggestedFeedback: row.suggestedFeedback } : {}),
          ...(typeof row.reasoningSummary === 'string' ? { reasoningSummary: row.reasoningSummary } : {}),
        },
      });
    } catch {
      parsed.push({ line, status: 'INVALID_JSON', message: 'Red ne sadrži ispravan JSON.' });
    }
  }
  return parsed;
}

function previewFailure(line: ParsedLine): AiSuggestionPreviewRow {
  return { line: line.line, status: line.status ?? 'INVALID_SCHEMA', message: line.message ?? 'AI predlog nije ispravan.' };
}

export async function gradeSubmittedAttempt(attemptId: string) {
  return prisma.$transaction(async (db) => {
    const attempt = await db.attempt.findUniqueOrThrow({ where: { id: attemptId }, include: { questions: { include: { answer: true, grade: true } } } });
    for (const question of attempt.questions) {
      const presentation = object(question.presentationSnapshotJson);
      const key = object(question.gradingSnapshotJson).key as ChoiceKey | undefined;
      if (isTextQuestion(presentation)) {
        if (question.grade) await db.questionGrade.update({ where: { id: question.grade.id }, data: { maxPoints: question.maxPoints } });
        else await db.questionGrade.create({ data: { attemptQuestionId: question.id, maxPoints: question.maxPoints, reviewStatus: 'NEEDS_REVIEW' } });
        continue;
      }
      const score = key ? scoreSnapshotChoice(object(question.answer?.answerJson), key, Number(question.maxPoints)) : 0;
      await db.questionGrade.upsert({
        where: { attemptQuestionId: question.id },
        update: { autoScore: score, finalScore: score, maxPoints: question.maxPoints, reviewStatus: 'AUTO_GRADED' },
        create: { attemptQuestionId: question.id, autoScore: score, finalScore: score, maxPoints: question.maxPoints, reviewStatus: 'AUTO_GRADED' },
      });
    }
    const grades = await db.questionGrade.findMany({ where: { question: { attemptId } } });
    const needsReview = grades.some((grade) => grade.finalScore === null);
    const autoScore = grades.reduce((sum, grade) => sum + Number(grade.autoScore ?? 0), 0);
    const finalScore = aggregateScore(grades.map((grade) => ({ finalScore: grade.finalScore === null ? null : Number(grade.finalScore) })));
    const hasManual = grades.some((grade) => grade.reviewStatus === 'ASSISTANT_FINAL');
    return db.attempt.update({ where: { id: attemptId }, data: { autoScore, finalScore: needsReview ? null : finalScore, gradingStatus: needsReview ? 'NEEDS_REVIEW' : hasManual ? 'GRADED' : 'AUTO_GRADED' } });
  });
}

export async function listReviewQueue(filters: ReviewFilters) {
  return prisma.attempt.findMany({
    where: {
      ...(filters.sessionId ? { examSessionId: filters.sessionId } : {}),
      ...(filters.subjectId ? { session: { subjectId: filters.subjectId } } : {}),
      ...(filters.status ? { gradingStatus: filters.status as never } : {}),
      ...(filters.search ? { student: { OR: [{ indexCanonical: { contains: filters.search, mode: 'insensitive' } }, { firstName: { contains: filters.search, mode: 'insensitive' } }, { lastName: { contains: filters.search, mode: 'insensitive' } }] } } : {}),
    },
    include: { student: true, session: { include: { subject: true } }, questions: { include: { grade: true } }, events: true },
    orderBy: { submittedAt: 'asc' },
  });
}

export async function getAttemptReview(attemptId: string) {
  return prisma.attempt.findUnique({ where: { id: attemptId }, include: { student: true, session: { include: { subject: true } }, events: true, questions: { orderBy: { orderIndex: 'asc' }, include: { answer: true, grade: true } } } });
}

async function finalizeAttemptIfReady(db: Prisma.TransactionClient, attemptId: string, adminId: string) {
  const grades = await db.questionGrade.findMany({ where: { question: { attemptId } } });
  if (grades.some((grade) => grade.finalScore === null)) return;
  const finalScore = aggregateScore(grades.map((grade) => ({ finalScore: Number(grade.finalScore) })));
  const autoScore = grades.reduce((sum, grade) => sum + Number(grade.autoScore ?? 0), 0);
  const manualScore = grades.reduce((sum, grade) => sum + Number(grade.assistantScore ?? 0), 0);
  await db.attempt.update({ where: { id: attemptId }, data: { autoScore, manualScore, finalScore, gradingStatus: 'GRADED' } });
  await db.auditEvent.create({ data: { actorAdminId: adminId, action: 'ATTEMPT_GRADING_FINALIZED', entityType: 'Attempt', entityId: attemptId, metadataJson: { finalScore } } });
}

export async function saveTextReview(adminId: string, attemptQuestionId: string, input: TextReviewInput) {
  return prisma.$transaction(async (db) => {
    const question = await db.attemptQuestion.findUniqueOrThrow({ where: { id: attemptQuestionId }, include: { attempt: true, grade: true } });
    if (!isTextQuestion(object(question.presentationSnapshotJson))) throw new Error('Ručno se pregledaju samo tekstualna pitanja.');
    const grade = question.grade ?? await db.questionGrade.create({ data: { attemptQuestionId, maxPoints: question.maxPoints, reviewStatus: 'NEEDS_REVIEW' } });
    if (grade.revision !== input.revision) throw staleReviewError();

    if (input.rejectSuggestion) {
      if (grade.reviewStatus !== 'AI_SUGGESTION') throw new Error('Ne postoji AI predlog koji može da se odbije.');
      const changed = await db.questionGrade.updateMany({
        where: { id: grade.id, revision: input.revision },
        data: { aiSuggestedScore: null, aiSuggestedFeedback: null, aiReasoningSummary: null, aiImportedAt: null, reviewStatus: 'NEEDS_REVIEW', revision: { increment: 1 } },
      });
      if (changed.count !== 1) throw staleReviewError();
      const next = await db.questionGrade.findUniqueOrThrow({ where: { id: grade.id } });
      await db.auditEvent.create({ data: { actorAdminId: adminId, action: 'AI_SUGGESTION_REJECTED', entityType: 'AttemptQuestion', entityId: attemptQuestionId } });
      return next;
    }

    if (input.acceptSuggestion && grade.aiSuggestedScore === null) throw new Error('Ne postoji AI predlog koji može da se prihvati.');
    const score = input.score ?? (input.acceptSuggestion ? Number(grade.aiSuggestedScore) : grade.assistantScore === null ? undefined : Number(grade.assistantScore));
    if (score === undefined || !Number.isFinite(score) || score < 0 || score > Number(question.maxPoints)) throw new Error('Broj poena mora da bude između 0 i maksimalnog broja poena za pitanje.');
    const feedback = input.feedback ?? (input.acceptSuggestion ? grade.aiSuggestedFeedback : grade.feedback) ?? null;
    const hadAiSuggestion = grade.reviewStatus === 'AI_SUGGESTION';
    const changed = await db.questionGrade.updateMany({
      where: { id: grade.id, revision: input.revision },
      data: {
        assistantScore: score,
        finalScore: input.finalize ? score : grade.finalScore,
        feedback,
        reviewStatus: input.finalize ? 'ASSISTANT_FINAL' : 'NEEDS_REVIEW',
        reviewedByAdminId: adminId,
        reviewedAt: new Date(),
        revision: { increment: 1 },
      },
    });
    if (changed.count !== 1) throw staleReviewError();
    const next = await db.questionGrade.findUniqueOrThrow({ where: { id: grade.id } });
    if (hadAiSuggestion) {
      await db.auditEvent.create({ data: { actorAdminId: adminId, action: input.acceptSuggestion ? 'AI_SUGGESTION_ACCEPTED' : 'AI_SUGGESTION_EDITED', entityType: 'AttemptQuestion', entityId: attemptQuestionId, metadataJson: { score } } });
    }
    await db.auditEvent.create({ data: { actorAdminId: adminId, action: input.finalize ? 'QUESTION_GRADE_FINALIZED' : 'QUESTION_GRADE_SAVED', entityType: 'AttemptQuestion', entityId: attemptQuestionId, metadataJson: { score, revision: next.revision } } });
    await finalizeAttemptIfReady(db, question.attemptId, adminId);
    return next;
  });
}

export async function exportAiJsonl() {
  const rows = await prisma.attemptQuestion.findMany({ where: { grade: { reviewStatus: { in: ['NEEDS_REVIEW', 'AI_SUGGESTION'] } }, attempt: { status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] } } }, include: { answer: true, grade: true } });
  return jsonl(rows.map((question) => {
    const presentation = object(question.presentationSnapshotJson);
    const grading = object(question.gradingSnapshotJson);
    return { schemaVersion: 1, attemptId: question.attemptId, attemptQuestionId: question.id, studentResponse: object(question.answer?.answerJson).text ?? '', question: { prompt: presentation.prompt, helperText: presentation.helperText ?? null, maxPoints: Number(question.maxPoints) }, rubric: grading.rubric ?? { criteria: [] } };
  }));
}

export async function previewAiJsonl(content: string): Promise<AiSuggestionPreview> {
  const parsed = parseAiJsonl(content);
  const suggestions = parsed.flatMap((line) => line.suggestion ? [line.suggestion] : []);
  const counts = new Map<string, number>();
  for (const suggestion of suggestions) counts.set(suggestion.attemptQuestionId, (counts.get(suggestion.attemptQuestionId) ?? 0) + 1);
  const questions = suggestions.length ? await prisma.attemptQuestion.findMany({ where: { id: { in: suggestions.map((item) => item.attemptQuestionId) } }, include: { grade: true } }) : [];
  const byId = new Map(questions.map((question) => [question.id, question]));
  const rows: AiSuggestionPreviewRow[] = parsed.map((line) => {
    if (!line.suggestion) return previewFailure(line);
    const suggestion = line.suggestion;
    const base = { line: suggestion.line, attemptQuestionId: suggestion.attemptQuestionId, suggestedScore: suggestion.suggestedScore };
    if ((counts.get(suggestion.attemptQuestionId) ?? 0) > 1) return { ...base, status: 'DUPLICATE', message: 'Isto pitanje iz pokušaja pojavljuje se više puta u uvozu.' };
    const question = byId.get(suggestion.attemptQuestionId);
    if (!question) return { ...base, status: 'NOT_FOUND', message: 'Pitanje iz pokušaja nije pronađeno.' };
    const presentation = object(question.presentationSnapshotJson);
    const detail = { ...base, maxPoints: Number(question.maxPoints), ...(typeof presentation.prompt === 'string' ? { prompt: presentation.prompt } : {}) };
    if (!isTextQuestion(presentation)) return { ...detail, status: 'NOT_TEXT', message: 'AI predlozi su dozvoljeni samo za SHORT_TEXT i LONG_TEXT odgovore.' };
    if (suggestion.suggestedScore < 0 || suggestion.suggestedScore > Number(question.maxPoints)) return { ...detail, status: 'OUT_OF_RANGE', message: `Predloženi broj poena mora da bude između 0 i ${Number(question.maxPoints)}.` };
    if (question.grade?.reviewStatus === 'ASSISTANT_FINAL') return { ...detail, status: 'ALREADY_FINAL', message: 'Ovo pitanje je već konačno ocenio asistent.' };
    return { ...detail, status: 'READY', message: 'Predlog je spreman za uvoz i naknadni pregled asistenta.' };
  });
  const ready = rows.filter((row) => row.status === 'READY').length;
  return { rows, ready, issues: rows.length - ready };
}

export async function importAiJsonl(adminId: string, content: string): Promise<AiSuggestionImportResult> {
  const preview = await previewAiJsonl(content);
  if (!preview.rows.length) return { imported: 0, failures: [{ line: 0, message: 'Nisu dostavljeni JSONL zapisi sa AI predlozima.' }] };
  if (preview.issues) return { imported: 0, failures: preview.rows.filter((row) => row.status !== 'READY').map((row) => ({ line: row.line, message: row.message })) };
  const suggestions = parseAiJsonl(content).flatMap((line) => line.suggestion ? [line.suggestion] : []);
  try {
    const imported = await prisma.$transaction(async (db) => {
      const questions = await db.attemptQuestion.findMany({ where: { id: { in: suggestions.map((item) => item.attemptQuestionId) } }, include: { grade: true } });
      const byId = new Map(questions.map((question) => [question.id, question]));
      for (const suggestion of suggestions) {
        const question = byId.get(suggestion.attemptQuestionId);
        if (!question || !isTextQuestion(object(question.presentationSnapshotJson))) throw new Error(`Cilj AI predloga ${suggestion.attemptQuestionId} više nije dostupan za pregled.`);
        if (suggestion.suggestedScore < 0 || suggestion.suggestedScore > Number(question.maxPoints)) throw new Error(`Broj poena u AI predlogu za ${suggestion.attemptQuestionId} više nije dozvoljen.`);
        if (question.grade?.reviewStatus === 'ASSISTANT_FINAL') throw new Error(`Pitanje ${suggestion.attemptQuestionId} je konačno ocenjeno nakon pregleda uvoza.`);
      }
      for (const suggestion of suggestions) {
        const question = byId.get(suggestion.attemptQuestionId)!;
        await db.questionGrade.upsert({
          where: { attemptQuestionId: suggestion.attemptQuestionId },
          update: { aiSuggestedScore: suggestion.suggestedScore, aiSuggestedFeedback: suggestion.suggestedFeedback ?? null, aiReasoningSummary: suggestion.reasoningSummary ?? null, aiImportedAt: new Date(), reviewStatus: 'AI_SUGGESTION', revision: { increment: 1 } },
          create: { attemptQuestionId: suggestion.attemptQuestionId, maxPoints: question.maxPoints, reviewStatus: 'AI_SUGGESTION', aiSuggestedScore: suggestion.suggestedScore, aiSuggestedFeedback: suggestion.suggestedFeedback ?? null, aiReasoningSummary: suggestion.reasoningSummary ?? null, aiImportedAt: new Date() },
        });
        await db.auditEvent.create({ data: { actorAdminId: adminId, action: 'AI_SUGGESTION_IMPORTED', entityType: 'AttemptQuestion', entityId: suggestion.attemptQuestionId, metadataJson: { suggestedScore: suggestion.suggestedScore } } });
      }
      return suggestions.length;
    });
    return { imported, failures: [] };
  } catch (error) {
    return { imported: 0, failures: [{ line: 0, message: error instanceof Error ? error.message : 'Uvoz AI predloga nije uspeo.' }] };
  }
}

export async function listSessionResults(sessionId: string) {
  return prisma.attempt.findMany({ where: { examSessionId: sessionId }, include: { student: true, session: { include: { subject: true } }, questions: { include: { grade: true } } }, orderBy: { student: { indexCanonical: 'asc' } } });
}

export async function exportSessionResultsCsv(sessionId: string) {
  const attempts = await listSessionResults(sessionId);
  return stringify(attempts.map((attempt) => {
    const max = attempt.questions.reduce((sum, question) => sum + Number(question.maxPoints), 0);
    const score = attempt.finalScore === null ? null : Number(attempt.finalScore);
    const gradedAt = attempt.questions.map((question) => question.grade?.reviewedAt).filter((date): date is Date => Boolean(date)).sort((a, b) => b.getTime() - a.getTime())[0];
    return { subjectCode: attempt.session.subject.code, sessionTitle: attempt.session.title, studentIndex: attempt.student.indexDisplay, firstName: attempt.student.firstName ?? '', lastName: attempt.student.lastName ?? '', attemptStatus: attempt.status, gradingStatus: attempt.gradingStatus, score: score ?? '', maxScore: max, percentage: score === null ? '' : (score / max * 100).toFixed(2), submittedAt: attempt.submittedAt?.toISOString() ?? '', gradedAt: gradedAt?.toISOString() ?? '', releasedAt: attempt.session.resultsPublishedAt?.toISOString() ?? '' };
  }), { header: true, columns: ['subjectCode', 'sessionTitle', 'studentIndex', 'firstName', 'lastName', 'attemptStatus', 'gradingStatus', 'score', 'maxScore', 'percentage', 'submittedAt', 'gradedAt', 'releasedAt'] });
}

export async function releaseResults(adminId: string, sessionId: string) {
  const session = await prisma.examSession.update({ where: { id: sessionId }, data: { resultsPublishedAt: new Date() } });
  await prisma.auditEvent.create({ data: { actorAdminId: adminId, action: 'RESULTS_RELEASED', entityType: 'ExamSession', entityId: sessionId } });
  return session;
}

export class PrismaGradingPort implements GradingPort {
  gradeSubmittedAttempt = gradeSubmittedAttempt;
  listReviewQueue = listReviewQueue;
  getAttemptReview = getAttemptReview;
  saveTextReview = saveTextReview;
  exportAiJsonl = exportAiJsonl;
  previewAiJsonl = previewAiJsonl;
  importAiJsonl = importAiJsonl;
  listSessionResults = listSessionResults;
  releaseResults = releaseResults;
  exportSessionResultsCsv = exportSessionResultsCsv;
}
