import argon2 from 'argon2';
import { Prisma } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import { normalizeStudentIndex } from '../../../domain/student-index.js';
import { seededOrder } from '../../../domain/randomization.js';
import { finalizeStatus } from '../../../domain/attempt.js';
import { prisma } from '../../../infrastructure/prisma.js';
import type { AttemptPort, StartAttemptInput } from '../domain/attempt-port.js';
import { gradeSubmittedAttempt } from '../../grading/infrastructure/prisma-grading.js';

const object = (value: Prisma.JsonValue): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const present = (attempt: { id: string; status: string; expiresAt: Date; questions: { id: string; orderIndex: number; maxPoints: Prisma.Decimal; presentationSnapshotJson: Prisma.JsonValue; answer: { answerJson: Prisma.JsonValue } | null }[] }) => ({
  id: attempt.id,
  status: attempt.status,
  expiresAt: attempt.expiresAt.toISOString(),
  serverTime: new Date().toISOString(),
  questions: attempt.questions.map((question) => ({ ...object(question.presentationSnapshotJson), id: question.id, order: question.orderIndex, maxPoints: Number(question.maxPoints), answer: question.answer?.answerJson ?? null })),
});
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

type FrozenRow = { questionId: string; revisionId: string; ruleOrderIndex: number; pointsEach: Prisma.Decimal };
type RuleCount = { orderIndex: number; count: number };

function selectFrozen(rows: FrozenRow[], rules: RuleCount[], seed: string): FrozenRow[] | null {
  const entries = rules.map((rule) => ({
    rule,
    pool: seededOrder(rows.filter((row) => row.ruleOrderIndex === rule.orderIndex), `${seed}:rule:${rule.orderIndex}`),
  })).sort((left, right) => left.pool.length - right.pool.length || left.rule.orderIndex - right.rule.orderIndex);
  const used = new Set<string>();
  const chosen = new Map<number, FrozenRow[]>();

  function walk(position: number): boolean {
    if (position === entries.length) return true;
    const entry = entries[position]!;
    const picked: FrozenRow[] = [];
    function choose(start: number, remaining: number): boolean {
      if (remaining === 0) {
        chosen.set(entry.rule.orderIndex, [...picked]);
        if (walk(position + 1)) return true;
        chosen.delete(entry.rule.orderIndex);
        return false;
      }
      if (entry.pool.length - start < remaining) return false;
      for (let index = start; index < entry.pool.length; index += 1) {
        const row = entry.pool[index]!;
        if (used.has(row.questionId)) continue;
        used.add(row.questionId);
        picked.push(row);
        if (choose(index + 1, remaining - 1)) return true;
        picked.pop();
        used.delete(row.questionId);
      }
      return false;
    }
    return choose(0, entry.rule.count);
  }

  if (!walk(0)) return null;
  return [...rules].sort((left, right) => left.orderIndex - right.orderIndex).flatMap((rule) => chosen.get(rule.order.orderIndex) ?? []);
}

export class PrismaAttemptPort implements AttemptPort {
  async discover(index: string) {
    const student = await prisma.student.findUnique({ where: { indexCanonical: normalizeStudentIndex(index) } });
    if (!student) return { sessions: [], serverTime: new Date().toISOString() };
    const now = new Date();
    const sessions = await prisma.examSession.findMany({
      where: {
        opensAt: { lte: now },
        closesAt: { gte: now },
        status: { in: ['SCHEDULED', 'OPEN'] },
        OR: [
          { rosterMode: 'ALL_ACTIVE_ENROLLMENTS', subject: { students: { some: { studentId: student.id, isActive: true } } } },
          { rosterMode: 'SELECTED_STUDENTS', selectedStudents: { some: { studentId: student.id, isEligible: true } } },
        ],
      },
      include: { subject: true },
    });
    return {
      sessions: sessions.map((session) => ({ id: session.id, subject: session.subject.code, title: session.title, durationMinutes: Math.round(session.attemptDurationSeconds / 60), passcodeRequired: session.passcodeEnabled, status: 'OPEN' })),
      serverTime: new Date().toISOString(),
    };
  }

  async validateAccess(input: StartAttemptInput) {
    const normalized = normalizeStudentIndex(input.index);
    const now = new Date();
    const session = await prisma.examSession.findUnique({ where: { id: input.sessionId } });
    const student = await prisma.student.findUnique({ where: { indexCanonical: normalized } });
    if (!session || !student || !['SCHEDULED', 'OPEN'].includes(session.status) || session.opensAt > now || session.closesAt < now) throw new Error('Pristup testu nije moguće potvrditi.');
    if (session.passcodeEnabled && (!session.passcodeHash || !input.passcode || !await argon2.verify(session.passcodeHash, input.passcode))) throw new Error('Šifra testa nije ispravna.');
    const eligible = session.rosterMode === 'SELECTED_STUDENTS'
      ? Boolean(await prisma.examSessionStudent.findUnique({ where: { examSessionId_studentId: { examSessionId: session.id, studentId: student.id } } }).then((row) => row?.isEligible))
      : Boolean(await prisma.enrollment.findUnique({ where: { subjectId_studentId: { subjectId: session.subjectId, studentId: student.id } } }).then((row) => row?.isActive));
    if (!eligible) throw new Error('Nemate pravo pristupa ovom testu.');
    const existing = await prisma.attempt.findFirst({ where: { examSessionId: session.id, studentId: student.id, status: 'IN_PROGRESS' }, orderBy: { attemptNumber: 'desc' } });
    if (existing && existing.expiresAt > now) return { allowed: true, decision: 'RESUME_EXISTING', durationMinutes: Math.round(session.attemptDurationSeconds / 60), disclosure: 'Događaji fokusa i vidljivosti beleže se kao signali za pregled asistenta.' };
    const attempts = await prisma.attempt.count({ where: { examSessionId: session.id, studentId: student.id } });
    if (attempts >= session.maxAttemptsPerStudent) throw new Error('Iskorišćen je maksimalan broj pokušaja.');
    return { allowed: true, decision: 'START_NEW', durationMinutes: Math.round(session.attemptDurationSeconds / 60), disclosure: 'Događaji fokusa i vidljivosti beleže se kao signali za pregled asistenta.' };
  }

  async start(input: StartAttemptInput): Promise<unknown> {
    const normalized = normalizeStudentIndex(input.index);
    const previous = await prisma.attempt.findFirst({ where: { examSessionId: input.sessionId, student: { indexCanonical: normalized }, status: 'IN_PROGRESS', expiresAt: { lte: new Date() } }, select: { id: true } });
    if (previous) {
      await this.expire(previous.id);
      return this.start(input);
    }
    return prisma.$transaction(async (db) => {
      const now = new Date();
      const session = await db.examSession.findUnique({
        where: { id: input.sessionId },
        include: {
          subject: { include: { questions: { where: { status: 'PUBLISHED' }, include: { revisions: { where: { publishedAt: { not: null } }, orderBy: { revisionNumber: 'desc' }, take: 1 } } } } },
          candidateQuestions: true,
          templateVersion: { include: { rules: true } },
        },
      });
      const student = await db.student.findUnique({ where: { indexCanonical: normalized } });
      if (!session || !student || !['SCHEDULED', 'OPEN'].includes(session.status) || session.opensAt > now || session.closesAt < now) throw new Error('Pristup testu nije moguće potvrditi.');
      if (session.passcodeEnabled && (!session.passcodeHash || !input.passcode || !await argon2.verify(session.passcodeHash, input.passcode))) throw new Error('Šifra testa nije ispravna.');
      const eligible = session.rosterMode === 'SELECTED_STUDENTS'
        ? Boolean((await db.examSessionStudent.findUnique({ where: { examSessionId_studentId: { examSessionId: session.id, studentId: student.id } } }))?.isEligible)
        : Boolean((await db.enrollment.findUnique({ where: { subjectId_studentId: { subjectId: session.subjectId, studentId: student.id } } }))?.isActive);
      if (!eligible) throw new Error('Nemate pravo pristupa ovom testu.');

      const existing = await db.attempt.findFirst({ where: { examSessionId: session.id, studentId: student.id, status: 'IN_PROGRESS' }, orderBy: { attemptNumber: 'desc' }, include: { questions: { include: { answer: true }, orderBy: { orderIndex: 'asc' } } } });
      if (existing) {
        const token = randomBytes(32).toString('base64url');
        await db.attemptSession.updateMany({ where: { attemptId: existing.id, revokedAt: null }, data: { revokedAt: now } });
        await db.attemptSession.create({ data: { attemptId: existing.id, tokenHash: tokenHash(token), expiresAt: existing.expiresAt } });
        return { ...present(existing), sessionToken: token };
      }

      const attempts = await db.attempt.count({ where: { examSessionId: session.id, studentId: student.id } });
      if (attempts >= session.maxAttemptsPerStudent) throw new Error('Iskorišćen je maksimalan broj pokušaja.');
      const attemptNumber = attempts + 1;
      const seed = randomBytes(24).toString('hex');

      let selected: Array<{ questionId: string; revisionId: string; points: Prisma.Decimal }>;
      if (session.candidateQuestions.length && session.templateVersion) {
        const frozen = selectFrozen(session.candidateQuestions, session.templateVersion.rules.map((rule) => ({ orderIndex: rule.orderIndex, count: rule.count })), seed);
        if (!frozen) throw new Error('Zaključani skup pitanja ne može da ispuni pravila šablona.');
        const assigned = frozen.map((row) => ({ questionId: row.questionId, revisionId: row.revisionId, points: row.pointsEach }));
        selected = session.templateVersion.shuffleQuestions ? seededOrder(assigned, `${seed}:question-order`) : assigned;
      } else {
        const fallback = session.subject.questions.flatMap((question) => question.revisions[0] ? [{ questionId: question.id, revisionId: question.revisions[0].id, points: question.revisions[0].defaultPoints }] : []);
        selected = seededOrder(fallback, seed).slice(0, 10);
      }
      if (!selected.length) throw new Error('Nema objavljenih pitanja dostupnih za ovaj test.');

      const revisionRows = await db.questionRevision.findMany({ where: { id: { in: selected.map((item) => item.revisionId) } } });
      const revisions = new Map(revisionRows.map((revision) => [revision.id, revision]));
      const expiresAt = new Date(Math.min(now.getTime() + session.attemptDurationSeconds * 1000, session.closesAt.getTime()));
      const token = randomBytes(32).toString('base64url');
      try {
        const created = await db.attempt.create({
          data: {
            examSessionId: session.id,
            studentId: student.id,
            attemptNumber,
            randomSeed: seed,
            startedAt: now,
            expiresAt,
            questions: {
              create: selected.map((candidate, orderIndex) => {
                const revision = revisions.get(candidate.revisionId);
                if (!revision || revision.questionId !== candidate.questionId) throw new Error('Zaključana revizija pitanja više nije dostupna.');
                const rawOptions = Array.isArray(revision.optionsJson) ? revision.optionsJson as { id: string; text: string }[] : [];
                const options = session.templateVersion?.shuffleOptions === false ? rawOptions : seededOrder(rawOptions, `${seed}:${candidate.questionId}:options`);
                return {
                  orderIndex,
                  sourceQuestionId: candidate.questionId,
                  sourceRevisionId: revision.id,
                  maxPoints: candidate.points,
                  presentationSnapshotJson: { type: revision.type, prompt: revision.prompt, helperText: revision.helperText, options },
                  gradingSnapshotJson: { key: revision.gradingKeyJson, rubric: revision.rubricJson },
                };
              }),
            },
          },
          include: { questions: { include: { answer: true }, orderBy: { orderIndex: 'asc' } } },
        });
        await db.attemptSession.create({ data: { attemptId: created.id, tokenHash: tokenHash(token), expiresAt } });
        return { ...present(created), sessionToken: token };
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const duplicate = await db.attempt.findUniqueOrThrow({ where: { examSessionId_studentId_attemptNumber: { examSessionId: session.id, studentId: student.id, attemptNumber } }, include: { questions: { include: { answer: true }, orderBy: { orderIndex: 'asc' } } } });
          if (duplicate.status === 'IN_PROGRESS') {
            await db.attemptSession.updateMany({ where: { attemptId: duplicate.id, revokedAt: null }, data: { revokedAt: now } });
            await db.attemptSession.create({ data: { attemptId: duplicate.id, tokenHash: tokenHash(token), expiresAt: duplicate.expiresAt } });
            return { ...present(duplicate), sessionToken: token };
          }
          throw new Error('Iskorišćen je maksimalan broj pokušaja.');
        }
        throw error;
      }
    });
  }

  async get(id: string) {
    const attempt = await this.expire(id);
    if (!attempt) return null;
    const full = await prisma.attempt.findUnique({ where: { id }, include: { questions: { include: { answer: true }, orderBy: { orderIndex: 'asc' } } } });
    return full ? present(full) : null;
  }

  async authorize(attemptId: string, token: string) {
    const attempt = await this.expire(attemptId);
    if (!attempt || attempt.status !== 'IN_PROGRESS') return false;
    return Boolean(await prisma.attemptSession.findFirst({ where: { attemptId, tokenHash: tokenHash(token), revokedAt: null, expiresAt: { gt: new Date() } } }));
  }

  async saveAnswer(input: Parameters<AttemptPort['saveAnswer']>[0]) {
    const attempt = await this.expire(input.attemptId);
    if (!attempt || attempt.status !== 'IN_PROGRESS') throw new Error('Ovaj pokušaj je istekao.');
    const question = await prisma.attemptQuestion.findFirst({ where: { id: input.questionId, attemptId: input.attemptId } });
    if (!question) throw new Error('Pitanje ne pripada ovom pokušaju.');
    const now = new Date();
    const updated = await prisma.answer.updateMany({ where: { attemptQuestionId: input.questionId, clientRevision: { lt: input.clientRevision } }, data: { clientRevision: input.clientRevision, serverRevision: { increment: 1 }, answerJson: input.answer as Prisma.InputJsonValue, lastSavedAt: now } });
    if (updated.count === 1) {
      const answer = await prisma.answer.findUniqueOrThrow({ where: { attemptQuestionId: input.questionId } });
      return { serverRevision: answer.serverRevision, savedAt: answer.lastSavedAt.toISOString(), idempotent: false };
    }
    try {
      const answer = await prisma.answer.create({ data: { attemptQuestionId: input.questionId, clientRevision: input.clientRevision, answerJson: input.answer as Prisma.InputJsonValue, firstAnsweredAt: now } });
      return { serverRevision: answer.serverRevision, savedAt: answer.lastSavedAt.toISOString(), idempotent: false };
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      const current = await prisma.answer.findUniqueOrThrow({ where: { attemptQuestionId: input.questionId } });
      return { serverRevision: current.serverRevision, savedAt: current.lastSavedAt.toISOString(), idempotent: current.clientRevision === input.clientRevision };
    }
  }

  async recordEvent(input: Parameters<AttemptPort['recordEvent']>[0]) {
    const attempt = await this.expire(input.attemptId);
    if (!attempt || attempt.status !== 'IN_PROGRESS') throw new Error('Ovaj pokušaj je istekao.');
    const recent = await prisma.antiCheatEvent.findFirst({ where: { attemptId: input.attemptId, type: input.event.type, receivedAtServer: { gte: new Date(Date.now() - 3000) } } });
    if (!recent) await prisma.antiCheatEvent.create({ data: { attemptId: input.attemptId, type: input.event.type, metadataJson: input.event.metadata ? input.event.metadata as Prisma.InputJsonValue : Prisma.JsonNull } });
    return { recorded: !recent };
  }

  async heartbeat(attemptId: string, token: string) {
    if (!await this.authorize(attemptId, token)) throw new Error('Ovaj pokušaj više nije aktivan.');
    const now = new Date();
    await prisma.attemptSession.updateMany({ where: { attemptId, tokenHash: tokenHash(token), revokedAt: null }, data: { lastHeartbeatAt: now } });
    return { receivedAt: now.toISOString() };
  }

  async submit(id: string) {
    const attempt = await this.expire(id);
    if (!attempt) return null;
    if (attempt.status !== 'IN_PROGRESS') {
      const resultToken = randomBytes(32).toString('base64url');
      await prisma.attemptResultSession.create({ data: { attemptId: id, tokenHash: tokenHash(resultToken), expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) } });
      return { status: attempt.status, submittedAt: attempt.submittedAt?.toISOString(), resultToken };
    }
    const status = finalizeStatus(attempt.status, new Date(), attempt.expiresAt, true);
    await prisma.$transaction(async (db) => {
      const current = await db.attempt.findUniqueOrThrow({ where: { id } });
      if (current.status === 'IN_PROGRESS') await db.attempt.update({ where: { id }, data: { status, submittedAt: current.submittedAt ?? new Date() } });
    });
    const graded = await gradeSubmittedAttempt(id);
    await prisma.attemptSession.updateMany({ where: { attemptId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    const resultToken = randomBytes(32).toString('base64url');
    await prisma.attemptResultSession.create({ data: { attemptId: id, tokenHash: tokenHash(resultToken), expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) } });
    return { status: graded.status, autoScore: Number(graded.autoScore), submittedAt: graded.submittedAt?.toISOString() ?? new Date().toISOString(), resultToken };
  }

  async getResult(attemptId: string, token: string) {
    const resultSession = await prisma.attemptResultSession.findFirst({
      where: { attemptId, tokenHash: tokenHash(token), revokedAt: null, expiresAt: { gt: new Date() } },
      include: { attempt: { include: { session: { include: { subject: true } }, questions: { orderBy: { orderIndex: 'asc' }, include: { grade: true } } } } },
    });
    const attempt = resultSession?.attempt;
    if (!attempt || !attempt.session.resultsPublishedAt || attempt.session.resultReleaseMode === 'HIDDEN' || !['AUTO_GRADED', 'GRADED'].includes(attempt.gradingStatus)) return null;
    const max = attempt.questions.reduce((sum, question) => sum + Number(question.maxPoints), 0);
    const fullReview = attempt.session.resultReleaseMode === 'FULL_REVIEW';
    const finalScore = attempt.finalScore === null ? null : Number(attempt.finalScore);
    return {
      attemptId: attempt.id,
      subject: attempt.session.subject.code,
      sessionTitle: attempt.session.title,
      finalScore,
      maxScore: max,
      percentage: finalScore === null || max <= 0 ? null : finalScore / max * 100,
      questions: fullReview ? attempt.questions.map((question) => ({
        id: question.id,
        order: question.orderIndex,
        points: question.grade?.finalScore === null || question.grade?.finalScore === undefined ? null : Number(question.grade.finalScore),
        maxPoints: Number(question.maxPoints),
        feedback: question.grade?.feedback ?? null,
      })) : [],
    };
  }

  async expireDue() {
    const due = await prisma.attempt.findMany({ where: { status: 'IN_PROGRESS', expiresAt: { lte: new Date() } }, select: { id: true } });
    await Promise.all(due.map((attempt) => this.expire(attempt.id)));
    return due.length;
  }

  private async expire(id: string) {
    const attempt = await prisma.attempt.findUnique({ where: { id } });
    if (attempt?.status === 'IN_PROGRESS' && attempt.expiresAt <= new Date()) {
      const now = new Date();
      const expired = await prisma.$transaction(async (db) => {
        const current = await db.attempt.findUniqueOrThrow({ where: { id } });
        if (current.status !== 'IN_PROGRESS' || current.expiresAt > now) return current;
        const updated = await db.attempt.update({ where: { id }, data: { status: 'AUTO_SUBMITTED', submittedAt: current.submittedAt ?? now } });
        await db.attemptSession.updateMany({ where: { attemptId: id, revokedAt: null }, data: { revokedAt: now } });
        return updated;
      });
      if (expired.status === 'AUTO_SUBMITTED') await gradeSubmittedAttempt(id);
      return expired;
    }
    return attempt;
  }
}
