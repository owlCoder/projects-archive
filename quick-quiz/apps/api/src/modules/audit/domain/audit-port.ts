export type AuditFilter = { search?: string; action?: string; entityType?: string; cursor?: string; limit?: number };
export interface AuditPort { list(filter: AuditFilter): Promise<unknown>; }
