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
afterAll(async () => {
  const sessions=await prisma.examSession.findMany({where:{subjectId},select:{id:true}});
  const attempts=await prisma.attempt.findMany({where:{examSessionId:{in:sessions.map(session=>session.id)}},select:{id:true}});
  const questions=await prisma.question.findMany({where:{subjectId},select:{id:true}});
  await prisma.answer.deleteMany({where:{question:{attemptId:{in:attempts.map(attempt=>attempt.id)}}}});
  await prisma.attemptQuestion.deleteMany({where:{attemptId:{in:attempts.map(attempt=>attempt.id)}}});
  await prisma.attempt.deleteMany({where:{id:{in:attempts.map(attempt=>attempt.id)}}});
  await prisma.examSession.deleteMany({where:{subjectId}});
  await prisma.enrollment.deleteMany({where:{subjectId}});
  await prisma.questionRevision.deleteMany({where:{questionId:{in:questions.map(question=>question.id)}}});
  await prisma.question.deleteMany({where:{id:{in:questions.map(question=>question.id)}}});
  await prisma.subject.delete({where:{id:subjectId}});
  await prisma.$disconnect();
});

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

  it('creates sequential attempts up to the configured limit while repeated start resumes the active retry', async () => {
    const suffix = String(Date.now()).slice(-6);
    const index = `MA-${suffix}/26`;
    const student = await prisma.student.create({data:{indexCanonical:index,indexDisplay:index}});
    await prisma.enrollment.create({data:{subjectId,studentId:student.id}});
    const question = await prisma.question.create({data:{subjectId,status:'PUBLISHED'}});
    const revision = await prisma.questionRevision.create({data:{questionId:question.id,revisionNumber:1,type:'SINGLE_CHOICE',prompt:'Pitanje za proveru ponovnog pokušaja',topic:'Integracija',difficulty:1,defaultPoints:1,optionsJson:[{id:'a',text:'A'},{id:'b',text:'B'}],gradingKeyJson:{correctOptionIds:['a'],scoringMode:'ALL_OR_NOTHING'},publishedAt:new Date()}});
    await prisma.question.update({where:{id:question.id},data:{currentRevisionId:revision.id}});
    const session = await prisma.examSession.create({data:{subjectId,title:'Retry integration',status:'OPEN',opensAt:new Date(Date.now()-1000),closesAt:new Date(Date.now()+120000),attemptDurationSeconds:60,maxAttemptsPerStudent:2}});
    const port = new PrismaAttemptPort();

    const first = await port.start({sessionId:session.id,index}) as {id:string};
    await port.submit(first.id);
    const second = await port.start({sessionId:session.id,index}) as {id:string};
    const resumedSecond = await port.start({sessionId:session.id,index}) as {id:string};

    expect(second.id).not.toBe(first.id);
    expect(resumedSecond.id).toBe(second.id);
    const persisted = await prisma.attempt.findMany({where:{examSessionId:session.id,studentId:student.id},orderBy:{attemptNumber:'asc'},select:{attemptNumber:true,status:true}});
    expect(persisted.map((attempt) => attempt.attemptNumber)).toEqual([1,2]);

    await port.submit(second.id);
    await expect(port.start({sessionId:session.id,index})).rejects.toThrow('Iskorišćen je maksimalan broj pokušaja.');
  });

  it('enforces HIDDEN, SCORE_ONLY and FULL_REVIEW for private student results', async () => {
    const suffix = String(Date.now()).slice(-6);
    const student = await prisma.student.create({data:{indexCanonical:`RP-${suffix}/26`,indexDisplay:`RP-${suffix}/26`}});
    const port = new PrismaAttemptPort();

    async function createResultFixture(mode: 'HIDDEN' | 'SCORE_ONLY' | 'FULL_REVIEW', title: string) {
      const session = await prisma.examSession.create({data:{subjectId,title,status:'CLOSED',opensAt:new Date(Date.now()-120000),closesAt:new Date(Date.now()-60000),attemptDurationSeconds:60,resultReleaseMode:mode,resultsPublishedAt:new Date()}});
      const attempt = await prisma.attempt.create({data:{examSessionId:session.id,studentId:student.id,status:'SUBMITTED',gradingStatus:'GRADED',randomSeed:`seed-${mode}`,startedAt:new Date(Date.now()-110000),expiresAt:new Date(Date.now()-70000),submittedAt:new Date(Date.now()-80000),finalScore:1.5}});
      const question = await prisma.attemptQuestion.create({data:{attemptId:attempt.id,orderIndex:0,sourceQuestionId:`source-${mode}`,maxPoints:2,presentationSnapshotJson:{type:'SHORT_TEXT',prompt:'Studentsko pitanje'},gradingSnapshotJson:{rubric:{internalNote:'privatna-rubrika'},correctOptionIds:['tajna']}}});
      await prisma.questionGrade.create({data:{attemptQuestionId:question.id,assistantScore:1.5,finalScore:1.5,maxPoints:2,feedback:'Kratka povratna informacija',reviewStatus:'ASSISTANT_FINAL'}});
      const token = `result-token-${mode}-${suffix}`;
      await prisma.attemptResultSession.create({data:{attemptId:attempt.id,tokenHash:createHash('sha256').update(token).digest('hex'),expiresAt:new Date(Date.now()+60000)}});
      return {attemptId:attempt.id,token};
    }

    const hidden = await createResultFixture('HIDDEN','Skriven rezultat');
    const scoreOnly = await createResultFixture('SCORE_ONLY','Samo poeni');
    const fullReview = await createResultFixture('FULL_REVIEW','Pun pregled');

    expect(await port.getResult(hidden.attemptId,hidden.token)).toBeNull();

    const scorePayload = await port.getResult(scoreOnly.attemptId,scoreOnly.token) as {finalScore:number;maxScore:number;percentage:number;questions:unknown[]}|null;
    expect(scorePayload).toMatchObject({finalScore:1.5,maxScore:2,percentage:75,questions:[]});

    const reviewPayload = await port.getResult(fullReview.attemptId,fullReview.token) as {finalScore:number;questions:Array<{points:number;maxPoints:number;feedback:string|null}>}|null;
    expect(reviewPayload?.finalScore).toBe(1.5);
    expect(reviewPayload?.questions).toEqual([{id:expect.any(String),order:0,points:1.5,maxPoints:2,feedback:'Kratka povratna informacija'}]);
    const serialized = JSON.stringify(reviewPayload);
    expect(serialized).not.toContain('gradingSnapshotJson');
    expect(serialized).not.toContain('correctOptionIds');
    expect(serialized).not.toContain('privatna-rubrika');
  });

  it('never exposes grading snapshots or rubric material in the student attempt payload', async () => {
    const suffix = String(Date.now()).slice(-6);
    const index = `SAFE-${suffix}/26`;
    const student = await prisma.student.create({data:{indexCanonical:index,indexDisplay:index}});
    await prisma.enrollment.create({data:{subjectId,studentId:student.id}});
    const question = await prisma.question.create({data:{subjectId,status:'PUBLISHED'}});
    const revision = await prisma.questionRevision.create({data:{questionId:question.id,revisionNumber:1,type:'SINGLE_CHOICE',prompt:'Bezbedan studentski prikaz',topic:'Integracija',difficulty:1,defaultPoints:1,optionsJson:[{id:'a',text:'Opcija A'},{id:'b',text:'Opcija B'}],gradingKeyJson:{correctOptionIds:['a'],scoringMode:'ALL_OR_NOTHING'},rubricJson:{internalNote:'rubrika-secret'},publishedAt:new Date()}});
    await prisma.question.update({where:{id:question.id},data:{currentRevisionId:revision.id}});
    const session = await prisma.examSession.create({data:{subjectId,title:'Serializer security',status:'OPEN',opensAt:new Date(Date.now()-1000),closesAt:new Date(Date.now()+60000),attemptDurationSeconds:60}});

    const payload = await new PrismaAttemptPort().start({sessionId:session.id,index});
    const serialized = JSON.stringify(payload);

    expect(serialized).toContain('Bezbedan studentski prikaz');
    expect(serialized).not.toContain('gradingSnapshotJson');
    expect(serialized).not.toContain('gradingKeyJson');
    expect(serialized).not.toContain('correctOptionIds');
    expect(serialized).not.toContain('rubric');
    expect(serialized).not.toContain('rubrika-secret');
  });
});
