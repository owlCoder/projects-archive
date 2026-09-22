import type { FastifyInstance } from 'fastify';
import type { AuthPort } from '../../auth/domain/auth-port.js';
import type { StudentHistoryPort } from '../domain/student-history-port.js';

export function registerStudentHistoryRoutes(app: FastifyInstance, history: StudentHistoryPort, auth: AuthPort) {
  app.get('/api/v1/admin/students/:id/history', async (request, reply) => {
    const admin = request.cookies.qq_admin ? await auth.current(request.cookies.qq_admin) : null;
    if (!admin) return reply.status(401).send();
    const result = await history.get((request.params as { id: string }).id);
    return result ?? reply.status(404).send();
  });
}
