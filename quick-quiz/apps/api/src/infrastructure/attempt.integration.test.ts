import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';

process.env.DATABASE_URL ??= 'postgresql://quickquiz:quickquiz@localhost:5433/quickquiz?schema=public';
const { prisma } = await import('./prisma.js');
const { PrismaAttemptPort } = await import('../modules/attempts/infrastructure/prisma-attempt-port.js');
const { PrismaSessionMonitorPort } = await import('../modules/monitoring/infrastructure/prisma-session-monitor-port.js');
let subjectId = '';

beforeAll(async () => {
  const subject = await prisma.subject.create({ data:{ code:`T${Date.now()}`, name:'Integration subject' } }); subjectId = subject.id;
});
afterAll(async () => { const sessions=await prisma.examSession.findMany({where:{subjectId},select:{id:true}});const attempts=await prisma.attempt.findMany({where:{examSessionId:{in:sessions.map(session=>session.id)}},select:{id:true}});await prisma.answer.deleteMany({where:{question:{attemptId:{in:attempts.map(attempt=>attempt.id)}}}});await prisma.attemptQuestion.deleteMany({where:{attemptId:{in:attempts.map(attempt=>attempt.id)}}});await prisma.attempt.deleteMany({where:{id:{in:attempts.map(attempt=>attempt.id)}}});await prisma.examSession.deleteMany({where:{subjectId}});await prisma.enrollment.deleteMany({where:{subjectId}});await prisma.subject.delete({where:{id:subjectId}});await prisma.$disconnect(); });

describe('PostgreSQL attempt persistence', () => {
  it('persists a snapshot and accepts only the newest answer revision', async () => {
    const student = await prisma.student.create({data:{indexCanonical:`IT-${Date.now()}/2026`,indexDisplay:'IT'}});
    await prisma.enrollment.create({data:{subjectId,studentId:student.id}});
    const session = await prisma.examSession.create({data:{subjectId,title:'Integration',opensAt:new Date(Date.now()-1000),closesAt:new Date(Date.now()+60000),attemptDurationSeconds:60}});
    const attempt = await prisma.attempt.create({data:{examSessionId:session.id,studentId:student.id,randomSeed:'seed',startedAt:new Date(),expiresAt:new Date(Date.now()+60000),questions:{create:{orderIndex:0,sourceQuestionId:'source',maxPoints:2,presentationSnapshotJson:{prompt:'Safe'},gradingSnapshotJson:{correctOptionIds:['secret']}}}},include:{questions:true}});
    const question = attempt.questions[0]!;
    await prisma.answer.create({data:{attemptQuestionId:question.id,clientRevision:2,answerJson:{text:'new'}}});
    const stale = await prisma.answer.updateMany({where:{attemptQuestionId:question.id,clientRevision:{lt:1}},data:{clientRevision:1,answerJson:{text:'old'}}});
    expect(stale.count).toBe(0);
    const saved = await prisma.answer.findUniqueOrThrow({where:{attemptQuestionId:question.id}});
    expect(saved.answerJson).toEqual({text:'new'});
  });

  it('persists heartbeats and exposes only neutral operational monitor data', async () => {
    const student = await prisma.student.create({data:{indexCanonical:`HB-${Date.now()}/2026`,indexDisplay:'HB'}});
    await prisma.enrollment.create({data:{subjectId,studentId:student.id}});
    const session = await prisma.examSession.create({data:{subjectId,title:'Heartbeat integration',opensAt:new Date(Date.now()-1000),closesAt:new Date(Date.now()+60000),attemptDurationSeconds:60}});
    const attempt = await prisma.attempt.create({data:{examSessionId:session.id,studentId:student.id,randomSeed:'heartbeat-seed',startedAt:new Date(),expiresAt:new Date(Date.now()+60000)}});
    const token = 'integration-heartbeat-token';
    await prisma.attemptSession.create({data:{attemptId:attempt.id,tokenHash:createHash('sha256').update(token).digest('hex'),expiresAt:new Date(Date.now()+60000)}});
    const result = await new PrismaAttemptPort().heartbeat(attempt.id,token);
    expect(result.receivedAt).toMatch(/T/);
    const persisted = await prisma.attemptSession.findFirstOrThrow({where:{attemptId:attempt.id}});
    expect(persisted.lastHeartbeatAt).not.toBeNull();
    const monitor = await new PrismaSessionMonitorPort().get(session.id);
    expect(monitor?.summary).toMatchObject({started:1,active:1});
    expect(monitor?.summary.eligible).toBeGreaterThanOrEqual(1);
    expect(monitor?.students.find((item) => item.indexDisplay === 'HB')).toMatchObject({heartbeat:'RECENT',signalCount:0});
  });
});
