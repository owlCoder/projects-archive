import type { FastifyInstance } from 'fastify';
import type { AuthPort } from '../../auth/domain/auth-port.js';
import { ListAudit } from '../application/list-audit.js';
import type { AuditFilter, AuditPort } from '../domain/audit-port.js';

export function registerAuditRoutes(app: FastifyInstance, port: AuditPort, auth: AuthPort) {
  const list = new ListAudit(port);
  app.get('/api/v1/admin/audit', async (request, reply) => {
    if (!request.cookies.qq_admin || !await auth.current(request.cookies.qq_admin)) return reply.status(401).send();
    const query = request.query as { search?: string; action?: string; entityType?: string; cursor?: string; limit?: string };
    const filter: AuditFilter = {
      ...(query.search ? { search: query.search } : {}),
      ...(query.action ? { action: query.action } : {}),
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.cursor ? { cursor: query.cursor } : {}),
      ...(query.limit ? { limit: Number(query.limit) } : {}),
    };
    return list.execute(filter);
  });
}
