import type { FastifyInstance } from 'fastify';
import type { AuthPort } from '../../auth/domain/auth-port.js';
import { ExportAiReview, ExportResultsCsv, GetAttemptReview, ImportAiReview, ListResults, ListReviewQueue, PreviewAiReview, ReleaseResults, SaveQuestionReview } from '../application/grading-handlers.js';
import type { GradingPort, TextReviewInput } from '../domain/grading-port.js';

type ResultReleaseRow = {
  status?: string;
  gradingStatus?: string;
  session?: { resultReleaseMode?: string };
};

export function registerGradingRoutes(app: FastifyInstance, auth: AuthPort, port: GradingPort) {
  const queue = new ListReviewQueue(port);
  const review = new GetAttemptReview(port);
  const save = new SaveQuestionReview(port);
  const exportAi = new ExportAiReview(port);
  const previewAi = new PreviewAiReview(port);
  const importAi = new ImportAiReview(port);
  const results = new ListResults(port);
  const release = new ReleaseResults(port);
  const exportCsv = new ExportResultsCsv(port);
  const admin = async (token?: string) => token ? auth.current(token) : null;

  app.get('/api/v1/admin/grading', async (request, reply) => {
    if (!await admin(request.cookies.qq_admin)) return reply.status(401).send();
    return queue.execute(request.query as { subjectId?: string; sessionId?: string; search?: string; status?: string });
  });
  app.get('/api/v1/admin/grading/ai/export', async (request, reply) => {
    if (!await admin(request.cookies.qq_admin)) return reply.status(401).send();
    reply.type('application/x-ndjson');
    return exportAi.execute();
  });
  app.post('/api/v1/admin/grading/ai/preview', async (request, reply) => {
    if (!await admin(request.cookies.qq_admin)) return reply.status(401).send();
    const body = request.body as { jsonl?: string };
    return previewAi.execute(body.jsonl ?? '');
  });
  app.post('/api/v1/admin/grading/ai/import', async (request, reply) => {
    const actor = await admin(request.cookies.qq_admin);
    if (!actor) return reply.status(401).send();
    const body = request.body as { jsonl?: string };
    return importAi.execute(actor.id, body.jsonl ?? '');
  });
  app.get('/api/v1/admin/grading/:attemptId', async (request, reply) => {
    if (!await admin(request.cookies.qq_admin)) return reply.status(401).send();
    return await review.execute((request.params as { attemptId: string }).attemptId) ?? reply.status(404).send();
  });
  app.put('/api/v1/admin/grading/questions/:questionId', async (request, reply) => {
    const actor = await admin(request.cookies.qq_admin);
    if (!actor) return reply.status(401).send();
    try {
      return await save.execute(actor.id, (request.params as { questionId: string }).questionId, request.body as TextReviewInput);
    } catch (error) {
      return reply.status(409).send({ error: { message: error instanceof Error ? error.message : 'Izmena ocene je u konfliktu sa novijom verzijom.' } });
    }
  });
  app.get('/api/v1/admin/results/:sessionId/export.csv', async (request, reply) => {
    if (!await admin(request.cookies.qq_admin)) return reply.status(401).send();
    reply.type('text/csv; charset=utf-8').header('content-disposition', 'attachment; filename="quick-quiz-results.csv"');
    return exportCsv.execute((request.params as { sessionId: string }).sessionId);
  });
  app.get('/api/v1/admin/results/:sessionId', async (request, reply) => {
    if (!await admin(request.cookies.qq_admin)) return reply.status(401).send();
    return results.execute((request.params as { sessionId: string }).sessionId);
  });
  app.post('/api/v1/admin/results/:sessionId/release', async (request, reply) => {
    const actor = await admin(request.cookies.qq_admin);
    if (!actor) return reply.status(401).send();
    const sessionId = (request.params as { sessionId: string }).sessionId;
    const rows = await results.execute(sessionId) as ResultReleaseRow[];
    if (!rows.length) return reply.status(409).send({ error: { code: 'RESULTS_NOT_READY', message: 'Nema predatih pokušaja za objavu rezultata.' } });
    if (rows[0]?.session?.resultReleaseMode === 'HIDDEN') return reply.status(409).send({ error: { code: 'RESULTS_HIDDEN', message: 'Način objave rezultata je podešen na „Skriveno“. Promenite politiku objave pre objavljivanja.' } });
    const unfinished = rows.some((row) => row.status === 'IN_PROGRESS' || !['AUTO_GRADED', 'GRADED'].includes(row.gradingStatus ?? ''));
    if (unfinished) return reply.status(409).send({ error: { code: 'RESULTS_NOT_READY', message: 'Ocenjivanje mora biti završeno za sve pokušaje pre objavljivanja rezultata.' } });
    return release.execute(actor.id, sessionId);
  });
}
