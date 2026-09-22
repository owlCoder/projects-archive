import type { FastifyInstance } from 'fastify';
import { prisma } from '../../../infrastructure/prisma.js';

export const publicResultSlug = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/đ/g, 'dj')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

export function registerPublicResultRoutes(app: FastifyInstance) {
  app.get('/api/v1/public/results/:subjectCode/:sessionSlug', async (request, reply) => {
    const { subjectCode, sessionSlug } = request.params as { subjectCode: string; sessionSlug: string };
    const subject = await prisma.subject.findFirst({ where: { code: { equals: subjectCode, mode: 'insensitive' } } });
    if (!subject) return reply.status(404).send();
    const sessions = await prisma.examSession.findMany({
      where: { subjectId: subject.id, resultsPublishedAt: { not: null }, resultReleaseMode: { not: 'HIDDEN' } },
      orderBy: [{ resultsPublishedAt: 'desc' }, { opensAt: 'desc' }],
    });
    const session = sessions.find((candidate) => publicResultSlug(candidate.title) === sessionSlug);
    if (!session) return reply.status(404).send();

    const attempts = await prisma.attempt.findMany({
      where: { examSessionId: session.id, submittedAt: { not: null }, status: { not: 'INVALIDATED' }, gradingStatus: { in: ['AUTO_GRADED', 'GRADED'] } },
      include: { student: true, questions: { select: { maxPoints: true } } },
      orderBy: { student: { indexCanonical: 'asc' } },
    });

    return {
      subject: { code: subject.code, name: subject.name },
      session: {
        id: session.id,
        title: session.title,
        slug: publicResultSlug(session.title),
        publishedAt: session.resultsPublishedAt?.toISOString() ?? null,
      },
      rows: attempts.map((attempt) => {
        const maxScore = attempt.questions.reduce((sum, question) => sum + Number(question.maxPoints), 0);
        const score = attempt.finalScore === null ? null : Number(attempt.finalScore);
        return {
          studentIndex: attempt.student.indexDisplay,
          attemptStatus: attempt.status,
          gradingStatus: attempt.gradingStatus,
          score,
          maxScore,
          percentage: score === null || maxScore <= 0 ? null : Number(((score / maxScore) * 100).toFixed(2)),
          submittedAt: attempt.submittedAt?.toISOString() ?? null,
        };
      }),
    };
  });
}
