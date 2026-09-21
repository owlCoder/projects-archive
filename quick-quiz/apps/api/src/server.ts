import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import Fastify from 'fastify';
import { registerAttemptRoutes } from './modules/attempts/http/attempt.routes.js';
import { PrismaAttemptPort } from './modules/attempts/infrastructure/prisma-attempt-port.js';
import { PrismaAuthPort } from './modules/auth/infrastructure/prisma-auth-port.js';
import { registerAuthRoutes } from './modules/auth/http/auth.routes.js';
import { registerSubjectRoutes } from './modules/subjects/http/subject.routes.js';
import { PrismaSubjectPort } from './modules/subjects/infrastructure/prisma-subject-port.js';
import { PrismaStudentPort } from './modules/students/infrastructure/prisma-student-port.js';
import { registerStudentRoutes } from './modules/students/http/student.routes.js';

export function buildServer() {
  const app=Fastify({logger:false});
  app.register(cookie);app.register(cors,{origin:process.env.API_ORIGIN??'http://localhost:5173',credentials:true});app.register(rateLimit,{max:20,timeWindow:'1 minute'});
  app.addHook('onRequest',async(request,reply)=>{ reply.header('x-request-id',request.id); });
  app.get('/api/v1/health',async()=>({ok:true,serverTime:new Date().toISOString()}));
  registerAttemptRoutes(app,new PrismaAttemptPort());
  registerAuthRoutes(app,new PrismaAuthPort());
  registerSubjectRoutes(app,new PrismaSubjectPort(),new PrismaAuthPort());
  registerStudentRoutes(app,new PrismaStudentPort(),new PrismaAuthPort());
  return app;
}
const app=buildServer();if(import.meta.url===`file://${process.argv[1]}`)app.listen({port:3001,host:'0.0.0.0'});
