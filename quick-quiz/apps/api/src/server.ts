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
import { registerQuestionRoutes } from './modules/questions/http/question.routes.js';
import { PrismaQuestionPort } from './modules/questions/infrastructure/prisma-question-port.js';
import { registerTemplateRoutes } from './modules/templates/http/template.routes.js';
import { PrismaTemplatePort } from './modules/templates/infrastructure/prisma-template-port.js';
import { registerSessionRoutes } from './modules/sessions/http/session.routes.js';
import { PrismaSessionPort } from './modules/sessions/infrastructure/prisma-session-port.js';
import { registerGradingRoutes } from './modules/grading/http/grading.routes.js';
import { registerMonitoringRoutes } from './modules/monitoring/http/monitoring.routes.js';
import { PrismaSessionMonitorPort } from './modules/monitoring/infrastructure/prisma-session-monitor-port.js';

export function buildServer() {
  const app=Fastify({logger:false});
  app.register(cookie);app.register(cors,{origin:process.env.API_ORIGIN??'http://localhost:5173',credentials:true});app.register(rateLimit,{max:300,timeWindow:'1 minute'});
  app.addHook('onRequest',async(request,reply)=>{ reply.header('x-request-id',request.id); });
  app.get('/api/v1/health',async()=>({ok:true,serverTime:new Date().toISOString()}));
  registerAttemptRoutes(app,new PrismaAttemptPort());
  registerAuthRoutes(app,new PrismaAuthPort());
  registerSubjectRoutes(app,new PrismaSubjectPort(),new PrismaAuthPort());
  registerStudentRoutes(app,new PrismaStudentPort(),new PrismaAuthPort());
  registerQuestionRoutes(app,new PrismaQuestionPort(),new PrismaAuthPort());
  registerTemplateRoutes(app,new PrismaTemplatePort(),new PrismaAuthPort());
  registerSessionRoutes(app,new PrismaSessionPort(),new PrismaAuthPort());
  registerGradingRoutes(app,new PrismaAuthPort());
  registerMonitoringRoutes(app,new PrismaSessionMonitorPort(),new PrismaAuthPort());
  return app;
}
const app=buildServer();if(import.meta.url===`file://${process.argv[1]}`)app.listen({port:3001,host:'0.0.0.0'});
