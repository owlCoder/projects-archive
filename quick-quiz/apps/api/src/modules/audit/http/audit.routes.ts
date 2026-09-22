import type { FastifyInstance } from 'fastify';
import type { AuthPort } from '../../auth/domain/auth-port.js';
import { ListAudit } from '../application/list-audit.js';
import type { AuditPort } from '../domain/audit-port.js';
export function registerAuditRoutes(app:FastifyInstance,port:AuditPort,auth:AuthPort){const list=new ListAudit(port);app.get('/api/v1/admin/audit',async(request,reply)=>{if(!request.cookies.qq_admin||!await auth.current(request.cookies.qq_admin))return reply.status(401).send();const query=request.query as {search?:string;action?:string;entityType?:string;cursor?:string;limit?:string};return list.execute({...query,limit:query.limit?Number(query.limit):undefined});});}
