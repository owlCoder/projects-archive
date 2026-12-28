import type { Prisma } from '@prisma/client';
import { prisma } from '../../../infrastructure/prisma.js';
import type { StudentHistoryPort } from '../domain/student-history-port.js';

const object = (value: Prisma.JsonValue): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const options = (value: unknown): Array<{ id: string; text: string }> => Array.isArray(value)
  ? value.flatMap((item) => item && typeof item === 'object' && 'id' in item && 'text' in item ? [{ id: String((item as { id: unknown }).id), text: String((item as { text: unknown }).text) }] : [])
  : [];

export class PrismaStudentHistoryPort implements StudentHistoryPort {
  async get(studentId: string) {
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        enrollments: { include: { subject: true }, orderBy: { createdAt: 'asc' } },
        attempts: {
          orderBy: { startedAt: 'desc' },
          include: {
            session: { include: { subject: true } },
            questions: {
              orderBy: { orderIndex: 'asc' },
              include: { answer: true, grade: true },
            },
            events: { orderBy: { receivedAtServer: 'asc' } },
          },
        },
      },
    });
    if (!student) return null;

    return {
      id: student.id,
      indexDisplay: student.indexDisplay,
      firstName: student.firstName,
      lastName: student.lastName,
      createdAt: student.createdAt.toISOString(),
      subjects: student.enrollments.map((enrollment) => ({
        id: enrollment.subject.id,
        code: enrollment.subject.code,
        name: enrollment.subject.name,
        active: enrollment.isActive,
      })),
      attempts: student.attempts.map((attempt) => ({
        id: attempt.id,
        sessionId: attempt.examSessionId,
        sessionTitle: attempt.session.title,
        subjectId: attempt.session.subjectId,
        subjectCode: attempt.session.subject.code,
        subjectName: attempt.session.subject.name,
        attemptNumber: attempt.attemptNumber,
        status: attempt.status,
        gradingStatus: attempt.gradingStatus,
        startedAt: attempt.startedAt.toISOString(),
        expiresAt: attempt.expiresAt.toISOString(),
        submittedAt: attempt.submittedAt?.toISOString() ?? null,
        autoScore: attempt.autoScore === null ? null : Number(attempt.autoScore),
        manualScore: attempt.manualScore === null ? null : Number(attempt.manualScore),
        finalScore: attempt.finalScore === null ? null : Number(attempt.finalScore),
        questions: attempt.questions.map((question) => {
          const presentation = object(question.presentationSnapshotJson);
          return {
            id: question.id,
            order: question.orderIndex,
            prompt: typeof presentation.prompt === 'string' ? presentation.prompt : `Pitanje ${question.orderIndex + 1}`,
            type: typeof presentation.type === 'string' ? presentation.type : 'UNKNOWN',
            options: options(presentation.options),
            answer: question.answer?.answerJson ?? null,
            maxPoints: Number(question.maxPoints),
            awardedPoints: question.grade?.finalScore === null || question.grade?.finalScore === undefined ? null : Number(question.grade.finalScore),
            reviewStatus: question.grade?.reviewStatus ?? null,
            feedback: question.grade?.feedback ?? null,
          };
        }),
        events: attempt.events.map((event) => ({
          id: event.id,
          type: event.type,
          severity: event.severity,
          receivedAt: event.receivedAtServer.toISOString(),
        })),
      })),
    };
  }
}
