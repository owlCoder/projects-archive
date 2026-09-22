import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { registerAttemptRoutes } from './modules/attempts/http/attempt.routes.js';
import type { AttemptPort } from './modules/attempts/domain/attempt-port.js';
import { SelfRegisteringAttemptPort } from './modules/attempts/infrastructure/self-registering-attempt-port.js';
import { PrismaAuthPort } from './modules/auth/infrastructure/prisma-auth-port.js';
import { registerAuthRoutes } from './modules/auth/http/auth.routes.js';
import { registerSubjectRoutes } from './modules/subjects/http/subject.routes.js';
import { PrismaSubjectPort } from './modules/subjects/infrastructure/prisma-subject-port.js';
import { PrismaStudentPort } from './modules/students/infrastructure/prisma-student-port.js';
import { PrismaStudentHistoryPort } from './modules/students/infrastructure/prisma-student-history-port.js';
import { registerStudentRoutes } from './modules/students/http/student.routes.js';
import { registerStudentHistoryRoutes } from './modules/students/http/student-history.routes.js';
import { registerQuestionRoutes } from './modules/questions/http/question.routes.js';
import { PrismaQuestionPort } from './modules/questions/infrastructure/prisma-question-port.js';
import { registerTemplateRoutes } from './modules/templates/http/template.routes.js';
import { PrismaTemplatePort } from './modules/templates/infrastructure/prisma-template-port.js';
import { registerSessionRoutes } from './modules/sessions/http/session.routes.js';
import { PrismaSessionPort } from './modules/sessions/infrastructure/prisma-session-port.js';
import { registerGradingRoutes } from './modules/grading/http/grading.routes.js';
import { registerPublicResultRoutes } from './modules/grading/http/public-results.routes.js';
import { PrismaGradingPort } from './modules/grading/infrastructure/prisma-grading.js';
import { registerAuditRoutes } from './modules/audit/http/audit.routes.js';
import { PrismaAuditPort } from './modules/audit/infrastructure/prisma-audit-port.js';
import { registerMonitoringRoutes } from './modules/monitoring/http/monitoring.routes.js';
import { PrismaSessionMonitorPort } from './modules/monitoring/infrastructure/prisma-session-monitor-port.js';

const MAINTENANCE_INTERVAL_MS = 10_000;

function createOpportunisticMaintenance(port: AttemptPort) {
  let nextAllowedAt = 0;
  let inFlight: Promise<void> | null = null;

  return async () => {
    const now = Date.now();
    if (now < nextAllowedAt) return;
    if (inFlight) return inFlight;

    nextAllowedAt = now + MAINTENANCE_INTERVAL_MS;
    inFlight = port.expireDue().then(() => undefined).finally(() => {
      inFlight = null;
    });
    return inFlight;
  };
}

export function buildServer() {
  const app = Fastify({ logger: false });
  const authPort = new PrismaAuthPort();
  const attemptPort = new SelfRegisteringAttemptPort();
  const runMaintenance = createOpportunisticMaintenance(attemptPort);

  app.register(cookie);
  app.register(cors, { origin: process.env.API_ORIGIN ?? 'http://localhost:5173', credentials: true });
  app.register(rateLimit, { max: 300, timeWindow: '1 minute' });
  app.addHook('onRequest', async (request, reply) => {
    reply.header('x-request-id', request.id);
  });
  app.get('/api/v1/health', async () => ({ ok: true, serverTime: new Date().toISOString() }));

  registerAttemptRoutes(app, attemptPort);
  registerAuthRoutes(app, authPort);
  registerSubjectRoutes(app, new PrismaSubjectPort(), authPort);
  registerStudentRoutes(app, new PrismaStudentPort(), authPort);
  registerStudentHistoryRoutes(app, new PrismaStudentHistoryPort(), authPort);
  registerQuestionRoutes(app, new PrismaQuestionPort(), authPort);
  registerTemplateRoutes(app, new PrismaTemplatePort(), authPort);
  registerSessionRoutes(app, new PrismaSessionPort(), authPort);
  registerGradingRoutes(app, authPort, new PrismaGradingPort(), runMaintenance);
  registerPublicResultRoutes(app);
  registerAuditRoutes(app, new PrismaAuditPort(), authPort);
  registerMonitoringRoutes(app, new PrismaSessionMonitorPort(), authPort, runMaintenance);
  return app;
}

const app = buildServer();
if (import.meta.url === `file://${process.argv[1]}`) {
  await app.listen({ port: 3001, host: '0.0.0.0' });
}
