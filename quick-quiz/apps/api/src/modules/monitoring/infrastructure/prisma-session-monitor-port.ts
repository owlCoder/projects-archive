import { prisma } from '../../../infrastructure/prisma.js';
import type { MonitorStudent, SessionMonitor, SessionMonitorPort } from '../domain/session-monitor-port.js';

export class PrismaSessionMonitorPort implements SessionMonitorPort {
  async get(sessionId: string): Promise<SessionMonitor | null> {
    const session = await prisma.examSession.findUnique({
      where: { id: sessionId },
      include: {
        subject: true,
        selectedStudents: { where: { isEligible: true }, include: { student: true } },
        attempts: { include: { student: true, sessions: { where: { revokedAt: null }, orderBy: { createdAt: 'desc' }, take: 1 }, _count: { select: { events: true } } }, orderBy: { startedAt: 'desc' } },
      },
    });
    if (!session) return null;

    const attempts = new Map<string, typeof session.attempts[number]>();
    for (const attempt of session.attempts) if (!attempts.has(attempt.studentId)) attempts.set(attempt.studentId, attempt);
    const participants = session.rosterMode === 'SELECTED_STUDENTS'
      ? session.selectedStudents.map((row) => row.student)
      : [...new Map(session.attempts.map((attempt) => [attempt.student.id, attempt.student])).values()];
    const now = Date.now();
    const students: MonitorStudent[] = participants.map((student) => {
      const attempt = attempts.get(student.id);
      const lastHeartbeatAt = attempt?.sessions[0]?.lastHeartbeatAt ?? null;
      const age = lastHeartbeatAt ? now - lastHeartbeatAt.getTime() : Infinity;
      return {
        studentId: student.id,
        indexDisplay: student.indexDisplay,
        firstName: student.firstName,
        lastName: student.lastName,
        attemptId: attempt?.id ?? null,
        attemptStatus: attempt?.status ?? null,
        startedAt: attempt?.startedAt.toISOString() ?? null,
        submittedAt: attempt?.submittedAt?.toISOString() ?? null,
        lastHeartbeatAt: lastHeartbeatAt?.toISOString() ?? null,
        heartbeat: !attempt ? 'UNKNOWN' : age <= 30_000 ? 'RECENT' : lastHeartbeatAt ? 'STALE' : 'UNKNOWN',
        signalCount: attempt?._count.events ?? 0,
      };
    });
    const started = students.filter((item) => item.attemptId).length;
    const active = students.filter((item) => item.attemptStatus === 'IN_PROGRESS').length;
    const submitted = students.filter((item) => item.attemptStatus === 'SUBMITTED' || item.attemptStatus === 'AUTO_SUBMITTED' || item.attemptStatus === 'GRADED').length;
    return {
      session: { id: session.id, title: session.title, status: session.status, subject: { code: session.subject.code, name: session.subject.name } },
      summary: {
        eligible: students.length,
        started,
        active,
        submitted,
        expired: students.filter((item) => item.attemptStatus === 'AUTO_SUBMITTED').length,
        signals: students.reduce((sum, item) => sum + item.signalCount, 0),
      },
      students: students.sort((a, b) => a.indexDisplay.localeCompare(b.indexDisplay, 'sr')),
    };
  }
}
