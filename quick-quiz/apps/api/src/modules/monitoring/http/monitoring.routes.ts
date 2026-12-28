import type { FastifyInstance } from 'fastify';
import type { AuthPort } from '../../auth/domain/auth-port.js';
import { GetSessionMonitor } from '../application/get-session-monitor.js';
import type { SessionMonitorPort } from '../domain/session-monitor-port.js';

type BeforeRead = () => Promise<void>;

export function registerMonitoringRoutes(app: FastifyInstance, port: SessionMonitorPort, auth: AuthPort, beforeRead: BeforeRead = async () => {}) {
  const monitor = new GetSessionMonitor(port);
  app.get('/api/v1/admin/sessions/:sessionId/monitor', async (request, reply) => {
    if (!request.cookies.qq_admin || !await auth.current(request.cookies.qq_admin)) return reply.status(401).send();
    await beforeRead();
    const result = await monitor.execute((request.params as { sessionId: string }).sessionId);
    return result ?? reply.status(404).send();
  });
}
