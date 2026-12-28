import argon2 from 'argon2';
import { normalizeStudentIndex } from '../../../domain/student-index.js';
import { prisma } from '../../../infrastructure/prisma.js';
import type { StartAttemptInput } from '../domain/attempt-port.js';
import { PrismaAttemptPort } from './prisma-attempt-port.js';

const openStatuses = ['SCHEDULED', 'OPEN'] as const;
const SERVERLESS_EXPIRY_BATCH = 20;

export class SelfRegisteringAttemptPort extends PrismaAttemptPort {
  override async discover(index: string) {
    const now = new Date();
    let studentId: string | undefined;
    try {
      const canonical = normalizeStudentIndex(index);
      studentId = (await prisma.student.findUnique({ where: { indexCanonical: canonical }, select: { id: true } }))?.id;
    } catch {
      return { sessions: [], serverTime: now.toISOString() };
    }

    const sessions = await prisma.examSession.findMany({
      where: {
        opensAt: { lte: now },
        closesAt: { gte: now },
        status: { in: [...openStatuses] },
        OR: [
          { rosterMode: 'ALL_ACTIVE_ENROLLMENTS' },
          ...(studentId ? [{ rosterMode: 'SELECTED_STUDENTS' as const, selectedStudents: { some: { studentId, isEligible: true } } }] : []),
        ],
      },
      include: { subject: true },
      orderBy: [{ opensAt: 'asc' }, { title: 'asc' }],
    });

    return {
      sessions: sessions.map((session) => ({
        id: session.id,
        subject: session.subject.code,
        title: session.title,
        durationMinutes: Math.round(session.attemptDurationSeconds / 60),
        passcodeRequired: session.passcodeEnabled,
        accessMode: session.rosterMode === 'SELECTED_STUDENTS' ? 'RESTRICTED' : 'OPEN',
        status: 'OPEN',
      })),
      serverTime: now.toISOString(),
    };
  }

  override async validateAccess(input: StartAttemptInput) {
    const canonical = normalizeStudentIndex(input.index);
    const now = new Date();
    const session = await prisma.examSession.findUnique({ where: { id: input.sessionId } });
    if (!session || !openStatuses.includes(session.status as typeof openStatuses[number]) || session.opensAt > now || session.closesAt < now) {
      throw new Error('Pristup testu trenutno nije moguć.');
    }
    if (session.passcodeEnabled && (!session.passcodeHash || !input.passcode || !await argon2.verify(session.passcodeHash, input.passcode))) {
      throw new Error('Šifra testa nije ispravna.');
    }

    const student = await prisma.student.findUnique({ where: { indexCanonical: canonical }, select: { id: true } });
    if (session.rosterMode === 'SELECTED_STUDENTS') {
      if (!student) throw new Error('Niste na spisku za ovaj test.');
      const selected = await prisma.examSessionStudent.findUnique({
        where: { examSessionId_studentId: { examSessionId: session.id, studentId: student.id } },
      });
      if (!selected?.isEligible) throw new Error('Niste na spisku za ovaj test.');
    }

    if (student) {
      const existing = await prisma.attempt.findFirst({
        where: { examSessionId: session.id, studentId: student.id, status: 'IN_PROGRESS' },
        orderBy: { attemptNumber: 'desc' },
      });
      if (existing && existing.expiresAt > now) {
        return {
          allowed: true,
          decision: 'RESUME_EXISTING',
          durationMinutes: Math.round(session.attemptDurationSeconds / 60),
          disclosure: 'Događaji fokusa i vidljivosti beleže se kao signali za pregled asistenta.',
        };
      }
      if (existing && existing.expiresAt <= now) {
        // Reuse the base adapter's authoritative expiry/finalization path before enforcing attempt limits.
        await this.get(existing.id);
      }
      const attempts = await prisma.attempt.count({ where: { examSessionId: session.id, studentId: student.id } });
      if (attempts >= session.maxAttemptsPerStudent) throw new Error('Iskorišćen je maksimalan broj pokušaja.');
    }

    return {
      allowed: true,
      decision: 'START_NEW',
      durationMinutes: Math.round(session.attemptDurationSeconds / 60),
      disclosure: 'Događaji fokusa i vidljivosti beleže se kao signali za pregled asistenta.',
    };
  }

  override async start(input: StartAttemptInput): Promise<unknown> {
    const session = await prisma.examSession.findUnique({ where: { id: input.sessionId }, select: { id: true, subjectId: true, rosterMode: true } });
    if (!session) throw new Error('Test nije pronađen.');
    if (session.rosterMode === 'SELECTED_STUDENTS') return super.start(input);

    await this.validateAccess(input);
    const canonical = normalizeStudentIndex(input.index);
    const existing = await prisma.student.findUnique({ where: { indexCanonical: canonical } });
    const firstName = input.firstName?.trim() ?? '';
    const lastName = input.lastName?.trim() ?? '';
    if (!existing && (!firstName || !lastName)) throw new Error('Unesite ime i prezime.');

    await prisma.$transaction(async (db) => {
      const current = await db.student.findUnique({ where: { indexCanonical: canonical } });
      const student = current
        ? await db.student.update({
            where: { id: current.id },
            data: {
              indexDisplay: current.indexDisplay || input.index.trim(),
              firstName: current.firstName || firstName || null,
              lastName: current.lastName || lastName || null,
            },
          })
        : await db.student.create({
            data: {
              indexCanonical: canonical,
              indexDisplay: input.index.trim(),
              firstName,
              lastName,
            },
          });

      const previousEnrollment = await db.enrollment.findUnique({
        where: { subjectId_studentId: { subjectId: session.subjectId, studentId: student.id } },
      });
      if (!previousEnrollment) {
        const enrollment = await db.enrollment.create({ data: { subjectId: session.subjectId, studentId: student.id, isActive: true } });
        await db.auditEvent.create({
          data: {
            action: 'ENROLLMENT_AUTO_CREATED',
            entityType: 'Enrollment',
            entityId: enrollment.id,
            metadataJson: { source: 'OPEN_TEST_SELF_REGISTRATION', sessionId: session.id },
          },
        });
      } else if (!previousEnrollment.isActive) {
        await db.enrollment.update({ where: { id: previousEnrollment.id }, data: { isActive: true } });
      }
      if (!current) {
        await db.auditEvent.create({
          data: {
            action: 'STUDENT_SELF_REGISTERED',
            entityType: 'Student',
            entityId: student.id,
            metadataJson: { source: 'OPEN_TEST_SELF_REGISTRATION', sessionId: session.id },
          },
        });
      }
    });

    return super.start(input);
  }

  override async expireDue() {
    const due = await prisma.attempt.findMany({
      where: { status: 'IN_PROGRESS', expiresAt: { lte: new Date() } },
      select: { id: true },
      orderBy: { expiresAt: 'asc' },
      take: SERVERLESS_EXPIRY_BATCH,
    });

    // Process sequentially: Aiven Free has no PgBouncer and the runtime pool is
    // intentionally tiny, so parallel expiry transactions only create pressure.
    for (const attempt of due) await this.get(attempt.id);
    return due.length;
  }
}
