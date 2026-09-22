import type { AuditFilter, AuditPort } from '../domain/audit-port.js';
export class ListAudit { constructor(private readonly port: AuditPort) {} execute(filter: AuditFilter) { return this.port.list(filter); } }
